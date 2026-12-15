import React, { createContext, useContext, useEffect, useState } from 'react';
import type { NavTabId } from '@/design-system/BottomNav';

export type RouteId =
  | 'splash'
  | 'signin'
  | 'faculty-home'
  | 'attendance-list'
  | 'start-session'
  | 'attendance-processing'
  | 'attendance-review'
  | 'attendance-approval'
  | 'onboarding-entry'
  | 'academic-scope'
  | 'reg-entry'
  | 'ecap-loading'
  | 'ecap-record'
  | 'identity-confirm'
  | 'onboarding-consent'
  | 'onboarding-scan'
  | 'onboarding-complete'
  | 'students-directory'
  | 'student-detail'
  | 'reports'
  | 'more';

interface RouterContextValue {
  route: RouteId;
  history: RouteId[];
  navigate: (to: RouteId, options?: { replace?: boolean }) => void;
  goBack: (fallback?: RouteId) => void;
  switchTab: (tab: NavTabId) => void;
  activeTab: NavTabId;
}

const RouterContext = createContext<RouterContextValue | null>(null);

const TAB_TO_ROUTE: Record<NavTabId, RouteId> = {
  home: 'faculty-home',
  attendance: 'attendance-list',
  students: 'students-directory',
  more: 'more',
};

export function getActiveTabForRoute(route: RouteId): NavTabId {
  switch (route) {
    case 'faculty-home':
      return 'home';
    case 'attendance-list':
    case 'start-session':
    case 'attendance-processing':
    case 'attendance-review':
    case 'attendance-approval':
      return 'attendance';
    case 'students-directory':
    case 'student-detail':
    case 'onboarding-entry':
    case 'academic-scope':
    case 'reg-entry':
    case 'ecap-loading':
    case 'ecap-record':
    case 'identity-confirm':
    case 'onboarding-consent':
    case 'onboarding-scan':
    case 'onboarding-complete':
      return 'students';
    case 'reports':
    case 'more':
      return 'more';
    default:
      return 'home';
  }
}

export const RouterProvider: React.FC<{
  initialRoute: RouteId;
  children: React.ReactNode;
}> = ({ initialRoute, children }) => {
  const [history, setHistory] = useState<RouteId[]>([initialRoute]);
  const route = history[history.length - 1];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [route]);

  const navigate = (to: RouteId, options?: { replace?: boolean }) => {
    setHistory((prev) => {
      if (options?.replace) {
        return [...prev.slice(0, -1), to];
      }
      if (prev[prev.length - 1] === to) return prev;
      return [...prev, to];
    });
  };

  const goBack = (fallback: RouteId = 'faculty-home') => {
    setHistory((prev) => {
      if (prev.length <= 1) return [fallback];
      return prev.slice(0, -1);
    });
  };

  const switchTab = (tab: NavTabId) => {
    setHistory([TAB_TO_ROUTE[tab]]);
  };

  const activeTab = getActiveTabForRoute(route);

  return (
    <RouterContext.Provider
      value={{ route, history, navigate, goBack, switchTab, activeTab }}
    >
      {children}
    </RouterContext.Provider>
  );
};

export const useRouter = () => {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
};
