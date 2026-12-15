import React, { useEffect, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

export const FaceScanScreen: React.FC = () => {
  const { selectedEcapStudent, completeStudentOnboarding } = useAppState();
  const { navigate, goBack } = useRouter();
  const [scanProgress, setScanProgress] = useState(0);
  const [scanning, setScanning] = useState(true);

  const student = selectedEcapStudent;

  useEffect(() => {
    if (!scanning) return;
    const timer = window.setInterval(() => {
      setScanProgress((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, prev + 20);
      });
    }, 550);
    return () => window.clearInterval(timer);
  }, [scanning]);

  useEffect(() => {
    if (scanProgress >= 100 && student) {
      const done = window.setTimeout(() => {
        completeStudentOnboarding(student.regNumber);
        navigate('onboarding-complete', { replace: true });
      }, 400);
      return () => window.clearTimeout(done);
    }
  }, [scanProgress, student, completeStudentOnboarding, navigate]);

  if (!student) return null;

  const promptText =
    scanProgress < 35
      ? 'Look straight at the camera'
      : scanProgress < 70
      ? 'Turn head slightly left'
      : 'Hold steady · Verifying liveness';

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Guided face scan"
        mode="onboarding"
        onBack={() => goBack('onboarding-consent')}
        backLabel="Back to Consent"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-2xl flex flex-col gap-lg">
        <Stepper currentStep={4} />

        <section className="flex items-center justify-between gap-sm">
          <div className="flex flex-col">
            <h1 className="font-title text-title-lg text-on-surface">{student.name}</h1>
            <span className="font-label text-label-sm text-primary tabular-nums">
              {student.regNumber} · {student.section}
            </span>
          </div>
          <Badge variant="status" icon="videocam">
            Live scan
          </Badge>
        </section>

        <article className="bg-surface border border-outline rounded-lg p-xl shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center text-center gap-lg">
          {/* Guided Face Frame */}
          <div className="relative w-48 h-56 rounded-[96px] bg-primary-container border-2 border-dashed border-primary-blue flex flex-col items-center justify-center gap-sm">
            <Icon name="face" className="text-[64px] text-primary" />
            <span className="font-caption text-caption text-on-primary-container px-md">
              {promptText}
            </span>
          </div>

          <div className="w-full flex flex-col gap-xs">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-on-surface-variant">
                Capture quality
              </span>
              <span className="font-label text-label-md text-primary tabular-nums">
                {scanProgress}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-surface-variant border border-outline rounded-full overflow-hidden">
              <div
                className="h-full bg-primary-blue rounded-full transition-all duration-300"
                style={{ width: `${scanProgress}%` }}
              />
            </div>
          </div>
        </article>

        <button
          type="button"
          onClick={() => {
            setScanning(false);
            goBack('onboarding-consent');
          }}
          className="w-full min-h-[48px] px-xl bg-surface border border-outline text-on-surface rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs"
        >
          <Icon name="close" className="text-[18px]" />
          <span>Cancel scan</span>
        </button>
      </main>
    </div>
  );
};
