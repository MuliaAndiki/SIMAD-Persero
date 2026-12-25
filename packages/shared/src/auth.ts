/**
 * Kontrak bersama modul Auth (Backend & Frontend).
 */

export interface JwtPayload {
  id: string;
  email: string;
  fullName: string;
}

export interface AuthUser extends JwtPayload {
  emailVerified: boolean;
  isActive: boolean;
  roles: string[];
  isArchived?: boolean;
  avatarUrl?: string | null;
  officeId?: string | null;
  departmentId?: string | null;
  officeLocation?: { id: string; name: string | null } | null;
  department?: { id: string; name: string | null } | null;
}

export interface RegisterBody {
  fullName: string;
  email: string;
  password: string;
}

export interface LoginBody {
  email: string;
  password: string;
}

/** Body untuk login dengan Google (POST /auth/oauth) — berisi Google ID token. */
export interface GoogleLoginBody {
  credential: string;
}

export interface TokenBody {
  token: string;
}

export interface EmailBody {
  email: string;
}

export type SendVerifyEmailBody = EmailBody;
export type VerifyEmailBody = TokenBody;
export type SendMagicLinkBody = EmailBody;
export type VerifyMagicLinkBody = TokenBody;
export type ForgotPasswordBody = EmailBody;

export interface ResetPasswordBody {
  token: string;
  password: string;
}

export interface RefreshTokenBody {
  refreshToken: string;
}

export interface LogoutBody {
  refreshToken?: string;
}

export interface ChangePasswordBody {
  currentPassword: string;
  newPassword: string;
}

export interface ChangeEmailBody {
  newEmail: string;
  password: string;
}

export interface ChangeEmailVerifyBody {
  token: string;
}

export interface SessionParams {
  sessionId: string;
}

// ── Wire Responses ───────────────────────────────────────────────────────────

export interface RegisterResponse {
  userId: string;
  email: string;
}

export interface RememberedAccount {
  email: string;
  fullName?: string;
  avatarUrl?: string;
}

export interface AuthSessionUser {
  id: string;
  fullName: string;
  role: string;
  email?: string;
  avatarUrl?: string;
}

export interface AuthSessionResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: AuthSessionUser;
}

export interface RefreshTokenResponse {
  accessToken: string;
  expiresIn: number;
}

export interface SafeAuthUser {
  id: string;
  fullName: string;
  email: string;
  role: string;
  isArchived?: boolean;
  avatarUrl?: string | null;
  officeId?: string | null;
  departmentId?: string | null;
  officeLocation?: { id: string; name: string | null } | null;
  department?: { id: string; name: string | null } | null;
}

export interface AuthSession {
  id: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}
