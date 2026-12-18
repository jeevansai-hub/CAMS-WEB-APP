import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { firestoreDb } from '@/config/firebase';
import type {
  AppNotification,
  AuditLogEntry,
  ClassSession,
  EcapStudentRecord,
} from '@/state/types';

async function commitBatchedStudents(students: EcapStudentRecord[]): Promise<void> {
  const CHUNK_SIZE = 400;
  for (let i = 0; i < students.length; i += CHUNK_SIZE) {
    const batch = writeBatch(firestoreDb);
    const slice = students.slice(i, i + CHUNK_SIZE);
    for (const st of slice) {
      batch.set(doc(firestoreDb, 'students', st.regNumber), st);
    }
    await batch.commit();
  }
}

const ROSTER_SYNC_MARKER = 'vignan_scams_roster_sync_210_v1';

export async function syncRealStudentsToFirestore(
  students: EcapStudentRecord[]
): Promise<boolean> {
  try {
    if (typeof window !== 'undefined' && localStorage.getItem(ROSTER_SYNC_MARKER) === '1') {
      return true;
    }

    const snap = await getDocs(collection(firestoreDb, 'students'));
    const validIds = new Set(students.map((s) => s.regNumber));
    const existingIds = new Set<string>();
    const deleteIds: string[] = [];

    for (const d of snap.docs) {
      if (!validIds.has(d.id)) {
        deleteIds.push(d.id);
      } else {
        existingIds.add(d.id);
      }
    }

    if (deleteIds.length > 0) {
      for (let i = 0; i < deleteIds.length; i += 400) {
        const delBatch = writeBatch(firestoreDb);
        for (const id of deleteIds.slice(i, i + 400)) {
          delBatch.delete(doc(firestoreDb, 'students', id));
        }
        await delBatch.commit();
      }
    }

    const missing = students.filter((s) => !existingIds.has(s.regNumber));
    if (missing.length > 0) {
      await commitBatchedStudents(missing);
    }

    if (typeof window !== 'undefined') {
      localStorage.setItem(ROSTER_SYNC_MARKER, '1');
    }
    return true;
  } catch {
    return false;
  }
}

export async function seedFirestoreIfEmpty(
  sessions: ClassSession[],
  students: EcapStudentRecord[],
  notifications: AppNotification[],
  initialAudit: AuditLogEntry
): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(firestoreDb, 'sessions'), limit(1)));
    if (snap.empty) {
      const batch = writeBatch(firestoreDb);
      for (const s of sessions) {
        batch.set(doc(firestoreDb, 'sessions', s.id), s);
      }
      for (const n of notifications) {
        batch.set(doc(firestoreDb, 'notifications', n.id), n);
      }
      batch.set(doc(firestoreDb, 'audit_logs', initialAudit.id), initialAudit);
      await batch.commit();
    }
    await syncRealStudentsToFirestore(students);
    return true;
  } catch {
    return false;
  }
}

export async function resetFirestoreSeed(
  sessions: ClassSession[],
  students: EcapStudentRecord[],
  notifications: AppNotification[],
  resetAudit: AuditLogEntry
): Promise<boolean> {
  try {
    const batch = writeBatch(firestoreDb);
    for (const s of sessions) {
      batch.set(doc(firestoreDb, 'sessions', s.id), s);
    }
    for (const n of notifications) {
      batch.set(doc(firestoreDb, 'notifications', n.id), n);
    }
    batch.set(doc(firestoreDb, 'audit_logs', resetAudit.id), resetAudit);
    await batch.commit();
    await commitBatchedStudents(students);
    return true;
  } catch {
    return false;
  }
}

export function subscribeToSessions(
  onData: (sessions: ClassSession[]) => void,
  onError: () => void
) {
  return onSnapshot(
    collection(firestoreDb, 'sessions'),
    (snap) => {
      if (snap.empty) return;
      const list = snap.docs.map((d) => d.data() as ClassSession);
      onData(list);
    },
    () => onError()
  );
}

export function subscribeToStudents(
  onData: (students: EcapStudentRecord[]) => void,
  onError: () => void
) {
  return onSnapshot(
    collection(firestoreDb, 'students'),
    (snap) => {
      if (snap.empty) return;
      const list = snap.docs.map((d) => d.data() as EcapStudentRecord);
      onData(list);
    },
    () => onError()
  );
}

export function subscribeToNotifications(
  onData: (notifications: AppNotification[]) => void,
  onError: () => void
) {
  return onSnapshot(
    query(collection(firestoreDb, 'notifications'), orderBy('createdAt', 'desc'), limit(25)),
    (snap) => {
      if (snap.empty) return;
      const list = snap.docs.map((d) => d.data() as AppNotification);
      onData(list);
    },
    () => onError()
  );
}

export function subscribeToAuditLogs(
  onData: (logs: AuditLogEntry[]) => void,
  onError: () => void
) {
  return onSnapshot(
    query(collection(firestoreDb, 'audit_logs'), orderBy('timestampIso', 'desc'), limit(50)),
    (snap) => {
      if (snap.empty) return;
      const list = snap.docs.map((d) => d.data() as AuditLogEntry);
      onData(list);
    },
    () => onError()
  );
}

export async function saveSessionToFirestore(session: ClassSession): Promise<void> {
  try {
    await setDoc(doc(firestoreDb, 'sessions', session.id), session);
  } catch {
    // Offline/rules fallback handled by local state
  }
}

export async function saveStudentToFirestore(student: EcapStudentRecord): Promise<void> {
  try {
    // Strip heavy base64 dataUrl payloads before writing to Firestore so
    // uncompressed 720p/1080p PNGs never exceed Firestore's 1 MiB document limit.
    const sanitizedStudent: EcapStudentRecord = student.faceExtraction
      ? {
          ...student,
          faceExtraction: {
            ...student.faceExtraction,
            frames: student.faceExtraction.frames.map((frame) =>
              frame.storageUrl || frame.r2Key
                ? { ...frame, dataUrl: '' }
                : frame.sizeBytes > 250_000
                  ? { ...frame, dataUrl: '' }
                  : frame
            ),
          },
        }
      : student;
    await setDoc(doc(firestoreDb, 'students', student.regNumber), sanitizedStudent);
  } catch {
    // Offline/rules fallback handled by local state
  }
}

export async function addNotificationToFirestore(notif: AppNotification): Promise<void> {
  try {
    await setDoc(doc(firestoreDb, 'notifications', notif.id), notif);
  } catch {
    // Offline/rules fallback
  }
}

export async function markNotificationReadInFirestore(id: string): Promise<void> {
  try {
    await updateDoc(doc(firestoreDb, 'notifications', id), { unread: false });
  } catch {
    // Offline/rules fallback
  }
}

export async function writeAuditLogToFirestore(entry: AuditLogEntry): Promise<void> {
  try {
    await setDoc(doc(firestoreDb, 'audit_logs', entry.id), entry);
  } catch {
    // Offline/rules fallback
  }
}
