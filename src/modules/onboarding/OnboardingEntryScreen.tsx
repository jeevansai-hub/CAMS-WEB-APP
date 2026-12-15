import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Icon } from '@/design-system/Icon';
import { useRouter } from '@/app/router';

export const OnboardingEntryScreen: React.FC = () => {
  const { navigate, goBack } = useRouter();
  const [policyOpen, setPolicyOpen] = useState(false);

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Student onboarding"
        mode="onboarding"
        onBack={() => goBack('students-directory')}
        backLabel="Back to Students"
        onOpenHelp={() => setPolicyOpen(true)}
      />

      <main className="flex-1 px-page-margin pt-lg pb-2xl flex flex-col gap-lg">
        <Stepper currentStep={1} />

        {/* Abstract Registration Card, Shield & Camera Illustration */}
        <section
          aria-label="Onboarding overview illustration"
          className="bg-primary-container border border-outline rounded-lg p-lg flex items-center justify-center"
        >
          <svg
            width="260"
            height="128"
            viewBox="0 0 260 128"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            role="img"
            aria-label="Abstract student registration card with ECAP verification shield and guided camera frame"
          >
            <rect x="24" y="20" width="144" height="88" rx="12" fill="#FFFFFF" stroke="#A3C1DA" strokeWidth="1.5" />
            <rect x="38" y="36" width="36" height="36" rx="8" fill="#E6F7FF" stroke="#B0E0E6" strokeWidth="1.5" />
            <circle cx="56" cy="50" r="6" fill="#007BFF" fillOpacity="0.25" stroke="#007BFF" strokeWidth="1.5" />
            <path d="M46 66C46 61.5817 49.5817 58 54 58H58C62.4183 58 66 61.5817 66 66" stroke="#007BFF" strokeWidth="1.5" strokeLinecap="round" />
            <rect x="86" y="38" width="66" height="8" rx="4" fill="#123047" fillOpacity="0.16" />
            <rect x="86" y="54" width="52" height="6" rx="3" fill="#526A7A" fillOpacity="0.22" />
            <rect x="86" y="66" width="40" height="6" rx="3" fill="#526A7A" fillOpacity="0.16" />
            <rect x="38" y="84" width="114" height="10" rx="5" fill="#E6F7FF" />
            <rect x="152" y="30" width="84" height="68" rx="12" fill="#FFFFFF" stroke="#007BFF" strokeWidth="1.5" />
            <path d="M168 46V42C168 40.8954 168.895 40 170 40H174" stroke="#007BFF" strokeWidth="2" strokeLinecap="round" />
            <path d="M220 46V42C220 40.8954 219.105 40 218 40H214" stroke="#007BFF" strokeWidth="2" strokeLinecap="round" />
            <path d="M168 82V86C168 87.1046 168.895 88 170 88H174" stroke="#007BFF" strokeWidth="2" strokeLinecap="round" />
            <path d="M220 82V86C220 87.1046 219.105 88 218 88H214" stroke="#007BFF" strokeWidth="2" strokeLinecap="round" />
            <circle cx="194" cy="64" r="14" fill="#E6F7FF" stroke="#005FCC" strokeWidth="1.5" />
            <circle cx="194" cy="64" r="5" fill="#005FCC" />
            <path d="M148 76L164 82V93C164 102.5 157.2 110.8 148 113C138.8 110.8 132 102.5 132 93V82L148 76Z" fill="#E8F6F0" stroke="#168759" strokeWidth="1.75" strokeLinejoin="round" />
            <path d="M142 94.5L146 98.5L154.5 90" stroke="#168759" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </section>

        {/* Heading & Supporting Copy */}
        <section aria-label="Introduction" className="flex flex-col gap-sm">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Register a student
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Use the student registration number to retrieve verified information from ECAP
            and complete secure face onboarding.
          </p>
        </section>

        {/* Three Benefit Cards */}
        <section aria-label="Onboarding highlights" className="flex flex-col gap-md">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex items-start gap-md">
            <span className="w-10 h-10 rounded-full bg-success-container text-success inline-flex items-center justify-center shrink-0">
              <Icon name="verified_user" className="text-[20px]" />
            </span>
            <div className="flex flex-col gap-xs min-w-0">
              <h2 className="font-label text-label-lg text-on-surface">ECAP verified</h2>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Student details come from the institution&apos;s authoritative system.
              </p>
            </div>
          </article>

          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex items-start gap-md">
            <span className="w-10 h-10 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
              <Icon name="badge" className="text-[20px]" />
            </span>
            <div className="flex flex-col gap-xs min-w-0">
              <h2 className="font-label text-label-lg text-on-surface">
                Minimal data entry
              </h2>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                You only enter the student registration number.
              </p>
            </div>
          </article>

          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex items-start gap-md">
            <span className="w-10 h-10 rounded-full bg-primary-container text-primary-blue inline-flex items-center justify-center shrink-0">
              <Icon name="photo_camera" className="text-[20px]" />
            </span>
            <div className="flex flex-col gap-xs min-w-0">
              <h2 className="font-label text-label-lg text-on-surface">Guided face scan</h2>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                A short live video helps verify the student&apos;s identity.
              </p>
            </div>
          </article>
        </section>

        {/* Expandable Onboarding Policy Notice */}
        {policyOpen && (
          <section
            aria-label="Onboarding policy summary"
            className="bg-primary-container border border-outline rounded-lg p-lg flex flex-col gap-xs"
          >
            <div className="flex items-center justify-between gap-sm">
              <h2 className="font-label text-label-md text-on-primary-container">
                Institutional onboarding policy
              </h2>
              <button
                type="button"
                onClick={() => setPolicyOpen(false)}
                aria-label="Close onboarding policy"
                className="min-h-[44px] min-w-[44px] -mr-2 inline-flex items-center justify-center rounded-full text-on-primary-container hover:bg-soft-cyan"
              >
                <Icon name="close" className="text-[18px]" />
              </button>
            </div>
            <p className="font-body text-body-md text-on-primary-container text-pretty">
              Student identity records are fetched read-only from ECAP. Face onboarding
              requires explicit consent and is used solely for classroom attendance
              verification within authorized academic scope.
            </p>
          </section>
        )}

        {/* Primary & Secondary Actions */}
        <section aria-label="Registration actions" className="flex flex-col items-center gap-sm pt-xs">
          <button
            type="button"
            onClick={() => navigate('academic-scope')}
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <span>Start registration</span>
            <Icon name="arrow_forward" className="text-[20px]" />
          </button>

          <button
            type="button"
            aria-expanded={policyOpen}
            onClick={() => setPolicyOpen((p) => !p)}
            className="min-h-[44px] px-lg py-sm bg-transparent text-primary rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
          >
            <Icon name="policy" className="text-[18px]" />
            <span>View onboarding policy</span>
          </button>
        </section>
      </main>
    </div>
  );
};
