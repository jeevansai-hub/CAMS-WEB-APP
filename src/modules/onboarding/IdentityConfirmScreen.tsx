import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const IdentityConfirmScreen: React.FC = () => {
  const { selectedEcapStudent } = useAppState();
  const { navigate, goBack } = useRouter();
  const [confirmed, setConfirmed] = useState(false);

  const student = selectedEcapStudent;
  if (!student) return null;

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Confirm identity"
        mode="onboarding"
        onBack={() => goBack('ecap-record')}
        backLabel="Back to ECAP record"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-2xl flex flex-col gap-lg">
        <Stepper currentStep={2} />

        {/* Heading */}
        <section aria-label="Confirmation heading" className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Confirm student identity
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Review the details below before starting face onboarding.
          </p>
        </section>

        {/* Student Confirmation Card */}
        <section aria-label="Student confirmation card">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <header className="flex items-start justify-between gap-sm pb-md border-b border-outline">
              <div className="flex flex-col gap-xs min-w-0">
                <h2 className="font-title text-title-lg text-on-surface">{student.name}</h2>
                <span className="font-label text-label-md text-primary tabular-nums">
                  {student.regNumber}
                </span>
              </div>
              <Badge variant="success" icon="verified_user">
                ECAP verified
              </Badge>
            </header>

            <dl className="flex flex-col gap-md">
              <div className="flex items-center justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant">Program</dt>
                <dd className="font-label text-label-md text-on-surface text-right">
                  {student.program}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant">
                  Year / semester
                </dt>
                <dd className="font-label text-label-md text-on-surface text-right tabular-nums">
                  {student.yearSemester}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant">Section</dt>
                <dd className="font-label text-label-md text-on-surface text-right">
                  {student.section}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant">
                  Enrollment status
                </dt>
                <dd className="font-label text-label-md text-success text-right">
                  {student.enrollmentStatus}
                </dd>
              </div>
            </dl>
          </article>
        </section>

        {/* Required Confirmation Checkbox */}
        <section aria-label="Identity confirmation checkbox">
          <label
            htmlFor="confirm-identity"
            className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center gap-md cursor-pointer min-h-[44px] focus-within:ring-2 focus-within:ring-primary-blue"
          >
            <span className="min-w-[44px] min-h-[44px] -m-2 inline-flex items-center justify-center shrink-0">
              <input
                id="confirm-identity"
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="w-5 h-5 border-muted-blue text-primary focus:ring-primary-blue focus:ring-offset-0"
              />
            </span>
            <span className="font-body text-body-md text-on-surface text-pretty">
              I confirm that this is the correct student record.
            </span>
          </label>
        </section>

        {/* Primary & Secondary Actions */}
        <section
          aria-label="Confirmation actions"
          className="flex flex-col items-center gap-sm pt-xs"
        >
          <button
            type="button"
            disabled={!confirmed}
            onClick={() => navigate('onboarding-consent')}
            className={`w-full min-h-[52px] px-xl py-md rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change ${
              confirmed
                ? 'bg-primary text-on-primary hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 cursor-pointer'
                : 'bg-muted-blue text-on-surface opacity-60 cursor-not-allowed'
            }`}
          >
            <span>Continue to consent</span>
            <Icon name="arrow_forward" className="text-[20px]" />
          </button>

          <button
            type="button"
            onClick={() => navigate('reg-entry')}
            className="min-h-[44px] px-lg py-sm bg-transparent text-primary rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
          >
            <span>Use another registration number</span>
          </button>
        </section>
      </main>
    </div>
  );
};
