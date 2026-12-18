import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { firebaseAuth } from '@/config/firebase';
import { INSTITUTIONAL_DIRECTORY, resolveInstitutionalProfile } from './rbac';
import type { FacultyProfile } from '@/state/types';

export interface AuthResult {
  profile: FacultyProfile;
  authMode: 'firebase' | 'institutional';
}

export async function authenticateUser(
  identifier: string,
  password: string
): Promise<AuthResult> {
  const cleanId = identifier.trim();
  const cleanLower = cleanId.toLowerCase();
  if (!cleanId || !password) {
    throw new Error('Enter both username and password.');
  }

  const directoryEntry = INSTITUTIONAL_DIRECTORY.find(
    (entry) =>
      entry.email.toLowerCase() === cleanLower ||
      entry.employeeId.toLowerCase() === cleanLower
  );

  const email = cleanId.includes('@') ? cleanId : `${cleanLower}@vignan.edu.in`;

  try {
    await signInWithEmailAndPassword(firebaseAuth, email, password);
    return {
      profile: resolveInstitutionalProfile(cleanId, 'firebase'),
      authMode: 'firebase',
    };
  } catch {
    // Strict institutional credential validation when Firebase Auth is not provisioned
    if (!directoryEntry || password !== directoryEntry.password) {
      throw new Error('Invalid username or password. Please check your credentials.');
    }
    return {
      profile: resolveInstitutionalProfile(cleanId, 'institutional'),
      authMode: 'institutional',
    };
  }
}

export async function requestPasswordReset(email: string): Promise<{ sentViaFirebase: boolean }> {
  try {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
    return { sentViaFirebase: true };
  } catch {
    return { sentViaFirebase: false };
  }
}

export async function signOutUser(): Promise<void> {
  try {
    await firebaseSignOut(firebaseAuth);
  } catch {
    // Ignore if signed in via institutional fallback
  }
}
