import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const RegNumberEntryScreen: React.FC = () => {
  const { onboardingScope, onboardingRegNumber, lookupEcapStudent } = useAppState();
  const { navigate, goBack } = useRouter();

  const [regNumber, setRegNumber] = useState(onboardingRegNumber || '22L31A0514');
  const [errorMsg, setErrorMsg] = useState('');

  const validateRegNumber = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) return 'Enter the student registration number.';
    if (!/^[A-Za-z0-9]{8,14}$/.test(trimmed)) {
      return 'Check the registration number format and try again.';
    }
    return '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = regNumber.trim().toUpperCase();
    setRegNumber(normalized);
    const msg = validateRegNumber(normalized);
    if (msg) {
      setErrorMsg(msg);
      return;
    }
    setErrorMsg('');
    lookupEcapStudent(normalized);
    navigate('ecap-loading');
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Student lookup"
        mode="onboarding"
        onBack={() => goBack('academic-scope')}
        backLabel="Back to Academic Scope"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-2xl flex flex-col gap-lg">
        <Stepper currentStep={2} />

        {/* Preserved Academic Scope Context */}
        <section
          aria-label="Selected academic scope"
          className="bg-surface border border-outline rounded-lg px-lg py-md flex items-center justify-between gap-sm"
        >
          <div className="flex flex-col gap-xs min-w-0">
            <span className="font-caption text-caption text-on-surface-variant">
              Selected academic scope
            </span>
            <span className="font-label text-label-sm text-on-surface tabular-nums truncate">
              {onboardingScope.department} · {onboardingScope.batch.replace('-', '–')} ·{' '}
              {onboardingScope.section || 'All sections'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('academic-scope')}
            className="min-h-[44px] px-sm rounded-md font-label text-label-sm text-primary hover:bg-primary-container shrink-0"
          >
            Change
          </button>
        </section>

        {/* Heading */}
        <section aria-label="Registration lookup heading" className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Find the student
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            No other student details are required here.
          </p>
        </section>

        {/* Registration Number Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md"
        >
          <div className="flex flex-col gap-xs">
            <label htmlFor="reg-number" className="font-label text-label-md text-on-surface">
              Student registration number <span className="text-error">*</span>
            </label>
            <div className="relative flex items-center">
              <Icon
                name="badge"
                className="text-[20px] text-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                id="reg-number"
                type="text"
                value={regNumber}
                onChange={(e) => {
                  setRegNumber(e.target.value);
                  if (errorMsg && !validateRegNumber(e.target.value)) {
                    setErrorMsg('');
                  }
                }}
                onBlur={() => setRegNumber((v) => v.trim().toUpperCase())}
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter registration number"
                className="min-h-[48px] w-full pl-10 pr-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant tabular-nums focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              />
            </div>
            <p className="font-caption text-caption text-on-surface-variant">
              Student information will be retrieved from ECAP.
            </p>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="bg-error-container border border-outline rounded-md p-md flex items-start gap-sm"
            >
              <Icon name="error" className="text-[18px] text-error shrink-0 mt-0.5" />
              <p className="font-label text-label-sm text-on-surface">{errorMsg}</p>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <Icon name="search" className="text-[20px]" />
            <span>Fetch from ECAP</span>
          </button>
        </form>

        {/* ECAP Explanation Card */}
        <section
          aria-label="ECAP verification notice"
          className="bg-primary-container border border-outline rounded-lg p-lg flex items-start gap-md"
        >
          <span className="w-10 h-10 rounded-full bg-surface text-primary inline-flex items-center justify-center shrink-0">
            <Icon name="verified_user" className="text-[20px]" />
          </span>
          <div className="flex flex-col gap-xs min-w-0">
            <h2 className="font-label text-label-lg text-on-primary-container">
              Authoritative ECAP lookup
            </h2>
            <p className="font-body text-body-md text-on-primary-container text-pretty">
              Name, program, year, and section are fetched directly from ECAP as read-only
              fields to prevent manual entry errors.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
};
