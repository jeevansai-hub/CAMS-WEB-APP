import React, { useEffect, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface ProcessingScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

const STAGES = [
  'Preparing session',
  'Collecting evidence',
  'Processing attendance',
  'Checking uncertain records',
  'Preparing review',
];

export const ProcessingScreen: React.FC<ProcessingScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const {
    faculty,
    activeSession,
    unreadCount,
    completeSessionProcessing,
    cancelSessionProcessing,
  } = useAppState();
  const { navigate, goBack, switchTab, activeTab } = useRouter();

  const [progress, setProgress] = useState(66);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) return 100;
        return Math.min(100, prev + 8);
      });
    }, 550);

    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (progress >= 100) {
      const doneTimer = window.setTimeout(() => {
        completeSessionProcessing(activeSession.id);
        navigate('attendance-review', { replace: true });
      }, 450);
      return () => window.clearTimeout(doneTimer);
    }
  }, [progress, activeSession.id, completeSessionProcessing, navigate]);

  const total = activeSession.enrolledCount;
  const processed = Math.round((progress / 100) * total);
  const remaining = Math.max(0, total - processed);
  const activeStageIndex =
    progress < 30 ? 1 : progress < 72 ? 2 : progress < 92 ? 3 : 4;

  const handleCancel = () => {
    cancelSessionProcessing(activeSession.id);
    goBack('start-session');
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Processing"
        mode="child"
        onBack={handleCancel}
        backLabel="Back to Start Attendance"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-20 pb-24 flex flex-col gap-lg">
        {/* Class Context Header */}
        <section aria-label="Session context" className="flex items-start justify-between gap-sm pt-xs">
          <div className="flex flex-col gap-xs min-w-0">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Processing attendance
            </h1>
            <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
              {activeSession.courseName} · {activeSession.courseCode} · {activeSession.section} ·{' '}
              {activeSession.room}
            </p>
          </div>

          <Badge variant="status" icon="sync">
            Processing
          </Badge>
        </section>

        {/* Processing Visual & Progress Card */}
        <section aria-label="Processing progress">
          <article className="bg-surface border border-outline rounded-lg p-xl shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center gap-lg text-center">
            <div className="w-24 h-24 rounded-full bg-primary-container border border-soft-cyan flex items-center justify-center">
              <div className="w-16 h-16 rounded-full bg-surface border border-outline flex items-center justify-center">
                <Icon name="center_focus_strong" className="text-[32px] text-primary" />
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <h2 className="font-title text-title-lg text-on-surface">
                Processing attendance
              </h2>
              <p className="font-body text-body-md text-on-surface-variant text-pretty">
                Matching captured classroom frames against enrolled {activeSession.section} students.
              </p>
            </div>

            {/* Progress Bar */}
            <div className="w-full flex flex-col gap-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Current progress
                </span>
                <span className="font-label text-label-md text-primary tabular-nums">
                  {progress}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Attendance processing progress"
                className="w-full h-2.5 bg-surface-variant border border-outline rounded-full overflow-hidden"
              >
                <div
                  className="h-full bg-primary-blue rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Processed & Remaining Counts */}
            <div className="w-full grid grid-cols-3 gap-sm pt-sm border-t border-outline">
              <div className="flex flex-col gap-xs">
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {processed}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Processed
                </span>
              </div>
              <div className="flex flex-col gap-xs border-x border-outline">
                <span className="font-headline text-headline-lg text-primary tabular-nums">
                  {remaining}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Remaining
                </span>
              </div>
              <div className="flex flex-col gap-xs">
                <span className="font-headline text-headline-lg text-on-surface-variant tabular-nums">
                  {total}
                </span>
                <span className="font-caption text-caption text-on-surface-variant">
                  Total enrolled
                </span>
              </div>
            </div>
          </article>
        </section>

        {/* Processing Stages */}
        <section aria-label="Processing stages" className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">Stage checklist</h2>

          <div className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            {STAGES.map((stage, idx) => {
              const isDone = idx < activeStageIndex;
              const isCurrent = idx === activeStageIndex;
              return (
                <div
                  key={stage}
                  className={`flex items-center gap-md ${
                    isCurrent
                      ? 'bg-primary-container rounded-md px-sm py-xs -mx-sm'
                      : ''
                  }`}
                >
                  <Icon
                    name={
                      isDone
                        ? 'check_circle'
                        : isCurrent
                        ? 'pending'
                        : 'radio_button_unchecked'
                    }
                    className={`text-[20px] shrink-0 ${
                      isDone
                        ? 'text-success'
                        : isCurrent
                        ? 'text-primary'
                        : 'text-on-surface-variant'
                    }`}
                  />
                  <span
                    className={`font-label text-label-md ${
                      isCurrent
                        ? 'text-on-primary-container'
                        : isDone
                        ? 'text-on-surface'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {stage}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Live Device & Evidence Status */}
        <section aria-label="Capture status" className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">System status</h2>

          <div className="bg-surface border border-outline rounded-lg divide-y divide-outline shadow-[0_2px_10px_rgba(18,48,71,0.06)]">
            <div className="px-lg py-md flex items-center justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <Icon name="photo_camera" className="text-[20px] text-primary-blue" />
                <span className="font-label text-label-md text-on-surface">
                  Camera status
                </span>
              </div>
              <span className="font-label text-label-sm text-success">
                Active · Capturing
              </span>
            </div>

            <div className="px-lg py-md flex items-center justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <Icon name="wifi" className="text-[20px] text-primary-blue" />
                <span className="font-label text-label-md text-on-surface">
                  Network status
                </span>
              </div>
              <span className="font-label text-label-sm text-success">Online · Syncing</span>
            </div>

            <div className="px-lg py-md flex items-center justify-between gap-sm">
              <div className="flex items-center gap-sm">
                <Icon name="high_quality" className="text-[20px] text-primary-blue" />
                <span className="font-label text-label-md text-on-surface">
                  Evidence quality
                </span>
              </div>
              <span className="font-label text-label-sm text-success">
                Good · Clear lighting
              </span>
            </div>
          </div>
        </section>

        {/* Safe Cancel Action */}
        <section aria-label="Cancel processing" className="pt-xs">
          <button
            type="button"
            onClick={handleCancel}
            className="w-full min-h-[48px] px-xl py-md bg-error-container text-on-surface border border-outline rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-error"
          >
            <Icon name="stop_circle" className="text-[20px] text-error" />
            <span>Stop and cancel session</span>
          </button>
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
