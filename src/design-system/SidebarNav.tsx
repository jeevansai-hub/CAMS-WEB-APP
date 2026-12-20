import React from 'react';
import { Icon } from './Icon';
import type { RouteId } from '@/app/router';
import type { InstitutionalRole } from '@/state/types';

export interface SidebarItem {
  id: string;
  label: string;
  icon: string;
  route: RouteId;
  badge?: string | number;
  group: 'workspace' | 'governance' | 'directory';
}

interface SidebarNavProps {
  activeRoute: RouteId;
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigate: (route: RouteId) => void;
  userName: string;
  userInitials: string;
  userRole: InstitutionalRole;
  department: string;
  pendingReviewCount: number;
  pendingOnboardCount: number;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeRoute,
  collapsed,
  mobileOpen,
  onToggleCollapse,
  onCloseMobile,
  onNavigate,
  userName,
  userInitials,
  userRole,
  department,
  pendingReviewCount,
  pendingOnboardCount,
}) => {
  const items: SidebarItem[] = [
    { id: 'overview', label: 'Command Center', icon: 'dashboard', route: 'faculty-home', group: 'workspace' },
    { id: 'sessions', label: 'Live Sessions', icon: 'fact_check', route: 'attendance-list', badge: pendingReviewCount > 0 ? pendingReviewCount : undefined, group: 'workspace' },
    { id: 'start', label: 'Start Capture', icon: 'sensors', route: 'start-session', group: 'workspace' },
    { id: 'approvals', label: 'Approvals & Revisions', icon: 'verified', route: 'attendance-approval', badge: pendingReviewCount > 0 ? pendingReviewCount : undefined, group: 'governance' },
    { id: 'reports', label: 'Analytics & Reports', icon: 'analytics', route: 'reports', group: 'governance' },
    { id: 'students', label: 'Student Directory', icon: 'groups', route: 'students-directory', group: 'directory' },
    { id: 'onboard', label: 'Face Onboarding', icon: 'face', route: 'onboarding-entry', badge: pendingOnboardCount > 0 ? pendingOnboardCount : undefined, group: 'directory' },
    { id: 'more', label: 'Audit & Settings', icon: 'admin_panel_settings', route: 'more', group: 'directory' },
  ];

  const groups: Array<{ key: SidebarItem['group']; title: string }> = [
    { key: 'workspace', title: 'Workspace' },
    { key: 'governance', title: 'Governance & Insights' },
    { key: 'directory', title: 'Directory & Audit' },
  ];

  const handleSelect = (route: RouteId) => {
    onNavigate(route);
    onCloseMobile();
  };

  const renderRailContent = (isDrawer: boolean) => {
    const isCompact = !isDrawer && collapsed;
    return (
      <div className="flex flex-col h-full bg-surface text-on-surface select-none">
        {/* Brand Header + Collapse Toggle */}
        <div className="h-[64px] px-md border-b border-outline flex items-center justify-between gap-sm shrink-0">
          {!isCompact && (
            <div className="flex items-center gap-sm min-w-0">
              <span className="w-9 h-9 rounded-lg bg-primary text-on-primary inline-flex items-center justify-center font-title text-label-lg shrink-0 shadow-sm">
                VC
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[14px] font-bold text-on-surface truncate leading-tight">
                  Vignan CAMS
                </span>
                <span className="font-mono text-[10px] text-on-surface-variant truncate">
                  Enterprise Portal
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={isDrawer ? onCloseMobile : onToggleCollapse}
            aria-label={isDrawer ? 'Close navigation panel' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-9 h-9 rounded-lg border border-outline bg-surface-variant hover:bg-primary-container text-on-surface inline-flex items-center justify-center shrink-0 transition-colors mx-auto"
          >
            <Icon
              name={isDrawer ? 'close' : collapsed ? 'chevron_right' : 'chevron_left'}
              className="text-[20px] text-primary"
            />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav aria-label="Primary sidebar navigation" className="flex-1 overflow-y-auto px-sm py-md flex flex-col gap-lg">
          {groups.map((grp) => {
            const grpItems = items.filter((i) => i.group === grp.key);
            return (
              <div key={grp.key} className="flex flex-col gap-1">
                {!isCompact && (
                  <span className="px-sm pb-1 font-label text-[10px] uppercase tracking-wider text-on-surface-variant font-semibold">
                    {grp.title}
                  </span>
                )}
                {grpItems.map((item) => {
                  const active = activeRoute === item.route;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.route)}
                      title={isCompact ? item.label : undefined}
                      className={`relative min-h-[42px] px-sm rounded-lg flex items-center gap-sm transition-colors ${
                        isCompact ? 'justify-center' : 'justify-between'
                      } ${
                        active
                          ? 'bg-primary-container text-primary font-semibold'
                          : 'text-on-surface-variant hover:bg-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary"
                        />
                      )}
                      <div className="flex items-center gap-sm min-w-0">
                        <Icon
                          name={item.icon}
                          className={`text-[20px] shrink-0 ${
                            active ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        />
                        {!isCompact && (
                          <span className="font-label text-[13px] truncate">
                            {item.label}
                          </span>
                        )}
                      </div>
                      {!isCompact && item.badge !== undefined && (
                        <span
                          className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] font-semibold tabular-nums shrink-0 ${
                            active
                              ? 'bg-primary text-on-primary'
                              : 'bg-warning-container text-warning'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Bottom Role & Scope Card */}
        <div className="p-sm border-t border-outline shrink-0">
          <div
            className={`rounded-lg bg-surface-variant border border-outline p-sm flex items-center gap-sm ${
              isCompact ? 'justify-center' : ''
            }`}
          >
            <span className="w-9 h-9 rounded-full bg-primary-container border border-muted-blue text-primary font-title text-label-md inline-flex items-center justify-center shrink-0">
              {userInitials}
            </span>
            {!isCompact && (
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[12px] font-semibold text-on-surface truncate">
                  {userName}
                </span>
                <span className="font-mono text-[10px] text-primary truncate">
                  {userRole} · {department}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop & Tablet Persistent Collapsible Left Rail */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-r border-outline bg-surface sticky top-0 h-[100dvh] transition-[width] duration-200 ease-out z-30 ${
          collapsed ? 'w-[72px]' : 'w-[252px]'
        }`}
      >
        {renderRailContent(false)}
      </aside>

      {/* Mobile Slide-Over Left Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            aria-hidden="true"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#123047]/45 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-[272px] max-w-[82vw] h-full bg-surface border-r border-outline shadow-2xl">
            {renderRailContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
