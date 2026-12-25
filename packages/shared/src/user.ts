/**
 * Kontrak bersama modul User Profile (Backend & Frontend).
 * Source: docs/07-api-specification.md §13.
 */

export interface UpdateProfileBody {
  fullName?: string;
  phone?: string;
}

/** PATCH /users/change-password body. */
export interface ChangePasswordBody {
  oldPassword: string;
  newPassword: string;
}

export interface ProfileResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  profilePhoto: string | null;
}
