import type { FacultyProfile, InstitutionalRole, RolePermissions } from '@/state/types';

export const ROLE_PERMISSIONS: Record<InstitutionalRole, RolePermissions> = {
  FACULTY: {
    canStartSession: true,
    canReviewAttendance: true,
    canOverrideAttendance: true,
    canApproveAttendance: true,
    canOnboardStudent: true,
    canViewAuditLogs: true,
    canExportReports: true,
    scopeLabel: 'Assigned Sections (CSE-A, CSE-B, CSE-C)',
  },
  HOD: {
    canStartSession: true,
    canReviewAttendance: true,
    canOverrideAttendance: true,
    canApproveAttendance: true,
    canOnboardStudent: true,
    canViewAuditLogs: true,
    canExportReports: true,
    scopeLabel: 'Department of CSE (All Sections & Corrections)',
  },
  MANAGEMENT: {
    canStartSession: false,
    canReviewAttendance: false,
    canOverrideAttendance: false,
    canApproveAttendance: false,
    canOnboardStudent: false,
    canViewAuditLogs: true,
    canExportReports: true,
    scopeLabel: 'Institutional Academic Overview (Read-Only)',
  },
  AUDITOR: {
    canStartSession: false,
    canReviewAttendance: false,
    canOverrideAttendance: false,
    canApproveAttendance: false,
    canOnboardStudent: false,
    canViewAuditLogs: true,
    canExportReports: true,
    scopeLabel: 'Audit & Compliance Evidence (Read-Only)',
  },
};

export const INSTITUTIONAL_DIRECTORY: Array<{
  email: string;
  employeeId: string;
  password: string;
  profile: Omit<FacultyProfile, 'lastLoginAt' | 'authProvider'>;
}> = [
  {
    email: 'scanner@vignan.edu.in',
    employeeId: 'Scanner',
    password: 'Scanner@123',
    profile: {
      name: 'CAMS Scanner Operator',
      initials: 'SC',
      email: 'scanner@vignan.edu.in',
      department: 'Dept. of AI & DS',
      employeeId: 'Scanner',
      role: 'FACULTY',
      roleTitle: 'Face Onboarding & Attendance Operator',
      assignedSections: ['AI&DS-A', 'AI&DS-B', 'AI&DS-C'],
    },
  },
  {
    email: 'r.srinivas@vignan.edu.in',
    employeeId: 'VIIT-CSE-0142',
    password: 'Vignan@2026',
    profile: {
      name: 'Dr. R. Srinivas',
      initials: 'RS',
      email: 'r.srinivas@vignan.edu.in',
      department: 'Dept. of CSE',
      employeeId: 'VIIT-CSE-0142',
      role: 'FACULTY',
      roleTitle: 'Professor & Course Coordinator',
      assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
    },
  },
  {
    email: 'hod.cse@vignan.edu.in',
    employeeId: 'VIIT-CSE-0001',
    password: 'Vignan@2026',
    profile: {
      name: 'Dr. K. Madhavi',
      initials: 'KM',
      email: 'hod.cse@vignan.edu.in',
      department: 'Dept. of CSE',
      employeeId: 'VIIT-CSE-0001',
      role: 'HOD',
      roleTitle: 'Head of Department · CSE',
      assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
    },
  },
  {
    email: 'dean.academics@vignan.edu.in',
    employeeId: 'VIIT-ADMIN-0004',
    password: 'Vignan@2026',
    profile: {
      name: 'Dr. V. Narasimha',
      initials: 'VN',
      email: 'dean.academics@vignan.edu.in',
      department: 'Academic Affairs',
      employeeId: 'VIIT-ADMIN-0004',
      role: 'MANAGEMENT',
      roleTitle: 'Dean Academics',
      assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
    },
  },
  {
    email: 'auditor@vignan.edu.in',
    employeeId: 'VIIT-AUD-0012',
    password: 'Vignan@2026',
    profile: {
      name: 'S. Anitha Rao',
      initials: 'SA',
      email: 'auditor@vignan.edu.in',
      department: 'Compliance & Audit',
      employeeId: 'VIIT-AUD-0012',
      role: 'AUDITOR',
      roleTitle: 'Institutional Auditor',
      assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
    },
  },
];

export function resolveInstitutionalProfile(
  identifier: string,
  authProvider: 'firebase' | 'institutional'
): FacultyProfile {
  const clean = identifier.trim().toLowerCase();
  const match = INSTITUTIONAL_DIRECTORY.find(
    (entry) =>
      entry.email.toLowerCase() === clean || entry.employeeId.toLowerCase() === clean
  );

  const nowStr = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (match) {
    return {
      ...match.profile,
      lastLoginAt: `Today, ${nowStr}`,
      authProvider,
    };
  }

  // Default to Faculty scope for other valid institutional identifiers
  const displayName = clean.includes('@')
    ? clean.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Dr. R. Srinivas';

  return {
    name: displayName,
    initials: displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'RS',
    email: clean.includes('@') ? clean : `${clean}@vignan.edu.in`,
    department: 'Dept. of CSE',
    employeeId: clean.includes('@') ? 'VIIT-CSE-0142' : clean.toUpperCase(),
    role: 'FACULTY',
    roleTitle: 'Faculty Member',
    assignedSections: ['CSE-A', 'CSE-B', 'CSE-C'],
    lastLoginAt: `Today, ${nowStr}`,
    authProvider,
  };
}
