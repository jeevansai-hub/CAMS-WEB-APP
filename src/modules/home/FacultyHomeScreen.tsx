import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import { Activity, AlertCircle, CheckCircle2, Clock, ShieldCheck } from 'lucide-react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Icon } from '@/design-system/Icon';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import { NumberTicker } from '@/components/ui/NumberTicker';
import { FreshnessPill, type FreshnessStatus } from '@/components/ui/FreshnessPill';
import { HodAnalyticsPanel, type SectionMetricRow } from './HodAnalyticsPanel';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface FacultyHomeScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

const SPARK_ATTENDANCE = [
  { v: 84 },
  { v: 86 },
  { v: 85 },
  { v: 88 },
  { v: 89 },
  { v: 91 },
];

const SPARK_SESSIONS = [
  { v: 3 },
  { v: 5 },
  { v: 4 },
  { v: 6 },
  { v: 5 },
  { v: 6 },
];

export const FacultyHomeScreen: React.FC<FacultyHomeScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const prefersReduced = useReducedMotion();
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

  const [deptFilter, setDeptFilter] = useState<'ALL' | 'AI&DS' | 'CSE'>('ALL');
  const [freshness, setFreshness] = useState<FreshnessStatus>('live');
  const [paused, setPaused] = useState(false);
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState('Just now');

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

  const sectionMetrics = useMemo<SectionMetricRow[]>(() => {
    const aidsA = ecapDirectory.filter((s) => s.section === 'AI&DS-A');
    const aidsB = ecapDirectory.filter((s) => s.section === 'AI&DS-B');
    const aidsC = ecapDirectory.filter((s) => s.section === 'AI&DS-C');

    const rows: SectionMetricRow[] = [
      {
        section: 'AI&DS-A',
        dept: 'AI&DS',
        enrolled: aidsA.length || 69,
        onboarded: aidsA.filter((s) => s.faceOnboarded).length,
        attendancePct: 92,
      },
      {
        section: 'AI&DS-B',
        dept: 'AI&DS',
        enrolled: aidsB.length || 70,
        onboarded: aidsB.filter((s) => s.faceOnboarded).length,
        attendancePct: 89,
      },
      {
        section: 'AI&DS-C',
        dept: 'AI&DS',
        enrolled: aidsC.length || 71,
        onboarded: aidsC.filter((s) => s.faceOnboarded).length,
        attendancePct: 87,
      },
      {
        section: 'CSE-A',
        dept: 'CSE',
        enrolled: 64,
        onboarded: 62,
        attendancePct: 94,
      },
      {
        section: 'CSE-B',
        dept: 'CSE',
        enrolled: 62,
        onboarded: 58,
        attendancePct: 86,
      },
      {
        section: 'CSE-C',
        dept: 'CSE',
        enrolled: 60,
        onboarded: 54,
        attendancePct: 84,
      },
    ];

    return deptFilter === 'ALL' ? rows : rows.filter((r) => r.dept === deptFilter);
  }, [ecapDirectory, deptFilter]);

  const commandTitle =
    faculty.role === 'HOD'
      ? 'HOD Department Operations'
      : faculty.role === 'DEAN' || faculty.role === 'PRINCIPAL'
      ? 'Institutional Executive Overview'
      : faculty.role === 'AUDITOR'
      ? 'Compliance & Audit Dashboard'
      : faculty.role === 'ATTENDANCE_OPERATOR'
      ? 'Biometric Onboarding & Capture Hub'
      : 'Faculty Operations Dashboard';

  const handleRefresh = () => {
    setFreshness('live');
    setPaused(false);
    setLastUpdatedLabel(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    );
  };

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

      <motion.main
        initial={prefersReduced ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6 flex flex-col gap-6"
      >
        {/* Executive Header & Freshness Strip */}
        <section
          aria-label="Workspace overview header"
          className="bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_12px_rgba(18,48,71,0.05)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-primary font-mono text-[11px] font-semibold inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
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
            <FreshnessPill
              status={paused ? 'delayed' : freshness}
              lastUpdatedLabel={lastUpdatedLabel}
              paused={paused}
              onTogglePause={() => setPaused((p) => !p)}
              onRefresh={handleRefresh}
            />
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

        {/* 4 MNC-Grade KPI Insight Cards (SpotlightCard + NumberTicker + Recharts Sparklines) */}
        <section
          aria-label="Key performance metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          {/* KPI 1: Attendance Rate */}
          <SpotlightCard onClick={() => navigate('reports')} className="p-5">
            <div className="flex flex-col justify-between gap-3 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Attendance Rate
                </span>
                <span className="w-9 h-9 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                  <Activity className="w-5 h-5" />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex flex-col">
                  <NumberTicker
                    value={overallAttendancePct}
                    decimals={1}
                    suffix="%"
                    className="font-stats text-stats text-on-surface"
                  />
                  <span className="font-caption text-[11px] text-success font-semibold">
                    +2.1% vs last week
                  </span>
                </div>
                <div className="w-20 h-8 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={SPARK_ATTENDANCE}>
                      <Line
                        type="monotone"
                        dataKey="v"
                        stroke="#005FCC"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={!prefersReduced}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </SpotlightCard>

          {/* KPI 2: Today's Active Sessions */}
          <SpotlightCard onClick={() => navigate('attendance-list')} className="p-5">
            <div className="flex flex-col justify-between gap-3 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Active &amp; Today&apos;s Sessions
                </span>
                <span className="w-9 h-9 rounded-lg bg-success-container text-success inline-flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex flex-col">
                  <NumberTicker
                    value={todaySessions.length}
                    className="font-stats text-stats text-on-surface"
                  />
                  <span className="font-caption text-[11px] text-on-surface-variant">
                    {completedCount} approved · {todaySessions.length - completedCount} active
                  </span>
                </div>
                <div className="w-20 h-8 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={SPARK_SESSIONS}>
                      <Line
                        type="monotone"
                        dataKey="v"
                        stroke="#168759"
                        strokeWidth={2.2}
                        dot={false}
                        isAnimationActive={!prefersReduced}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </SpotlightCard>

          {/* KPI 3: Pending Corrections & Approvals */}
          <SpotlightCard
            onClick={() => {
              if (needsReviewSessions[0]) {
                selectSession(needsReviewSessions[0].id);
                navigate('attendance-review');
              } else {
                navigate('attendance-approval');
              }
            }}
            className="p-5"
          >
            <div className="flex flex-col justify-between gap-3 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Pending Approvals &amp; Revisions
                </span>
                <span className="w-9 h-9 rounded-lg bg-warning-container text-warning inline-flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </span>
              </div>
              <div className="flex items-end justify-between gap-2">
                <div className="flex flex-col">
                  <NumberTicker
                    value={needsReviewSessions.length}
                    className="font-stats text-stats text-on-surface"
                  />
                  <span className="font-caption text-[11px] text-warning font-medium">
                    {totalOverridesCount} manual overrides logged
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-warning-container text-warning font-mono text-[10px] font-semibold">
                  {permissions.canApproveAttendance ? 'HOD QUEUE' : 'SUBMITTED'}
                </span>
              </div>
            </div>
          </SpotlightCard>

          {/* KPI 4: Biometric Face Onboarding */}
          <SpotlightCard onClick={() => navigate('students-directory')} className="p-5">
            <div className="flex flex-col justify-between gap-3 h-full">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-on-surface-variant">
                  Face Onboarding Coverage
                </span>
                <span className="w-9 h-9 rounded-lg bg-primary-container text-primary inline-flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </span>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-stats text-stats text-on-surface tabular-nums">
                    <NumberTicker value={onboardedCount} />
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
            </div>
          </SpotlightCard>
        </section>

        {/* Real-Time Recharts Analytics, Insights Drawer & TanStack Table */}
        <HodAnalyticsPanel
          sessions={sessions}
          sectionMetrics={sectionMetrics}
          deptFilter={deptFilter}
          onDeptFilterChange={setDeptFilter}
          canApprove={permissions.canApproveAttendance}
          freshness={paused ? 'delayed' : freshness}
          onReviewSession={(sess) => {
            selectSession(sess.id);
            navigate(sess.status === 'not_started' ? 'start-session' : 'attendance-review');
          }}
          onApproveSession={(id) => approveSession(id)}
          onOpenCorrectionQueue={() => navigate('attendance-list')}
        />

        {/* Immutable Audit & Revision Activity Feed (Static — never animated per safety rules) */}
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
                <span className="font-mono text-[10px] text-on-surface-variant shrink-0 tabular-nums">
                  {log.timeLabel}
                </span>
              </div>
            ))}
          </div>
        </section>
      </motion.main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
