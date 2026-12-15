import React, { useEffect } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const EcapLoadingScreen: React.FC = () => {
  const { onboardingRegNumber, onboardingScope } = useAppState();
  const { navigate, goBack } = useRouter();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      navigate('ecap-record', { replace: true });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Checking ECAP"
        mode="onboarding"
        onBack={() => goBack('reg-entry')}
        backLabel="Back to Student lookup"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-2xl flex flex-col gap-lg">
        <Stepper currentStep={2} />

        {/* Lookup Loading Card */}
        <section
          aria-label="ECAP lookup in progress"
          className="flex-1 flex flex-col justify-center gap-lg py-md"
        >
          <article className="bg-surface border border-outline rounded-lg p-xl shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center text-center gap-lg">
            {/* Calm ECAP Connection Visual */}
            <div className="relative w-32 h-32 flex items-center justify-center">
              <div className="ecap-ring-pulse absolute inset-0 rounded-full bg-primary-container border border-soft-cyan" />
              <div className="w-20 h-20 rounded-full bg-surface border border-muted-blue flex items-center justify-center shadow-[0_2px_10px_rgba(18,48,71,0.06)] relative z-10">
                <Icon name="verified_user" className="text-[36px] text-primary" />
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <h1 className="font-headline text-headline-lg text-on-surface text-balance">
                Checking student information
              </h1>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                We&apos;re securely checking the registration number with ECAP.
              </p>
            </div>

            {/* Indeterminate Progress Bar */}
            <div
              className="w-full flex flex-col gap-sm"
              role="progressbar"
              aria-label="Checking registration number with ECAP"
              aria-valuetext="Checking with ECAP"
            >
              <div className="w-full h-2 bg-primary-container rounded-full overflow-hidden">
                <div className="ecap-bar-slide w-1/3 h-full bg-primary rounded-full" />
              </div>
              <span className="font-caption text-caption text-on-surface-variant">
                Connecting to authoritative ECAP directory…
              </span>
            </div>

            {/* Lookup Context Pill */}
            <div className="w-full bg-surface-variant border border-outline rounded-md p-md flex flex-col gap-xs text-left">
              <div className="flex items-center justify-between gap-sm">
                <span className="font-caption text-caption text-on-surface-variant">
                  Registration number
                </span>
                <span className="font-label text-label-md text-on-surface tabular-nums">
                  {onboardingRegNumber}
                </span>
              </div>
              <div className="flex items-center justify-between gap-sm">
                <span className="font-caption text-caption text-on-surface-variant">
                  Academic scope
                </span>
                <span className="font-caption text-caption text-on-surface tabular-nums">
                  {onboardingScope.department} · {onboardingScope.batch.replace('-', '–')} ·{' '}
                  {onboardingScope.section || 'CSE-A'}
                </span>
              </div>
            </div>
          </article>

          <button
            type="button"
            onClick={() => goBack('reg-entry')}
            className="w-full min-h-[48px] px-xl py-md bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:bg-soft-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <Icon name="close" className="text-[20px]" />
            <span>Cancel lookup</span>
          </button>
        </section>
      </main>
    </div>
  );
};
