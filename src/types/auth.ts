export type UserRole = 'ADMIN' | 'FACILITY_MANAGER' | 'SUPERVISOR' | 'TECHNICIAN';

export type WebStaffRole = 'ADMIN' | 'FACILITY_MANAGER' | 'SUPERVISOR';

export const WEB_STAFF_ROLES: readonly WebStaffRole[] = [
  'ADMIN',
  'FACILITY_MANAGER',
  'SUPERVISOR',
];

export function isWebStaffRole(role: UserRole): role is WebStaffRole {
  return (WEB_STAFF_ROLES as readonly string[]).includes(role);
}

export interface AuthUser {
  id: string;
  employeeNo: string | null;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  facilityIds: string[];
}

export interface TokenResponse {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthUser;
}

export interface UserRef {
  id: string;
  fullName: string;
}

export interface ProblemDetails {
  title?: string;
  detail?: string;
  status?: number;
  code?: string;
  errors?: Record<string, string[]>;
}
