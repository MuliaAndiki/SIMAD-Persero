import { AppError } from '@/http/error';
import { invalidateAuthUserCache } from '@/middlewares/auth';
import { sendSecurityAlertEmail } from '@/services/email.service';
import FileService from '@/services/file.service';
import type { AuthUser } from '@/types/auth.types';
import type { UploadFileInput } from '@/types/file.types';
import type { ChangePasswordBody, ProfileResponse, UpdateProfileBody } from '@/types/user.types';
import { DEFAULT_ROLE_CODE, validatePasswordPolicy } from '@/utils/auth.util';
import {
  ALLOWED_PHOTO_MIME_TYPES,
  MAX_FILE_SIZE,
  MAX_FILE_SIZE_LABEL,
  inferMimeFromFilename,
} from '@/utils/storage.util';
import bcryptjs from 'bcryptjs';
import prisma from '../../prisma/client';

/**
 * Service layer modul User.
 * Seluruh logika bisnis (validasi, query DB, password, foto profil) di sini.
 * Kegagalan bisnis dilempar sebagai `AppError(status, message)`.
 * Sumber aturan: docs/07-api-specification.md §13.
 */
class UserService {
  private async loadProfile(userId: string): Promise<ProfileResponse> {
    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
        internProfile: true,
        avatarFile: true,
      },
    });

    if (!dbUser || dbUser.deletedAt) {
      throw new AppError(404, 'Account not found');
    }

    const role = (dbUser.userRoles[0]?.role.code ?? DEFAULT_ROLE_CODE).toLowerCase();

    return {
      id: dbUser.id,
      fullName: dbUser.fullName,
      email: dbUser.email,
      phone: dbUser.internProfile?.phone ?? null,
      role,
      profilePhoto: dbUser.avatarFile?.url ?? null,
    };
  }

  // GET /users/profile
  public getProfile(user: AuthUser) {
    return this.loadProfile(user.id);
  }

  // PATCH /users/profile
  public async updateProfile(userId: string, input: UpdateProfileBody) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) {
      throw new AppError(404, 'Account not found');
    }

    const data: Record<string, unknown> = {};

    if (input.fullName !== undefined) {
      const fullName = input.fullName.trim();
      if (!fullName) {
        throw new AppError(400, 'Full name is required');
      }
      data.fullName = fullName;
    }

    let phoneToUpdate: string | undefined;
    if (input.phone !== undefined) {
      const phone = input.phone.trim();
      if (!phone) {
        throw new AppError(400, 'Phone is required');
      }
      phoneToUpdate = phone;
    }

    if (phoneToUpdate !== undefined || Object.keys(data).length > 0) {
      await prisma.$transaction(async (tx) => {
        if (phoneToUpdate !== undefined) {
          // Nomor telepon disimpan di tabel intern_profiles (hanya milik intern).
          const profile = await tx.internProfile.findUnique({
            where: { userId },
          });
          if (!profile) {
            throw new AppError(422, 'User profile not found');
          }

          // Aturan bisnis: nomor telepon harus unik.
          const existingPhone = await tx.internProfile.findFirst({
            where: { phone: phoneToUpdate, userId: { not: userId } },
          });
          if (existingPhone) {
            throw new AppError(409, 'Phone number already used');
          }

          await tx.internProfile.update({
            where: { userId },
            data: { phone: phoneToUpdate },
          });
        }

        if (Object.keys(data).length > 0) {
          await tx.user.update({ where: { id: userId }, data });
        }
      });

      if (Object.keys(data).length > 0) {
        invalidateAuthUserCache(userId);
      }
    }

    return this.loadProfile(userId);
  }

  // POST /users/profile/photo
  public async uploadPhoto(user: AuthUser, file: UploadFileInput) {
    if (
      !ALLOWED_PHOTO_MIME_TYPES.includes(file.mimeType as (typeof ALLOWED_PHOTO_MIME_TYPES)[number])
    ) {
      throw new AppError(422, 'Format foto profil tidak valid. Gunakan JPG, JPEG, PNG, atau WebP');
    }
    if (file.size <= 0 || file.buffer.length === 0) {
      throw new AppError(422, 'Foto profil tidak boleh kosong (0 byte)');
    }
    if (file.size > MAX_FILE_SIZE) {
      throw new AppError(422, `Ukuran foto profil melebihi batas maksimal ${MAX_FILE_SIZE_LABEL}`);
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { avatarFile: true },
    });
    if (!dbUser || dbUser.deletedAt) {
      throw new AppError(404, 'Account not found');
    }

    const uploaded = await FileService.upload(user.id, {
      ...file,
      folder: 'avatars',
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarFileId: uploaded.id },
    });
    invalidateAuthUserCache(user.id);

    // Foto lama diganti (soft delete) — kecuali ID file sama dengan yang baru.
    if (dbUser.avatarFileId && dbUser.avatarFileId !== uploaded.id) {
      await FileService.remove(dbUser.avatarFileId, user).catch(() => {});
    }

    return this.loadProfile(user.id);
  }

  // Register avatar photo using R2 URL uploaded directly from FE
  public async savePhotoUrl(user: AuthUser, url: string, originalName?: string) {
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { avatarFile: true },
    });
    if (!dbUser || dbUser.deletedAt) {
      throw new AppError(404, 'Account not found');
    }

    const inferredMime = inferMimeFromFilename(url);
    const file = await FileService.saveUrl(user.id, {
      url,
      originalName: originalName || 'avatar.webp',
      mimeType: inferredMime !== 'application/octet-stream' ? inferredMime : 'image/webp',
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { avatarFileId: file.id },
    });
    invalidateAuthUserCache(user.id);

    if (dbUser.avatarFileId && dbUser.avatarFileId !== file.id) {
      await FileService.remove(dbUser.avatarFileId, user).catch(() => {});
    }

    return this.loadProfile(user.id);
  }

  // PATCH /users/change-password
  public async changePassword(userId: string, body: ChangePasswordBody) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) {
      throw new AppError(404, 'Account not found');
    }
    if (!user.password) {
      throw new AppError(400, 'Password is not set for this account');
    }

    const validPassword = await bcryptjs.compare(body.oldPassword, user.password);
    if (!validPassword) {
      throw new AppError(400, 'Old password is incorrect');
    }

    const policyError = validatePasswordPolicy(body.newPassword);
    if (policyError) {
      throw new AppError(400, policyError);
    }

    if (body.oldPassword === body.newPassword) {
      throw new AppError(400, 'New password must be different from the old password');
    }

    const hashedPassword = await bcryptjs.hash(body.newPassword, 10);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { password: hashedPassword },
      }),
      prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    invalidateAuthUserCache(userId);
    if (user.email) {
      await sendSecurityAlertEmail({
        to: user.email,
        fullName: user.fullName,
        variant: 'PASSWORD_CHANGED',
      }).catch(() => null);
    }
  }
  public async deleteAccount(userId: string) {
    const query = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: {
          id: userId,
        },
        data: {
          isActive: false,
          deletedAt: new Date(),
        },
      });

      await tx.refreshToken.deleteMany({
        where: {
          userId: userId,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: userId,
          module: 'USER_ACCOUNT',
          action: 'SOFT_DELETE',
          tableName: 'users',
          recordId: userId,
        },
      });
    });
    invalidateAuthUserCache(userId);
    return { query };
  }
}

export default new UserService();
