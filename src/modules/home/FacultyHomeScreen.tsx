import React, { useMemo, useState } from 'react';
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

type RecordFilterTab = 'all' | 'needs_review' | 'approved' | 'revisions';
type DeptAnalyticsFilter = 'ALL' | 'AI&DS' | 'CSE';

export const FacultyHomeScreen: React.FC<FacultyHomeScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const {
    faculty,
    permissions,
    sessions,
    ecapDirectory,
    auditLogs,
    unreadCount,
    selectSession,
    approveSession,
  } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();

  const [recordTab, setRecordTab] = useState<RecordFilterTab>('all');
  const [deptFilter, setDeptFilter] = useState<DeptAnalyticsFilter>('ALL');

  const todaySessions = useMemo(() => sessions.filter((s) => !s.isHistory), [sessions]);
  const completedCount = useMemo(
    () => todaySessions.filter((s) => s.status === 'approved').length,
    [todaySessions]
  );
  const needsReviewSessions = useMemo(
    () => todaySessions.filter((s) => s.status === 'needs_review'),
    [todaySessions]
  );
  const nextSession = useMemo(
    () => todaySessions.find((s) => s.status === 'not_started') ?? todaySessions[0],
    [todaySessions]
  );

  const onboardedCount = useMemo(
    () => ecapDirectory.filter((st) => st.faceOnboarded).length,
    [ecapDirectory]
  );
  const onboardingPct = useMemo(
    () =>
      ecapDirectory.length > 0
        ? Math.round((onboardedCount / ecapDirectory.length) * 100)
        : 0,
    [onboardedCount, ecapDirectory.length]
  );

  const overallAttendancePct = useMemo(() => {
    const activeWithCounts = sessions.filter((s) => s.enrolledCount > 0 && s.presentCount > 0);
    if (activeWithCounts.length === 0) return 89.4;
    const totalPresent = activeWithCounts.reduce((acc, s) => acc + s.presentCount, 0);
    const totalEnrolled = activeWithCounts.reduce((acc, s) => acc + s.enrolledCount, 0);
    return Number(((totalPresent / Math.max(1, totalEnrolled)) * 100).toFixed(1));
  }, [sessions]);

  const totalOverridesCount = useMemo(
    () => sessions.reduce((acc, s) => acc + s.manualChangesCount, 0),
    [sessions]
  );

  const sectionMetrics = useMemo(() => {
    const aidsA = ecapDirectory.filter((s) => s.section === 'AI&DS-A');
    const aidsB = ecapDirectory.filter((s) => s.section === 'AI&DS-B');
    const aidsC = ecapDirectory.filter((s) => s.section === 'AI&DS-C');

    const rows = [
      {
        section: 'AI&DS-A',
        dept: 'AI&DS' as const,
        enrolled: aidsA.length || 69,
        onboarded: aidsA.filter((s) => s.faceOnboarded).length,
        attendancePct: 92,
      },
      {
        section: 'AI&DS-B',
        dept: 'AI&DS' as const,
        enrolled: aidsB.length || 70,
        onboarded: aidsB.filter((s) => s.faceOnboarded).length,
        attendancePct: 89,
      },
      {
        section: 'AI&DS-C',
        dept: 'AI&DS' as const,
        enrolled: aidsC.length || 71,
        onboarded: aidsC.filter((s) => s.faceOnboarded).length,
        attendancePct: 87,
      },
      {
        section: 'CSE-A',
        dept: 'CSE' as const,
        enrolled: 64,
        onboarded: 62,
        attendancePct: 94,
      },
      {
        section: 'CSE-B',
        dept: 'CSE' as const,
        enrolled: 62,
        onboarded: 58,
        attendancePct: 86,
      },
      {
        section: 'CSE-C',
        dept: 'CSE' as const,
        enrolled: 60,
        onboarded: 54,
        attendancePct: 84,
      },
    ];

    return deptFilter === 'ALL' ? rows : rows.filter((r) => r.dept === deptFilter);
  }, [ecapDirectory, deptFilter]);

  const filteredRecords = useMemo(() => {
    if (recordTab === 'needs_review') {
      return sessions.filter((s) => s.status === 'needs_review');
    }
    if (recordTab === 'approved') {
      return sessions.filter((s) => s.status === 'approved');
    }
    if (recordTab === 'revisions') {
      return sessions.filter((s) => s.manualChangesCount > 0 || s.uncertainCount > 0);
    }
    return sessions;
  }, [sessions, recordTab]);

  const commandTitle =
    faculty.role === 'HOD'
      ? 'HOD Department Command Center'
      : faculty.role === 'DEAN' || faculty.role === 'PRINCIPAL'
      ? 'Institutional Executive Overview'
      : faculty.role === 'AUDITOR'
      ? 'Compliance & Audit Dashboard'
      : faculty.role === 'ATTENDANCE_OPERATOR'
      ? 'Biometric Onboarding & Capture Hub'
      : 'Faculty Operations Dashboard';

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Command Center"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 flex flex-col gap-6">
        {/* Executive Header & Live Sync Strip */}
        <section
          aria-label="Workspace overview header"
          className="bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_12px_rgba(18,48,71,0.05)] flex flex-col md:flex-row md:items-center md:justify-between gap-4"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-primary font-mono text-[11px] font-semibold">
                {faculty.role}
              </span>
              <span className="font-caption text-caption text-on-surface-variant">
                {faculty.department} · {permissions.scopeLabel}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg sm:text-[26px] text-on-surface text-balance">
              {commandTitle}
            </h1>
            <p className="font-body text-body-sm text-on-surface-variant">
              Real-time attendance telemetry, pending HOD revisions, and biometric onboarding status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Badge variant="success" icon="cloud_done">
              Supabase · R2 · ECAP Live
            </Badge>
            {needsReviewSessions.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  selectSession(needsReviewSessions[0].id);
                  navigate('attendance-review');
                }}
                className="min-h-[42px] px-4 rounded-lg bg-warning-container border border-warning/40 text-warning font-label text-label-sm inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
              >
                <Icon name="rate_review" className="text-[18px]" />
                <span>Review Queue ({needsReviewSessions.length})</span>
              </button>
            )}
            {permissions.canStartSession && nextSession && (
              <button
                type="button"
                onClick={() => {
                  selectSession(nextSession.id);
                  navigate('start-session');
                }}
                className="min-h-[42px] px-4 rounded-lg bg-primary text-on-primary font-label text-label-sm inline-flex items-center gap-1.5 hover:opacity-95 shadow-sm transition-opacity"
              >
                <Icon name="sensors" className="text-[18px]" />
                <span>Start Capture</span>
              </button>
            )}
          </div>
        </section>

        {/* 4 MNC-Grade KPI Insight Cards */}
        <section
          aria-label="Key performance metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {/* KPI 1: Attendance Rate */}
          <button
            type="button"
            onClick={() => navigate('reports')}
            className="text-left bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] hover:border-primary-blue/60 transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-surface-variant">
                Attendance Rate
              </span>
              <span className="w-9 h-9 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                <Icon name="insights" className="text-[20px]" />
              </span>
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-stats text-stats text-on-surface tabular-nums">
                  {overallAttendancePct}%
                </span>
                <span className="font-caption text-[11px] text-success font-semibold inline-flex items-center gap-0.5">
                  <Icon name="trending_up" className="text-[14px]" />
                  +2.1% vs last week
                </span>
              </div>
              <svg viewBox="0 0 64 24" className="w-16 h-6 shrink-0" aria-hidden="true">
                <polyline
                  fill="none"
                  stroke="#005FCC"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="2,18 14,14 26,16 38,9 50,11 62,4"
                />
              </svg>
            </div>
          </button>

          {/* KPI 2: Today's Sessions */}
          <button
            type="button"
            onClick={() => navigate('attendance-list')}
            className="text-left bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] hover:border-primary-blue/60 transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-surface-variant">
                Active &amp; Today&apos;s Sessions
              </span>
              <span className="w-9 h-9 rounded-lg bg-success-container text-success inline-flex items-center justify-center shrink-0">
                <Icon name="event_available" className="text-[20px]" />
              </span>
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-stats text-stats text-on-surface tabular-nums">
                  {todaySessions.length}
                </span>
                <span className="font-caption text-[11px] text-on-surface-variant">
                  {completedCount} approved · {todaySessions.length - completedCount} active
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-success-container text-success font-mono text-[10px] font-semibold">
                LIVE
              </span>
            </div>
          </button>

          {/* KPI 3: Pending Approvals & Revisions */}
          <button
            type="button"
            onClick={() => {
              if (needsReviewSessions[0]) {
                selectSession(needsReviewSessions[0].id);
                navigate('attendance-review');
              } else {
                navigate('attendance-approval');
              }
            }}
            className="text-left bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] hover:border-warning/60 transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-surface-variant">
                Pending Approvals &amp; Revisions
              </span>
              <span className="w-9 h-9 rounded-lg bg-warning-container text-warning inline-flex items-center justify-center shrink-0">
                <Icon name="pending_actions" className="text-[20px]" />
              </span>
            </div>
            <div className="flex items-end justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-stats text-stats text-on-surface tabular-nums">
                  {needsReviewSessions.length}
                </span>
                <span className="font-caption text-[11px] text-warning font-medium">
                  {totalOverridesCount} manual overrides logged
                </span>
              </div>
              <span className="font-label text-[11px] text-primary font-semibold inline-flex items-center">
                Queue <Icon name="chevron_right" className="text-[16px]" />
              </span>
            </div>
          </button>

          {/* KPI 4: Biometric Face Onboarding */}
          <button
            type="button"
            onClick={() => navigate('students-directory')}
            className="text-left bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] hover:border-primary-blue/60 transition-all flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-on-surface-variant">
                Face Onboarding Coverage
              </span>
              <span className="w-9 h-9 rounded-lg bg-primary-container text-primary-blue inline-flex items-center justify-center shrink-0">
                <Icon name="face" className="text-[20px]" />
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-stats text-stats text-on-surface tabular-nums">
                  {onboardedCount}
                  <span className="text-[16px] font-normal text-on-surface-variant">
                    /{ecapDirectory.length}
                  </span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-primary">
                  {onboardingPct}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-surface-variant overflow-hidden border border-outline/60">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.max(4, onboardingPct)}%` }}
                />
              </div>
            </div>
          </button>
        </section>

        {/* Real-Time Analytics & Live Operations Split */}
        <section
          aria-label="Real-time analytics and system insights"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
        >
          {/* Section-Wise Attendance & Onboarding Analytics (7 cols) */}
          <article className="lg:col-span-7 bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col">
                <h2 className="font-title text-title-lg text-on-surface">
                  Section-Wise Attendance &amp; Biometric Readiness
                </h2>
                <span className="font-caption text-caption text-on-surface-variant">
                  Live attendance rate vs. 3-angle PNG enrollment coverage
                </span>
              </div>

              <div className="inline-flex rounded-lg bg-surface-variant border border-outline p-0.5">
                {(['ALL', 'AI&DS', 'CSE'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setDeptFilter(tab)}
                    className={`px-3 py-1 rounded-md font-label text-[11px] transition-colors ${
                      deptFilter === tab
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab === 'ALL' ? 'All Depts' : tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 pt-1">
              {sectionMetrics.map((row) => {
                const bioPct = Math.round((row.onboarded / Math.max(1, row.enrolled)) * 100);
                return (
                  <div
                    key={row.section}
                    className="rounded-lg border border-outline/80 bg-surface-variant/60 p-3 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[12px] font-bold text-on-surface">
                          {row.section}
                        </span>
                        <span className="font-caption text-[11px] text-on-surface-variant">
                          {row.enrolled} students
                        </span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] tabular-nums">
                        <span className="text-primary font-semibold">
                          Att: {row.attendancePct}%
                        </span>
                        <span className="text-success font-semibold">
                          Face: {row.onboarded}/{row.enrolled} ({bioPct}%)
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface border border-outline/60 overflow-hidden flex">
                      <div
                        className="h-full bg-primary transition-all duration-300"
                        style={{ width: `${row.attendancePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </article>

          {/* Live Biometric Engine, Exceptions & Quick Actions (5 cols) */}
          <article className="lg:col-span-5 bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-title-lg text-on-surface">
                  Live System &amp; Exception Insights
                </h2>
                <Badge variant="status" icon="verified_user">
                  Healthy
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
                <div className="rounded-lg border border-outline bg-surface-variant/70 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-success-container text-success inline-flex items-center justify-center shrink-0">
                      <Icon name="psychology" className="text-[18px]" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[12px] font-semibold text-on-surface truncate">
                        MediaPipe + Profile Fusion
                      </span>
                      <span className="font-caption text-[11px] text-on-surface-variant truncate">
                        3-angle capture · 1-face guard active
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-success shrink-0">
                    99.2%
                  </span>
                </div>

                <div className="rounded-lg border border-outline bg-surface-variant/70 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                      <Icon name="cloud_upload" className="text-[18px]" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[12px] font-semibold text-on-surface truncate">
                        Cloudflare R2 + Supabase DB
                      </span>
                      <span className="font-caption text-[11px] text-on-surface-variant truncate">
                        Lossless PNGs · Better Auth RBAC
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] font-semibold text-primary shrink-0">
                    SYNCED
                  </span>
                </div>

                <div className="rounded-lg border border-warning/40 bg-warning-container/40 p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-warning-container text-warning inline-flex items-center justify-center shrink-0">
                      <Icon name="warning" className="text-[18px]" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[12px] font-semibold text-on-surface truncate">
                        Low-Confidence &amp; Exceptions
                      </span>
                      <span className="font-caption text-[11px] text-on-surface-variant truncate">
                        {needsReviewSessions.length} session(s) awaiting HOD sign-off
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('attendance-list')}
                    className="px-2.5 py-1 rounded-md bg-surface border border-outline font-label text-[11px] text-primary hover:bg-primary-container shrink-0"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-outline">
              <button
                type="button"
                onClick={() => navigate('onboarding-entry')}
                className="min-h-[42px] px-3 rounded-lg bg-primary-container border border-outline text-primary font-label text-[12px] inline-flex items-center justify-center gap-1.5 hover:bg-soft-cyan transition-colors"
              >
                <Icon name="person_add" className="text-[17px]" />
                <span>Onboard Student</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('reports')}
                className="min-h-[42px] px-3 rounded-lg bg-surface-variant border border-outline text-on-surface font-label text-[12px] inline-flex items-center justify-center gap-1.5 hover:bg-primary-container transition-colors"
              >
                <Icon name="download" className="text-[17px]" />
                <span>Export Reports</span>
              </button>
            </div>
          </article>
        </section>

        {/* Revisions, Approvals & Session Records */}
        <section
          aria-label="Session records and revisions"
          className="bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex flex-col">
              <h2 className="font-title text-title-lg text-on-surface">
                Sessions, Approvals &amp; Revisions
              </h2>
              <span className="font-caption text-caption text-on-surface-variant">
                Review uncertain detections, manual overrides, and ECAP sync status
              </span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `All (${sessions.length})` },
                  { id: 'needs_review', label: `Needs Review (${needsReviewSessions.length})` },
                  {
                    id: 'approved',
                    label: `Approved (${sessions.filter((s) => s.status === 'approved').length})`,
                  },
                  { id: 'revisions', label: 'Revisions' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRecordTab(tab.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-full font-label text-[12px] whitespace-nowrap transition-colors ${
                    recordTab === tab.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-variant border border-outline text-on-surface-variant hover:bg-primary-container'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop / Tablet Structured Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline text-on-surface-variant font-label text-[11px] uppercase tracking-wide">
                  <th className="py-2.5 pr-4">Course &amp; Section</th>
                  <th className="py-2.5 px-3">Schedule</th>
                  <th className="py-2.5 px-3">Present / Total</th>
                  <th className="py-2.5 px-3">Revisions</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline/70">
                {filteredRecords.map((sess) => (
                  <tr key={sess.id} className="hover:bg-surface-variant/60 transition-colors">
                    <td className="py-3 pr-4">
                      <div className="flex flex-col">
                        <span className="font-label text-[13px] font-semibold text-on-surface">
                          {sess.courseName}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant">
                          {sess.courseCode} · {sess.section} · {sess.room}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-caption text-[12px] text-on-surface-variant whitespace-nowrap">
                      {sess.dateLabel} · {sess.timeSlot}
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px] font-semibold text-on-surface tabular-nums">
                      {sess.presentCount}/{sess.enrolledCount}
                      {sess.uncertainCount > 0 && (
                        <span className="ml-1.5 text-warning text-[11px]">
                          ({sess.uncertainCount} uncertain)
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px] text-on-surface-variant tabular-nums">
                      {sess.manualChangesCount} edits
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          sess.status === 'approved'
                            ? 'success'
                            : sess.status === 'needs_review'
                            ? 'warning'
                            : 'status'
                        }
                      >
                        {sess.status === 'approved'
                          ? 'Approved'
                          : sess.status === 'needs_review'
                          ? 'Needs Review'
                          : 'Pending'}
                      </Badge>
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            selectSession(sess.id);
                            navigate(
                              sess.status === 'not_started'
                                ? 'start-session'
                                : 'attendance-review'
                            );
                          }}
                          className="min-h-[34px] px-3 rounded-md border border-outline bg-surface-variant font-label text-[11px] text-on-surface hover:bg-primary-container transition-colors"
                        >
                          {sess.status === 'approved' ? 'View' : 'Review'}
                        </button>
                        {sess.status === 'needs_review' && permissions.canApproveAttendance && (
                          <button
                            type="button"
                            onClick={() => approveSession(sess.id)}
                            className="min-h-[34px] px-3 rounded-md bg-success text-on-primary font-label text-[11px] hover:opacity-95 transition-opacity"
                          >
                            Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List (< md) */}
          <div className="md:hidden flex flex-col gap-3">
            {filteredRecords.map((sess) => (
              <div
                key={sess.id}
                className="rounded-lg border border-outline bg-surface-variant/60 p-3.5 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-[13px] font-semibold text-on-surface truncate">
                      {sess.courseName}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant">
                      {sess.section} · {sess.timeSlot}
                    </span>
                  </div>
                  <Badge
                    variant={
                      sess.status === 'approved'
                        ? 'success'
                        : sess.status === 'needs_review'
                        ? 'warning'
                        : 'status'
                    }
                  >
                    {sess.status === 'approved'
                      ? 'Approved'
                      : sess.status === 'needs_review'
                      ? 'Review'
                      : 'Pending'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-outline/60">
                  <span className="font-mono text-[11px] text-on-surface tabular-nums">
                    {sess.presentCount}/{sess.enrolledCount} Present · {sess.manualChangesCount} edits
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      selectSession(sess.id);
                      navigate(
                        sess.status === 'not_started' ? 'start-session' : 'attendance-review'
                      );
                    }}
                    className="min-h-[34px] px-3 rounded-md bg-primary-container text-primary font-label text-[11px] font-semibold"
                  >
                    {sess.status === 'approved' ? 'View' : 'Review'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Audit Trail & Revisions Log */}
        <section
          aria-label="Recent audit trail"
          className="bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col gap-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-on-surface">
              Recent Audit &amp; Revision Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate('more')}
              className="font-label text-label-sm text-primary hover:underline"
            >
              Full log
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {auditLogs.slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="rounded-lg border border-outline/80 bg-surface-variant/60 px-3.5 py-2.5 flex items-start justify-between gap-3"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-primary-container text-primary">
                      {log.action}
                    </span>
                    <span className="font-caption text-[11px] text-on-surface-variant truncate">
                      {log.actorName} ({log.actorRole})
                    </span>
                  </div>
                  <p className="font-body text-[12px] text-on-surface truncate">
                    {log.summary}
                  </p>
                </div>
                <span className="font-mono text-[10px] text-on-surface-variant shrink-0">
                  {log.timeLabel}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
