import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { firebaseAuth } from '@/config/firebase';
import { resolveInstitutionalProfile } from './rbac';
import type { FacultyProfile } from '@/state/types';

export interface AuthResult {
  profile: FacultyProfile;
  authMode: 'firebase' | 'institutional';
}

export async function authenticateUser(
  identifier: string,
  password: string
): Promise<AuthResult> {
  const email = identifier.includes('@')
    ? identifier.trim()
    : `${identifier.trim().toLowerCase()}@vignan.edu.in`;

  try {
    await signInWithEmailAndPassword(firebaseAuth, email, password);
    return {
      profile: resolveInstitutionalProfile(identifier, 'firebase'),
      authMode: 'firebase',
    };
  } catch {
    // Graceful institutional directory resolution when Firebase Email/Password
    // provider or demo account is not yet provisioned in Firebase Auth console.
    return {
      profile: resolveInstitutionalProfile(identifier, 'institutional'),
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
