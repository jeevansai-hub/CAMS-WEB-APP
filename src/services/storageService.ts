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

const presignCache = new Map<string, PresignUploadItem>();

export async function prefetchOnboardingPresign(
  items: Array<{ key: string; contentType: string }>,
  expiresIn = 604800
): Promise<Map<string, PresignUploadItem>> {
  const missing = items.filter((it) => !presignCache.has(it.key));
  if (missing.length > 0) {
    try {
      const res = await fetch(getR2PresignEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload-batch', items: missing, expiresIn }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          configured?: boolean;
          items?: PresignUploadItem[];
        };
        if (data.configured && Array.isArray(data.items)) {
          for (const signed of data.items) {
            presignCache.set(signed.key, signed);
          }
        }
      }
    } catch {
      // Fallback handled at upload time
    }
  }
  return presignCache;
}

export async function uploadSingleFrameToR2(
  frame: CapturedFaceFrame,
  rawBlob?: Blob | null
): Promise<CapturedFaceFrame> {
  try {
    if (!presignCache.has(frame.storagePath)) {
      await prefetchOnboardingPresign([{ key: frame.storagePath, contentType: 'image/png' }]);
    }
    const signed = presignCache.get(frame.storagePath);
    if (!signed) return frame;

    const payloadBlob = rawBlob ?? dataUrlToBlob(frame.dataUrl);
    const putRes = await fetch(signed.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': signed.contentType },
      body: payloadBlob,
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
}

/**
 * Uploads lossless PNG face frames and optional scan recording to Cloudflare R2
 * via direct S3 presigned PUT URLs (reusing any prefetched URLs and pre-uploaded
 * frame promises for minimal latency). Falls back to Firebase Storage if R2 is unavailable.
 */
export async function uploadOnboardingAssets(
  frames: CapturedFaceFrame[],
  recordingPath?: string,
  recordingBlob?: Blob | null,
  metadataPath?: string,
  metadataJson?: Record<string, unknown>,
  rawBlobs?: Partial<Record<string, Blob>>,
  inFlightFrames?: Partial<Record<string, Promise<CapturedFaceFrame>>>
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
    const cache = await prefetchOnboardingPresign(items, 900);
    if (cache.has(frames[0]?.storagePath ?? '')) {
      const framePromises = frames.map(async (frame): Promise<CapturedFaceFrame> => {
        const existingPromise = inFlightFrames?.[frame.angle];
        if (existingPromise) {
          const done = await existingPromise;
          if (done.storageProvider === 'r2') return done;
        }
        return uploadSingleFrameToR2(frame, rawBlobs?.[frame.angle]);
      });

      const recordingPromise = (async () => {
        if (!recordingPath || !recordingBlob) return {};
        const signedRec = cache.get(recordingPath);
        if (!signedRec) return {};
        try {
          const recPut = await fetch(signedRec.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': signedRec.contentType },
            body: recordingBlob,
          });
          if (recPut.ok) {
            return { recordingUrl: signedRec.readUrl, recordingR2Key: signedRec.key };
          }
        } catch {
          // optional recording fallback
        }
        return {};
      })();

      const metadataPromise = (async () => {
        if (!metadataPath || !metadataJson) return {};
        const signedMeta = cache.get(metadataPath);
        if (!signedMeta) return {};
        try {
          const metaPut = await fetch(signedMeta.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(metadataJson, null, 2),
          });
          if (metaPut.ok) {
            return { metadataUrl: signedMeta.readUrl, metadataR2Key: signedMeta.key };
          }
        } catch {
          // optional metadata fallback
        }
        return {};
      })();

      const [uploadedFrames, recRes, metaRes] = await Promise.all([
        Promise.all(framePromises),
        recordingPromise,
        metadataPromise,
      ]);

      if (uploadedFrames.some((f) => f.storageProvider === 'r2')) {
        return {
          frames: uploadedFrames,
          recordingUrl: recRes.recordingUrl,
          recordingR2Key: recRes.recordingR2Key,
          metadataUrl: metaRes.metadataUrl,
          metadataR2Key: metaRes.metadataR2Key,
          provider: 'r2',
        };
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
