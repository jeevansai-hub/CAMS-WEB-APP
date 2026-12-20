export type SessionStatus = 'not_started' | 'processing' | 'needs_review' | 'approved';

export type StudentAttendanceStatus = 'present' | 'absent' | 'uncertain';

export type InstitutionalRole =
  | 'ATTENDANCE_OPERATOR'
  | 'FACULTY'
  | 'HOD'
  | 'DEAN'
  | 'PRINCIPAL'
  | 'AUDITOR'
  | 'SYS_ADMIN';

export type Permission =
  | 'attendance.session.start'
  | 'attendance.session.capture'
  | 'attendance.session.review'
  | 'attendance.session.submit'
  | 'attendance.session.approve'
  | 'attendance.session.reject'
  | 'attendance.correction.suggest'
  | 'attendance.correction.apply'
  | 'attendance.correction.approve'
  | 'attendance.correction.reject'
  | 'student.lookup'
  | 'student.directory.view'
  | 'student.face.onboard'
  | 'student.face.retake'
  | 'reports.operational.view'
  | 'reports.operational.export'
  | 'reports.institutional.view'
  | 'reports.institutional.export'
  | 'audit.own_actions.view'
  | 'audit.department.view'
  | 'audit.evidence.view'
  | 'audit.evidence.export'
  | 'admin.users.manage'
  | 'admin.scopes.assign'
  | 'admin.system.health';

export type Scope =
  | { type: 'section'; sectionIds: string[]; departmentId: string }
  | { type: 'department'; departmentIds: string[] }
  | { type: 'institution' }
  | { type: 'audit_case'; caseIds: string[] }
  | { type: 'system' };

export interface ResourceContext {
  departmentId?: string;
  sectionId?: string;
  submittedByUid?: string;
  auditCaseId?: string;
}

export interface RolePermissions {
  canStartSession: boolean;
  canReviewAttendance: boolean;
  canOverrideAttendance: boolean;
  canApproveAttendance: boolean;
  canOnboardStudent: boolean;
  canViewAuditLogs: boolean;
  canExportReports: boolean;
  scopeLabel: string;
}

export interface StudentAttendanceRecord {
  regNumber: string;
  name: string;
  status: StudentAttendanceStatus;
  originalStatus: StudentAttendanceStatus;
  confidence: number;
  evidenceAvailable: boolean;
  manualOverride: boolean;
  overrideReason?: string;
  capturedAt?: string;
}

export interface ClassSession {
  id: string;
  courseName: string;
  courseCode: string;
  section: 'CSE-A' | 'CSE-B' | 'CSE-C';
  room: string;
  dateLabel: string;
  timeSlot: string;
  enrolledCount: number;
  status: SessionStatus;
  presentCount: number;
  absentCount: number;
  uncertainCount: number;
  manualChangesCount: number;
  updatedLabel: string;
  isHistory?: boolean;
  approvedBy?: string;
  approvedAt?: string;
  students: StudentAttendanceRecord[];
}

export interface AcademicScope {
  department: string;
  batch: string;
  program: string;
  semester: string;
  section: string;
}

export type FaceAngle =
  | 'front'
  | 'left_partial'
  | 'left_full'
  | 'right_partial'
  | 'right_full'
  | 'left'
  | 'right';

export interface CapturedFaceFrame {
  angle: FaceAngle;
  label: string;
  fileName: string;
  storagePath: string;
  dataUrl: string;
  storageUrl?: string;
  r2Key?: string;
  presignedGetUrl?: string;
  storageProvider?: 'r2' | 'firebase' | 'local';
  resolution?: string;
  detectedAngle?: FaceAngle;
  yawOffset?: number;
  sizeBytes: number;
  qualityScore: number;
  brightnessScore: number;
  capturedAt: string;
}

export interface FaceExtractionVersion {
  version: number;
  folderPath: string;
  embeddingHash: string;
  livenessScore: number;
  storageProvider?: 'r2' | 'firebase' | 'local';
  extractedAt: string;
  frames: CapturedFaceFrame[];
}

export interface FaceExtractionRecord {
  version?: number;
  previousVersions?: FaceExtractionVersion[];
  folderPath: string;
  embeddingHash: string;
  livenessScore: number;
  singleFaceVerified?: boolean;
  identityConsistencyScore?: number;
  lightingScore?: number;
  sharpnessScore?: number;
  backendVerified?: boolean;
  storageProvider?: 'r2' | 'firebase' | 'local';
  captureMode: 'camera' | 'synthetic';
  recordingFileName: string;
  recordingDurationSec: number;
  recordingMimeType: string;
  recordingUrl?: string;
  recordingR2Key?: string;
  metadataUrl?: string;
  metadataR2Key?: string;
  extractedAt: string;
  frames: CapturedFaceFrame[];
}

export interface EcapStudentRecord {
  regNumber: string;
  name: string;
  department?: string;
  program: string;
  batch: string;
  yearSemester: string;
  section: string;
  enrollmentStatus: 'Active' | 'Inactive';
  verifiedAt: string;
  faceOnboarded: boolean;
  onboardedBy?: string;
  faceExtraction?: FaceExtractionRecord;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
  createdAt?: number;
  targetRoute?: 'attendance-review' | 'onboarding-entry' | 'attendance-list' | 'reports';
  targetSessionId?: string;
}

export interface FacultyProfile {
  uid?: string;
  name: string;
  initials: string;
  email: string;
  department: string;
  employeeId: string;
  role: InstitutionalRole;
  roleTitle: string;
  assignedSections: string[];
  scope?: Scope;
  isActive?: boolean;
  lastLoginAt: string;
  authProvider: 'better-auth' | 'firebase' | 'institutional';
}

export type AuditActionType =
  | 'AUTH_LOGIN'
  | 'AUTH_LOGOUT'
  | 'SESSION_STARTED'
  | 'SESSION_CANCELLED'
  | 'ATTENDANCE_OVERRIDE'
  | 'SESSION_APPROVED'
  | 'STUDENT_ECAP_LOOKUP'
  | 'STUDENT_ONBOARDED'
  | 'FACE_SCAN_VIOLATION'
  | 'SETTINGS_UPDATED'
  | 'SYSTEM_SEEDED';

export interface AuditLogEntry {
  id: string;
  action: AuditActionType;
  actorName: string;
  actorId: string;
  actorRole: InstitutionalRole;
  targetType: 'session' | 'student' | 'auth' | 'system';
  targetId: string;
  summary: string;
  timestampIso: string;
  timeLabel: string;
}

export interface AppSettings {
  autoSyncEcap: boolean;
  lowConfidenceAlerts: boolean;
  requireOverrideReason: boolean;
  compactCards: boolean;
}
