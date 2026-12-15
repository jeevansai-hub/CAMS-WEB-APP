import React from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface ReportsScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, sessions, unreadCount, selectSession } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();

  const approvedSessions = sessions.filter((s) => s.status === 'approved');
  const totalPresent = approvedSessions.reduce((acc, s) => acc + s.presentCount, 0);
  const totalEnrolled = approvedSessions.reduce((acc, s) => acc + s.enrolledCount, 0);
  const avgRate =
    totalEnrolled > 0 ? Math.round((totalPresent / totalEnrolled) * 100) : 0;

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Reports"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        <section className="flex flex-col gap-xs pt-xs">
          <h1 className="font-headline text-headline-lg text-on-surface">
            Attendance reports
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            ECAP-synced session summaries and audit trail.
          </p>
        </section>

        <section className="grid grid-cols-2 gap-md">
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              Avg attendance
            </span>
            <span className="font-headline text-headline-lg text-success tabular-nums">
              {avgRate}%
            </span>
            <span className="font-caption text-caption text-on-surface-variant">
              Across approved classes
            </span>
          </article>
          <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-xs">
            <span className="font-label text-label-sm text-on-surface-variant">
              ECAP synced
            </span>
            <span className="font-headline text-headline-lg text-primary tabular-nums">
              {approvedSessions.length}
            </span>
            <span className="font-caption text-caption text-on-surface-variant">
              Locked audit records
            </span>
          </article>
        </section>

        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-lg text-on-surface">
            Session audit log
          </h2>
          {sessions.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => {
                selectSession(session.id);
                navigate(
                  session.status === 'approved'
                    ? 'attendance-approval'
                    : 'attendance-review'
                );
              }}
              className="w-full text-left bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md hover:bg-primary-container/40 transition-colors"
            >
              <div className="flex flex-col gap-xs min-w-0">
                <h3 className="font-label text-label-lg text-on-surface truncate">
                  {session.courseName}
                </h3>
                <p className="font-caption text-caption text-on-surface-variant tabular-nums">
                  {session.courseCode} · {session.section} · {session.presentCount}/
                  {session.enrolledCount} Present
                </p>
              </div>
              <div className="flex items-center gap-xs shrink-0">
                <Badge
                  variant={
                    session.status === 'approved'
                      ? 'success'
                      : session.status === 'needs_review'
                      ? 'warning'
                      : 'status'
                  }
                >
                  {session.status === 'approved'
                    ? 'Synced'
                    : session.status === 'needs_review'
                    ? 'Review'
                    : 'Pending'}
                </Badge>
                <Icon name="chevron_right" className="text-[20px] text-on-surface-variant" />
              </div>
            </button>
          ))}
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
