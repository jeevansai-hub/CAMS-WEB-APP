import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_ECAP_DIRECTORY,
  INITIAL_FACULTY,
  INITIAL_NOTIFICATIONS,
  INITIAL_SCOPE,
  INITIAL_SESSIONS,
  INITIAL_SETTINGS,
} from './seedData';
import type {
  AcademicScope,
  AppNotification,
  AppSettings,
  AuditActionType,
  AuditLogEntry,
  ClassSession,
  EcapStudentRecord,
  FaceExtractionRecord,
  FacultyProfile,
  RolePermissions,
  StudentAttendanceStatus,
} from './types';
import { buildRolePermissions } from '@/services/rbac';
import {
  authenticateUser,
  getCurrentBetterAuthSession,
  signOutUser,
} from '@/services/authService';
import {
  addNotificationToFirestore,
  markNotificationReadInFirestore,
  resetFirestoreSeed,
  saveSessionToFirestore,
  saveStudentToFirestore,
  seedFirestoreIfEmpty,
  subscribeToAuditLogs,
  subscribeToNotifications,
  subscribeToSessions,
  subscribeToStudents,
  writeAuditLogToFirestore,
} from '@/services/firestoreService';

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
  auditLogs: AuditLogEntry[];
  settings: AppSettings;
  firestoreConnected: boolean;
}

interface AppStateContextValue extends AppState {
  activeSession: ClassSession;
  unreadCount: number;
  permissions: RolePermissions;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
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
  selectEcapStudent: (regNumber: string) => void;
  completeStudentOnboarding: (regNumber: string, extraction?: FaceExtractionRecord) => void;
  logScanViolation: (regNumber: string, code: string, detail: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetDemoState: () => void;
}

const STORAGE_KEY = 'vignan_scams_mobile_state_v2';

function mergeDirectoryWithSeeds(existing?: EcapStudentRecord[]): EcapStudentRecord[] {
  const realMap = new Map<string, EcapStudentRecord>();
  for (const seed of INITIAL_ECAP_DIRECTORY) {
    realMap.set(seed.regNumber.toUpperCase(), seed);
  }
  if (existing) {
    for (const item of existing) {
      const key = item.regNumber.toUpperCase();
      if (realMap.has(key)) {
        realMap.set(key, item);
      }
    }
  }
  return Array.from(realMap.values());
}

const getInitialState = (): AppState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.sessions) && parsed.faculty) {
        return {
          isAuthenticated: Boolean(parsed.isAuthenticated),
          faculty: parsed.faculty,
          sessions: parsed.sessions,
          activeSessionId: parsed.activeSessionId ?? 'cs301',
          ecapDirectory: mergeDirectoryWithSeeds(parsed.ecapDirectory),
          onboardingScope: parsed.onboardingScope ?? INITIAL_SCOPE,
          onboardingRegNumber:
            parsed.onboardingRegNumber &&
            !parsed.onboardingRegNumber.startsWith('22L31A') &&
            parsed.onboardingRegNumber !== '23L31A0409'
              ? parsed.onboardingRegNumber
              : '24L31A5414',
          selectedEcapStudent:
            parsed.selectedEcapStudent &&
            !parsed.selectedEcapStudent.regNumber.startsWith('22L31A') &&
            parsed.selectedEcapStudent.regNumber !== '23L31A0409'
              ? parsed.selectedEcapStudent
              : INITIAL_ECAP_DIRECTORY[0],
          notifications: parsed.notifications ?? INITIAL_NOTIFICATIONS,
          auditLogs: parsed.auditLogs ?? INITIAL_AUDIT_LOGS,
          settings: parsed.settings ?? INITIAL_SETTINGS,
          firestoreConnected: false,
        };
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return {
    isAuthenticated: false,
    faculty: INITIAL_FACULTY,
    sessions: INITIAL_SESSIONS,
    activeSessionId: 'cs301',
    ecapDirectory: INITIAL_ECAP_DIRECTORY,
    onboardingScope: INITIAL_SCOPE,
    onboardingRegNumber: '24L31A5414',
    selectedEcapStudent: INITIAL_ECAP_DIRECTORY[0],
    notifications: INITIAL_NOTIFICATIONS,
    auditLogs: INITIAL_AUDIT_LOGS,
    settings: INITIAL_SETTINGS,
    firestoreConnected: false,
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

  // Real-time Cloud Firestore subscriptions + automatic seed
  useEffect(() => {
    let active = true;
    seedFirestoreIfEmpty(
      INITIAL_SESSIONS,
      INITIAL_ECAP_DIRECTORY,
      INITIAL_NOTIFICATIONS,
      INITIAL_AUDIT_LOGS[0]
    ).then((ok) => {
      if (active && ok) {
        setState((prev) => ({ ...prev, firestoreConnected: true }));
      }
    });

    const unsubSessions = subscribeToSessions(
      (sessions) => {
        if (!active) return;
        setState((prev) => ({ ...prev, sessions, firestoreConnected: true }));
      },
      () => {
        if (!active) return;
        setState((prev) => ({ ...prev, firestoreConnected: false }));
      }
    );

    const unsubStudents = subscribeToStudents(
      (ecapDirectory) => {
        if (!active) return;
        setState((prev) => ({
          ...prev,
          ecapDirectory: mergeDirectoryWithSeeds(ecapDirectory),
          firestoreConnected: true,
        }));
      },
      () => {}
    );

    const unsubNotifs = subscribeToNotifications(
      (notifications) => {
        if (!active) return;
        setState((prev) => ({ ...prev, notifications }));
      },
      () => {}
    );

    const unsubAudit = subscribeToAuditLogs(
      (auditLogs) => {
        if (!active) return;
        setState((prev) => ({ ...prev, auditLogs }));
      },
      () => {}
    );

    return () => {
      active = false;
      unsubSessions();
      unsubStudents();
      unsubNotifs();
      unsubAudit();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void getCurrentBetterAuthSession().then((profile) => {
      if (active && profile) {
        setState((prev) => ({
          ...prev,
          isAuthenticated: true,
          faculty: profile,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const activeSession = useMemo(() => {
    return state.sessions.find((s) => s.id === state.activeSessionId) ?? state.sessions[0];
  }, [state.sessions, state.activeSessionId]);

  const unreadCount = useMemo(
    () => state.notifications.filter((n) => n.unread).length,
    [state.notifications]
  );

  const permissions = useMemo(
    () =>
      buildRolePermissions(
        state.faculty.role,
        state.faculty.department,
        state.faculty.assignedSections
      ),
    [state.faculty.role, state.faculty.department, state.faculty.assignedSections]
  );

  const recordAudit = (
    actor: FacultyProfile,
    action: AuditActionType,
    targetType: AuditLogEntry['targetType'],
    targetId: string,
    summary: string
  ) => {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      action,
      actorName: actor.name,
      actorId: actor.employeeId,
      actorRole: actor.role,
      targetType,
      targetId,
      summary,
      timestampIso: new Date().toISOString(),
      timeLabel: 'Just now',
    };
    setState((prev) => ({
      ...prev,
      auditLogs: [entry, ...prev.auditLogs].slice(0, 50),
    }));
    void writeAuditLogToFirestore(entry);
  };

  const pushNotification = (
    title: string,
    detail: string,
    targetRoute?: AppNotification['targetRoute'],
    targetSessionId?: string
  ) => {
    const notif: AppNotification = {
      id: `notif-${Date.now()}`,
      title,
      detail,
      timeLabel: 'Just now',
      unread: true,
      createdAt: Date.now(),
      targetRoute,
      targetSessionId,
    };
    setState((prev) => ({
      ...prev,
      notifications: [notif, ...prev.notifications],
    }));
    void addNotificationToFirestore(notif);
  };

  const signIn = async (identifier: string, password: string) => {
    const { profile } = await authenticateUser(identifier, password);
    setState((prev) => ({
      ...prev,
      isAuthenticated: true,
      faculty: profile,
    }));
    recordAudit(
      profile,
      'AUTH_LOGIN',
      'auth',
      profile.employeeId,
      `Signed in as ${profile.name} (${profile.roleTitle}, ${profile.authProvider} auth).`
    );
  };

  const signOut = async () => {
    const currentActor = state.faculty;
    recordAudit(
      currentActor,
      'AUTH_LOGOUT',
      'auth',
      currentActor.employeeId,
      `Signed out of institutional session.`
    );
    await signOutUser();
    setState((prev) => ({
      ...prev,
      isAuthenticated: false,
    }));
  };

  const selectSession = (sessionId: string) => {
    setState((prev) => ({ ...prev, activeSessionId: sessionId }));
  };

  const startSessionProcessing = (sessionId: string) => {
    if (!permissions.canStartSession) return;
    let updated: ClassSession | undefined;
    setState((prev) => ({
      ...prev,
      activeSessionId: sessionId,
      sessions: prev.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        updated = { ...s, status: 'processing', updatedLabel: 'Capturing now' };
        return updated;
      }),
    }));
    if (updated) void saveSessionToFirestore(updated);
    recordAudit(
      state.faculty,
      'SESSION_STARTED',
      'session',
      sessionId.toUpperCase(),
      `Started classroom attendance capture for ${updated?.courseName ?? sessionId}.`
    );
  };

  const completeSessionProcessing = (sessionId: string) => {
    let updated: ClassSession | undefined;
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        updated = { ...s, status: 'needs_review', updatedLabel: 'Ready for review' };
        return updated;
      }),
    }));
    if (updated) void saveSessionToFirestore(updated);
  };

  const cancelSessionProcessing = (sessionId: string) => {
    let updated: ClassSession | undefined;
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        updated = { ...s, status: 'not_started', updatedLabel: 'Scheduled today' };
        return updated;
      }),
    }));
    if (updated) void saveSessionToFirestore(updated);
    recordAudit(
      state.faculty,
      'SESSION_CANCELLED',
      'session',
      sessionId.toUpperCase(),
      `Cancelled active attendance capture before completion.`
    );
  };

  const updateStudentStatus = (
    sessionId: string,
    regNumber: string,
    newStatus: StudentAttendanceStatus,
    reason?: string
  ) => {
    if (!permissions.canOverrideAttendance) return;
    let updatedSession: ClassSession | undefined;
    let studentName = regNumber;
    let prevStatus = '';

    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((session) => {
        if (session.id !== sessionId) return session;
        const target = session.students.find((st) => st.regNumber === regNumber);
        if (!target || target.status === newStatus) return session;

        studentName = target.name;
        prevStatus = target.status;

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

        let presentDelta = 0;
        let absentDelta = 0;
        let uncertainDelta = 0;

        if (target.status === 'present') presentDelta -= 1;
        if (target.status === 'absent') absentDelta -= 1;
        if (target.status === 'uncertain') uncertainDelta -= 1;

        if (newStatus === 'present') presentDelta += 1;
        if (newStatus === 'absent') absentDelta += 1;
        if (newStatus === 'uncertain') uncertainDelta += 1;

        updatedSession = {
          ...session,
          presentCount: Math.max(0, session.presentCount + presentDelta),
          absentCount: Math.max(0, session.absentCount + absentDelta),
          uncertainCount: Math.max(0, session.uncertainCount + uncertainDelta),
          manualChangesCount: updatedStudents.filter((st) => st.manualOverride).length,
          students: updatedStudents,
        };
        return updatedSession;
      }),
    }));

    if (updatedSession) {
      void saveSessionToFirestore(updatedSession);
      recordAudit(
        state.faculty,
        'ATTENDANCE_OVERRIDE',
        'student',
        regNumber,
        `${studentName} (${regNumber}) changed ${prevStatus} → ${newStatus}${
          reason?.trim() ? ` — Reason: ${reason.trim()}` : ''
        }.`
      );
    }
  };

  const approveSession = (sessionId: string) => {
    if (!permissions.canApproveAttendance) return;
    let updated: ClassSession | undefined;
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        updated = {
          ...s,
          status: 'approved',
          uncertainCount: 0,
          updatedLabel: 'Approved · Just now',
          approvedBy: prev.faculty.name,
          approvedAt: nowTime,
        };
        return updated;
      }),
    }));

    if (updated) {
      void saveSessionToFirestore(updated);
      recordAudit(
        state.faculty,
        'SESSION_APPROVED',
        'session',
        `${updated.courseCode} · ${updated.section}`,
        `Approved ${updated.courseName} (${updated.presentCount} Present, ${updated.absentCount} Absent) and queued ECAP sync.`
      );
      pushNotification(
        `${updated.courseCode} (${updated.section}) approved`,
        `${updated.presentCount} Present, ${updated.absentCount} Absent locked and synced to ECAP.`,
        'reports',
        updated.id
      );
    }
  };

  const setOnboardingScope = (scope: AcademicScope) => {
    setState((prev) => ({ ...prev, onboardingScope: scope }));
  };

  const lookupEcapStudent = (regNumber: string): EcapStudentRecord => {
    const normalized = regNumber.trim().toUpperCase();
    const existing = state.ecapDirectory.find((r) => r.regNumber === normalized);
    const dept = state.onboardingScope.department || 'CSE';
    const progMap: Record<string, string> = {
      CSE: 'B.Tech — CSE',
      ECE: 'B.Tech — ECE',
      IT: 'B.Tech — IT',
      AIDS: 'B.Tech — AI & DS',
    };
    const record: EcapStudentRecord = existing ?? {
      regNumber: normalized,
      name: 'Sriya Lakshmi V.',
      department: dept,
      program: progMap[dept] ?? `B.Tech — ${dept}`,
      batch: state.onboardingScope.batch.replace('-', '–'),
      yearSemester:
        state.onboardingScope.semester === 'III-V'
          ? 'III Year · Semester V'
          : state.onboardingScope.semester === 'II-III'
          ? 'II Year · Semester III'
          : 'IV Year · Semester VII',
      section: state.onboardingScope.section || `${dept}-A`,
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

    if (!existing) void saveStudentToFirestore(record);
    recordAudit(
      state.faculty,
      'STUDENT_ECAP_LOOKUP',
      'student',
      normalized,
      `Queried read-only ECAP record for ${record.name} (${normalized}).`
    );
    return record;
  };

  const selectEcapStudent = (regNumber: string) => {
    const found = state.ecapDirectory.find((r) => r.regNumber === regNumber);
    if (found) {
      setState((prev) => ({ ...prev, selectedEcapStudent: found }));
    }
  };

  const completeStudentOnboarding = (
    regNumber: string,
    extraction?: FaceExtractionRecord
  ) => {
    if (!permissions.canOnboardStudent) return;
    const normalized = regNumber.trim().toUpperCase();
    let updatedStudent: EcapStudentRecord | undefined;

    setState((prev) => ({
      ...prev,
      ecapDirectory: prev.ecapDirectory.map((st) => {
        if (st.regNumber !== normalized) return st;
        let nextExtraction = extraction ?? st.faceExtraction;
        if (extraction && st.faceOnboarded && st.faceExtraction) {
          const prevVersionNum = st.faceExtraction.version ?? 1;
          const archivedPrev = {
            version: prevVersionNum,
            folderPath: st.faceExtraction.folderPath,
            embeddingHash: st.faceExtraction.embeddingHash,
            livenessScore: st.faceExtraction.livenessScore,
            storageProvider: st.faceExtraction.storageProvider,
            extractedAt: st.faceExtraction.extractedAt,
            frames: st.faceExtraction.frames.map((f) =>
              f.storageUrl || f.r2Key ? { ...f, dataUrl: '' } : f
            ),
          };
          nextExtraction = {
            ...extraction,
            version: prevVersionNum + 1,
            previousVersions: [
              ...(st.faceExtraction.previousVersions ?? []),
              archivedPrev,
            ],
          };
        } else if (extraction) {
          nextExtraction = {
            ...extraction,
            version: extraction.version ?? 1,
          };
        }
        updatedStudent = {
          ...st,
          faceOnboarded: true,
          onboardedBy: prev.faculty.name,
          faceExtraction: nextExtraction,
        };
        return updatedStudent;
      }),
      selectedEcapStudent:
        prev.selectedEcapStudent?.regNumber === normalized
          ? updatedStudent ?? {
              ...prev.selectedEcapStudent,
              faceOnboarded: true,
              onboardedBy: prev.faculty.name,
              faceExtraction: extraction ?? prev.selectedEcapStudent.faceExtraction,
            }
          : prev.selectedEcapStudent,
    }));

    if (updatedStudent) {
      void saveStudentToFirestore(updatedStudent);
      recordAudit(
        state.faculty,
        'STUDENT_ONBOARDED',
        'student',
        normalized,
        `Completed 3-angle PNG face extraction & onboarding for ${updatedStudent.name} (${normalized}).`
      );
      pushNotification(
        `Student ${updatedStudent.regNumber} onboarded`,
        `3 PNG poses extracted and saved for ${updatedStudent.name}.`,
        'onboarding-entry'
      );
    }
  };

  const logScanViolation = (regNumber: string, code: string, detail: string) => {
    recordAudit(
      state.faculty,
      'FACE_SCAN_VIOLATION',
      'student',
      regNumber,
      `Blocked ${code} during onboarding scan: ${detail}`
    );
  };

  const markNotificationRead = (id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === id ? { ...n, unread: false } : n
      ),
    }));
    void markNotificationReadInFirestore(id);
  };

  const markAllNotificationsRead = () => {
    const ids = state.notifications.filter((n) => n.unread).map((n) => n.id);
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, unread: false })),
    }));
    for (const id of ids) void markNotificationReadInFirestore(id);
  };

  const updateSettings = (partial: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
    recordAudit(
      state.faculty,
      'SETTINGS_UPDATED',
      'system',
      'app_settings',
      `Updated operational preferences (${Object.keys(partial).join(', ')}).`
    );
  };

  const resetDemoState = () => {
    const resetAudit: AuditLogEntry = {
      id: `aud-reset-${Date.now()}`,
      action: 'SYSTEM_SEEDED',
      actorName: state.faculty.name,
      actorId: state.faculty.employeeId,
      actorRole: state.faculty.role,
      targetType: 'system',
      targetId: 'firestore',
      summary: 'Reset demo sessions, student directory, and notifications to initial baseline.',
      timestampIso: new Date().toISOString(),
      timeLabel: 'Just now',
    };
    setState((prev) => ({
      ...prev,
      sessions: INITIAL_SESSIONS,
      activeSessionId: 'cs301',
      ecapDirectory: INITIAL_ECAP_DIRECTORY,
      onboardingScope: INITIAL_SCOPE,
      onboardingRegNumber: '24L31A5414',
      selectedEcapStudent: INITIAL_ECAP_DIRECTORY[0],
      notifications: INITIAL_NOTIFICATIONS,
      auditLogs: [resetAudit, ...INITIAL_AUDIT_LOGS],
    }));
    void resetFirestoreSeed(
      INITIAL_SESSIONS,
      INITIAL_ECAP_DIRECTORY,
      INITIAL_NOTIFICATIONS,
      resetAudit
    );
  };

  return (
    <AppStateContext.Provider
      value={{
        ...state,
        activeSession,
        unreadCount,
        permissions,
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
        selectEcapStudent,
        completeStudentOnboarding,
        logScanViolation,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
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
