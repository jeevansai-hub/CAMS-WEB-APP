import React from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface FacultyHomeScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const FacultyHomeScreen: React.FC<FacultyHomeScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, sessions, ecapDirectory, unreadCount, selectSession } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();

  const todaySessions = sessions.filter((s) => !s.isHistory);
  const completedCount = todaySessions.filter((s) => s.status === 'approved').length;
  const needsReviewCount = todaySessions.filter((s) => s.status === 'needs_review').length;
  const nextSession =
    todaySessions.find((s) => s.status === 'not_started') ?? todaySessions[0];
  const pendingOnboardingCount = ecapDirectory.filter((st) => !st.faceOnboarded).length;
  const recentSessions = sessions.filter((s) => s.status === 'approved').slice(0, 2);

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Home"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-section">
        {/* Greeting & Context */}
        <section aria-label="Daily greeting" className="flex flex-col gap-sm pt-xs">
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg text-on-surface text-balance">
              Good morning, Professor
            </h1>
            <p className="font-body text-body-md text-on-surface-variant text-pretty">
              Here is your attendance overview for today.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-sm pt-xs">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-on-surface">
                {faculty.name} · {faculty.department}
              </span>
              <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                Mon, 14 Dec 2026
              </span>
            </div>
            <Badge variant="success" icon="cloud_done">
              Synced
            </Badge>
          </div>
        </section>

        {/* Today's Summary Cards (2x2 Grid) */}
        <section aria-label="Today's summary" className="flex flex-col gap-md">
          <h2 className="font-title text-title-lg text-on-surface">Today&apos;s summary</h2>

          <div className="grid grid-cols-2 gap-md items-stretch">
            <button
              type="button"
              onClick={() => navigate('attendance-list')}
              className="text-left h-full bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col justify-between gap-sm hover:bg-primary-container/40 transition-colors"
            >
              <div className="w-full flex items-center justify-between gap-xs">
                <h3 className="font-label text-label-sm text-on-surface-variant">
                  Today&apos;s classes
                </h3>
                <Icon name="calendar_today" className="text-[20px] text-primary-blue shrink-0" />
              </div>
              <div className="flex flex-col gap-xs">
                <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {todaySessions.length + 1}
                </p>
                <p className="font-caption text-caption text-on-surface-variant">
                  Assigned schedule
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('attendance-list')}
              className="text-left h-full bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col justify-between gap-sm hover:bg-primary-container/40 transition-colors"
            >
              <div className="w-full flex items-center justify-between gap-xs">
                <h3 className="font-label text-label-sm text-on-surface-variant">
                  Completed sessions
                </h3>
                <Icon name="check_circle" className="text-[20px] text-success shrink-0" />
              </div>
              <div className="flex flex-col gap-xs">
                <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {completedCount + 1}
                </p>
                <p className="font-caption text-caption text-on-surface-variant">
                  Approved &amp; synced
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                const reviewSession = todaySessions.find((s) => s.status === 'needs_review');
                if (reviewSession) {
                  selectSession(reviewSession.id);
                  navigate('attendance-review');
                } else {
                  navigate('attendance-list');
                }
              }}
              className="text-left h-full bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col justify-between gap-sm hover:bg-primary-container/40 transition-colors"
            >
              <div className="w-full flex items-center justify-between gap-xs">
                <h3 className="font-label text-label-sm text-on-surface-variant">
                  Needs review
                </h3>
                <Icon name="schedule" className="text-[20px] text-warning shrink-0" />
              </div>
              <div className="flex flex-col gap-xs">
                <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {needsReviewCount}
                </p>
                <p className="font-caption text-caption text-on-surface-variant">
                  Waiting approval
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => switchTab('students')}
              className="text-left h-full bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col justify-between gap-sm hover:bg-primary-container/40 transition-colors"
            >
              <div className="w-full flex items-center justify-between gap-xs">
                <h3 className="font-label text-label-sm text-on-surface-variant">
                  Assigned students
                </h3>
                <Icon name="group" className="text-[20px] text-primary-blue shrink-0" />
              </div>
              <div className="flex flex-col gap-xs">
                <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                  186
                </p>
                <p className="font-caption text-caption text-on-surface-variant">
                  Across 3 sections
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Next Class Card + Primary Start Attendance CTA */}
        <section aria-label="Next scheduled class" className="flex flex-col gap-md">
          <h2 className="font-title text-title-lg text-on-surface">Next class</h2>

          <article className="w-full bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md">
            <header className="flex items-start justify-between gap-md">
              <div className="flex flex-col gap-xs">
                <h3 className="font-title text-title-lg text-on-surface">
                  {nextSession.courseName}
                </h3>
                <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                  {nextSession.courseCode} · {nextSession.section} · {nextSession.room}
                </p>
              </div>
              <Badge
                variant={
                  nextSession.status === 'approved'
                    ? 'success'
                    : nextSession.status === 'needs_review'
                    ? 'warning'
                    : 'status'
                }
              >
                {nextSession.status === 'approved'
                  ? 'Approved'
                  : nextSession.status === 'needs_review'
                  ? 'Needs review'
                  : 'Not started'}
              </Badge>
            </header>

            <div className="flex items-center justify-between gap-sm pt-md border-t border-outline">
              <div className="flex items-center gap-xs text-on-surface-variant">
                <Icon name="schedule" className="text-[18px] text-primary-blue shrink-0" />
                <span className="font-label text-label-sm text-on-surface tabular-nums">
                  {nextSession.timeSlot}
                </span>
              </div>
              <div className="flex items-center gap-xs text-on-surface-variant shrink-0">
                <Icon name="groups" className="text-[18px] text-primary-blue shrink-0" />
                <span className="font-label text-label-sm text-on-surface tabular-nums">
                  {nextSession.enrolledCount} students
                </span>
              </div>
            </div>

            <footer>
              <button
                type="button"
                onClick={() => {
                  selectSession(nextSession.id);
                  if (nextSession.status === 'needs_review') {
                    navigate('attendance-review');
                  } else if (nextSession.status === 'approved') {
                    navigate('attendance-approval');
                  } else {
                    navigate('start-session');
                  }
                }}
                className="w-full min-h-[48px] px-xl py-md bg-primary text-on-primary rounded-lg inline-flex items-center justify-center gap-sm font-label text-label-lg transition-colors duration-state-change ease-state-change hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue focus-visible:ring-offset-2 active:scale-[0.99]"
              >
                <Icon name="play_circle" className="text-[20px]" />
                <span>
                  {nextSession.status === 'needs_review'
                    ? 'Review attendance'
                    : 'Start attendance'}
                </span>
              </button>
            </footer>
          </article>
        </section>

        {/* Pending Actions */}
        <section aria-label="Pending actions" className="flex flex-col gap-md">
          <h2 className="font-title text-title-lg text-on-surface">Pending actions</h2>

          <div className="flex flex-col gap-sm">
            <button
              type="button"
              onClick={() => {
                const reviewSession = sessions.find((s) => s.status === 'needs_review');
                if (reviewSession) selectSession(reviewSession.id);
                navigate('attendance-review');
              }}
              className="w-full text-left min-h-[60px] bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
            >
              <div className="flex items-center gap-md">
                <span className="w-10 h-10 rounded-full bg-warning-container text-warning inline-flex items-center justify-center shrink-0">
                  <Icon name="fact_check" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-on-surface">
                    Attendance reviews
                  </span>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {needsReviewCount} session{needsReviewCount === 1 ? '' : 's'} waiting for review
                  </span>
                </div>
              </div>
              <Icon name="chevron_right" className="text-on-surface-variant text-[20px] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigate('onboarding-entry')}
              className="w-full text-left min-h-[60px] bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
            >
              <div className="flex items-center gap-md">
                <span className="w-10 h-10 rounded-full bg-primary-container text-primary-blue inline-flex items-center justify-center shrink-0">
                  <Icon name="person_add" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-on-surface">
                    Student onboarding
                  </span>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {pendingOnboardingCount} students pending face scan
                  </span>
                </div>
              </div>
              <Icon name="chevron_right" className="text-on-surface-variant text-[20px] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                const reviewSession = sessions.find((s) => s.status === 'needs_review');
                if (reviewSession) selectSession(reviewSession.id);
                navigate('attendance-review');
              }}
              className="w-full text-left min-h-[60px] bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
            >
              <div className="flex items-center gap-md">
                <span className="w-10 h-10 rounded-full bg-error-container text-error inline-flex items-center justify-center shrink-0">
                  <Icon name="warning" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-on-surface">Exceptions</span>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    1 low-confidence capture
                  </span>
                </div>
              </div>
              <Icon name="chevron_right" className="text-on-surface-variant text-[20px] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => navigate('attendance-list')}
              className="w-full text-left min-h-[60px] bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md transition-colors duration-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue"
            >
              <div className="flex items-center gap-md">
                <span className="w-10 h-10 rounded-full bg-primary-container text-primary-blue inline-flex items-center justify-center shrink-0">
                  <Icon name="edit_note" className="text-[20px]" />
                </span>
                <div className="flex flex-col">
                  <span className="font-label text-label-lg text-on-surface">
                    Correction requests
                  </span>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    2 requests awaiting update
                  </span>
                </div>
              </div>
              <Icon name="chevron_right" className="text-on-surface-variant text-[20px] shrink-0" />
            </button>
          </div>
        </section>

        {/* Recent Activity */}
        <section aria-label="Recent activity" className="flex flex-col gap-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-lg text-on-surface">Recent activity</h2>
            <button
              type="button"
              onClick={() => navigate('attendance-list')}
              className="min-h-[44px] inline-flex items-center px-xs font-label text-label-md text-primary hover:underline"
            >
              View all
            </button>
          </div>

          <div className="flex flex-col gap-sm">
            {recentSessions.map((session) => (
              <article
                key={session.id}
                className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md"
              >
                <div className="flex flex-col gap-xs min-w-0">
                  <h3 className="font-label text-label-lg text-on-surface truncate">
                    {session.courseName}
                  </h3>
                  <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                    {session.courseCode} · {session.section} ·{' '}
                    {session.isHistory ? 'Yesterday, 02:00 PM' : 'Today, 08:30 AM'}
                  </p>
                  <span className="font-caption text-caption text-on-surface-variant">
                    {session.updatedLabel}
                  </span>
                </div>
                <div className="flex flex-col items-end gap-xs shrink-0">
                  <Badge
                    variant="success"
                    icon={session.isHistory ? 'cloud_done' : 'check_circle'}
                  >
                    {session.isHistory ? 'Synced' : 'Approved'}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => {
                      selectSession(session.id);
                      navigate('attendance-approval');
                    }}
                    className="min-h-[44px] inline-flex items-center px-xs font-label text-label-sm text-primary hover:underline"
                  >
                    Open
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
