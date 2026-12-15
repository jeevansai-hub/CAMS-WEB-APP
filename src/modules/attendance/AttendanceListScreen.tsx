import React, { useMemo, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import type { ClassSession } from '@/state/types';

interface AttendanceListScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

type TabFilter = 'today' | 'upcoming' | 'review' | 'approved' | 'history';
type SectionFilter = 'all' | 'CSE-A' | 'CSE-B' | 'CSE-C';

export const AttendanceListScreen: React.FC<AttendanceListScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const { faculty, sessions, unreadCount, selectSession } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();

  const [tab, setTab] = useState<TabFilter>('today');
  const [section, setSection] = useState<SectionFilter>('all');
  const [search, setSearch] = useState('');
  const [onlyPending, setOnlyPending] = useState(false);

  const filteredSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (tab === 'today' && s.isHistory) return false;
      if (tab === 'upcoming' && s.status !== 'not_started') return false;
      if (tab === 'review' && s.status !== 'needs_review') return false;
      if (tab === 'approved' && s.status !== 'approved') return false;
      if (tab === 'history' && !s.isHistory && s.status !== 'approved') return false;

      if (section !== 'all' && s.section !== section) return false;
      if (onlyPending && s.status === 'approved') return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${s.courseName} ${s.courseCode} ${s.section} ${s.room}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, tab, section, search, onlyPending]);

  const openSessionAction = (session: ClassSession) => {
    selectSession(session.id);
    if (session.status === 'not_started') {
      navigate('start-session');
    } else if (session.status === 'processing') {
      navigate('attendance-processing');
    } else if (session.status === 'needs_review') {
      navigate('attendance-review');
    } else {
      navigate('attendance-approval');
    }
  };

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Attendance"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-lg">
        {/* Page Header & Sync Status */}
        <section aria-label="Attendance overview" className="flex items-center justify-between gap-sm pt-xs">
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Attendance sessions
            </h1>
            <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
              Mon, 14 Dec 2026 · Assigned classes
            </p>
          </div>
          <Badge variant="success" icon="cloud_done">
            Synced
          </Badge>
        </section>

        {/* Segmented Tabs */}
        <nav
          aria-label="Session status tabs"
          className="flex items-center gap-xs overflow-x-auto no-scrollbar pb-xs -mx-page-margin px-page-margin"
        >
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'review', label: 'Needs review' },
              { id: 'approved', label: 'Approved' },
              { id: 'history', label: 'History' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={active}
                onClick={() => setTab(item.id)}
                className={`min-h-[44px] px-lg py-sm rounded-full font-label text-label-sm whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue transition-colors ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Search & Section Filter Controls */}
        <section aria-label="Search and filters" className="flex flex-col gap-sm">
          <div className="flex items-center gap-sm">
            <div className="relative flex-1 flex items-center">
              <Icon
                name="search"
                className="text-[20px] text-on-surface-variant absolute left-3 pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search subject, course code, or section"
                placeholder="Search subject, code, or section"
                className="min-h-[44px] w-full pl-10 pr-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyPending((p) => !p)}
              aria-pressed={onlyPending}
              aria-label="Toggle pending-only filter"
              className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-md border shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue ${
                onlyPending
                  ? 'bg-primary-container border-primary-blue text-primary'
                  : 'bg-surface border-outline text-on-surface hover:bg-primary-container'
              }`}
            >
              <Icon name="tune" className="text-[20px]" />
            </button>
          </div>

          <div className="flex items-center gap-xs overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'All sections' },
                { id: 'CSE-A', label: 'CSE-A' },
                { id: 'CSE-B', label: 'CSE-B' },
                { id: 'CSE-C', label: 'CSE-C' },
              ] as const
            ).map((chip) => {
              const active = section === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setSection(chip.id)}
                  className={`min-h-[36px] px-md py-xs rounded-full border font-label text-label-sm whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-primary-container text-on-primary-container border-muted-blue'
                      : 'bg-surface text-on-surface-variant border-outline hover:bg-primary-container'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Session Cards List */}
        <section aria-label="Session list" className="flex flex-col gap-md">
          {filteredSessions.length === 0 ? (
            <div className="bg-surface border border-outline rounded-lg p-xl text-center flex flex-col items-center gap-sm">
              <Icon name="event_busy" className="text-[28px] text-on-surface-variant" />
              <p className="font-title text-title-lg text-on-surface">No matching sessions</p>
              <p className="font-body text-body-md text-on-surface-variant">
                Try clearing your search or switching status tabs.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTab('today');
                  setSection('all');
                  setSearch('');
                  setOnlyPending(false);
                }}
                className="min-h-[44px] px-lg bg-primary-container text-on-primary-container rounded-lg font-label text-label-md mt-xs"
              >
                Reset filters
              </button>
            </div>
          ) : (
            filteredSessions.map((session) => (
              <article
                key={session.id}
                className="w-full bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col gap-md"
              >
                <header className="flex items-start justify-between gap-sm">
                  <div className="flex flex-col gap-xs min-w-0">
                    <h2 className="font-title text-title-lg text-on-surface">
                      {session.courseName}
                    </h2>
                    <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
                      {session.courseCode} · {session.section} · {session.room}
                    </p>
                  </div>

                  {session.status === 'not_started' && (
                    <Badge variant="status">Not started</Badge>
                  )}
                  {session.status === 'processing' && (
                    <Badge variant="status" icon="sync">
                      Processing
                    </Badge>
                  )}
                  {session.status === 'needs_review' && (
                    <Badge variant="warning" icon="schedule">
                      Needs review
                    </Badge>
                  )}
                  {session.status === 'approved' && (
                    <Badge variant="success" icon="check_circle">
                      Approved
                    </Badge>
                  )}
                </header>

                <div className="flex flex-wrap items-center justify-between gap-sm pt-sm border-t border-outline">
                  <span className="font-label text-label-sm text-on-surface tabular-nums">
                    {session.isHistory ? 'Yesterday' : 'Today'} · {session.timeSlot}
                  </span>
                  <span className="font-label text-label-sm text-on-surface-variant tabular-nums">
                    {session.enrolledCount} students
                  </span>
                </div>

                {session.status !== 'not_started' && (
                  <div className="grid grid-cols-3 gap-sm bg-surface border border-outline rounded-md p-sm text-center">
                    <div className="flex flex-col">
                      <span className="font-label text-label-md text-success tabular-nums">
                        {session.presentCount}
                      </span>
                      <span className="font-caption text-caption text-on-surface-variant">
                        Present
                      </span>
                    </div>
                    <div className="flex flex-col border-x border-outline">
                      <span className="font-label text-label-md text-on-surface tabular-nums">
                        {session.absentCount}
                      </span>
                      <span className="font-caption text-caption text-on-surface-variant">
                        Absent
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span
                        className={`font-label text-label-md tabular-nums ${
                          session.uncertainCount > 0
                            ? 'text-warning'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {session.uncertainCount}
                      </span>
                      <span className="font-caption text-caption text-on-surface-variant">
                        Uncertain
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-sm">
                  <span className="font-caption text-caption text-on-surface-variant flex items-center gap-xs">
                    <Icon
                      name={
                        session.status === 'approved'
                          ? 'cloud_done'
                          : session.status === 'needs_review'
                          ? 'sync'
                          : 'cloud_done'
                      }
                      className={`text-[15px] ${
                        session.status === 'approved'
                          ? 'text-success'
                          : session.status === 'needs_review'
                          ? 'text-warning'
                          : 'text-primary-blue'
                      }`}
                    />
                    {session.status === 'approved'
                      ? 'Synced'
                      : session.status === 'needs_review'
                      ? 'Pending approval'
                      : 'Timetable synced'}
                  </span>

                  {session.status === 'approved' ? (
                    <button
                      type="button"
                      onClick={() => openSessionAction(session)}
                      className="min-h-[44px] px-lg py-sm bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center gap-xs hover:bg-soft-cyan"
                    >
                      <span>View summary</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openSessionAction(session)}
                      className="min-h-[44px] px-lg py-sm bg-primary text-on-primary rounded-lg font-label text-label-md inline-flex items-center gap-xs hover:opacity-95"
                    >
                      <Icon
                        name={
                          session.status === 'needs_review' ? 'fact_check' : 'play_circle'
                        }
                        className="text-[18px]"
                      />
                      <span>
                        {session.status === 'needs_review'
                          ? 'Review session'
                          : 'Start attendance'}
                      </span>
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
