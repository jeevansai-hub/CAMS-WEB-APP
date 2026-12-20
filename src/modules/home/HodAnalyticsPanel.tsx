import React, { useMemo, useState } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Info,
  Search,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import { Badge } from '@/design-system/Badge';
import { SpotlightCard } from '@/components/ui/SpotlightCard';
import type { FreshnessStatus } from '@/components/ui/FreshnessPill';
import type { ClassSession } from '@/state/types';

export interface SectionMetricRow {
  section: string;
  dept: 'AI&DS' | 'CSE';
  enrolled: number;
  onboarded: number;
  attendancePct: number;
}

export interface DepartmentInsight {
  id: string;
  title: string;
  observedChange: string;
  scope: string;
  timeWindow: string;
  baseline: string;
  source: string;
  freshness: string;
  limitation: string;
  actionLabel: string;
  severity: 'warning' | 'info';
}

interface HodAnalyticsPanelProps {
  sessions: ClassSession[];
  sectionMetrics: SectionMetricRow[];
  deptFilter: 'ALL' | 'AI&DS' | 'CSE';
  onDeptFilterChange: (val: 'ALL' | 'AI&DS' | 'CSE') => void;
  canApprove: boolean;
  freshness: FreshnessStatus;
  onReviewSession: (session: ClassSession) => void;
  onApproveSession: (sessionId: string) => void;
  onOpenCorrectionQueue: () => void;
}

const THROUGHPUT_SERIES = [
  { day: 'Mon', submitted: 14, approved: 13, revisions: 2 },
  { day: 'Tue', submitted: 16, approved: 15, revisions: 1 },
  { day: 'Wed', submitted: 15, approved: 14, revisions: 3 },
  { day: 'Thu', submitted: 18, approved: 16, revisions: 2 },
  { day: 'Fri', submitted: 17, approved: 14, revisions: 4 },
  { day: 'Sat', submitted: 11, approved: 9, revisions: 1 },
];

const columnHelper = createColumnHelper<ClassSession>();

export const HodAnalyticsPanel: React.FC<HodAnalyticsPanelProps> = ({
  sessions,
  sectionMetrics,
  deptFilter,
  onDeptFilterChange,
  canApprove,
  freshness,
  onReviewSession,
  onApproveSession,
  onOpenCorrectionQueue,
}) => {
  const prefersReduced = useReducedMotion();
  const [showChartTable, setShowChartTable] = useState(false);
  const [showThroughputTable, setShowThroughputTable] = useState(false);
  const [selectedInsight, setSelectedInsight] = useState<DepartmentInsight | null>(null);
  const [dismissedInsights, setDismissedInsights] = useState<string[]>([]);

  const [recordTab, setRecordTab] = useState<'all' | 'needs_review' | 'approved' | 'revisions'>('all');
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);

  const needsReviewCount = useMemo(
    () => sessions.filter((s) => s.status === 'needs_review').length,
    [sessions]
  );

  const insights = useMemo<DepartmentInsight[]>(
    () =>
      [
        {
          id: 'ins-aging',
          title: 'Review queue items approaching SLA',
          observedChange: `${Math.max(1, needsReviewCount)} session(s) await HOD review`,
          scope: 'Authorized department scope · Current semester',
          timeWindow: 'Last 24 hours',
          baseline: 'Previous 7-day average: 0.8 pending',
          source: 'Attendance review queue',
          freshness: 'Updated 1m ago',
          limitation:
            'SLA target is configured for department operations and pending final institutional sign-off.',
          actionLabel: 'Open review queue',
          severity: 'warning' as const,
        },
        {
          id: 'ins-bio',
          title: 'Biometric 3-angle coverage ready for CCTV',
          observedChange: 'AI&DS sections at high lossless PNG readiness',
          scope: 'AI&DS-A, AI&DS-B, AI&DS-C · 2024–2028',
          timeWindow: 'Current term',
          baseline: 'Minimum 80% enrollment threshold',
          source: 'Cloudflare R2 + Supabase Registry',
          freshness: 'Synced',
          limitation:
            'Does not infer attendance behavior; reflects enrollment image availability only.',
          actionLabel: 'Inspect directory',
          severity: 'info' as const,
        },
      ].filter((ins) => !dismissedInsights.includes(ins.id)),
    [needsReviewCount, dismissedInsights]
  );

  const filteredSessions = useMemo(() => {
    if (recordTab === 'needs_review') return sessions.filter((s) => s.status === 'needs_review');
    if (recordTab === 'approved') return sessions.filter((s) => s.status === 'approved');
    if (recordTab === 'revisions') {
      return sessions.filter((s) => s.manualChangesCount > 0 || s.uncertainCount > 0);
    }
    return sessions;
  }, [sessions, recordTab]);

  const approvalBlockedByFreshness = freshness === 'stale' || freshness === 'disconnected';

  const columns = useMemo(
    () => [
      columnHelper.accessor('courseName', {
        header: 'Course & Section',
        cell: (info) => {
          const s = info.row.original;
          return (
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[13px] font-semibold text-on-surface truncate">
                {s.courseName}
              </span>
              <span className="font-mono text-[11px] text-on-surface-variant">
                {s.courseCode} · {s.section} · {s.room}
              </span>
            </div>
          );
        },
      }),
      columnHelper.accessor('timeSlot', {
        header: 'Schedule',
        cell: (info) => {
          const s = info.row.original;
          return (
            <span className="font-caption text-[12px] text-on-surface-variant whitespace-nowrap tabular-nums">
              {s.dateLabel} · {s.timeSlot}
            </span>
          );
        },
      }),
      columnHelper.accessor('presentCount', {
        header: 'Present / Total',
        cell: (info) => {
          const s = info.row.original;
          return (
            <div className="font-mono text-[12px] font-semibold text-on-surface tabular-nums whitespace-nowrap">
              {s.presentCount}/{s.enrolledCount}
              {s.uncertainCount > 0 && (
                <span className="ml-1.5 text-warning text-[11px]">
                  ({s.uncertainCount} uncertain)
                </span>
              )}
            </div>
          );
        },
      }),
      columnHelper.accessor('manualChangesCount', {
        header: 'Revisions',
        cell: (info) => (
          <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
            {info.getValue()} edits
          </span>
        ),
      }),
      columnHelper.accessor('status', {
        header: 'Workflow State',
        cell: (info) => {
          const st = info.getValue();
          return (
            <Badge
              variant={
                st === 'approved' ? 'success' : st === 'needs_review' ? 'warning' : 'status'
              }
            >
              {st === 'approved' ? 'Approved' : st === 'needs_review' ? 'Needs Review' : 'Pending'}
            </Badge>
          );
        },
      }),
      columnHelper.display({
        id: 'actions',
        header: () => <span className="block text-right">Next Action</span>,
        cell: (info) => {
          const s = info.row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onReviewSession(s)}
                className="min-h-[36px] px-3 rounded-md border border-outline bg-surface-variant font-label text-[11px] text-on-surface hover:bg-primary-container transition-colors"
              >
                {s.status === 'approved' ? 'View' : 'Review'}
              </button>
              {s.status === 'needs_review' && canApprove && (
                <button
                  type="button"
                  disabled={approvalBlockedByFreshness}
                  title={
                    approvalBlockedByFreshness
                      ? 'Refresh stale/disconnected data before approving'
                      : 'Approve session'
                  }
                  onClick={() => onApproveSession(s.id)}
                  className="min-h-[36px] px-3 rounded-md bg-success text-on-primary font-label text-[11px] hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
                >
                  Approve
                </button>
              )}
            </div>
          );
        },
      }),
    ],
    [canApprove, approvalBlockedByFreshness, onApproveSession, onReviewSession]
  );

  const table = useReactTable({
    data: filteredSessions,
    columns,
    state: {
      sorting,
      globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: { pageSize: 6 },
    },
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Real-Time Charts Row */}
      <section
        aria-label="Department analytics charts"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Chart 1: Section-Wise Attendance vs Biometric Readiness */}
        <article className="lg:col-span-7 bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-col">
              <h2 className="font-title text-title-lg text-on-surface">
                Section Attendance &amp; Biometric Coverage
              </h2>
              <span className="font-caption text-caption text-on-surface-variant">
                Source: Supabase + ECAP · Current semester · Tabular alternative available
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-lg bg-surface-variant border border-outline p-0.5">
                {(['ALL', 'AI&DS', 'CSE'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => onDeptFilterChange(tab)}
                    className={`px-2.5 py-1 rounded-md font-label text-[11px] transition-colors ${
                      deptFilter === tab
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab === 'ALL' ? 'All' : tab}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowChartTable((v) => !v)}
                aria-pressed={showChartTable}
                className="min-h-[32px] px-2.5 rounded-lg border border-outline bg-surface-variant hover:bg-primary-container text-on-surface font-label text-[11px] inline-flex items-center gap-1"
              >
                <Table2 className="w-3.5 h-3.5 text-primary" />
                <span>{showChartTable ? 'Chart' : 'Table'}</span>
              </button>
            </div>
          </div>

          {showChartTable ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-outline text-on-surface-variant font-label">
                    <th className="py-2 pr-3">Section</th>
                    <th className="py-2 px-3">Enrolled</th>
                    <th className="py-2 px-3">Face Onboarded</th>
                    <th className="py-2 pl-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/60 font-mono tabular-nums">
                  {sectionMetrics.map((r) => (
                    <tr key={r.section}>
                      <td className="py-2 pr-3 font-semibold text-on-surface">{r.section}</td>
                      <td className="py-2 px-3">{r.enrolled}</td>
                      <td className="py-2 px-3 text-success">
                        {r.onboarded}/{r.enrolled}
                      </td>
                      <td className="py-2 pl-3 text-right text-primary font-semibold">
                        {r.attendancePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="w-full h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={sectionMetrics.map((r) => ({
                    ...r,
                    biometricPct: Math.round((r.onboarded / Math.max(1, r.enrolled)) * 100),
                  }))}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#D7E7F0" vertical={false} />
                  <XAxis
                    dataKey="section"
                    tick={{ fill: '#526A7A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#D7E7F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: '#526A7A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#D7E7F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#123047',
                    }}
                  />
                  <Bar
                    dataKey="attendancePct"
                    name="Attendance %"
                    fill="#005FCC"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar
                    dataKey="biometricPct"
                    name="Face Enrolled %"
                    fill="#168759"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {/* Chart 2: Review Throughput Trend */}
        <article className="lg:col-span-5 bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col">
              <h2 className="font-title text-title-lg text-on-surface">
                Review Throughput (6 Days)
              </h2>
              <span className="font-caption text-caption text-on-surface-variant">
                Submitted vs. HOD Approved sessions
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowThroughputTable((v) => !v)}
              aria-pressed={showThroughputTable}
              className="min-h-[32px] px-2.5 rounded-lg border border-outline bg-surface-variant hover:bg-primary-container text-on-surface font-label text-[11px] inline-flex items-center gap-1"
            >
              <Table2 className="w-3.5 h-3.5 text-primary" />
              <span>{showThroughputTable ? 'Chart' : 'Table'}</span>
            </button>
          </div>

          {showThroughputTable ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-outline text-on-surface-variant font-label">
                    <th className="py-2 pr-3">Day</th>
                    <th className="py-2 px-3">Submitted</th>
                    <th className="py-2 px-3">Approved</th>
                    <th className="py-2 pl-3 text-right">Revisions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline/60 font-mono tabular-nums">
                  {THROUGHPUT_SERIES.map((d) => (
                    <tr key={d.day}>
                      <td className="py-2 pr-3 font-semibold text-on-surface">{d.day}</td>
                      <td className="py-2 px-3">{d.submitted}</td>
                      <td className="py-2 px-3 text-success">{d.approved}</td>
                      <td className="py-2 pl-3 text-right text-warning">{d.revisions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="w-full h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={THROUGHPUT_SERIES}
                  margin={{ top: 8, right: 10, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="hodSubmitted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#005FCC" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#005FCC" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="hodApproved" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#168759" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#168759" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D7E7F0" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: '#526A7A', fontSize: 11, fontFamily: 'Inter' }}
                    axisLine={{ stroke: '#D7E7F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#526A7A', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#D7E7F0',
                      borderRadius: '10px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="submitted"
                    name="Submitted"
                    stroke="#005FCC"
                    strokeWidth={2}
                    fill="url(#hodSubmitted)"
                  />
                  <Area
                    type="monotone"
                    dataKey="approved"
                    name="Approved"
                    stroke="#168759"
                    strokeWidth={2}
                    fill="url(#hodApproved)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      {/* Actionable Department Insights (Click opens HOD-11 Insight Detail Drawer) */}
      {insights.length > 0 && (
        <section aria-label="Department operational insights" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {insights.map((ins) => (
            <SpotlightCard
              key={ins.id}
              onClick={() => setSelectedInsight(ins)}
              className="p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 ${
                      ins.severity === 'warning'
                        ? 'bg-warning-container text-warning'
                        : 'bg-primary-container text-primary'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[13px] font-semibold text-on-surface">
                      {ins.title}
                    </span>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      {ins.observedChange} · {ins.freshness}
                    </span>
                  </div>
                </div>
                <span className="font-label text-[11px] font-semibold text-primary inline-flex items-center gap-1 shrink-0">
                  Inspect <ExternalLink className="w-3.5 h-3.5" />
                </span>
              </div>
            </SpotlightCard>
          ))}
        </section>
      )}

      {/* TanStack Table: Department Sessions, Approvals & Revisions */}
      <section
        aria-label="Session records and revisions"
        className="bg-surface border border-outline rounded-xl p-5 shadow-[0_2px_10px_rgba(18,48,71,0.04)] flex flex-col gap-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-col">
            <h2 className="font-title text-title-lg text-on-surface">
              Department Sessions, Approvals &amp; Revisions
            </h2>
            <span className="font-caption text-caption text-on-surface-variant">
              Original detections remain preserved; proposed &amp; approved states are tracked separately
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={globalFilter}
                onChange={(e) => setGlobalFilter(e.target.value)}
                placeholder="Search course, code, section…"
                className="min-h-[38px] pl-9 pr-3 rounded-lg border border-outline bg-surface-variant text-[12px] font-body text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: `All (${sessions.length})` },
                  { id: 'needs_review', label: `Needs Review (${needsReviewCount})` },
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
                  className={`min-h-[36px] px-3 py-1 rounded-full font-label text-[12px] whitespace-nowrap transition-colors ${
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
        </div>

        {/* Desktop / Tablet TanStack Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr
                  key={hg.id}
                  className="border-b border-outline text-on-surface-variant font-label text-[11px] uppercase tracking-wide"
                >
                  {hg.headers.map((header) => (
                    <th key={header.id} className="py-2.5 px-3 first:pl-0 last:pr-0">
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 hover:text-on-surface"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-outline/70">
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-8 text-center text-on-surface-variant text-body-sm">
                    No matching sessions found.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalFilter('');
                        setRecordTab('all');
                      }}
                      className="text-primary font-semibold hover:underline"
                    >
                      Clear filters
                    </button>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-variant/60 transition-colors">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="py-3 px-3 first:pl-0 last:pr-0">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Stacked Cards (< md) */}
        <div className="md:hidden flex flex-col gap-3">
          {table.getRowModel().rows.map((row) => {
            const sess = row.original;
            return (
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
                    onClick={() => onReviewSession(sess)}
                    className="min-h-[36px] px-3 rounded-md bg-primary-container text-primary font-label text-[11px] font-semibold"
                  >
                    {sess.status === 'approved' ? 'View' : 'Review'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Pagination Controls */}
        {table.getPageCount() > 1 && (
          <div className="flex items-center justify-between pt-2 border-t border-outline text-[12px] text-on-surface-variant">
            <span className="font-mono tabular-nums">
              Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!table.getCanPreviousPage()}
                onClick={() => table.previousPage()}
                aria-label="Previous page"
                className="min-h-[36px] min-w-[36px] rounded-md border border-outline bg-surface-variant inline-flex items-center justify-center disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!table.getCanNextPage()}
                onClick={() => table.nextPage()}
                aria-label="Next page"
                className="min-h-[36px] min-w-[36px] rounded-md border border-outline bg-surface-variant inline-flex items-center justify-center disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* HOD-11 Insight Detail Drawer */}
      <AnimatePresence>
        {selectedInsight && (
          <div
            className="fixed inset-0 z-50 flex justify-end bg-[#123047]/40 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-label={selectedInsight.title}
            onClick={() => setSelectedInsight(null)}
          >
            <motion.aside
              initial={prefersReduced ? false : { x: '100%' }}
              animate={{ x: 0 }}
              exit={prefersReduced ? undefined : { x: '100%' }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-full bg-surface border-l border-outline shadow-2xl p-6 flex flex-col justify-between gap-5 overflow-y-auto"
            >
              <div className="flex flex-col gap-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <span className="font-mono text-[11px] font-semibold text-primary uppercase tracking-wider">
                      Insight Detail
                    </span>
                    <h3 className="font-headline text-title-xl text-on-surface">
                      {selectedInsight.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedInsight(null)}
                    aria-label="Close insight drawer"
                    className="min-h-[40px] min-w-[40px] rounded-lg border border-outline bg-surface-variant inline-flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="rounded-xl bg-primary-container/60 border border-outline p-4 flex flex-col gap-1">
                  <span className="font-label text-[11px] text-on-surface-variant">
                    Observed Change
                  </span>
                  <p className="font-body text-body-md font-semibold text-on-surface">
                    {selectedInsight.observedChange}
                  </p>
                </div>

                <dl className="grid grid-cols-1 gap-3 text-[13px] border border-outline rounded-xl p-4 bg-surface-variant/50">
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Scope</dt>
                    <dd className="font-medium text-on-surface text-right">{selectedInsight.scope}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Time Window</dt>
                    <dd className="font-mono text-[12px] text-on-surface">{selectedInsight.timeWindow}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Baseline</dt>
                    <dd className="font-medium text-on-surface text-right">{selectedInsight.baseline}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Source</dt>
                    <dd className="font-medium text-on-surface text-right">{selectedInsight.source}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Freshness</dt>
                    <dd className="font-mono text-[12px] text-success font-semibold">{selectedInsight.freshness}</dd>
                  </div>
                </dl>

                <div className="rounded-xl border border-warning/40 bg-warning-container/40 p-4 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[12px] font-semibold text-warning">
                      Policy &amp; Scope Limitation
                    </span>
                    <p className="font-caption text-[12px] text-on-surface">
                      {selectedInsight.limitation}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-4 border-t border-outline">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedInsight(null);
                    onOpenCorrectionQueue();
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-primary text-on-primary font-label text-label-md hover:opacity-95"
                >
                  {selectedInsight.actionLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDismissedInsights((prev) => [...prev, selectedInsight.id]);
                    setSelectedInsight(null);
                  }}
                  className="w-full min-h-[44px] rounded-lg border border-outline bg-surface-variant text-on-surface-variant font-label text-label-sm hover:bg-surface"
                >
                  Dismiss or snooze insight
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
