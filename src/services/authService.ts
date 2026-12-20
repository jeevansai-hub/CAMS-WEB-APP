import { sendPasswordResetEmail } from 'firebase/auth';
import { firebaseAuth } from '@/config/firebase';
import { mapBetterAuthUserToProfile, type BetterAuthUserPayload } from './rbac';
import type { FacultyProfile } from '@/state/types';

export interface AuthResult {
  profile: FacultyProfile;
  authMode: 'better-auth';
}

function getAuthApiBase(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.includes('firebaseapp.com') || host.includes('web.app')) {
      return 'https://cams-web-app.vercel.app';
    }
  }
  return '';
}

export async function authenticateUser(
  identifier: string,
  password: string
): Promise<AuthResult> {
  const cleanId = identifier.trim();
  if (!cleanId || !password) {
    throw new Error('Enter both username and password.');
  }

  const res = await fetch(`${getAuthApiBase()}/api/auth/identifier-sign-in`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: cleanId, password }),
  });

  const data = (await res.json().catch(() => ({}))) as {
    user?: BetterAuthUserPayload;
    error?: string;
    message?: string;
  };

  if (!res.ok || !data.user) {
    throw new Error(
      data.error ||
        data.message ||
        'Invalid username or password. Please check your credentials.'
    );
  }

  return {
    profile: mapBetterAuthUserToProfile(data.user),
    authMode: 'better-auth',
  };
}

export async function getCurrentBetterAuthSession(): Promise<FacultyProfile | null> {
  try {
    const res = await fetch(`${getAuthApiBase()}/api/auth/get-session`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as {
      user?: BetterAuthUserPayload;
    } | null;
    if (!data?.user) return null;
    return mapBetterAuthUserToProfile(data.user);
  } catch {
    return null;
  }
}

export async function requestPasswordReset(
  email: string
): Promise<{ sentViaFirebase: boolean }> {
  try {
    await sendPasswordResetEmail(firebaseAuth, email.trim());
    return { sentViaFirebase: true };
  } catch {
    return { sentViaFirebase: false };
  }
}

export async function signOutUser(): Promise<void> {
  try {
    await fetch(`${getAuthApiBase()}/api/auth/sign-out`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  } catch {
    // Ignore network error on sign-out
  }
}
