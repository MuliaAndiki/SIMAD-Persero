import { AppError } from '@/http/error';
import { invalidateAuthUserCache } from '@/middlewares/auth';
import authService from '@/services/auth.service';
import {
  sendInternshipLifecycleEmail,
  sendStaffAccountWelcomeEmail,
  sendSupervisorAssignmentEmail,
} from '@/services/email.service';
import evaluationService from '@/services/evaluation.service';
import notificationService from '@/services/notification.service';
import { InternshipStatus } from '@/types/internship.types';
import type {
  AssignInternBody,
  CreateSupervisorBody,
  SupervisorAssignmentResponse,
  SupervisorDashboardResponse,
  SupervisorQuery,
  SupervisorResponse,
  UpdateSupervisorBody,
} from '@/types/supervisor.types';
import { createAuditLog } from '@/utils/audit.util';
import { validatePasswordPolicy } from '@/utils/auth.util';
import { getLogger } from '@/utils/logger';
import * as bcryptjs from 'bcryptjs';
import prisma from '../../prisma/client';

/**
 * Service layer modul Supervisor.
 * - Supervisor diidentifikasi via user dengan role code `SUPERVISOR`.
 * - Assign/remove assignment menonaktifkan assignment aktif sebelumnya
 *   (pola sama dengan InternshipService.assignSupervisor).
 * Sumber aturan: docs/07-api-specification.md §24.
 */
class SupervisorService {
  private readonly supervisorUserWhere = {
    userRoles: { some: { role: { code: 'supervisor' } } },
  } as const;

  private readonly assignmentInclude = {
    internship: {
      include: {
        internProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        department: { select: { id: true, name: true } },
        officeLocation: { select: { id: true, name: true } },
        evaluation: {
          select: {
            id: true,
            status: true,
            finalScore: true,
            grade: true,
            submittedAt: true,
          },
        },
      },
    },
  } as const;

  private serializeAssignment(assignment: any): SupervisorAssignmentResponse {
    const internProfile = assignment.internship?.internProfile;
    const rawEval = assignment.internship?.evaluation;
    return {
      id: assignment.id,
      internshipId: assignment.internshipId,
      supervisorId: assignment.supervisorId,
      assignedById: assignment.assignedById,
      assignedAt: assignment.assignedAt,
      endedAt: assignment.endedAt,
      isActive: assignment.isActive,
      internship: assignment.internship
        ? {
            id: assignment.internship.id,
            status: assignment.internship.status,
            actualStartDate: assignment.internship.actualStartDate,
            actualEndDate: assignment.internship.actualEndDate,
            intern: internProfile?.user
              ? {
                  id: internProfile.user.id,
                  fullName: internProfile.user.fullName,
                  email: internProfile.user.email,
                  studentNumber: internProfile.studentNumber,
                }
              : null,
            department: assignment.internship.department ?? null,
            officeLocation: assignment.internship.officeLocation ?? null,
            evaluation: rawEval
              ? {
                  id: rawEval.id,
                  status: rawEval.status,
                  finalScore: rawEval.finalScore != null ? Number(rawEval.finalScore) : null,
                  grade: rawEval.grade ?? null,
                  submittedAt: rawEval.submittedAt ?? null,
                }
              : null,
          }
        : null,
    };
  }

  private serializeSupervisor(user: any, activeAssignmentsCount = 0): SupervisorResponse {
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
      activeAssignmentsCount,
      departmentId: user.departmentId ?? null,
      officeId: user.officeId ?? null,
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

  private async findSupervisorUser(supervisorId: string) {
    const user = await prisma.user.findUnique({
      where: { id: supervisorId },
      include: {
        userRoles: { include: { role: { select: { code: true } } } },
        department: { select: { id: true, name: true, code: true } },
        officeLocation: { select: { id: true, name: true, address: true, radiusMeter: true } },
      },
    });

    if (!user || user.deletedAt) {
      throw new AppError(404, 'Supervisor not found');
    }

    const isSupervisor = user.userRoles.some((ur) => ur.role?.code === 'supervisor');
    if (!isSupervisor) {
      throw new AppError(400, 'User does not have the SUPERVISOR role');
    }

    return user;
  }

  // ─── 24.1 Get Supervisors (HR_ADMIN) ────────────────────────────

  public async list(query: SupervisorQuery) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where: any = { ...this.supervisorUserWhere, deletedAt: null };
    if (query.officeId) {
      where.officeId = query.officeId;
    }
    if (query.departmentId) {
      where.departmentId = query.departmentId;
    }
    if (query.keyword) {
      where.OR = [
        { fullName: { contains: query.keyword, mode: 'insensitive' } },
        { email: { contains: query.keyword, mode: 'insensitive' } },
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { fullName: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          isActive: true,
          emailVerified: true,
          avatarFileId: true,
          createdAt: true,
          departmentId: true,
          officeId: true,
          department: { select: { id: true, name: true, code: true } },
          officeLocation: { select: { id: true, name: true } },
          _count: {
            select: {
              assignedSupervisors: { where: { isActive: true } },
            },
          },
        },
      }),
    ]);

    const data = users.map((u: (typeof users)[number]) =>
      this.serializeSupervisor(u, u._count.assignedSupervisors),
    );

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── 24.2 Supervisor Detail (HR_ADMIN) ──────────────────────────

  public async getById(supervisorId: string) {
    const user = await this.findSupervisorUser(supervisorId);

    const [
      activeCount,
      totalAssignmentsCount,
      completedInternshipsCount,
      evaluationsTotalCount,
      evaluationsFinalCount,
      assignments,
      pastAssignments,
    ] = await Promise.all([
      prisma.supervisorAssignment.count({
        where: { supervisorId, isActive: true },
      }),
      prisma.supervisorAssignment.count({
        where: { supervisorId },
      }),
      prisma.supervisorAssignment.count({
        where: {
          supervisorId,
          internship: {
            status: {
              in: [
                InternshipStatus.COMPLETED,
                InternshipStatus.CERTIFICATE_GENERATED,
                InternshipStatus.ARCHIVED,
              ],
            },
          },
        },
      }),
      prisma.internshipEvaluation.count({
        where: { supervisorId },
      }),
      prisma.internshipEvaluation.count({
        where: { supervisorId, status: 'FINAL' },
      }),
      prisma.supervisorAssignment.findMany({
        where: { supervisorId, isActive: true },
        orderBy: { assignedAt: 'desc' },
        include: this.assignmentInclude,
      }),
      prisma.supervisorAssignment.findMany({
        where: { supervisorId, isActive: false },
        orderBy: [{ endedAt: 'desc' }, { assignedAt: 'desc' }],
        take: 50,
        include: this.assignmentInclude,
      }),
    ]);

    return {
      ...this.serializeSupervisor(user, activeCount),
      assignments: assignments.map((a: (typeof assignments)[number]) =>
        this.serializeAssignment(a),
      ),
      pastAssignments: pastAssignments.map((a: (typeof pastAssignments)[number]) =>
        this.serializeAssignment(a),
      ),
      summary: {
        totalAssignmentsCount,
        activeAssignmentsCount: activeCount,
        completedInternshipsCount,
        evaluationsTotalCount,
        evaluationsFinalCount,
      },
    };
  }

  // ─── 24.3 Assign Intern (HR_ADMIN) ──────────────────────────────

  public async assignIntern(supervisorId: string, userId: string, input: AssignInternBody) {
    const supervisor = await this.findSupervisorUser(supervisorId);

    const internship = await prisma.internship.findUnique({
      where: { id: input.internshipId },
      select: {
        id: true,
        status: true,
        actualStartDate: true,
        actualEndDate: true,
        department: { select: { name: true, code: true } },
        officeLocation: { select: { name: true } },
        application: { select: { applicationNumber: true } },
        internProfile: {
          select: {
            id: true,
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });
    if (!internship) {
      throw new AppError(404, 'Internship not found');
    }

    const assignment = await prisma.$transaction(async (tx) => {
      // Nonaktifkan assignment aktif sebelumnya untuk internship yang sama.
      await tx.supervisorAssignment.updateMany({
        where: { internshipId: internship.id, isActive: true },
        data: { isActive: false, endedAt: new Date() },
      });

      const createdAssignment = await tx.supervisorAssignment.create({
        data: {
          internshipId: internship.id,
          supervisorId: supervisor.id,
          assignedById: userId,
          assignedAt: new Date(),
          isActive: true,
        },
      });

      // BR-AUDIT-001: perubahan data wajib masuk audit log.
      await createAuditLog(tx, {
        userId,
        module: 'SUPERVISOR',
        action: 'ASSIGN',
        tableName: 'supervisor_assignments',
        recordId: createdAssignment.id,
        newData: {
          internshipId: internship.id,
          supervisorId: supervisor.id,
        },
      });

      return createdAssignment;
    });

    const internUser = internship.internProfile?.user;
    const tasks: Promise<unknown>[] = [];
    if (supervisor.id && typeof notificationService?.send === 'function') {
      tasks.push(
        notificationService
          .send(userId, {
            userIds: [supervisor.id],
            typeCode: 'SUPERVISOR_ASSIGNED',
            title: 'Penunjukan Mentor Pembimbing',
            message: `Anda ditunjuk membimbing ${internUser?.fullName ?? 'peserta magang'} di ${internship.department?.name ?? 'unit penempatan'}.`,
          })
          .catch(() => null),
      );
    }
    if (supervisor.email && internship.actualStartDate && internship.actualEndDate) {
      tasks.push(
        sendSupervisorAssignmentEmail({
          to: supervisor.email,
          supervisorName: supervisor.fullName,
          internName: internUser?.fullName ?? '-',
          applicationNumber: internship.application?.applicationNumber,
          departmentName: internship.department?.name ?? null,
          officeName: internship.officeLocation?.name ?? null,
          startDate: internship.actualStartDate,
          endDate: internship.actualEndDate,
        }).catch(() => null),
      );
    }
    if (internUser?.id && typeof notificationService?.send === 'function') {
      tasks.push(
        notificationService
          .send(userId, {
            userIds: [internUser.id],
            typeCode: 'SUPERVISOR_CHANGED',
            title: 'Pembaruan Mentor Pembimbing',
            message: `Mentor pembimbing magang Anda kini dijabat oleh ${supervisor.fullName}.`,
          })
          .catch(() => null),
      );
    }
    if (internUser?.email) {
      tasks.push(
        sendInternshipLifecycleEmail({
          to: internUser.email,
          recipientName: internUser.fullName,
          variant: 'SUPERVISOR_CHANGED',
          supervisorName: supervisor.fullName,
          departmentName: internship.department?.name ?? null,
          departmentCode: internship.department?.code ?? null,
          officeName: internship.officeLocation?.name ?? null,
        }).catch(() => null),
      );
    }
    if (tasks.length > 0) {
      await Promise.allSettled(tasks);
    }

    return assignment;
  }

  // ─── 24.4 Remove Assignment (HR_ADMIN) ──────────────────────────

  public async removeAssignment(supervisorId: string, assignmentId: string, userId: string) {
    await this.findSupervisorUser(supervisorId);

    const assignment = await prisma.supervisorAssignment.findFirst({
      where: { id: assignmentId, supervisorId },
    });
    if (!assignment) {
      throw new AppError(404, 'Supervisor assignment not found');
    }
    if (!assignment.isActive) {
      throw new AppError(400, 'Assignment is already inactive');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const result = await tx.supervisorAssignment.update({
        where: { id: assignment.id },
        data: { isActive: false, endedAt: new Date() },
      });

      await createAuditLog(tx, {
        userId,
        module: 'SUPERVISOR',
        action: 'REMOVE_ASSIGNMENT',
        tableName: 'supervisor_assignments',
        recordId: assignment.id,
        newData: { isActive: false, endedAt: new Date() },
      });

      return result;
    });

    return { id: updated.id };
  }

  // ─── 24.5 Supervisor Dashboard Summary (SUPERVISOR) ─────────────

  public async getDashboard(userId: string): Promise<SupervisorDashboardResponse> {
    const assignments = await prisma.supervisorAssignment.findMany({
      where: { supervisorId: userId, isActive: true },
      orderBy: { assignedAt: 'desc' },
      include: this.assignmentInclude,
    });

    const activeInternships = assignments.filter(
      (a) => a.internship?.status === InternshipStatus.ACTIVE,
    ).length;

    const internshipIds = assignments
      .map((a) => a.internship?.id)
      .filter((id): id is string => Boolean(id));

    // Rentang hari ini (UTC+7), sama seperti AttendanceService.getTodayRange.
    const now = new Date();
    const utc7 = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const dateStr = utc7.toISOString().slice(0, 10);
    const todayDate = new Date(`${dateStr}T00:00:00.000Z`);

    const todayAttendance =
      internshipIds.length > 0
        ? await prisma.attendance.count({
            where: {
              internshipId: { in: internshipIds },
              attendanceDate: todayDate,
              checkInAt: { not: null },
            },
          })
        : 0;

    const totalAssignments = await prisma.supervisorAssignment.count({
      where: { supervisorId: userId },
    });

    return {
      totalAssignments,
      activeAssignments: assignments.length,
      activeInternships,
      todayAttendance,
      totalInterns: internshipIds.length,
      recentAssignments: assignments
        .slice(0, 10)
        .map((a: (typeof assignments)[number]) => this.serializeAssignment(a)),
    };
  }

  // ─── 24.6 Create Supervisor (HR_ADMIN) ──────────────────────────
  public async createAccount(actionUserId: string, input: CreateSupervisorBody) {
    const normalizedEmail = input.email.toLowerCase().trim();
    const policyError = validatePasswordPolicy(input.password);
    if (policyError) {
      throw new AppError(400, policyError);
    }

    const bypass = Boolean(input.bypassEmailVerification);
    // Hash password di luar transaksi untuk mengurangi waktu tahan koneksi (OPT-021)
    const hashedPassword = await bcryptjs.hash(input.password, 10);

    const created = await prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findFirst({
        where: { email: normalizedEmail },
      });
      if (existingUser) {
        throw new AppError(400, 'Email sudah terdaftar');
      }

      const role = await tx.role.findFirst({ where: { code: 'supervisor' } });
      if (!role) {
        throw new AppError(500, 'Role SUPERVISOR tidak ditemukan di sistem');
      }

      const user = await tx.user.create({
        data: {
          fullName: input.fullName.trim(),
          email: normalizedEmail,
          password: hashedPassword,
          isActive: true,
          emailVerified: bypass,
          emailVerifiedAt: bypass ? new Date() : null,
          departmentId: input.departmentId,
          officeId: input.officeId ?? null,
          userRoles: {
            create: { roleId: role.id, assignedById: actionUserId },
          },
        },
      });

      await createAuditLog(tx, {
        userId: actionUserId,
        module: 'SUPERVISOR',
        action: 'CREATE',
        tableName: 'users',
        recordId: user.id,
        newData: {
          email: user.email,
          fullName: user.fullName,
          departmentId: user.departmentId,
          bypassEmailVerification: bypass,
        },
      });

      return this.serializeSupervisor(user);
    });

    if (!bypass) {
      try {
        await authService.sendVerifyEmail(created.email);
      } catch (err) {
        getLogger().warn(
          { err, userId: created.id, email: created.email },
          '[SupervisorService] Gagal mengirim email verifikasi akun mentor baru',
        );
      }
    } else if (created.email) {
      const [dept, office] = await Promise.all([
        input.departmentId
          ? prisma.department.findUnique({
              where: { id: input.departmentId },
              select: { name: true },
            })
          : Promise.resolve(null),
        input.officeId
          ? prisma.officeLocation.findUnique({
              where: { id: input.officeId },
              select: { name: true },
            })
          : Promise.resolve(null),
      ]);
      await sendStaffAccountWelcomeEmail({
        to: created.email,
        fullName: created.fullName,
        roleLabel: 'Mentor / Pembimbing',
        departmentName: dept?.name ?? null,
        officeName: office?.name ?? null,
      }).catch((err) => {
        getLogger().warn(
          { err, userId: created.id, email: created.email },
          '[SupervisorService] Gagal mengirim email penyambutan akun mentor baru',
        );
      });
    }

    return created;
  }

  // ─── 24.7 Update Supervisor (HR_ADMIN) ──────────────────────────
  public async updateAccount(
    actionUserId: string,
    supervisorId: string,
    input: UpdateSupervisorBody,
  ) {
    const user = await this.findSupervisorUser(supervisorId);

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
        module: 'SUPERVISOR',
        action: 'UPDATE',
        tableName: 'users',
        recordId: updatedUser.id,
        newData: hashedPassword ? { ...safeAuditNewData, passwordUpdated: true } : safeAuditNewData,
        oldData: {
          email: user.email,
          fullName: user.fullName,
          isActive: user.isActive,
          emailVerified: user.emailVerified,
        },
      });

      return this.serializeSupervisor(updatedUser);
    });

    invalidateAuthUserCache(user.id);
    return result;
  }

  // ─── 24.8 Delete Supervisor (HR_ADMIN) ──────────────────────────
  public async deleteAccount(actionUserId: string, supervisorId: string) {
    const user = await this.findSupervisorUser(supervisorId);
    return prisma.$transaction(async (tx) => {
      // Soft-delete
      const deletedUser = await tx.user.update({
        where: { id: user.id },
        data: { deletedAt: new Date(), isActive: false },
      });

      // Lepaskan assignments yg aktif
      await tx.supervisorAssignment.updateMany({
        where: { supervisorId: user.id, isActive: true },
        data: { isActive: false, endedAt: new Date() },
      });

      await createAuditLog(tx, {
        userId: actionUserId,
        module: 'SUPERVISOR',
        action: 'DELETE',
        tableName: 'users',
        recordId: deletedUser.id,
      });
      invalidateAuthUserCache(deletedUser.id);
      return true;
    });
  }

  public async getInternshipsBySupervisor(
    supervisorId: string,
    query?: { page?: number; limit?: number; status?: string },
  ) {
    const page = Math.max(1, Number(query?.page) || 1);
    const limit = Math.min(500, Math.max(1, Number(query?.limit) || 50));
    const skip = (page - 1) * limit;

    const requestedStatus = query?.status?.trim();
    const where: Record<string, unknown> = {
      supervisorId,
      isActive: true,
      ...(requestedStatus?.toUpperCase() === 'ALL'
        ? {}
        : {
            internship: {
              status: requestedStatus || InternshipStatus.COMPLETED,
            },
          }),
    };

    const [total, rawIntern] = await prisma.$transaction([
      prisma.supervisorAssignment.count({ where }),
      prisma.supervisorAssignment.findMany({
        where,
        select: {
          id: true,
          internship: {
            select: {
              id: true,
              status: true,
              actualStartDate: true,
              actualEndDate: true,
              department: {
                select: {
                  id: true,
                  name: true,
                },
              },
              officeLocation: {
                select: {
                  id: true,
                  name: true,
                },
              },
              internProfile: {
                select: {
                  studentNumber: true,
                  institution: {
                    select: {
                      id: true,
                      name: true,
                    },
                  },
                  user: {
                    select: {
                      id: true,
                      fullName: true,
                    },
                  },
                },
              },
              evaluation: {
                select: {
                  id: true,
                  disciplineScore: true,
                  responsibilityScore: true,
                  teamworkScore: true,
                  communicationScore: true,
                  technicalScore: true,
                  initiativeScore: true,
                  finalScore: true,
                  grade: true,
                  comments: true,
                  status: true,
                  submittedAt: true,
                },
              },
            },
          },
        },
        skip,
        take: limit,
      }),
    ]);

    const internshipRefs = rawIntern
      .map((row) => row.internship)
      .filter((item): item is NonNullable<typeof item> => Boolean(item?.id))
      .map((item) => ({ id: item.id, status: item.status }));

    const breakdownMap =
      await evaluationService.getAttendanceBreakdownsByInternshipIds(internshipRefs);

    const intern = rawIntern.map((row) => {
      if (!row.internship) return row;
      const attendanceSummary =
        breakdownMap.get(row.internship.id) ??
        evaluationService.computeDisciplineScoreFromAttendances([], { cutoffDate: null });
      const evaluation = row.internship.evaluation
        ? evaluationService.serializeEvaluation(
            row.internship.evaluation,
            attendanceSummary,
            row.internship.evaluation.status !== 'FINAL',
          )
        : null;

      return {
        ...row,
        internship: {
          ...row.internship,
          attendanceSummary,
          evaluation,
        },
      };
    });

    return { total, intern };
  }
}

export default new SupervisorService();
