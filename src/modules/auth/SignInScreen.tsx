import React, { useState } from 'react';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import { requestPasswordReset } from '@/services/authService';
import { INSTITUTIONAL_DIRECTORY } from '@/services/rbac';

export const SignInScreen: React.FC = () => {
  const { signIn } = useAppState();
  const { navigate } = useRouter();

  const [employeeId, setEmployeeId] = useState('Scanner');
  const [password, setPassword] = useState('Scanner@123');
  const [showPassword, setShowPassword] = useState(false);
  const [idError, setIdError] = useState(false);
  const [pwError, setPwError] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalMode, setModalMode] = useState<'forgot' | 'support' | 'privacy' | 'accessibility' | null>(null);
  const [resetEmail, setResetEmail] = useState('r.srinivas@vignan.edu.in');
  const [resetStatus, setResetStatus] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validId = employeeId.trim().length >= 3;
    const validPw = password.length >= 6;
    setIdError(!validId);
    setPwError(!validPw);
    setAuthError(null);
    if (!validId || !validPw) return;

    setIsSubmitting(true);
    try {
      await signIn(employeeId, password);
      navigate('faculty-home', { replace: true });
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Invalid username or password. Please check your credentials.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) return;
    const res = await requestPasswordReset(resetEmail);
    setResetStatus(
      res.sentViaFirebase
        ? `Reset link sent to ${resetEmail.trim()}.`
        : `Reset logged for ${resetEmail.trim()}. Contact VIIT IT Helpdesk (Ext. 2410).`
    );
  };

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-gradient-to-b from-primary-container/60 via-surface-variant to-surface-variant flex flex-col justify-between px-lg py-lg">
      {/* Top Vignan Brand Header */}
      <header className="flex flex-col items-center gap-sm pt-sm pb-xs">
        <div className="bg-surface border border-outline rounded-xl px-lg py-sm shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex items-center justify-center">
          <img
            src="/images/vignan-logo.png"
            alt="Vignan's Institute of Information Technology"
            className="h-11 w-auto object-contain"
          />
        </div>
        <span className="inline-flex items-center gap-xs px-md py-1 rounded-full bg-surface border border-outline font-label text-badge text-on-primary-container">
          <Icon name="verified_user" className="text-[14px] text-primary" />
          CAMS · Institutional Portal
        </span>
      </header>

      {/* Enterprise Sign-In Card */}
      <main className="my-auto py-md">
        <section
          aria-label="Sign in"
          className="bg-surface border border-outline rounded-xl p-xl shadow-[0_10px_32px_rgba(18,48,71,0.08)] flex flex-col gap-lg"
        >
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-h1-xl text-on-surface">
              Sign in to CAMS
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Enter your institutional credentials to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-md" noValidate>
            {/* Employee email or ID */}
            <div className="flex flex-col gap-xs">
              <label htmlFor="employee-id" className="font-label text-label-md text-on-surface">
                Username or Employee ID
              </label>
              <div className="relative flex items-center">
                <Icon
                  name="person"
                  className="text-[20px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                />
                <input
                  id="employee-id"
                  name="employeeId"
                  type="text"
                  autoComplete="username"
                  value={employeeId}
                  onChange={(e) => {
                    setEmployeeId(e.target.value);
                    if (e.target.value.trim().length >= 3) setIdError(false);
                    if (authError) setAuthError(null);
                  }}
                  aria-invalid={idError}
                  placeholder="Scanner or name@vignan.edu.in"
                  className="min-h-[50px] w-full pl-11 pr-11 py-sm bg-surface-variant/60 border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:bg-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none transition-colors"
                />
                {employeeId.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setEmployeeId('')}
                    aria-label="Clear employee email or ID"
                    className="min-h-[44px] min-w-[44px] absolute right-1 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
                  >
                    <Icon name="close" className="text-[18px]" />
                  </button>
                )}
              </div>
              {idError && (
                <span role="alert" className="font-caption text-caption text-error flex items-center gap-xs">
                  <Icon name="error" className="text-[15px]" />
                  <span>Enter a valid username (min 3 characters).</span>
                </span>
              )}
            </div>

            {/* Password */}
            <div className="flex flex-col gap-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="font-label text-label-md text-on-surface">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetStatus(null);
                    setResetEmail(employeeId.includes('@') ? employeeId : '');
                    setModalMode('forgot');
                  }}
                  className="font-label text-label-sm text-primary hover:underline py-1"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative flex items-center">
                <Icon
                  name="lock"
                  className="text-[20px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (e.target.value.length >= 6) setPwError(false);
                    if (authError) setAuthError(null);
                  }}
                  aria-invalid={pwError}
                  placeholder="Enter password"
                  className="min-h-[50px] w-full pl-11 pr-12 py-sm bg-surface-variant/60 border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:bg-surface focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="min-h-[44px] min-w-[44px] absolute right-1 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface"
                >
                  <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-[20px]" />
                </button>
              </div>
              {pwError && (
                <span role="alert" className="font-caption text-caption text-error flex items-center gap-xs">
                  <Icon name="error" className="text-[15px]" />
                  <span>Password must be at least 6 characters.</span>
                </span>
              )}
            </div>

            {authError && (
              <div
                role="alert"
                className="bg-error-container border border-error/40 rounded-md px-md py-sm flex items-start gap-xs"
              >
                <Icon name="error" className="text-[18px] text-error shrink-0 mt-0.5" />
                <span className="font-label text-label-sm text-error">{authError}</span>
              </div>
            )}

            {/* Primary CTA */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[52px] mt-xs px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm shadow-[0_4px_14px_rgba(0,95,204,0.22)] hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-75 transition-all"
            >
              <span>{isSubmitting ? 'Signing in…' : 'Sign in securely'}</span>
              <Icon name="arrow_forward" className="text-[19px]" />
            </button>
          </form>

          {/* Compact Security Strip */}
          <div className="bg-primary-container/70 border border-outline rounded-lg px-md py-sm flex items-center gap-sm">
            <Icon name="shield_lock" className="text-[18px] text-primary shrink-0" />
            <span className="font-caption text-caption text-on-primary-container">
              Encrypted session · Access configured by institution
            </span>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="flex flex-col items-center gap-xs pt-xs text-center">
        <button
          type="button"
          onClick={() => setModalMode('support')}
          className="min-h-[44px] inline-flex items-center gap-xs px-sm font-label text-label-sm text-primary hover:underline"
        >
          <Icon name="support_agent" className="text-[17px]" />
          <span>Need help signing in? Contact institutional support</span>
        </button>

        <div className="flex items-center justify-center gap-md text-on-surface-variant">
          <button
            type="button"
            onClick={() => setModalMode('privacy')}
            className="min-h-[36px] px-xs font-caption text-caption text-on-surface-variant hover:text-primary"
          >
            Privacy
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setModalMode('accessibility')}
            className="min-h-[36px] px-xs font-caption text-caption text-on-surface-variant hover:text-primary"
          >
            Accessibility
          </button>
        </div>
      </footer>

      {/* Interactive Modals */}
      {modalMode && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#123047]/40 p-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalMode(null)}
        >
          <div
            className="w-full max-w-md bg-surface rounded-xl border border-outline p-lg shadow-xl flex flex-col gap-md max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-title text-title-lg text-on-surface">
                {modalMode === 'forgot'
                  ? 'Reset password'
                  : modalMode === 'support'
                  ? 'Institutional support'
                  : modalMode === 'privacy'
                  ? 'Privacy'
                  : 'Accessibility'}
              </span>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close dialog"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full hover:bg-surface-variant"
              >
                <Icon name="close" className="text-[20px]" />
              </button>
            </div>

            {modalMode === 'forgot' && (
              <form onSubmit={handlePasswordReset} className="flex flex-col gap-md">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Enter your institutional email for a password reset link.
                </p>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@vignan.edu.in"
                  className="min-h-[44px] w-full px-md py-sm bg-surface border border-outline rounded-md font-body text-body-md"
                />
                {resetStatus && (
                  <p className="font-caption text-caption text-success bg-success-container border border-outline rounded-md p-sm">
                    {resetStatus}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full min-h-[44px] bg-primary text-on-primary rounded-lg font-label text-label-md"
                >
                  Send reset link
                </button>
              </form>
            )}

            {modalMode === 'support' && (
              <div className="flex flex-col gap-md">
                <p className="font-body text-body-sm text-on-surface-variant">
                  Block A, Room 104 · Ext. 2410 · cams-support@vignan.edu.in
                </p>
                <div className="border-t border-outline pt-md flex flex-col gap-sm">
                  <span className="font-label text-label-sm text-on-surface">
                    Directory accounts (tap to fill):
                  </span>
                  {INSTITUTIONAL_DIRECTORY.map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => {
                        setEmployeeId(acct.employeeId === 'Scanner' ? 'Scanner' : acct.email);
                        setPassword(acct.password);
                        setIdError(false);
                        setPwError(false);
                        setAuthError(null);
                        setModalMode(null);
                      }}
                      className="w-full text-left p-sm rounded-lg border border-outline hover:bg-primary-container flex items-center justify-between gap-sm"
                    >
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-on-surface">
                          {acct.profile.name}
                        </span>
                        <span className="font-mono text-caption text-on-surface-variant">
                          {acct.email}
                        </span>
                      </div>
                      <span className="px-sm py-0.5 rounded-full bg-primary-container text-primary font-label text-badge">
                        {acct.profile.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {modalMode === 'privacy' && (
              <p className="font-body text-body-sm text-on-surface-variant">
                Attendance records and face onboarding assets are restricted to authorized
                Vignan VIIT personnel with immutable audit logging.
              </p>
            )}

            {modalMode === 'accessibility' && (
              <p className="font-body text-body-sm text-on-surface-variant">
                Built with 44px minimum touch targets, scalable Manrope + Inter typography,
                and high-contrast tokens.
              </p>
            )}

            {modalMode !== 'forgot' && (
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="w-full min-h-[44px] bg-primary text-on-primary rounded-lg font-label text-label-md"
              >
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
