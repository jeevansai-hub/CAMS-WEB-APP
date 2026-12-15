import React from 'react';
import { Icon } from './Icon';

export type NavTabId = 'home' | 'attendance' | 'students' | 'reports' | 'more';

interface BottomNavProps {
  activeTab: NavTabId;
  onSelectTab: (tab: NavTabId) => void;
}

const NAV_ITEMS: Array<{ id: NavTabId; label: string; icon: string }> = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'attendance', label: 'Attendance', icon: 'event_available' },
  { id: 'students', label: 'Students', icon: 'group' },
  { id: 'reports', label: 'Reports', icon: 'bar_chart' },
  { id: 'more', label: 'More', icon: 'more_horiz' },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-30 bg-surface border-t border-outline shadow-[0_-2px_12px_rgba(18,48,71,0.05)] px-sm py-xs shrink-0"
    >
      <ul className="grid grid-cols-5 items-center gap-xs">
        {NAV_ITEMS.map((item) => {
          const isActive = item.id === activeTab;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[48px] px-xs py-xs rounded-lg flex flex-col items-center justify-center gap-xs transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-blue ${
                  isActive
                    ? 'bg-primary-container text-primary-blue'
                    : 'text-on-surface-variant hover:bg-surface-variant'
                }`}
              >
                <Icon name={item.icon} className="text-[22px]" filled={isActive} />
                <span
                  className={`font-caption text-caption ${
                    isActive ? 'text-on-primary-container font-medium' : 'text-on-surface-variant'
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
