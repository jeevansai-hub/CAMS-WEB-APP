import { getDownloadURL, ref, uploadBytes, uploadString } from 'firebase/storage';
import { firebaseStorage } from '@/config/firebase';
import type { CapturedFaceFrame } from '@/state/types';

export type StorageProvider = 'r2' | 'firebase' | 'local';

interface PresignUploadItem {
  key: string;
  contentType: string;
  uploadUrl: string;
  readUrl: string;
  uploadExpiresIn: number;
  readExpiresIn: number;
}

interface PresignReadItem {
  key: string;
  readUrl: string;
  expiresIn: number;
}

const DEFAULT_VERCEL_PRESIGN_URL = 'https://cams-web-app.vercel.app/api/r2/presign';

export function getR2PresignEndpoint(): string {
  const custom = (
    import.meta as ImportMeta & { env?: Record<string, string | undefined> }
  ).env?.VITE_R2_PRESIGN_ENDPOINT?.trim();
  if (custom) return custom;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.includes('vercel.app') || host === 'localhost' || host === '127.0.0.1') {
      return '/api/r2/presign';
    }
  }
  return DEFAULT_VERCEL_PRESIGN_URL;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64 = ''] = dataUrl.split(',');
  const mimeMatch = header.match(/data:([^;]+);base64/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function checkR2Status(): Promise<{
  configured: boolean;
  bucketName: string | null;
}> {
  try {
    const res = await fetch(getR2PresignEndpoint(), { method: 'GET' });
    if (!res.ok) return { configured: false, bucketName: null };
    const data = (await res.json()) as { configured?: boolean; bucketName?: string | null };
    return {
      configured: Boolean(data.configured),
      bucketName: data.bucketName ?? null,
    };
  } catch {
    return { configured: false, bucketName: null };
  }
}

export async function getPresignedReadUrls(
  keys: string[],
  expiresIn = 900
): Promise<Record<string, string>> {
  if (keys.length === 0) return {};
  try {
    const res = await fetch(getR2PresignEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'read', keys, expiresIn }),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as { items?: PresignReadItem[] };
    const map: Record<string, string> = {};
    for (const item of data.items ?? []) {
      map[item.key] = item.readUrl;
    }
    return map;
  } catch {
    return {};
  }
}

export async function uploadFaceFrameToStorage(
  frame: CapturedFaceFrame
): Promise<string | undefined> {
  try {
    const storageRef = ref(firebaseStorage, frame.storagePath);
    await uploadString(storageRef, frame.dataUrl, 'data_url', {
      contentType: 'image/png',
    });
    return await getDownloadURL(storageRef);
  } catch {
    return undefined;
  }
}

export async function uploadRecordingToStorage(
  storagePath: string,
  blob: Blob
): Promise<string | undefined> {
  try {
    const storageRef = ref(firebaseStorage, storagePath);
    await uploadBytes(storageRef, blob, {
      contentType: blob.type || 'video/webm',
    });
    return await getDownloadURL(storageRef);
  } catch {
    return undefined;
  }
}

/**
 * Uploads lossless PNG face frames and optional scan recording to Cloudflare R2
 * via direct S3 presigned PUT URLs. Falls back to Firebase Storage if R2 env vars
 * are not yet configured.
 */
export async function uploadOnboardingAssets(
  frames: CapturedFaceFrame[],
  recordingPath?: string,
  recordingBlob?: Blob | null,
  metadataPath?: string,
  metadataJson?: Record<string, unknown>
): Promise<{
  frames: CapturedFaceFrame[];
  recordingUrl?: string;
  recordingR2Key?: string;
  metadataUrl?: string;
  metadataR2Key?: string;
  provider: StorageProvider;
}> {
  const items = frames.map((f) => ({
    key: f.storagePath,
    contentType: 'image/png',
  }));
  if (recordingPath && recordingBlob) {
    items.push({
      key: recordingPath,
      contentType: recordingBlob.type || 'video/webm',
    });
  }
  if (metadataPath && metadataJson) {
    items.push({
      key: metadataPath,
      contentType: 'application/json',
    });
  }

  try {
    const presignRes = await fetch(getR2PresignEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upload-batch', items, expiresIn: 900 }),
    });

    if (presignRes.ok) {
      const presignData = (await presignRes.json()) as {
        configured?: boolean;
        items?: PresignUploadItem[];
      };

      if (presignData.configured && Array.isArray(presignData.items)) {
        const byKey = new Map(presignData.items.map((item) => [item.key, item]));

        const uploadedFrames = await Promise.all(
          frames.map(async (frame): Promise<CapturedFaceFrame> => {
            const signed = byKey.get(frame.storagePath);
            if (!signed) return frame;
            try {
              const pngBlob = dataUrlToBlob(frame.dataUrl);
              const putRes = await fetch(signed.uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': signed.contentType },
                body: pngBlob,
              });
              if (!putRes.ok) return frame;
              return {
                ...frame,
                r2Key: signed.key,
                storageUrl: signed.readUrl,
                presignedGetUrl: signed.readUrl,
                storageProvider: 'r2',
              };
            } catch {
              return frame;
            }
          })
        );

        let recordingUrl: string | undefined;
        let recordingR2Key: string | undefined;
        if (recordingPath && recordingBlob) {
          const signedRec = byKey.get(recordingPath);
          if (signedRec) {
            try {
              const recPut = await fetch(signedRec.uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': signedRec.contentType },
                body: recordingBlob,
              });
              if (recPut.ok) {
                recordingUrl = signedRec.readUrl;
                recordingR2Key = signedRec.key;
              }
            } catch {
              // optional recording fallback
            }
          }
        }

        let metadataUrl: string | undefined;
        let metadataR2Key: string | undefined;
        if (metadataPath && metadataJson) {
          const signedMeta = byKey.get(metadataPath);
          if (signedMeta) {
            try {
              const metaPut = await fetch(signedMeta.uploadUrl, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(metadataJson, null, 2),
              });
              if (metaPut.ok) {
                metadataUrl = signedMeta.readUrl;
                metadataR2Key = signedMeta.key;
              }
            } catch {
              // optional metadata fallback
            }
          }
        }

        if (uploadedFrames.some((f) => f.storageProvider === 'r2')) {
          return {
            frames: uploadedFrames,
            recordingUrl,
            recordingR2Key,
            metadataUrl,
            metadataR2Key,
            provider: 'r2',
          };
        }
      }
    }
  } catch {
    // Fall through to Firebase Storage fallback
  }

  const fbFrames = await Promise.all(
    frames.map(async (f): Promise<CapturedFaceFrame> => {
      const storageUrl = await uploadFaceFrameToStorage(f);
      return storageUrl
        ? { ...f, storageUrl, storageProvider: 'firebase' }
        : { ...f, storageProvider: 'local' };
    })
  );
  const recordingUrl =
    recordingPath && recordingBlob
      ? await uploadRecordingToStorage(recordingPath, recordingBlob)
      : undefined;

  return {
    frames: fbFrames,
    recordingUrl,
    provider: fbFrames.some((f) => f.storageProvider === 'firebase') ? 'firebase' : 'local',
  };
}
