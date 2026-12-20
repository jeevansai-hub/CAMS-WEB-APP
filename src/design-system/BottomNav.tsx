import React from 'react';
import { Icon } from './Icon';

export type NavTabId = 'home' | 'attendance' | 'students' | 'more';

interface BottomNavProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
}

const NAV_ITEMS: Array<{ id: NavTabId; label: string; icon: string }> = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'attendance', label: 'Attendance', icon: 'event_available' },
  { id: 'students', label: 'Students', icon: 'group' },
  { id: 'more', label: 'More', icon: 'more_horiz' },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="md:hidden sticky bottom-0 z-30 w-full mt-auto bg-surface/95 backdrop-blur-sm border-t border-outline shadow-[0_-2px_12px_rgba(18,48,71,0.06)] px-sm pt-sm pb-[max(0.5rem,env(safe-area-inset-bottom))] shrink-0"
    >
      <ul className="grid grid-cols-4 items-center gap-xs">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === activeTab;
          return (
            <li key={item.id} className="min-w-0">
              <button
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[54px] px-xs py-1.5 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue ${
                  isActive
                    ? 'bg-primary-container text-primary-blue'
                    : 'text-on-surface-variant hover:bg-surface-variant'
                }`}
              >
                <Icon name={item.icon} className="text-[22px] shrink-0" filled={isActive} />
                <span
                  className={`font-caption text-[11px] leading-tight whitespace-nowrap truncate max-w-full ${
                    isActive
                      ? 'text-on-primary-container font-semibold'
                      : 'text-on-surface-variant font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
