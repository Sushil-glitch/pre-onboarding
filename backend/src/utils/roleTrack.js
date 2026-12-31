/**
 * Centralized Role ↔ Department/Track validation & dashboard mapping.
 * All role/track assignments and login redirects flow through these rules.
 */

const VALID_ROLES = ['SUPER_ADMIN', 'HR', 'TRAINER_MANAGER', 'TRAINEE'];

const TRACK_REQUIRED_ROLES = ['TRAINER_MANAGER', 'TRAINEE'];

const ALLOWED_TRACKS_BY_ROLE = {
  SUPER_ADMIN: null, // ALL (department optional)
  HR: null, // ALL (department optional)
  TRAINER_MANAGER: ['CALL_AUDIT', 'SALESPOINT', 'SALES_ACQUISITION', 'TECHNOLOGY', 'BUSINESS_ANALYST', 'DATA_ANALYST', 'BUSINESS_OPERATIONS'],
  TRAINEE: ['CALL_AUDIT', 'SALESPOINT', 'SALES_ACQUISITION', 'TECHNOLOGY', 'BUSINESS_ANALYST', 'DATA_ANALYST', 'BUSINESS_OPERATIONS'],
};

function getDashboardPathForUser(user) {
  if (!user || user.accountStatus !== 'ACTIVE' || !user.role) return '/pending-approval';
  const deptCode = user.department?.code || user.departmentCode || null;

  switch (user.role) {
    case 'SUPER_ADMIN':
      return '/super-admin/dashboard';
    case 'HR':
      return '/hr/dashboard';
    case 'TRAINER_MANAGER':
      return '/trainer/dashboard';
    case 'TRAINEE':
      if (deptCode === 'TECHNOLOGY') return '/tech/dashboard';
      if (deptCode === 'BUSINESS_ANALYST') return '/ba-practice';
      if (deptCode === 'DATA_ANALYST') return '/da-practice';
      if (deptCode === 'BUSINESS_OPERATIONS') return '/biz-ops';
      return '/trainee/dashboard';
    default:
      return '/pending-approval';
  }
}

function validateRoleTrack(role, departmentCode) {
  if (!role || !VALID_ROLES.includes(role)) {
    return { valid: false, message: 'A valid system role is required.' };
  }
  const allowedTracks = ALLOWED_TRACKS_BY_ROLE[role];
  if (allowedTracks === null) {
    // SUPER_ADMIN / HR can have null (ALL) or a valid department code
    return { valid: true };
  }
  if (TRACK_REQUIRED_ROLES.includes(role) && !departmentCode) {
    return { valid: false, message: `A department/track is required for role ${role}.` };
  }
  if (!allowedTracks.includes(departmentCode)) {
    return {
      valid: false,
      message: `Invalid role-track combination: ${role} cannot be assigned to track ${departmentCode}.`,
    };
  }
  return { valid: true };
}

module.exports = {
  VALID_ROLES,
  ALLOWED_TRACKS_BY_ROLE,
  getDashboardPathForUser,
  validateRoleTrack,
};
