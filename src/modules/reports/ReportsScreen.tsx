import React, { useMemo, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import type { AuditLogEntry } from '@/state/types';

interface ReportsScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

type ReportTab = 'summary' | 'audit';
type AuditFilter = 'all' | 'session' | 'student' | 'auth';

export const ReportsScreen: React.FC<ReportsScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, sessions, auditLogs, unreadCount, selectSession } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();
  const [tab, setTab] = useState<ReportTab>('summary');
  const [auditFilter, setAuditFilter] = useState<AuditFilter>('all');
  const [exportNotice, setExportNotice] = useState(false);

  const approvedSessions = sessions.filter((s) => s.status === 'approved');
  const totalPresent = approvedSessions.reduce((acc, s) => acc + s.presentCount, 0);
  const totalEnrolled = approvedSessions.reduce((acc, s) => acc + s.enrolledCount, 0);
  const avgRate =
    totalEnrolled > 0 ? Math.round((totalPresent / totalEnrolled) * 100) : 0;

  const filteredLogs = useMemo(() => {
    return auditLogs.filter((entry) => {
      if (auditFilter === 'all') return true;
      return entry.targetType === auditFilter;
    });
  }, [auditLogs, auditFilter]);

  const handleExportCsv = () => {
    const header = 'CourseCode,CourseName,Section,Date,Status,Present,Absent,Uncertain,Enrolled\n';
    const rows = sessions
      .map(
        (s) =>
          `${s.courseCode},"${s.courseName}",${s.section},"${s.dateLabel}",${s.status},${s.presentCount},${s.absentCount},${s.uncertainCount},${s.enrolledCount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vignan-scams-attendance-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    setExportNotice(true);
    window.setTimeout(() => setExportNotice(false), 3000);
  };

  const getAuditBadge = (entry: AuditLogEntry) => {
    if (entry.action === 'SESSION_APPROVED' || entry.action === 'STUDENT_ONBOARDED') {
      return 'success' as const;
    }
    if (entry.action === 'ATTENDANCE_OVERRIDE' || entry.action === 'SESSION_CANCELLED') {
      return 'warning' as const;
    }
    return 'status' as const;
  };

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

      <main className="flex-1 px-page-margin pt-20 pb-28 flex flex-col gap-lg">
        <section className="flex items-start justify-between gap-sm pt-xs">
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Reports &amp; audit
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              ECAP-synced summaries and immutable activity logs.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[44px] px-md bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-sm inline-flex items-center gap-xs shrink-0 hover:bg-soft-cyan"
          >
            <Icon name="download" className="text-[18px]" />
            <span>CSV</span>
          </button>
        </section>

        {exportNotice && (
          <div
            role="status"
            className="bg-success-container border border-outline rounded-lg p-md flex items-center gap-sm"
          >
            <Icon name="check_circle" className="text-[18px] text-success" />
            <span className="font-label text-label-sm text-on-surface">
              Attendance report downloaded as CSV.
            </span>
          </div>
        )}

        {/* Segmented Switch: Summary | Audit log */}
        <div className="grid grid-cols-2 gap-xs bg-surface border border-outline rounded-lg p-xs">
          <button
            type="button"
            onClick={() => setTab('summary')}
            className={`min-h-[44px] rounded-md font-label text-label-md transition-colors ${
              tab === 'summary'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-variant'
            }`}
          >
            Summary
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`min-h-[44px] rounded-md font-label text-label-md transition-colors ${
              tab === 'audit'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-variant'
            }`}
          >
            Audit log ({auditLogs.length})
          </button>
        </div>

        {tab === 'summary' ? (
          <>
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
                Session records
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
          </>
        ) : (
          <section className="flex flex-col gap-md">
            <div className="flex items-center gap-xs overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'session', label: 'Sessions' },
                  { id: 'student', label: 'Students' },
                  { id: 'auth', label: 'Auth' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setAuditFilter(f.id)}
                  className={`min-h-[36px] px-md py-xs rounded-full font-label text-label-sm whitespace-nowrap ${
                    auditFilter === f.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline text-on-surface-variant'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-sm">
              {filteredLogs.map((entry) => (
                <article
                  key={entry.id}
                  className="bg-surface border border-outline rounded-lg p-md shadow-[0_2px_10px_rgba(18,48,71,0.05)] flex flex-col gap-xs"
                >
                  <div className="flex items-center justify-between gap-sm">
                    <Badge variant={getAuditBadge(entry)}>{entry.action}</Badge>
                    <span className="font-caption text-caption text-on-surface-variant tabular-nums">
                      {entry.timeLabel}
                    </span>
                  </div>
                  <p className="font-body text-body-md text-on-surface text-pretty">
                    {entry.summary}
                  </p>
                  <div className="flex items-center justify-between gap-sm pt-xs border-t border-outline/60 font-caption text-caption text-on-surface-variant">
                    <span>
                      {entry.actorName} ({entry.actorRole})
                    </span>
                    <span className="tabular-nums">{entry.targetId}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
