import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ECAP_DIRECTORY,
  INITIAL_FACULTY,
  INITIAL_NOTIFICATIONS,
  INITIAL_SCOPE,
  INITIAL_SESSIONS,
} from './seedData';
import type {
  AcademicScope,
  AppNotification,
  ClassSession,
  EcapStudentRecord,
  FacultyProfile,
  StudentAttendanceStatus,
} from './types';

interface AppState {
  isAuthenticated: boolean;
  faculty: FacultyProfile;
  sessions: ClassSession[];
  activeSessionId: string;
  ecapDirectory: EcapStudentRecord[];
  onboardingScope: AcademicScope;
  onboardingRegNumber: string;
  selectedEcapStudent: EcapStudentRecord | null;
  notifications: AppNotification[];
}

interface AppStateContextValue extends AppState {
  activeSession: ClassSession;
  unreadCount: number;
  signIn: (employeeId: string) => void;
  signOut: () => void;
  selectSession: (sessionId: string) => void;
  startSessionProcessing: (sessionId: string) => void;
  completeSessionProcessing: (sessionId: string) => void;
  cancelSessionProcessing: (sessionId: string) => void;
  updateStudentStatus: (
    sessionId: string,
    regNumber: string,
    newStatus: StudentAttendanceStatus,
    reason?: string
  ) => void;
  approveSession: (sessionId: string) => void;
  setOnboardingScope: (scope: AcademicScope) => void;
  lookupEcapStudent: (regNumber: string) => EcapStudentRecord;
  completeStudentOnboarding: (regNumber: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  resetDemoState: () => void;
}

const STORAGE_KEY = 'vignan_scams_mobile_state_v1';

const getInitialState = (): AppState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.sessions) && parsed.faculty) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage parse errors and fall back to seed data
  }
  return {
    isAuthenticated: false,
    faculty: INITIAL_FACULTY,
    sessions: INITIAL_SESSIONS,
    activeSessionId: 'cs301',
    ecapDirectory: INITIAL_ECAP_DIRECTORY,
    onboardingScope: INITIAL_SCOPE,
    onboardingRegNumber: '22L31A0514',
    selectedEcapStudent: INITIAL_ECAP_DIRECTORY[0],
    notifications: INITIAL_NOTIFICATIONS,
  };
};

const AppStateContext = createContext<AppStateContextValue | null>(null);

export const AppStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AppState>(getInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const activeSession = useMemo(() => {
    return (
      state.sessions.find((s) => s.id === state.activeSessionId) ?? state.sessions[0]
    );
  }, [state.sessions, state.activeSessionId]);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => n.unread).length,
    [state.notifications]
  );

  const signIn = (employeeId: string) => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      faculty: {
        ...prev.faculty,
        employeeId: employeeId.trim() || prev.faculty.employeeId,
      },
    }));
  };

  const signOut = () => {
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
    }));
  };

  const selectSession = (sessionId: string) => {
    setState((prev) => ({ ...prev, activeSessionId: sessionId }));
  };

  const startSessionProcessing = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      activeSessionId: sessionId,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId ? { ...s, status: 'processing', updatedLabel: 'Capturing now' } : s
      ),
    }));
  };

  const completeSessionProcessing = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, status: 'needs_review', updatedLabel: 'Ready for review' }
          : s
      ),
    }));
  };

  const cancelSessionProcessing = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, status: 'not_started', updatedLabel: 'Scheduled today' }
          : s
      ),
    }));
  };

  const updateStudentStatus = (
    sessionId: string,
    regNumber: string,
    newStatus: StudentAttendanceStatus,
    reason?: string
  ) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => {
        if (session.id !== sessionId) return session;
        const target = session.students.find((st) => st.regNumber === regNumber);
        if (!target || target.status === newStatus) return session;

        const updatedStudents = session.students.map((st) => {
          if (st.regNumber !== regNumber) return st;
          const isManual = newStatus !== st.originalStatus || Boolean(reason?.trim());
          return {
            ...st,
            status: newStatus,
            manualOverride: isManual,
            overrideReason: reason?.trim() || st.overrideReason,
          };
        });

        // Adjust aggregate counts relative to the delta so 64-student totals stay consistent
        let presentDelta = 0;
        let absentDelta = 0;
        let uncertainDelta = 0;

        if (target.status === 'present') presentDelta -= 1;
        if (target.status === 'absent') absentDelta -= 1;
        if (target.status === 'uncertain') uncertainDelta -= 1;

        if (newStatus === 'present') presentDelta += 1;
        if (newStatus === 'absent') absentDelta += 1;
        if (newStatus === 'uncertain') uncertainDelta += 1;

        return {
          ...session,
          presentCount: Math.max(0, session.presentCount + presentDelta),
          absentCount: Math.max(0, session.absentCount + absentDelta),
          uncertainCount: Math.max(0, session.uncertainCount + uncertainDelta),
          manualChangesCount: updatedStudents.filter((st) => st.manualOverride).length,
          students: updatedStudents,
        };
      }),
    }));
  };

  const approveSession = (sessionId: string) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              status: 'approved',
              uncertainCount: 0,
              updatedLabel: 'Approved · Just now',
            }
          : s
      ),
    }));
  };

  const setOnboardingScope = (scope: AcademicScope) => {
    setState((prev) => ({ ...prev, onboardingScope: scope }));
  };

  const lookupEcapStudent = (regNumber: string): EcapStudentRecord => {
    const normalized = regNumber.trim().toUpperCase();
    const existing = state.ecapDirectory.find((r) => r.regNumber === normalized);
    const record: EcapStudentRecord = existing ?? {
      regNumber: normalized,
      name: 'Sriya Lakshmi V.',
      program: state.onboardingScope.program === 'BTech-CSE' ? 'B.Tech — CSE' : 'B.Tech — CSE',
      batch: state.onboardingScope.batch.replace('-', '–'),
      yearSemester:
        state.onboardingScope.semester === 'III-V'
          ? 'III Year · Semester V'
          : 'IV Year · Semester VII',
      section: state.onboardingScope.section || 'CSE-A',
      enrollmentStatus: 'Active',
      verifiedAt: '14 Dec 2026, 09:45 AM',
      faceOnboarded: false,
    };

    setState((prev) => ({
      ...prev,
      onboardingRegNumber: normalized,
      selectedEcapStudent: record,
      ecapDirectory: existing ? prev.ecapDirectory : [record, ...prev.ecapDirectory],
    }));

    return record;
  };

  const completeStudentOnboarding = (regNumber: string) => {
    const normalized = regNumber.trim().toUpperCase();
    setState((prev) => ({
      ...prev,
      ecapDirectory: prev.ecapDirectory.map((st) =>
        st.regNumber === normalized ? { ...st, faceOnboarded: true } : st
      ),
      selectedEcapStudent:
        prev.selectedEcapStudent?.regNumber === normalized
          ? { ...prev.selectedEcapStudent, faceOnboarded: true }
          : prev.selectedEcapStudent,
    }));
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, unread: false } : n
      ),
    }));
  };

  const markAllNotificationsRead = () => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
  };

  const resetDemoState = () => {
    const fresh: AppState = {
      isAuthenticated: true,
      faculty: INITIAL_FACULTY,
      sessions: INITIAL_SESSIONS,
      activeSessionId: 'cs301',
      ecapDirectory: INITIAL_ECAP_DIRECTORY,
      onboardingScope: INITIAL_SCOPE,
      onboardingRegNumber: '22L31A0514',
      selectedEcapStudent: INITIAL_ECAP_DIRECTORY[0],
      notifications: INITIAL_NOTIFICATIONS,
    };
    setState(fresh);
  };

  return (
    <AppStateContext.Provider
      value={{
        ...state,
        activeSession,
        unreadCount,
        signIn,
        signOut,
        selectSession,
        startSessionProcessing,
        completeSessionProcessing,
        cancelSessionProcessing,
        updateStudentStatus,
        approveSession,
        setOnboardingScope,
        lookupEcapStudent,
        completeStudentOnboarding,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoState,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
};

export const useAppState = () => {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
};
