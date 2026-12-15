import React from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface StartSessionScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const StartSessionScreen: React.FC<StartSessionScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, activeSession, permissions, unreadCount, startSessionProcessing } =
    useAppState();
  const { navigate, goBack, switchTab, activeTab } = useRouter();

  const handleStart = () => {
    startSessionProcessing(activeSession.id);
    navigate('attendance-processing');
  };

  const handleManualFallback = () => {
    navigate('attendance-review');
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Start attendance"
        mode="child"
        onBack={() => goBack('attendance-list')}
        backLabel="Back to Attendance"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        {/* Page Heading */}
        <section aria-label="Session confirmation heading" className="flex flex-col gap-xs pt-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Confirm class session
          </h1>
          <p className="font-body text-body-md text-on-surface-variant text-pretty">
            Verify the class details and device readiness before capturing attendance.
          </p>
        </section>

        {/* Class Context Card */}
        <section aria-label="Class details">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <header className="flex items-start justify-between gap-sm">
              <div className="flex flex-col gap-xs min-w-0">
                <h2 className="font-title text-title-lg text-on-surface">
                  {activeSession.courseName}
                </h2>
                <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {activeSession.courseCode} · Section {activeSession.section}
                </p>
              </div>
              <Badge variant="status">Not started</Badge>
            </header>

            <dl className="grid grid-cols-2 gap-md pt-md border-t border-outline">
              <div className="flex flex-col gap-xs">
                <dt className="font-caption text-caption text-on-surface-variant">Date</dt>
                <dd className="font-label text-label-md text-on-surface tabular-nums">
                  {activeSession.dateLabel}
                </dd>
              </div>
              <div className="flex flex-col gap-xs">
                <dt className="font-caption text-caption text-on-surface-variant">Time slot</dt>
                <dd className="font-label text-label-md text-on-surface tabular-nums">
                  {activeSession.timeSlot}
                </dd>
              </div>
              <div className="flex flex-col gap-xs">
                <dt className="font-caption text-caption text-on-surface-variant">Room</dt>
                <dd className="font-label text-label-md text-on-surface tabular-nums">
                  {activeSession.room}
                </dd>
              </div>
              <div className="flex flex-col gap-xs">
                <dt className="font-caption text-caption text-on-surface-variant">
                  Enrolled students
                </dt>
                <dd className="font-label text-label-md text-on-surface tabular-nums">
                  {activeSession.enrolledCount} students
                </dd>
              </div>
            </dl>
          </article>
        </section>

        {/* System Readiness Checks */}
        <section aria-label="System readiness" className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">Session readiness</h2>

          <div className="bg-surface border border-outline rounded-lg divide-y divide-outline shadow-[0_2px_10px_rgba(18,48,71,0.06)]">
            <div className="p-lg flex items-center justify-between gap-md">
              <div className="flex items-center gap-md min-w-0">
                <span className="w-10 h-10 rounded-full bg-success-container text-success inline-flex items-center justify-center shrink-0">
                  <Icon name="event_available" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">Timetable</span>
                  <span className="font-caption text-caption text-on-surface-variant">
                    Matched to assigned faculty schedule
                  </span>
                </div>
              </div>
              <Badge variant="success" icon="check_circle">
                Verified
              </Badge>
            </div>

            <div className="p-lg flex items-center justify-between gap-md">
              <div className="flex items-center gap-md min-w-0">
                <span className="w-10 h-10 rounded-full bg-success-container text-success inline-flex items-center justify-center shrink-0">
                  <Icon name="photo_camera" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">Camera access</span>
                  <span className="font-caption text-caption text-on-surface-variant">
                    Permission granted · Rear lens ready
                  </span>
                </div>
              </div>
              <Badge variant="success" icon="check_circle">
                Ready
              </Badge>
            </div>

            <div className="p-lg flex items-center justify-between gap-md">
              <div className="flex items-center gap-md min-w-0">
                <span className="w-10 h-10 rounded-full bg-primary-container text-primary-blue inline-flex items-center justify-center shrink-0">
                  <Icon name="wifi" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-md text-on-surface">
                    Network &amp; offline
                  </span>
                  <span className="font-caption text-caption text-on-surface-variant">
                    Connected · Local queue enabled
                  </span>
                </div>
              </div>
              <Badge variant="status" icon="cloud_done">
                Online
              </Badge>
            </div>
          </div>
        </section>

        {/* Scope Notice */}
        <section
          aria-label="Scope notice"
          className="bg-primary-container border border-outline rounded-lg p-md flex items-start gap-sm"
        >
          <Icon name="info" className="text-[20px] text-primary shrink-0 mt-0.5" />
          <p className="font-label text-label-sm text-on-primary-container text-pretty">
            Only students officially enrolled in {activeSession.courseCode} · Section{' '}
            {activeSession.section} are included in this session.
          </p>
        </section>

        {/* Actions */}
        <section aria-label="Session actions" className="flex flex-col gap-sm pt-xs">
          {!permissions.canStartSession && (
            <div
              role="status"
              className="bg-warning-container border border-outline rounded-md p-md flex items-start gap-sm"
            >
              <Icon name="lock" className="text-[18px] text-warning shrink-0 mt-0.5" />
              <p className="font-label text-label-sm text-on-surface">
                Read-only role ({faculty.role}): session capture requires Faculty or HOD authorization.
              </p>
            </div>
          )}
          <button
            type="button"
            disabled={!permissions.canStartSession}
            onClick={handleStart}
            className="w-full min-h-[52px] px-xl py-md bg-primary text-on-primary rounded-lg inline-flex items-center justify-center gap-sm font-label text-label-lg transition-colors duration-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Icon name="play_circle" className="text-[20px]" />
            <span>Start session</span>
          </button>

          <button
            type="button"
            onClick={handleManualFallback}
            className="w-full min-h-[48px] px-xl py-md bg-surface text-on-surface border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
          >
            <Icon name="edit_note" className="text-[18px] text-primary" />
            <span>Use approved manual fallback</span>
          </button>

          <button
            type="button"
            onClick={() => goBack('attendance-list')}
            className="w-full min-h-[44px] px-lg py-sm bg-transparent text-primary rounded-lg font-label text-label-md inline-flex items-center justify-center hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
          >
            <span>Cancel</span>
          </button>
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
