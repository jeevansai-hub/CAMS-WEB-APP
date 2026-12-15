import React, { useMemo, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { BottomNav } from '@/design-system/BottomNav';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';

interface StudentsDirectoryScreenProps {
  onOpenNotifications: () => void;
  onOpenProfile: () => void;
}

export const StudentsDirectoryScreen: React.FC<StudentsDirectoryScreenProps> = ({
  onOpenNotifications,
  onOpenProfile,
}) => {
  const {
    faculty,
    ecapDirectory,
    permissions,
    unreadCount,
    lookupEcapStudent,
    selectEcapStudent,
  } = useAppState();
  const { navigate, switchTab, activeTab } = useRouter();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'onboarded'>('all');

  const filtered = useMemo(() => {
    return ecapDirectory.filter((st) => {
      if (filter === 'pending' && st.faceOnboarded) return false;
      if (filter === 'onboarded' && !st.faceOnboarded) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          st.name.toLowerCase().includes(q) ||
          st.regNumber.toLowerCase().includes(q) ||
          st.section.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ecapDirectory, filter, search]);

  const pendingCount = ecapDirectory.filter((s) => !s.faceOnboarded).length;

  return (
    <div className="flex-1 min-h-[100dvh] w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Students"
        mode="root"
        unreadCount={unreadCount}
        onOpenNotifications={onOpenNotifications}
        onOpenProfile={onOpenProfile}
        initials={faculty.initials}
      />

      <main className="flex-1 px-page-margin pt-20 pb-28 flex flex-col gap-lg">
        <section className="flex items-center justify-between gap-sm pt-xs">
          <div className="flex flex-col gap-xs">
            <h1 className="font-headline text-headline-lg text-on-surface">
              Student directory
            </h1>
            <p className="font-label text-label-sm text-on-surface-variant tabular-nums">
              {pendingCount} pending face onboarding
            </p>
          </div>
          {permissions.canOnboardStudent && (
            <button
              type="button"
              onClick={() => navigate('onboarding-entry')}
              className="min-h-[44px] px-md py-xs bg-primary text-on-primary rounded-lg font-label text-label-sm inline-flex items-center gap-xs hover:opacity-95 shrink-0"
            >
              <Icon name="person_add" className="text-[18px]" />
              <span>Onboard</span>
            </button>
          )}
        </section>

        <section className="flex flex-col gap-sm">
          <div className="relative flex items-center">
            <Icon
              name="search"
              className="text-[20px] text-on-surface-variant absolute left-3 pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search registration number or name"
              className="min-h-[44px] w-full pl-10 pr-md py-sm bg-surface border border-outline rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary-blue focus:ring-2 focus:ring-primary-container focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-xs">
            {(
              [
                { id: 'all', label: `All (${ecapDirectory.length})` },
                { id: 'pending', label: `Pending (${pendingCount})` },
                {
                  id: 'onboarded',
                  label: `Onboarded (${ecapDirectory.length - pendingCount})`,
                },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={`min-h-[36px] px-md py-xs rounded-full font-label text-label-sm transition-colors ${
                  filter === chip.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline text-on-surface-variant hover:bg-primary-container'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-sm">
          {filtered.map((student) => (
            <article
              key={student.regNumber}
              className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex items-center justify-between gap-md"
            >
              <div className="flex flex-col gap-xs min-w-0">
                <span className="font-label text-label-sm text-primary tabular-nums">
                  {student.regNumber}
                </span>
                <h2 className="font-title text-title-lg text-on-surface truncate">
                  {student.name}
                </h2>
                <span className="font-caption text-caption text-on-surface-variant">
                  {student.section} · {student.program}
                </span>
              </div>

              <div className="flex flex-col items-end gap-xs shrink-0">
                {student.faceOnboarded ? (
                  <Badge variant="success" icon="check_circle">
                    Onboarded
                  </Badge>
                ) : (
                  <Badge variant="warning" icon="schedule">
                    Pending scan
                  </Badge>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (student.faceOnboarded) {
                      selectEcapStudent(student.regNumber);
                      navigate('student-detail');
                    } else {
                      lookupEcapStudent(student.regNumber);
                      navigate('ecap-record');
                    }
                  }}
                  className="min-h-[44px] px-xs font-label text-label-sm text-primary hover:underline"
                >
                  {student.faceOnboarded ? 'View PNGs & details' : 'Start scan'}
                </button>
              </div>
            </article>
          ))}
        </section>
      </main>

      <BottomNav activeTab={activeTab} onSelectTab={switchTab} />
    </div>
  );
};
