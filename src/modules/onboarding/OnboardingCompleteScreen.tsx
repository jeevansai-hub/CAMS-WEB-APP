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

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Onboarding complete"
        mode="onboarding"
        onBack={() => switchTab('students')}
        backLabel="Back to Students"
      />

      <main className="flex-1 px-page-margin pt-lg pb-2xl flex flex-col gap-lg">
        <Stepper currentStep={5} />

        <article className="bg-surface border border-outline rounded-lg p-xl shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center text-center gap-lg">
          <span className="w-16 h-16 rounded-full bg-success-container text-success inline-flex items-center justify-center">
            <Icon name="check_circle" className="text-[36px]" />
          </span>

          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Student onboarded
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              {student.name} ({student.regNumber}) is now verified and active for classroom
              attendance.
            </p>
          </div>

          <Badge variant="success" icon="verified_user">
            ECAP &amp; Face Ready
          </Badge>
        </article>

        <div className="flex flex-col gap-sm">
          <button
            type="button"
            onClick={() => navigate('reg-entry')}
            className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95"
          >
            <Icon name="person_add" className="text-[20px]" />
            <span>Onboard another student</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('students')}
            className="w-full min-h-[48px] px-xl bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:bg-soft-cyan"
          >
            <span>Return to students directory</span>
          </button>
        </div>
      </main>
    </div>
  );
};
