import { DEFAULT_ATTENDANCE_HOURS, formatDateToHHmm } from '@/constants/attendance.constants';
import { AppError } from '@/http/error';
import { invalidateAuthUserCache } from '@/middlewares/auth';
import authService from '@/services/auth.service';
import { sendStaffAccountWelcomeEmail } from '@/services/email.service';
import { ApplicationStatus } from '@/types/application.types';
import { InternshipStatus } from '@/types/internship.types';
import type {
  CreateReceptionistBody,
  ReceptionistDetailResponse,
  ReceptionistQuery,
  ReceptionistResponse,
  UpdateReceptionistBody,
} from '@/types/receptionist.types';
import { createAuditLog } from '@/utils/audit.util';
import { validatePasswordPolicy } from '@/utils/auth.util';
import { getLogger } from '@/utils/logger';
import * as bcryptjs from 'bcryptjs';
import prisma from '../../prisma/client';

/**
 * Service layer modul Receptionist.
 */
class ReceptionistService {
  private readonly receptionistUserWhere = {
    userRoles: { some: { role: { code: 'receptionist' } } },
  } as const;

  private serializeReceptionist(user: any): ReceptionistResponse {
    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      isActive: user.isActive,
      emailVerified: Boolean(user.emailVerified),
      emailVerifiedAt: user.emailVerifiedAt ?? null,
      lastLoginAt: user.lastLoginAt ?? null,
      lastActiveAt: user.lastActiveAt ?? null,
      avatarFileId: user.avatarFileId ?? null,
      createdAt: user.createdAt ?? null,
      officeId: user.officeId ?? null,
      departmentId: user.departmentId ?? null,
      department: user.department ?? null,
      officeLocation: user.officeLocation
        ? {
            id: user.officeLocation.id,
            name: user.officeLocation.name ?? null,
            address: user.officeLocation.address ?? null,
            radiusMeter: user.officeLocation.radiusMeter ?? null,
          }
        : null,
    };
  }

  private async findReceptionistUser(receptionistId: string) {
    const user = await prisma.user.findUnique({
      where: { id: receptionistId },
      include: {
        userRoles: { include: { role: { select: { code: true } } } },
        department: { select: { id: true, name: true, code: true } },
        officeLocation: { select: { id: true, name: true, address: true, radiusMeter: true } },
      },
    });

    if (!user || user.deletedAt) {
      throw new AppError(404, 'Receptionist not found');
    }

    const isReceptionist = user.userRoles.some((ur) => ur.role?.code === 'receptionist');
    if (!isReceptionist) {
      throw new AppError(400, 'User does not have the RECEPTIONIST role');
    }

    return user;
  }

  public async list(query: ReceptionistQuery) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const keyword = query.keyword;

    const where: any = {
      ...this.receptionistUserWhere,
      deletedAt: null,
    };

    if (query.officeId) {
      where.officeId = query.officeId;
    }

    if (keyword) {
      where.OR = [
        { fullName: { contains: keyword, mode: 'insensitive' } },
        { email: { contains: keyword, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { fullName: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          department: { select: { id: true, name: true, code: true } },
          officeLocation: { select: { id: true, name: true } },
        },
      }),
    ]);

    const data = users.map((u) => this.serializeReceptionist(u));

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  public async getById(receptionistId: string): Promise<ReceptionistDetailResponse> {
    const user = await this.findReceptionistUser(receptionistId);
    const officeId = user.officeId ?? null;

    const [
      rawSetting,
      officeDepartments,
      activeInternsCount,
      pendingApplicationsCount,
      approvedApplicationsCount,
      totalInternsCount,
      recordedActionsCount,
    ] = await Promise.all([
      officeId
        ? prisma.attendanceSetting.findFirst({ where: { officeLocationId: officeId } })
        : Promise.resolve(null),
      officeId
        ? prisma.department.findMany({
            where: { isActive: true, officeLocations: { some: { id: officeId } } },
            select: { id: true, name: true, code: true },
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      officeId
        ? prisma.internship.count({
            where: { officeLocationId: officeId, status: InternshipStatus.ACTIVE },
          })
        : Promise.resolve(0),
      officeId
        ? prisma.internshipApplication.count({
            where: {
              officeLocationId: officeId,
              status: {
                in: [
                  ApplicationStatus.SUBMITTED,
                  ApplicationStatus.UNDER_REVIEW,
                  ApplicationStatus.RESUBMITTED,
                ],
              },
            },
          })
        : Promise.resolve(0),
      officeId
        ? prisma.internshipApplication.count({
            where: { officeLocationId: officeId, status: ApplicationStatus.APPROVED },
          })
        : Promise.resolve(0),
      officeId
        ? prisma.internship.count({ where: { officeLocationId: officeId } })
        : Promise.resolve(0),
      prisma.auditLog.count({ where: { userId: receptionistId } }),
    ]);

    const officeAttendanceSetting = officeId
      ? {
          checkInStart:
            formatDateToHHmm(rawSetting?.checkInStart) ?? DEFAULT_ATTENDANCE_HOURS.checkInStart,
          checkInEnd:
            formatDateToHHmm(rawSetting?.checkInEnd) ?? DEFAULT_ATTENDANCE_HOURS.checkInEnd,
          lateAfter: formatDateToHHmm(rawSetting?.lateAfter) ?? DEFAULT_ATTENDANCE_HOURS.lateAfter,
          checkOutStart:
            formatDateToHHmm(rawSetting?.checkOutStart) ?? DEFAULT_ATTENDANCE_HOURS.checkOutStart,
          checkOutEnd:
            formatDateToHHmm(rawSetting?.checkOutEnd) ?? DEFAULT_ATTENDANCE_HOURS.checkOutEnd,
          allowWeekend: Boolean(rawSetting?.allowWeekend ?? false),
          usingDefaultSchedule: !rawSetting,
        }
      : null;

    return {
      ...this.serializeReceptionist(user),
      officeDepartments,
      officeAttendanceSetting,
      officeOverview: {
        activeInternsCount,
        pendingApplicationsCount,
        approvedApplicationsCount,
        totalInternsCount,
        departmentsCount: officeDepartments.length,
        recordedActionsCount,
      },
    };
  }

  public async createAccount(actionUserId: string, input: CreateReceptionistBody) {
    const normalizedEmail = input.email.toLowerCase().trim();
    const policyError = validatePasswordPolicy(input.password);
    if (policyError) {
      throw new AppError(400, policyError);
    }

    const bypass = Boolean(input.bypassEmailVerification);
    // Hash password di luar transaksi (OPT-021)
    const hashedPassword = await bcryptjs.hash(input.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findFirst({
        where: { email: normalizedEmail },
      });
      if (existingUser) {
        throw new AppError(400, 'Email sudah terdaftar');
      }

      const role = await tx.role.findFirst({ where: { code: 'receptionist' } });
      if (!role) {
        throw new AppError(500, 'Role RECEPTIONIST tidak ditemukan di sistem');
      }

      const user = await tx.user.create({
        data: {
          fullName: input.fullName.trim(),
          email: normalizedEmail,
          password: hashedPassword,
          isActive: true,
          emailVerified: bypass,
          emailVerifiedAt: bypass ? new Date() : null,
          departmentId: input.departmentId ?? null,
          officeId: input.officeId,
          userRoles: {
            create: { roleId: role.id, assignedById: actionUserId },
          },
        },
      });

      await createAuditLog(tx, {
        userId: actionUserId,
        module: 'RECEPTIONIST',
        action: 'CREATE',
        tableName: 'users',
        recordId: user.id,
        newData: {
          email: user.email,
          fullName: user.fullName,
          officeId: user.officeId,
          bypassEmailVerification: bypass,
        },
      });

      return this.serializeReceptionist(user);
    });

    if (!bypass) {
      try {
        await authService.sendVerifyEmail(created.email);
      } catch (err) {
        getLogger().warn(
          { err, userId: created.id, email: created.email },
          '[ReceptionistService] Gagal mengirim email verifikasi akun resepsionis baru',
        );
      }
    } else if (created.email) {
      const office = input.officeId
        ? await prisma.officeLocation.findUnique({
            where: { id: input.officeId },
            select: { name: true },
          })
        : null;
      await sendStaffAccountWelcomeEmail({
        to: created.email,
        fullName: created.fullName,
        roleLabel: 'Resepsionis Unit Kantor',
        officeName: office?.name ?? null,
      }).catch((err) => {
        getLogger().warn(
          { err, userId: created.id, email: created.email },
          '[ReceptionistService] Gagal mengirim email penyambutan akun resepsionis baru',
        );
      });
    }

    return created;
  }

  public async updateAccount(
    actionUserId: string,
    receptionistId: string,
    input: UpdateReceptionistBody,
  ) {
    const user = await this.findReceptionistUser(receptionistId);

    if (input.password) {
      const policyError = validatePasswordPolicy(input.password);
      if (policyError) {
        throw new AppError(400, policyError);
      }
    }

    const normalizedEmail =
      input.email !== undefined ? input.email.toLowerCase().trim() : undefined;
    // Hash password di luar transaksi (OPT-021)
    const hashedPassword = input.password ? await bcryptjs.hash(input.password, 10) : undefined;

    const result = await prisma.$transaction(async (tx) => {
      if (normalizedEmail && normalizedEmail !== user.email) {
        const existingUser = await tx.user.findFirst({
          where: { email: normalizedEmail },
        });
        if (existingUser) {
          throw new AppError(400, 'Email sudah terdaftar');
        }
      }

      const updateData: any = {};
      if (input.fullName !== undefined) updateData.fullName = input.fullName.trim();
      if (normalizedEmail !== undefined) updateData.email = normalizedEmail;
      if (input.isActive !== undefined) updateData.isActive = input.isActive;
      if (input.departmentId !== undefined) updateData.departmentId = input.departmentId;
      if (input.officeId !== undefined) updateData.officeId = input.officeId;
      if (input.emailVerified !== undefined) {
        updateData.emailVerified = input.emailVerified;
        updateData.emailVerifiedAt = input.emailVerified
          ? (user.emailVerifiedAt ?? new Date())
          : null;
      }
      if (hashedPassword) {
        updateData.password = hashedPassword;
      }

      const updatedUser = await tx.user.update({
        where: { id: user.id },
        data: updateData,
      });

      // Sanitasi audit log: jangan pernah menyimpan hash password di log (OPT-002)
      const { password: _pw, ...safeAuditNewData } = updateData;
      await createAuditLog(tx, {
        userId: actionUserId,
        module: 'RECEPTIONIST',
        action: 'UPDATE',
        tableName: 'users',
        recordId: updatedUser.id,
        newData: hashedPassword ? { ...safeAuditNewData, passwordUpdated: true } : safeAuditNewData,
        oldData: {
          email: user.email,
          fullName: user.fullName,
          officeId: user.officeId,
          emailVerified: user.emailVerified,
        },
      });

      return this.serializeReceptionist(updatedUser);
    });

    invalidateAuthUserCache(user.id);
    return result;
  }

  public async deleteAccount(actionUserId: string, receptionistId: string) {
    const user = await this.findReceptionistUser(receptionistId);
    return prisma.$transaction(async (tx) => {
      const deletedUser = await tx.user.update({
        where: { id: user.id },
        data: { deletedAt: new Date(), isActive: false },
      });

      await createAuditLog(tx, {
        userId: actionUserId,
        module: 'RECEPTIONIST',
        action: 'DELETE',
        tableName: 'users',
        recordId: deletedUser.id,
      });
      invalidateAuthUserCache(deletedUser.id);
      return true;
    });
  }
}

export default new ReceptionistService();
