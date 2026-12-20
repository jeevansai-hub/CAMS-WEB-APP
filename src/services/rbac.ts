import type {
  FacultyProfile,
  InstitutionalRole,
  Permission,
  ResourceContext,
  RolePermissions,
  Scope,
} from '@/state/types';

export const ROLE_PERMISSION_MATRIX: Record<InstitutionalRole, readonly Permission[]> = {
  ATTENDANCE_OPERATOR: [
    'attendance.session.start',
    'attendance.session.capture',
    'student.lookup',
    'student.directory.view',
    'student.face.onboard',
    'student.face.retake',
    'audit.own_actions.view',
  ],
  FACULTY: [
    'attendance.session.start',
    'attendance.session.capture',
    'attendance.session.review',
    'attendance.session.submit',
    'attendance.correction.suggest',
    'student.lookup',
    'student.directory.view',
    'student.face.onboard',
    'student.face.retake',
    'reports.operational.view',
    'audit.own_actions.view',
  ],
  HOD: [
    'attendance.session.start',
    'attendance.session.capture',
    'attendance.session.review',
    'attendance.session.submit',
    'attendance.session.approve',
    'attendance.session.reject',
    'attendance.correction.suggest',
    'attendance.correction.apply',
    'attendance.correction.approve',
    'attendance.correction.reject',
    'student.lookup',
    'student.directory.view',
    'student.face.onboard',
    'student.face.retake',
    'reports.operational.view',
    'reports.operational.export',
    'audit.own_actions.view',
    'audit.department.view',
  ],
  DEAN: [
    'student.lookup',
    'student.directory.view',
    'reports.operational.view',
    'reports.institutional.view',
    'reports.institutional.export',
    'audit.department.view',
    'audit.evidence.view',
  ],
  PRINCIPAL: [
    'student.lookup',
    'student.directory.view',
    'reports.operational.view',
    'reports.institutional.view',
    'reports.institutional.export',
    'audit.department.view',
    'audit.evidence.view',
    'audit.evidence.export',
  ],
  AUDITOR: [
    'student.directory.view',
    'reports.operational.view',
    'reports.institutional.view',
    'audit.department.view',
    'audit.evidence.view',
    'audit.evidence.export',
  ],
  SYS_ADMIN: [
    'admin.users.manage',
    'admin.scopes.assign',
    'admin.system.health',
    'audit.evidence.view',
  ],
};

export function deriveScopeForUser(
  role: InstitutionalRole,
  department: string,
  assignedSections: string[]
): Scope {
  switch (role) {
    case 'DEAN':
    case 'PRINCIPAL':
      return { type: 'institution' };
    case 'AUDITOR':
      return { type: 'audit_case', caseIds: ['ALL'] };
    case 'SYS_ADMIN':
      return { type: 'system' };
    case 'HOD':
      return { type: 'department', departmentIds: department ? [department] : [] };
    case 'ATTENDANCE_OPERATOR':
    case 'FACULTY':
    default:
      return {
        type: 'section',
        departmentId: department,
        sectionIds: assignedSections,
      };
  }
}

export function isWithinScope(scope: Scope, resource: ResourceContext): boolean {
  switch (scope.type) {
    case 'institution':
      return true;
    case 'department':
      return !resource.departmentId || scope.departmentIds.includes(resource.departmentId);
    case 'section':
      if (resource.departmentId && resource.departmentId !== scope.departmentId) {
        return false;
      }
      return !resource.sectionId || scope.sectionIds.includes(resource.sectionId);
    case 'audit_case':
      return (
        !resource.auditCaseId ||
        scope.caseIds.includes('ALL') ||
        scope.caseIds.includes(resource.auditCaseId)
      );
    case 'system':
      return !resource.sectionId && !resource.departmentId;
  }
}

export function authorize(
  profile: FacultyProfile | null | undefined,
  permission: Permission,
  resource: ResourceContext = {}
): { allowed: boolean; reason?: string } {
  if (!profile || profile.isActive === false) {
    return { allowed: false, reason: 'UNAUTHENTICATED_OR_INACTIVE' };
  }

  const granted = ROLE_PERMISSION_MATRIX[profile.role] ?? [];
  if (!granted.includes(permission)) {
    return { allowed: false, reason: `MISSING_PERMISSION:${permission}` };
  }

  const scope =
    profile.scope ??
    deriveScopeForUser(profile.role, profile.department, profile.assignedSections);

  if (!isWithinScope(scope, resource)) {
    return { allowed: false, reason: 'OUT_OF_SCOPE' };
  }

  const isApprovalAction =
    permission === 'attendance.session.approve' ||
    permission === 'attendance.session.reject' ||
    permission === 'attendance.correction.approve' ||
    permission === 'attendance.correction.reject';

  if (
    isApprovalAction &&
    resource.submittedByUid &&
    profile.uid &&
    resource.submittedByUid === profile.uid
  ) {
    return { allowed: false, reason: 'SELF_APPROVAL_FORBIDDEN' };
  }

  return { allowed: true };
}

export function buildRolePermissions(
  role: InstitutionalRole,
  department: string,
  assignedSections: string[]
): RolePermissions {
  const granted = ROLE_PERMISSION_MATRIX[role] ?? [];
  const has = (p: Permission) => granted.includes(p);
  const scopeText =
    assignedSections.length > 0
      ? `${department} (${assignedSections.join(', ')})`
      : department || 'Institutional Scope';

  return {
    canStartSession: has('attendance.session.start'),
    canReviewAttendance: has('attendance.session.review'),
    canOverrideAttendance:
      has('attendance.correction.suggest') || has('attendance.correction.apply'),
    canApproveAttendance: has('attendance.session.approve'),
    canOnboardStudent: has('student.face.onboard'),
    canViewAuditLogs:
      has('audit.department.view') ||
      has('audit.evidence.view') ||
      has('audit.own_actions.view'),
    canExportReports:
      has('reports.operational.export') ||
      has('reports.institutional.export') ||
      has('audit.evidence.export'),
    scopeLabel: scopeText,
  };
}

export const ROLE_PERMISSIONS: Record<InstitutionalRole, RolePermissions> = {
  ATTENDANCE_OPERATOR: buildRolePermissions('ATTENDANCE_OPERATOR', 'Assigned Sections', []),
  FACULTY: buildRolePermissions('FACULTY', 'Assigned Sections', []),
  HOD: buildRolePermissions('HOD', 'Department Scope', []),
  DEAN: buildRolePermissions('DEAN', 'Institutional Academic Overview (Read-Only)', []),
  PRINCIPAL: buildRolePermissions('PRINCIPAL', 'Institutional Oversight (Read-Only)', []),
  AUDITOR: buildRolePermissions('AUDITOR', 'Audit & Compliance Evidence (Read-Only)', []),
  SYS_ADMIN: buildRolePermissions('SYS_ADMIN', 'System Administration', []),
};

export interface BetterAuthUserPayload {
  id: string;
  name: string;
  email: string;
  employeeId?: string | null;
  initials?: string | null;
  role?: string | null;
  roleTitle?: string | null;
  department?: string | null;
  assignedSections?: string[] | null;
  isActive?: boolean | null;
}

const VALID_ROLES = new Set<InstitutionalRole>([
  'ATTENDANCE_OPERATOR',
  'FACULTY',
  'HOD',
  'DEAN',
  'PRINCIPAL',
  'AUDITOR',
  'SYS_ADMIN',
]);

export function mapBetterAuthUserToProfile(
  user: BetterAuthUserPayload
): FacultyProfile {
  const rawRole = (user.role || '').toUpperCase() as InstitutionalRole;
  if (!VALID_ROLES.has(rawRole)) {
    throw new Error('Account has no valid institutional role assigned. Contact System Administrator.');
  }
  if (user.isActive === false) {
    throw new Error('Account is deactivated. Contact System Administrator.');
  }

  const department = user.department || 'Unassigned';
  const assignedSections = Array.isArray(user.assignedSections)
    ? user.assignedSections
    : [];
  const nowStr = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const initials =
    user.initials ||
    user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') ||
    'US';

  return {
    uid: user.id,
    name: user.name,
    initials,
    email: user.email,
    department,
    employeeId: user.employeeId || user.email,
    role: rawRole,
    roleTitle: user.roleTitle || rawRole,
    assignedSections,
    scope: deriveScopeForUser(rawRole, department, assignedSections),
    isActive: true,
    lastLoginAt: `Today, ${nowStr}`,
    authProvider: 'better-auth',
  };
}
