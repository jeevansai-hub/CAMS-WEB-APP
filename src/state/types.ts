export type SessionStatus = 'not_started' | 'processing' | 'needs_review' | 'approved';

export type StudentAttendanceStatus = 'present' | 'absent' | 'uncertain';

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
  students: StudentAttendanceRecord[];
}

export interface AcademicScope {
  department: string;
  batch: string;
  program: string;
  semester: string;
  section: string;
}

export interface EcapStudentRecord {
  regNumber: string;
  name: string;
  program: string;
  batch: string;
  yearSemester: string;
  section: string;
  enrollmentStatus: 'Active' | 'Inactive';
  verifiedAt: string;
  faceOnboarded: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
  targetRoute?: 'attendance-review' | 'onboarding-entry' | 'attendance-list';
  targetSessionId?: string;
}

export interface FacultyProfile {
  name: string;
  initials: string;
  department: string;
  employeeId: string;
  role: string;
  assignedSections: string[];
}
