import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const EcapRecordScreen: React.FC = () => {
  const { selectedEcapStudent } = useAppState();
  const { navigate, goBack } = useRouter();
  const [consentGiven, setConsentGiven] = useState(true);

  const student = selectedEcapStudent;
  if (!student) return null;

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="ECAP student record"
        mode="onboarding"
        onBack={() => goBack('reg-entry')}
        backLabel="Back to Student lookup"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <Stepper currentStep={2} />

        {/* Heading & Retrieved from ECAP Badge */}
        <section aria-label="Record status" className="flex flex-col items-start gap-sm">
          <Badge variant="success" icon="verified_user">
            Retrieved from ECAP
          </Badge>
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Student record found
          </h1>
        </section>

        {/* Read-Only ECAP Student Record Card */}
        <section aria-label="ECAP student details">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <header className="flex items-start justify-between gap-sm pb-md border-b border-outline">
              <div className="flex flex-col gap-xs min-w-0">
                <h2 className="font-title text-title-lg text-on-surface">{student.name}</h2>
                <span className="font-mono text-label-md text-primary tabular-nums">
                  {student.regNumber}
                </span>
              </div>
              <Badge variant="success" icon="check_circle">
                {student.enrollmentStatus}
              </Badge>
            </header>

            <dl className="flex flex-col gap-md">
              <div className="flex items-start justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant shrink-0">
                  Program
                </dt>
                <dd className="font-label text-label-md text-on-surface text-right">
                  {student.program}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant shrink-0">
                  Academic year / batch
                </dt>
                <dd className="font-label text-label-md text-on-surface text-right tabular-nums">
                  {student.batch}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant shrink-0">
                  Year / semester
                </dt>
                <dd className="font-label text-label-md text-on-surface text-right tabular-nums">
                  {student.yearSemester}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant shrink-0">
                  Section
                </dt>
                <dd className="font-label text-label-md text-on-surface text-right">
                  {student.section}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant shrink-0">
                  Enrollment status
                </dt>
                <dd className="font-label text-label-md text-success text-right">
                  {student.enrollmentStatus}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-md">
                <dt className="font-label text-label-sm text-on-surface-variant shrink-0">
                  Verification timestamp
                </dt>
                <dd className="font-mono text-caption text-on-surface text-right tabular-nums">
                  {student.verifiedAt}
                </dd>
              </div>
            </dl>

            <footer className="pt-md border-t border-outline flex items-center justify-between gap-sm">
              <span className="inline-flex items-center gap-xs text-on-surface-variant">
                <Icon name="lock" className="text-[16px]" />
                <span className="font-caption text-caption">Source: ECAP (Read-only)</span>
              </span>
              <span className="font-caption text-caption text-on-surface-variant">
                No manual edits
              </span>
            </footer>
          </article>
        </section>

        {/* Inline Consent Confirmation */}
        <label
          htmlFor="ecap-consent"
          className="bg-surface border border-outline rounded-lg px-lg py-md flex items-center gap-md cursor-pointer min-h-[48px]"
        >
          <input
            id="ecap-consent"
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="w-5 h-5 rounded-sm border-muted-blue text-primary focus:ring-primary-blue shrink-0"
          />
          <span className="font-body text-body-sm text-on-surface">
            Identity verified &amp; student consents to face scan.
          </span>
        </label>

        {/* Retake / Version Notice if Already Enrolled */}
        {student.faceOnboarded && (
          <div className="bg-primary-container border border-outline rounded-lg px-lg py-md flex items-start gap-sm">
            <Icon name="history" className="text-[20px] text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-label-md text-on-primary-container">
                Existing enrollment detected (v{student.faceExtraction?.version ?? 1})
              </span>
              <span className="font-caption text-caption text-on-surface-variant">
                Retaking or modifying will preserve v{student.faceExtraction?.version ?? 1} and store v{(student.faceExtraction?.version ?? 1) + 1} in a separate R2 version folder.
              </span>
            </div>
          </div>
        )}

        {/* Direct Action to Camera Scan */}
        <section aria-label="Student record actions" className="flex flex-col gap-sm">
          <button
            type="button"
            disabled={!consentGiven}
            onClick={() => navigate('onboarding-scan')}
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="photo_camera" className="text-[20px]" />
            <span>
              {student.faceOnboarded
                ? `Retake / Modify face scan (v${(student.faceExtraction?.version ?? 1) + 1})`
                : 'This is the correct student · Open camera'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('reg-entry')}
            className="w-full min-h-[48px] px-xl py-md bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:bg-soft-cyan focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2"
          >
            <Icon name="search" className="text-[20px]" />
            <span>Use another registration number</span>
          </button>
        </section>
      </main>
    </div>
  );
};
