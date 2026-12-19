import { BadRequestError, ForbiddenError, NotFoundError } from '@/http/error';
import { sendEvaluationFinalizedEmail } from '@/services/email.service';
import notificationService from '@/services/notification.service';
import {
  type AttendanceScoreBreakdown,
  EVALUATION_GRADE_SCALE,
  type EvaluationQuery,
  EvaluationStatus,
  type SaveEvaluationBody,
} from '@/types/evaluation.types';
import { getWibTodayDate } from '@/utils/date.util';
import { findActiveHrAdmins } from '@/utils/master-data.util';
import prisma from '../../prisma/client';

const FINALIZED_INTERNSHIP_STATUSES = new Set(['COMPLETED', 'CERTIFICATE_GENERATED', 'ARCHIVED']);

const NON_EVALUABLE_INTERNSHIP_STATUSES = new Set(['PENDING', 'ARCHIVED', 'CANCELLED']);

const ATTENDANCE_FORMULA_DESCRIPTION =
  'Hadir tepat waktu 100%, Terlambat 75%, Tidak hadir / Invalid / Menunggu Review 0% (hari kerja di luar akhir pekan dan hari libur)';

export interface AttendanceScoreRow {
  attendanceDate?: Date | string | null;
  attendanceStatus: string | null;
  checkInStatus?: string | null;
}

class EvaluationService {
  /**
   * Memetakan huruf mutu (Grade A-E) ke predikat resmi sertifikat & evaluasi.
   */
  public getGradePredicate(grade?: string | null): string {
    if (!grade) return '-';
    const normalized = grade.trim().toUpperCase();
    const matched = EVALUATION_GRADE_SCALE.find((item) => item.grade === normalized);
    return matched?.predicate ?? '-';
  }

  /**
   * Menghitung nilai Aspek 1 (Kedisiplinan & Kehadiran) secara deterministik dari riwayat absensi.
   * Hari libur & akhir pekan dikecualikan; untuk magang aktif, tanggal masa depan juga dikecualikan.
   */
  public computeDisciplineScoreFromAttendances(
    attendances: AttendanceScoreRow[],
    options?: { cutoffDate?: Date | null },
  ): AttendanceScoreBreakdown {
    const cutoffMs = options?.cutoffDate ? options.cutoffDate.getTime() : null;

    let onTimeCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let invalidCount = 0;
    let pendingReviewCount = 0;

    for (const row of attendances) {
      if (cutoffMs !== null && row.attendanceDate) {
        const rowDate =
          row.attendanceDate instanceof Date ? row.attendanceDate : new Date(row.attendanceDate);
        if (!Number.isNaN(rowDate.getTime()) && rowDate.getTime() > cutoffMs) {
          continue;
        }
      }

      const status = (row.attendanceStatus ?? '').toUpperCase();
      const checkIn = (row.checkInStatus ?? '').toUpperCase();

      if (status === 'WEEKEND' || status === 'HOLIDAY') {
        continue;
      }

      if (
        status === 'LATE' ||
        ((status === 'COMPLETED' || status === 'PRESENT') && checkIn === 'LATE')
      ) {
        lateCount += 1;
      } else if (status === 'PRESENT' || status === 'COMPLETED') {
        onTimeCount += 1;
      } else if (status === 'INVALID') {
        invalidCount += 1;
      } else if (status === 'PENDING_REVIEW') {
        pendingReviewCount += 1;
      } else {
        absentCount += 1;
      }
    }

    const totalWorkdays = onTimeCount + lateCount + absentCount + invalidCount + pendingReviewCount;

    const rawScore =
      totalWorkdays === 0 ? 0 : ((onTimeCount * 1.0 + lateCount * 0.75) / totalWorkdays) * 100;

    const disciplineScore = Number(Math.min(100, Math.max(0, rawScore)).toFixed(2));

    return {
      disciplineScore,
      totalWorkdays,
      onTimeCount,
      lateCount,
      absentCount,
      invalidCount,
      pendingReviewCount,
      isLocked: true,
      formulaDescription: ATTENDANCE_FORMULA_DESCRIPTION,
    };
  }

  /**
   * Batch-load rekap skor absensi untuk sekumpulan internship dalam 1 query (anti N+1).
   */
  public async getAttendanceBreakdownsByInternshipIds(
    internships: Array<{ id: string; status?: string | null }>,
  ): Promise<Map<string, AttendanceScoreBreakdown>> {
    const result = new Map<string, AttendanceScoreBreakdown>();
    if (internships.length === 0) return result;

    const ids = Array.from(new Set(internships.map((item) => item.id)));
    const rows = await prisma.attendance.findMany({
      where: { internshipId: { in: ids } },
      select: {
        internshipId: true,
        attendanceDate: true,
        attendanceStatus: true,
        checkInStatus: true,
      },
    });

    const grouped = new Map<string, AttendanceScoreRow[]>();
    for (const row of rows) {
      const list = grouped.get(row.internshipId);
      if (list) {
        list.push(row);
      } else {
        grouped.set(row.internshipId, [row]);
      }
    }

    const todayWib = getWibTodayDate();
    for (const item of internships) {
      const isFinalized = FINALIZED_INTERNSHIP_STATUSES.has((item.status ?? '').toUpperCase());
      const breakdown = this.computeDisciplineScoreFromAttendances(grouped.get(item.id) ?? [], {
        cutoffDate: isFinalized ? null : todayWib,
      });
      result.set(item.id, breakdown);
    }

    return result;
  }

  public async computeDisciplineScoreForInternship(
    internshipId: string,
    internshipStatus?: string | null,
  ): Promise<AttendanceScoreBreakdown> {
    const map = await this.getAttendanceBreakdownsByInternshipIds([
      { id: internshipId, status: internshipStatus },
    ]);
    return (
      map.get(internshipId) ?? this.computeDisciplineScoreFromAttendances([], { cutoffDate: null })
    );
  }

  /**
   * Validasi skor manual 5 aspek (0-100) di sisi server.
   */
  private extractValidatedManualScores(body: SaveEvaluationBody) {
    const fields = [
      ['responsibilityScore', body.responsibilityScore],
      ['teamworkScore', body.teamworkScore],
      ['communicationScore', body.communicationScore],
      ['technicalScore', body.technicalScore],
      ['initiativeScore', body.initiativeScore],
    ] as const;

    const parsed: Record<string, number> = {};
    for (const [key, raw] of fields) {
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        throw new BadRequestError(`Nilai ${key} harus berupa angka antara 0 sampai 100.`);
      }
      parsed[key] = Number(num.toFixed(2));
    }

    return {
      responsibilityScore: parsed.responsibilityScore,
      teamworkScore: parsed.teamworkScore,
      communicationScore: parsed.communicationScore,
      technicalScore: parsed.technicalScore,
      initiativeScore: parsed.initiativeScore,
    };
  }

  /**
   * Menormalisasi Prisma Decimal menjadi number serta melampirkan attendanceSummary & gradePredicate.
   */
  public serializeEvaluation<T extends Record<string, any>>(
    evaluation: T,
    attendanceSummary: AttendanceScoreBreakdown,
    syncDraftDiscipline = false,
  ): Omit<
    T,
    | 'disciplineScore'
    | 'responsibilityScore'
    | 'teamworkScore'
    | 'communicationScore'
    | 'technicalScore'
    | 'initiativeScore'
    | 'finalScore'
    | 'grade'
  > & {
    disciplineScore: number;
    responsibilityScore: number;
    teamworkScore: number;
    communicationScore: number;
    technicalScore: number;
    initiativeScore: number;
    finalScore: number;
    grade: string | null;
    gradePredicate: string | null;
    attendanceSummary: AttendanceScoreBreakdown;
  } {
    const isFinal = evaluation.status === EvaluationStatus.FINAL;
    const responsibilityScore = Number(evaluation.responsibilityScore ?? 0);
    const teamworkScore = Number(evaluation.teamworkScore ?? 0);
    const communicationScore = Number(evaluation.communicationScore ?? 0);
    const technicalScore = Number(evaluation.technicalScore ?? 0);
    const initiativeScore = Number(evaluation.initiativeScore ?? 0);

    let disciplineScore = Number(evaluation.disciplineScore ?? 0);
    let finalScore = Number(evaluation.finalScore ?? 0);
    let grade: string | null = evaluation.grade ?? null;

    if (syncDraftDiscipline && !isFinal) {
      disciplineScore = attendanceSummary.disciplineScore;
      const computed = this.calculateScoreAndGrade({
        disciplineScore,
        responsibilityScore,
        teamworkScore,
        communicationScore,
        technicalScore,
        initiativeScore,
      });
      finalScore = computed.finalScore;
      grade = computed.grade;
    }

    return {
      ...evaluation,
      disciplineScore,
      responsibilityScore,
      teamworkScore,
      communicationScore,
      technicalScore,
      initiativeScore,
      finalScore,
      grade,
      gradePredicate: grade ? this.getGradePredicate(grade) : null,
      attendanceSummary,
    };
  }

  /**
   * Menghitung nilai akhir rata-rata dan konversi huruf mutu (Grade).
   */
  public calculateScoreAndGrade(scores: {
    disciplineScore: number;
    responsibilityScore: number;
    teamworkScore: number;
    communicationScore: number;
    technicalScore: number;
    initiativeScore: number;
  }) {
    const {
      disciplineScore,
      responsibilityScore,
      teamworkScore,
      communicationScore,
      technicalScore,
      initiativeScore,
    } = scores;

    const total =
      Number(disciplineScore) +
      Number(responsibilityScore) +
      Number(teamworkScore) +
      Number(communicationScore) +
      Number(technicalScore) +
      Number(initiativeScore);

    const finalScore = Number((total / 6).toFixed(2));

    let grade = 'E';
    for (const tier of EVALUATION_GRADE_SCALE) {
      if (finalScore >= tier.minScore) {
        grade = tier.grade;
        break;
      }
    }

    return { finalScore, grade, gradePredicate: this.getGradePredicate(grade) };
  }

  /**
   * Mengambil data penilaian berdasarkan ID Internship.
   */
  public async getByInternshipId(internshipId: string, userId?: string, roles: string[] = []) {
    const normalizedRoles = roles.map((r) => r.toLowerCase());
    const isHrAdmin = normalizedRoles.includes('hr_admin');
    const isSupervisor = normalizedRoles.includes('supervisor');
    const isIntern = normalizedRoles.includes('intern') && !isHrAdmin && !isSupervisor;

    const internshipInclude = {
      internProfile: {
        select: {
          id: true,
          studentNumber: true,
          user: { select: { id: true, fullName: true, email: true } },
          institution: { select: { id: true, name: true } },
          major: { select: { id: true, name: true } },
        },
      },
      department: { select: { id: true, name: true, code: true } },
      officeLocation: { select: { id: true, name: true } },
      supervisorAssignments: {
        where: { isActive: true },
        select: { supervisorId: true },
      },
    } as const;

    const evaluation = await prisma.internshipEvaluation.findUnique({
      where: { internshipId },
      include: {
        supervisor: { select: { id: true, fullName: true, email: true } },
        internship: { include: internshipInclude },
      },
    });

    if (!evaluation) {
      const internship = await prisma.internship.findUnique({
        where: { id: internshipId },
        include: internshipInclude,
      });

      if (!internship) throw new NotFoundError('Data magang tidak ditemukan');

      if (isSupervisor && !isHrAdmin) {
        const isAssigned = internship.supervisorAssignments.some(
          (sa) => sa.supervisorId === userId,
        );
        if (!isAssigned) {
          throw new ForbiddenError(
            'Anda bukan supervisor yang ditugaskan untuk peserta magang ini',
          );
        }
      }

      if (isIntern) {
        if (internship.internProfile?.user?.id !== userId) {
          throw new ForbiddenError('Anda tidak memiliki akses ke penilaian magang ini');
        }
        throw new ForbiddenError('Penilaian magang belum difinalisasi oleh Supervisor');
      }

      const attendanceSummary = await this.computeDisciplineScoreForInternship(
        internshipId,
        internship.status,
      );

      const { supervisorAssignments: _sa, ...cleanInternship } = internship;

      return {
        id: null,
        internshipId,
        disciplineScore: attendanceSummary.disciplineScore,
        responsibilityScore: 0,
        teamworkScore: 0,
        communicationScore: 0,
        technicalScore: 0,
        initiativeScore: 0,
        finalScore: 0,
        grade: null,
        gradePredicate: null,
        comments: null,
        status: EvaluationStatus.DRAFT,
        attendanceSummary,
        internship: cleanInternship,
      };
    }

    if (isSupervisor && !isHrAdmin) {
      const isAssigned = evaluation.internship.supervisorAssignments.some(
        (sa) => sa.supervisorId === userId,
      );
      if (!isAssigned) {
        throw new ForbiddenError('Anda bukan supervisor yang ditugaskan untuk peserta magang ini');
      }
    }

    if (isIntern) {
      if (evaluation.internship.internProfile?.user?.id !== userId) {
        throw new ForbiddenError('Anda tidak memiliki akses ke penilaian magang ini');
      }
      if (evaluation.status !== EvaluationStatus.FINAL) {
        throw new ForbiddenError('Penilaian magang belum difinalisasi oleh Supervisor');
      }
    }

    const attendanceSummary = await this.computeDisciplineScoreForInternship(
      internshipId,
      evaluation.internship.status,
    );

    const { supervisorAssignments: _sa, ...cleanInternship } = evaluation.internship;
    return this.serializeEvaluation(
      { ...evaluation, internship: cleanInternship },
      attendanceSummary,
      evaluation.status !== EvaluationStatus.FINAL,
    );
  }

  /**
   * Supervisor menyimpan / memperbarui draf nilai evaluasi magang.
   * Aspek 1 (disciplineScore) selalu dihitung otomatis dari absensi dan terkunci di server.
   */
  public async saveDraft(internshipId: string, supervisorUserId: string, body: SaveEvaluationBody) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        supervisorAssignments: {
          where: { isActive: true },
        },
        evaluation: true,
      },
    });

    if (!internship) {
      throw new NotFoundError('Data magang tidak ditemukan');
    }

    const isAssigned = internship.supervisorAssignments.some(
      (sa) => sa.supervisorId === supervisorUserId,
    );

    if (!isAssigned) {
      throw new ForbiddenError('Anda bukan supervisor yang ditugaskan untuk peserta magang ini');
    }

    if (NON_EVALUABLE_INTERNSHIP_STATUSES.has((internship.status ?? '').toUpperCase())) {
      throw new BadRequestError(
        'Penilaian hanya dapat dilakukan untuk peserta magang berstatus aktif atau selesai.',
      );
    }

    if (internship.evaluation?.status === EvaluationStatus.FINAL) {
      throw new BadRequestError(
        'Penilaian magang sudah difinalisasi dan tidak dapat diubah kembali.',
      );
    }

    const manualScores = this.extractValidatedManualScores(body);
    const attendanceSummary = await this.computeDisciplineScoreForInternship(
      internshipId,
      internship.status,
    );
    const disciplineScore = attendanceSummary.disciplineScore;

    const { finalScore, grade } = this.calculateScoreAndGrade({
      disciplineScore,
      ...manualScores,
    });

    const evaluation = await prisma.internshipEvaluation.upsert({
      where: { internshipId },
      update: {
        disciplineScore,
        ...manualScores,
        finalScore,
        grade,
        comments: body.comments?.trim() || null,
        status: EvaluationStatus.DRAFT,
      },
      create: {
        internshipId,
        supervisorId: supervisorUserId,
        disciplineScore,
        ...manualScores,
        finalScore,
        grade,
        comments: body.comments?.trim() || null,
        status: EvaluationStatus.DRAFT,
      },
    });

    return this.serializeEvaluation(evaluation, attendanceSummary, false);
  }

  /**
   * Supervisor memfinalisasi / submit nilai magang (Status: FINAL).
   * Aspek 1 (disciplineScore) selalu dihitung otomatis dari absensi dan terkunci permanen setelah FINAL.
   */
  public async submit(internshipId: string, supervisorUserId: string, body: SaveEvaluationBody) {
    const internship = await prisma.internship.findUnique({
      where: { id: internshipId },
      include: {
        department: { select: { name: true } },
        internProfile: {
          select: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
        supervisorAssignments: {
          where: { isActive: true },
        },
        certificate: true,
        evaluation: true,
      },
    });

    if (!internship) {
      throw new NotFoundError('Data magang tidak ditemukan');
    }

    const isAssigned = internship.supervisorAssignments.some(
      (sa) => sa.supervisorId === supervisorUserId,
    );

    if (!isAssigned) {
      throw new ForbiddenError('Anda bukan supervisor yang ditugaskan untuk peserta magang ini');
    }

    if (NON_EVALUABLE_INTERNSHIP_STATUSES.has((internship.status ?? '').toUpperCase())) {
      throw new BadRequestError(
        'Penilaian hanya dapat difinalisasi untuk peserta magang berstatus aktif atau selesai.',
      );
    }

    if (internship.evaluation?.status === EvaluationStatus.FINAL) {
      throw new BadRequestError(
        'Penilaian magang sudah difinalisasi dan tidak dapat diubah kembali.',
      );
    }

    const manualScores = this.extractValidatedManualScores(body);
    const attendanceSummary = await this.computeDisciplineScoreForInternship(
      internshipId,
      internship.status,
    );
    const disciplineScore = attendanceSummary.disciplineScore;

    const { finalScore, grade, gradePredicate } = this.calculateScoreAndGrade({
      disciplineScore,
      ...manualScores,
    });
    const now = new Date();

    const evaluation = await prisma.$transaction(async (tx) => {
      // 1. Simpan atau perbarui nilai dengan status FINAL
      const res = await tx.internshipEvaluation.upsert({
        where: { internshipId },
        update: {
          disciplineScore,
          ...manualScores,
          finalScore,
          grade,
          comments: body.comments?.trim() || null,
          status: EvaluationStatus.FINAL,
          submittedAt: now,
        },
        create: {
          internshipId,
          supervisorId: supervisorUserId,
          disciplineScore,
          ...manualScores,
          finalScore,
          grade,
          comments: body.comments?.trim() || null,
          status: EvaluationStatus.FINAL,
          submittedAt: now,
        },
      });

      // 2. Jika sertifikat sudah ada & belum diterbitkan, arahkan ke WAITING_APPROVAL
      if (internship.certificate && internship.certificate.approvalStatus !== 'GENERATED') {
        await tx.certificate.update({
          where: { id: internship.certificate.id },
          data: {
            evaluationId: res.id,
            approvalStatus: 'WAITING_APPROVAL',
          },
        });
      }

      return res;
    });

    // 3. Notifikasi & email ke intern dan tim HR Admin di luar transaction
    const internUser = internship.internProfile?.user;
    const internName = internUser?.fullName ?? 'Peserta Magang';
    const evalNotifyTasks: Promise<unknown>[] = [];

    if (internUser?.id && typeof notificationService?.send === 'function') {
      evalNotifyTasks.push(
        notificationService
          .send(supervisorUserId, {
            userIds: [internUser.id],
            typeCode: 'EVALUATION_SUBMITTED',
            title: 'Penilaian Magang Selesai',
            message: `Supervisor telah menyelesaikan penilaian magang Anda dengan Grade ${grade} (${gradePredicate}, skor ${finalScore}).`,
          })
          .catch(() => null),
      );
    }
    if (internUser?.email) {
      evalNotifyTasks.push(
        sendEvaluationFinalizedEmail({
          to: internUser.email,
          recipientName: internName,
          target: 'INTERN',
          internName,
          finalScore,
          grade,
          gradePredicate,
          departmentName: (internship as { department?: { name?: string | null } }).department
            ?.name,
        }).catch(() => null),
      );
    }

    const hrAdmins = await findActiveHrAdmins(
      (internship as { officeLocationId?: string | null }).officeLocationId,
    );
    if (hrAdmins.length > 0) {
      const hrUserIds = hrAdmins.map((u) => u.id).filter(Boolean);
      if (hrUserIds.length > 0 && typeof notificationService?.send === 'function') {
        evalNotifyTasks.push(
          notificationService
            .send(supervisorUserId, {
              userIds: hrUserIds,
              typeCode: 'EVALUATION_SUBMITTED',
              title: 'Evaluasi Selesai — Siap Persetujuan Sertifikat',
              message: `Mentor telah mengunci nilai akhir ${internName} (Grade ${grade}, skor ${finalScore}). Silakan proses di Persetujuan Sertifikat.`,
            })
            .catch(() => null),
        );
      }
      for (const hr of hrAdmins) {
        if (!hr.email) continue;
        evalNotifyTasks.push(
          sendEvaluationFinalizedEmail({
            to: hr.email,
            recipientName: hr.fullName,
            target: 'HR_ADMIN',
            internName,
            finalScore,
            grade,
            gradePredicate,
            departmentName: (internship as { department?: { name?: string | null } }).department
              ?.name,
          }).catch(() => null),
        );
      }
    }

    if (evalNotifyTasks.length > 0) {
      await Promise.allSettled(evalNotifyTasks);
    }

    return this.serializeEvaluation(evaluation, attendanceSummary, false);
  }

  /**
   * HR Admin memantau seluruh nilai peserta magang beserta rincian 6 aspek & rekap absensi.
   */
  public async listAll(query: EvaluationQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = {};

    if (query.status) {
      where.status = query.status;
    }

    if (query.supervisorId) {
      where.supervisorId = query.supervisorId;
    }

    if (query.departmentId) {
      where.internship = {
        ...(where.internship || {}),
        departmentId: query.departmentId,
      };
    }

    if (query.officeLocationId) {
      where.internship = {
        ...(where.internship || {}),
        officeLocationId: query.officeLocationId,
      };
    }

    if (query.keyword) {
      const kw = query.keyword.trim();
      where.internship = {
        ...(where.internship || {}),
        internProfile: {
          user: {
            fullName: { contains: kw, mode: 'insensitive' },
          },
        },
      };
    }

    const [total, items] = await Promise.all([
      prisma.internshipEvaluation.count({ where }),
      prisma.internshipEvaluation.findMany({
        where,
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: {
          supervisor: { select: { id: true, fullName: true, email: true } },
          internship: {
            include: {
              internProfile: {
                select: {
                  id: true,
                  studentNumber: true,
                  user: { select: { id: true, fullName: true, email: true } },
                  institution: { select: { id: true, name: true } },
                  major: { select: { id: true, name: true } },
                },
              },
              department: { select: { id: true, name: true, code: true } },
              officeLocation: { select: { id: true, name: true } },
            },
          },
        },
      }),
    ]);

    const breakdownMap = await this.getAttendanceBreakdownsByInternshipIds(
      items.map((item) => ({
        id: item.internshipId,
        status: item.internship?.status ?? null,
      })),
    );

    const serialized = items.map((item) => {
      const breakdown =
        breakdownMap.get(item.internshipId) ??
        this.computeDisciplineScoreFromAttendances([], { cutoffDate: null });
      return this.serializeEvaluation(item, breakdown, item.status !== EvaluationStatus.FINAL);
    });

    return {
      data: serialized,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}

export default new EvaluationService();
