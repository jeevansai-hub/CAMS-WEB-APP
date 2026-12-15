import React, { useState } from 'react';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import { requestPasswordReset } from '@/services/authService';
import { INSTITUTIONAL_DIRECTORY } from '@/services/rbac';

export const SignInScreen: React.FC = () => {
  const { signIn } = useAppState();
  const { navigate } = useRouter();

  const [employeeId, setEmployeeId] = useState('r.srinivas@vignan.edu.in');
  const [password, setPassword] = useState('Vignan@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [idError, setIdError] = useState(false);
  const [pwError, setPwError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalMode, setModalMode] = useState<'forgot' | 'support' | 'privacy' | 'accessibility' | null>(null);
  const [resetEmail, setResetEmail] = useState('r.srinivas@vignan.edu.in');
  const [resetStatus, setResetStatus] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validId = employeeId.trim().length > 0;
    const validPw = password.length > 0;
    setIdError(!validId);
    setPwError(!validPw);
    if (!validId || !validPw) return;

    setIsSubmitting(true);
    try {
      await signIn(employeeId, password);
      navigate('faculty-home', { replace: true });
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
        ? `Password reset email sent to ${resetEmail.trim()}.`
        : `Reset request logged for ${resetEmail.trim()}. Contact VIIT IT Helpdesk (Ext. 2410) if you do not receive an email.`
    );
  };

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface flex flex-col justify-between px-lg py-lg">
      {/* Top Vignan logo header */}
      <header className="flex items-center justify-center pt-xs pb-sm">
        <img
          src="/images/vignan-logo.png"
          alt="Vignan's Institute of Information Technology (Autonomous), Duvvada, Visakhapatnam"
          className="h-12 w-auto object-contain"
        />
      </header>

      {/* Main sign-in form */}
      <main className="flex flex-col gap-lg my-auto py-sm">
        <div className="flex flex-col gap-xs">
          <h1 className="font-display text-display-lg text-on-surface">
            Welcome back
          </h1>
          <p className="font-body text-body-lg text-on-surface-variant text-pretty">
            Sign in with your institutional account to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-lg" noValidate>
          {/* Employee email or user ID */}
          <div className="flex flex-col gap-xs">
            <label htmlFor="employee-id" className="font-label text-label-md text-on-surface">
              Employee email or user ID
            </label>
            <div className="relative flex items-center">
              <Icon
                name="mail"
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
                  if (e.target.value.trim()) setIdError(false);
                }}
                aria-invalid={idError}
                placeholder="Enter your email or user ID"
                className="min-h-[52px] w-full pl-11 pr-11 py-md bg-surface border border-outline rounded-md font-body text-body-lg text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              />
              {employeeId.length > 0 && (
                <button
                  type="button"
                  onClick={() => setEmployeeId('')}
                  aria-label="Clear employee email or user ID"
                  className="min-h-[44px] min-w-[44px] absolute right-1 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
                >
                  <Icon name="close" className="text-[18px]" />
                </button>
              )}
            </div>
            {idError && (
              <span role="alert" className="font-caption text-caption text-error flex items-center gap-xs">
                <Icon name="error" className="text-[15px]" />
                <span>Enter your employee email or user ID.</span>
              </span>
            )}
          </div>

          {/* Password */}
          <div className="flex flex-col gap-xs">
            <div className="flex flex-col gap-xs">
              <label htmlFor="password" className="font-label text-label-md text-on-surface">
                Password
              </label>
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
                    if (e.target.value) setPwError(false);
                  }}
                  aria-invalid={pwError}
                  placeholder="Enter your password"
                  className="min-h-[52px] w-full pl-11 pr-12 py-md bg-surface border border-outline rounded-md font-body text-body-lg text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="min-h-[44px] min-w-[44px] absolute right-1 inline-flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
                >
                  <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-[20px]" />
                </button>
              </div>
              {pwError && (
                <span role="alert" className="font-caption text-caption text-error flex items-center gap-xs">
                  <Icon name="error" className="text-[15px]" />
                  <span>Enter your password.</span>
                </span>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setResetStatus(null);
                  setResetEmail(employeeId.includes('@') ? employeeId : '');
                  setModalMode('forgot');
                }}
                className="min-h-[44px] inline-flex items-center px-xs font-label text-label-md text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue rounded-sm"
              >
                Forgot password?
              </button>
            </div>
          </div>

          {/* Primary sign-in action */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change ease-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-75"
          >
            <span>{isSubmitting ? 'Signing you in…' : 'Sign in securely'}</span>
          </button>
        </form>

        {/* Confidence panel */}
        <section
          aria-label="Account access information"
          className="bg-primary-container rounded-lg p-lg flex items-start gap-md border border-outline"
        >
          <Icon name="verified_user" className="text-[22px] text-primary shrink-0 mt-0.5" />
          <div className="flex flex-col gap-xs">
            <p className="font-label text-label-md text-on-primary-container text-pretty">
              Your access is automatically configured for your institution account.
            </p>
            <p className="font-label text-label-sm text-on-surface-variant text-pretty">
              You will only see the tools and information authorized for you.
            </p>
          </div>
        </section>
      </main>

      {/* Support and legal footer */}
      <footer className="flex flex-col items-center gap-xs pt-sm pb-xs text-center">
        <div className="flex flex-col items-center">
          <span className="font-caption text-caption text-on-surface-variant">
            Need help signing in?
          </span>
          <button
            type="button"
            onClick={() => setModalMode('support')}
            className="min-h-[44px] inline-flex items-center px-sm font-label text-label-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue rounded-sm"
          >
            Contact institutional support
          </button>
        </div>

        <div className="flex items-center justify-center gap-md text-on-surface-variant">
          <button
            type="button"
            onClick={() => setModalMode('privacy')}
            className="min-h-[44px] inline-flex items-center px-xs font-caption text-caption text-on-surface-variant hover:text-primary rounded-sm"
          >
            Privacy policy
          </button>
          <span aria-hidden="true" className="text-on-surface-variant">·</span>
          <button
            type="button"
            onClick={() => setModalMode('accessibility')}
            className="min-h-[44px] inline-flex items-center px-xs font-caption text-caption text-on-surface-variant hover:text-primary rounded-sm"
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
                  ? 'Reset institutional password'
                  : modalMode === 'support'
                  ? 'Institutional support'
                  : modalMode === 'privacy'
                  ? 'Privacy policy'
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
                <p className="font-body text-body-md text-on-surface-variant">
                  Enter your institutional email to receive a password reset link.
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
                <p className="font-body text-body-md text-on-surface-variant">
                  Academic Block A, Room 104 · Ext. 2410 · scams-support@vignan.edu.in
                </p>
                <div className="border-t border-outline pt-md flex flex-col gap-sm">
                  <span className="font-label text-label-sm text-on-surface">
                    Verified directory accounts (tap to autofill):
                  </span>
                  {INSTITUTIONAL_DIRECTORY.map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => {
                        setEmployeeId(acct.email);
                        setPassword('Vignan@2026');
                        setIdError(false);
                        setPwError(false);
                        setModalMode(null);
                      }}
                      className="w-full text-left p-sm rounded-lg border border-outline hover:bg-primary-container flex items-center justify-between gap-sm"
                    >
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-on-surface">
                          {acct.profile.name}
                        </span>
                        <span className="font-caption text-caption text-on-surface-variant">
                          {acct.email}
                        </span>
                      </div>
                      <span className="px-sm py-0.5 rounded-full bg-primary-container text-primary font-caption text-caption">
                        {acct.profile.role}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {modalMode === 'privacy' && (
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Attendance evidence, student onboarding records, and ECAP sync logs are
                restricted to authorized Vignan VIIT personnel and preserved in an
                immutable audit trail.
              </p>
            )}

            {modalMode === 'accessibility' && (
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Vignan SCAMS implements 44px minimum touch targets, semantic landmarks,
                high-contrast institutional color tokens, and keyboard focus rings.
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
