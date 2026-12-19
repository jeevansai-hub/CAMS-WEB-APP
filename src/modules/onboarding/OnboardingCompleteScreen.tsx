import React from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const OnboardingCompleteScreen: React.FC = () => {
  const { selectedEcapStudent } = useAppState();
  const { navigate, switchTab } = useRouter();

  const student = selectedEcapStudent;
  if (!student) return null;

  const extraction = student.faceExtraction;

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Onboarding complete"
        mode="onboarding"
        onBack={() => switchTab('students')}
        backLabel="Back to Students"
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <Stepper currentStep={4} />

        <article className="bg-surface border border-outline rounded-lg p-xl shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center text-center gap-md">
          <span className="w-16 h-16 rounded-full bg-success-container text-success inline-flex items-center justify-center">
            <Icon name="check_circle" className="text-[36px]" />
          </span>

          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Student onboarded
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              {student.name} ({student.regNumber}) verified with{' '}
              {extraction?.frames.length ?? 5} PNG face poses saved.
            </p>
          </div>

          <Badge variant="success" icon="verified_user">
            ECAP &amp; {extraction?.frames.length ?? 5}-PNG Face Ready
          </Badge>

          {extraction && (
            <div className="w-full grid grid-cols-3 gap-sm pt-sm border-t border-outline">
              {extraction.frames.map((frame) => (
                <div key={frame.angle} className="flex flex-col gap-xs">
                  <img
                    src={frame.storageUrl ?? frame.dataUrl}
                    alt={frame.label}
                    className="w-full aspect-square object-cover rounded-md border border-outline"
                  />
                  <span className="font-caption text-[11px] text-on-surface-variant truncate">
                    {frame.fileName}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>

        <div className="flex flex-col gap-sm">
          <button
            type="button"
            onClick={() => navigate('student-detail')}
            className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95"
          >
            <Icon name="folder_open" className="text-[20px]" />
            <span>View extracted face details &amp; PNGs</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('reg-entry')}
            className="w-full min-h-[48px] px-xl bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:bg-soft-cyan"
          >
            <Icon name="person_add" className="text-[18px]" />
            <span>Onboard another student</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('students')}
            className="w-full min-h-[44px] px-xl bg-surface border border-outline text-on-surface rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm"
          >
            <span>Return to students directory</span>
          </button>
        </div>
      </main>
    </div>
  );
};
