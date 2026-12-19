import React, { useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const ConsentScreen: React.FC = () => {
  const { selectedEcapStudent } = useAppState();
  const { navigate, goBack } = useRouter();
  const [consentChecked, setConsentChecked] = useState(false);

  const student = selectedEcapStudent;
  if (!student) return null;

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Consent & readiness"
        mode="onboarding"
        onBack={() => goBack('identity-confirm')}
        backLabel="Back to Identity Confirmation"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <Stepper currentStep={3} />

        <section className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg text-on-surface text-balance">
            Student consent &amp; readiness
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Confirm institutional consent before capturing face enrollment frames for{' '}
            <span className="font-label text-on-surface">{student.name}</span>.
          </p>
        </section>

        <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
          <div className="flex items-start gap-md">
            <span className="w-10 h-10 rounded-full bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
              <Icon name="privacy_tip" className="text-[20px]" />
            </span>
            <div className="flex flex-col gap-xs">
              <h2 className="font-label text-label-lg text-on-surface">
                Purpose &amp; data scope
              </h2>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Captured facial embeddings are encrypted and used exclusively for classroom
                attendance verification within Vignan&apos;s VIIT academic sessions.
              </p>
            </div>
          </div>

          <div className="bg-surface-variant border border-outline rounded-md p-md flex flex-col gap-xs">
            <span className="font-label text-label-sm text-on-surface">
              Readiness checklist
            </span>
            <ul className="flex flex-col gap-xs font-caption text-caption text-on-surface-variant">
              <li className="flex items-center gap-xs">
                <Icon name="check_circle" className="text-[15px] text-success" />
                Good ambient classroom lighting
              </li>
              <li className="flex items-center gap-xs">
                <Icon name="check_circle" className="text-[15px] text-success" />
                Remove mask or dark eyewear during scan
              </li>
              <li className="flex items-center gap-xs">
                <Icon name="check_circle" className="text-[15px] text-success" />
                Student physically present with faculty
              </li>
            </ul>
          </div>
        </article>

        <label
          htmlFor="consent-checkbox"
          className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-start gap-md cursor-pointer min-h-[44px]"
        >
          <span className="min-w-[44px] min-h-[44px] -m-2 inline-flex items-center justify-center shrink-0">
            <input
              id="consent-checkbox"
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="w-5 h-5 border-muted-blue text-primary focus:ring-primary-blue"
            />
          </span>
          <span className="font-body text-body-md text-on-surface text-pretty">
            The student has acknowledged and consented to face onboarding for academic
            attendance.
          </span>
        </label>

        <button
          type="button"
          disabled={!consentChecked}
          onClick={() => navigate('onboarding-scan')}
          className={`w-full min-h-[52px] px-xl py-md rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm transition-colors ${
            consentChecked
              ? 'bg-primary text-on-primary hover:opacity-95'
              : 'bg-muted-blue text-on-surface opacity-60 cursor-not-allowed'
          }`}
        >
          <Icon
            name={selectedEcapStudent?.faceOnboarded ? 'refresh' : 'photo_camera'}
            className="text-[20px]"
          />
          <span>
            {selectedEcapStudent?.faceOnboarded
              ? 'Retake guided face scan'
              : 'Begin guided face scan'}
          </span>
        </button>
      </main>
    </div>
  );
};
