import { getDownloadURL, ref, uploadBytes, uploadString } from 'firebase/storage';
import { firebaseStorage } from '@/config/firebase';
import type { CapturedFaceFrame } from '@/state/types';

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
