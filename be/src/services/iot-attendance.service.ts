import { env } from '@/config/env.config';
import { DEFAULT_ATTENDANCE_TIME_DATES, formatDateToHHmm } from '@/constants/attendance.constants';
import { AppError } from '@/http/error';
import {
  AttendanceMethod,
  AttendanceStatus,
  CheckInStatus,
  CheckOutStatus,
  ViolationSeverity,
  ViolationType,
} from '@/types/attendance.types';
import type { AuthUser } from '@/types/auth.types';
import {
  type AuthenticatedIotDevice,
  IotAttendanceAction,
  type IotAttendanceLogQuery,
  IotAttendanceResult,
  type IotAttendanceTapBody,
  type IotDeviceFeedback,
  IotDeviceMode,
  IotReasonCode,
  type IotRequestMeta,
  RfidCardStatus,
} from '@/types/iot.types';
import { WIB_OFFSET_MS, getWibParts, getWibTodayRange } from '@/utils/date.util';
import { normalizeRfidUid, resolveIotDeviceFeedback } from '@/utils/iot.util';
import { getLogger } from '@/utils/logger';
import prisma from '../../prisma/client';
import attendanceService from './attendance.service';
import calendarService from './calendar.service';

const DEFAULT_TAP_COOLDOWN_SECONDS = 60;

function hasRole(user: AuthUser, role: string): boolean {
  return (user.roles ?? []).some((r) => r.toLowerCase() === role.toLowerCase());
}

function getTapCooldownSeconds(): number {
  const raw = env.IOT_TAP_COOLDOWN_SECONDS;
  if (!raw) return DEFAULT_TAP_COOLDOWN_SECONDS;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed) || parsed < 0) return DEFAULT_TAP_COOLDOWN_SECONDS;
  return parsed;
}

function timeDateToMinutes(timeDate: Date): number {
  return timeDate.getUTCHours() * 60 + timeDate.getUTCMinutes();
}

function formatWibIsoTimestamp(now: Date): string {
  const wib = new Date(now.getTime() + WIB_OFFSET_MS);
  const year = wib.getUTCFullYear();
  const month = String(wib.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wib.getUTCDate()).padStart(2, '0');
  const hours = String(wib.getUTCHours()).padStart(2, '0');
  const minutes = String(wib.getUTCMinutes()).padStart(2, '0');
  const seconds = String(wib.getUTCSeconds()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+07:00`;
}

export interface IotTapServiceResponse {
  httpStatus: number;
  payload: {
    status: number;
    success: boolean;
    action: IotAttendanceAction;
    result: IotAttendanceResult;
    reasonCode: IotReasonCode;
    message: string;
    serverTimeWib: string;
    responseTimeMs: number;
    intern?: {
      internProfileId: string;
      fullName: string;
      studentNumber: string | null;
      officeName: string | null;
      departmentName: string | null;
    };
    attendance?: {
      id: string;
      attendanceDate: Date;
      checkInAt: Date | null;
      checkOutAt: Date | null;
      checkInStatus: string | null;
      checkOutStatus: string | null;
      checkInMethod: string | null;
      checkOutMethod: string | null;
      attendanceStatus: string | null;
      totalWorkMinutes: number | null;
    };
    enrollment?: {
      uid: string;
      alreadyRegistered: boolean;
      existingCardId: string | null;
      internName: string | null;
    };
    feedback: IotDeviceFeedback;
  };
}

/**
 * Hybrid Attendance Engine untuk kanal IoT RFID (KF-08 s/d KF-18, Tabel 3.6, Catatan Pak Imam):
 * - 100% Server-Authoritative Timestamp (WIB / UTC+7); field `timestamp` dari klien diabaikan
 * - Validasi berjenjang 9 langkah (UID -> Kartu -> Peserta -> Magang Aktif -> Kantor -> Cooldown -> Hari Kerja/Jadwal -> Lock -> Mutasi)
 * - Berbagi `pg_advisory_xact_lock` (`att_<internshipId>_<YYYY-MM-DD>`) dengan kanal GPS
 * - Mode `ENROLLMENT` Quick-Scan untuk registrasi kartu tanpa WebSocket
 * - Pencatatan `IotAttendanceLog` + `responseTimeMs` (PK-03 Tabel 3.8) untuk setiap tap
 */
class IotAttendanceService {
  /**
   * Penyedia jam server (default `() => new Date()`).
   * Dipertahankan sebagai properti agar unit/integration test dapat menguji
   * batas jadwal WIB secara deterministik tanpa pernah mempercayai payload klien.
   */
  public nowProvider: () => Date = () => new Date();

  private async logAndRespond(params: {
    startedAt: number;
    now: Date;
    device: AuthenticatedIotDevice;
    deviceCodeRaw?: string | null;
    rfidCardId?: string | null;
    internshipId?: string | null;
    attendanceId?: string | null;
    scannedUid?: string | null;
    action: IotAttendanceAction;
    result: IotAttendanceResult;
    reasonCode: IotReasonCode;
    httpStatus: number;
    ipAddress: string | null;
    message: string;
    internName?: string | null;
    intern?: IotTapServiceResponse['payload']['intern'];
    attendance?: IotTapServiceResponse['payload']['attendance'];
    enrollment?: IotTapServiceResponse['payload']['enrollment'];
  }): Promise<IotTapServiceResponse> {
    const responseTimeMs = Math.max(1, Math.round(performance.now() - params.startedAt));
    const feedback = resolveIotDeviceFeedback(params.reasonCode, params.internName);

    try {
      await prisma.iotAttendanceLog.create({
        data: {
          deviceId: params.device.id,
          deviceCodeRaw: params.deviceCodeRaw ?? params.device.deviceCode ?? null,
          rfidCardId: params.rfidCardId ?? null,
          internshipId: params.internshipId ?? null,
          attendanceId: params.attendanceId ?? null,
          scannedUid: params.scannedUid ?? null,
          action: params.action,
          result: params.result,
          reasonCode: params.reasonCode,
          httpStatus: params.httpStatus,
          responseTimeMs,
          ipAddress: params.ipAddress,
          message: params.message,
        },
      });
    } catch (err) {
      getLogger().warn(
        { err, reasonCode: params.reasonCode, deviceId: params.device.id },
        '[iot-attendance] Gagal menyimpan IotAttendanceLog',
      );
    }

    return {
      httpStatus: params.httpStatus,
      payload: {
        status: params.httpStatus,
        success: params.result === IotAttendanceResult.SUCCESS,
        action: params.action,
        result: params.result,
        reasonCode: params.reasonCode,
        message: params.message,
        serverTimeWib: formatWibIsoTimestamp(params.now),
        responseTimeMs,
        ...(params.intern ? { intern: params.intern } : {}),
        ...(params.attendance ? { attendance: params.attendance } : {}),
        ...(params.enrollment ? { enrollment: params.enrollment } : {}),
        feedback,
      },
    };
  }

  public async processTap(
    device: AuthenticatedIotDevice,
    body: IotAttendanceTapBody,
    meta: IotRequestMeta,
  ): Promise<IotTapServiceResponse> {
    const startedAt = performance.now();
    // Server-Authoritative Timestamp: abaikan `body.timestamp` dari ESP32/klien!
    const now = this.nowProvider();
    const ipAddress = meta.ipAddress ?? null;
    const deviceCodeRaw = body.deviceCode?.trim() || device.deviceCode || null;

    // Best-effort refresh lastSeenAt agar status online perangkat selalu akurat.
    if (typeof prisma?.iotDevice?.update === 'function') {
      void prisma.iotDevice
        .update({
          where: { id: device.id },
          data: { lastSeenAt: now },
        })
        .catch(() => null);
    }

    // 1. Validasi & normalisasi UID ISO/IEC 14443A
    const normalizedUid = normalizeRfidUid(body.uid);
    if (!normalizedUid) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        scannedUid: typeof body.uid === 'string' ? body.uid.trim().slice(0, 64) : null,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.INVALID_UID,
        httpStatus: 400,
        ipAddress,
        message: 'Format UID kartu RFID tidak valid.',
      });
    }

    // 2. Mode Quick-Scan ENROLLMENT (Gambar 3.8B — tanpa WebSocket)
    if (device.mode === IotDeviceMode.ENROLLMENT) {
      const existingCard = await prisma.rfidCard.findFirst({
        where: { uid: normalizedUid, deletedAt: null },
        include: {
          internProfile: {
            include: {
              user: { select: { fullName: true } },
            },
          },
        },
      });

      const existingInternName = existingCard?.internProfile?.user?.fullName ?? null;
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: existingCard?.id ?? null,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.ENROLL_SCAN,
        result: IotAttendanceResult.SUCCESS,
        reasonCode: IotReasonCode.OK_ENROLL_SCAN,
        httpStatus: 200,
        ipAddress,
        message: existingCard
          ? `UID ${normalizedUid} terbaca (sudah terdaftar atas nama ${existingInternName ?? 'belum terikat'}).`
          : `UID ${normalizedUid} terbaca dan siap didaftarkan di Web Admin SIMAD.`,
        enrollment: {
          uid: normalizedUid,
          alreadyRegistered: Boolean(existingCard),
          existingCardId: existingCard?.id ?? null,
          internName: existingInternName,
        },
      });
    }

    // 3. Mode ATTENDANCE — Validasi kartu RFID (Tabel 3.6 Langkah 1-2)
    const card = await prisma.rfidCard.findFirst({
      where: { uid: normalizedUid, deletedAt: null },
      include: {
        internProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    if (!card) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.CARD_NOT_REGISTERED,
        httpStatus: 404,
        ipAddress,
        message: 'Kartu RFID belum terdaftar di sistem SIMAD.',
      });
    }

    const internName = card.internProfile?.user?.fullName ?? 'Peserta Magang';

    if (card.status !== RfidCardStatus.ACTIVE) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.CARD_INACTIVE,
        httpStatus: 403,
        ipAddress,
        internName,
        message: `Kartu RFID berstatus ${card.status} dan tidak dapat digunakan untuk presensi.`,
      });
    }

    if (!card.internProfileId || !card.internProfile) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.CARD_UNASSIGNED,
        httpStatus: 403,
        ipAddress,
        message: 'Kartu RFID belum terhubung dengan profil peserta magang.',
      });
    }

    // 4. Validasi status magang ACTIVE & auto-start PENDING jika tanggal masuk tiba (Tabel 3.6 Langkah 3-4)
    const fetchActiveInternship = () =>
      prisma.internship.findFirst({
        where: {
          internProfileId: card.internProfileId as string,
          status: 'ACTIVE',
        },
        orderBy: { createdAt: 'desc' },
        include: {
          officeLocation: { select: { id: true, name: true } },
          department: { select: { id: true, name: true } },
        },
      });

    let internship = await fetchActiveInternship();

    if (!internship) {
      const pendingInternship = await prisma.internship.findFirst({
        where: {
          internProfileId: card.internProfileId,
          status: 'PENDING',
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      });

      if (pendingInternship) {
        const autoStarted = await attendanceService.startInternshipIfDue(pendingInternship.id);
        if (autoStarted) {
          internship = await fetchActiveInternship();
        }
      }
    }

    if (!internship) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.NO_ACTIVE_INTERNSHIP,
        httpStatus: 403,
        ipAddress,
        internName,
        message: 'Peserta tidak memiliki masa magang berstatus ACTIVE.',
      });
    }

    const internSummary = {
      internProfileId: card.internProfile.id,
      fullName: internName,
      studentNumber: card.internProfile.studentNumber ?? null,
      officeName: internship.officeLocation?.name ?? null,
      departmentName: internship.department?.name ?? null,
    };

    if (!internship.onboardingCompleted) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        internshipId: internship.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.ONBOARDING_INCOMPLETE,
        httpStatus: 403,
        ipAddress,
        internName,
        intern: internSummary,
        message: 'Proses onboarding peserta magang belum selesai.',
      });
    }

    // 5. Validasi kecocokan kantor penempatan perangkat & peserta (KF-10, TC-09/TC-10)
    if (
      !device.officeLocationId ||
      !internship.officeLocationId ||
      device.officeLocationId !== internship.officeLocationId
    ) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        internshipId: internship.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.OFFICE_MISMATCH,
        httpStatus: 403,
        ipAddress,
        internName,
        intern: internSummary,
        message: 'Lokasi perangkat RFID tidak sesuai dengan kantor penempatan peserta.',
      });
    }

    // 6. Anti-Tap Ganda / Cooldown (Catatan Revisi Pak Imam — default 60 detik)
    const cooldownSeconds = getTapCooldownSeconds();
    if (cooldownSeconds > 0) {
      const cooldownSince = new Date(now.getTime() - cooldownSeconds * 1000);
      const recentSuccess = await prisma.iotAttendanceLog.findFirst({
        where: {
          rfidCardId: card.id,
          result: IotAttendanceResult.SUCCESS,
          action: { in: [IotAttendanceAction.CHECK_IN, IotAttendanceAction.CHECK_OUT] },
          createdAt: { gte: cooldownSince },
        },
        orderBy: { createdAt: 'desc' },
        select: { id: true, attendanceId: true, createdAt: true },
      });

      if (recentSuccess) {
        return this.logAndRespond({
          startedAt,
          now,
          device,
          deviceCodeRaw,
          rfidCardId: card.id,
          internshipId: internship.id,
          attendanceId: recentSuccess.attendanceId ?? null,
          scannedUid: normalizedUid,
          action: IotAttendanceAction.REJECTED,
          result: IotAttendanceResult.REJECTED,
          reasonCode: IotReasonCode.DUPLICATE_COOLDOWN,
          httpStatus: 409,
          ipAddress,
          internName,
          intern: internSummary,
          message: `Tap ganda terdeteksi dalam jeda ${cooldownSeconds} detik. Data presensi sebelumnya tetap dipertahankan.`,
        });
      }
    }

    // 7. Validasi hari kerja & jadwal operasional kantor (KF-11, TC-11/TC-12)
    const { todayDate, dateStr } = getWibTodayRange(now);
    const wibParts = getWibParts(now);
    const currentMinutes = wibParts.hours * 60 + wibParts.minutes;

    const setting = await prisma.attendanceSetting.findFirst({
      where: { officeLocationId: internship.officeLocationId },
    });

    const dayStatus = await calendarService.getDayStatus(dateStr);
    if (dayStatus.status === 'HOLIDAY') {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        internshipId: internship.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.NON_WORKING_DAY,
        httpStatus: 400,
        ipAddress,
        internName,
        intern: internSummary,
        message: `Presensi tidak dapat dilakukan pada hari libur (${dayStatus.title ?? 'Hari Libur'}).`,
      });
    }

    if (dayStatus.status === 'WEEKEND' && !setting?.allowWeekend) {
      return this.logAndRespond({
        startedAt,
        now,
        device,
        deviceCodeRaw,
        rfidCardId: card.id,
        internshipId: internship.id,
        scannedUid: normalizedUid,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.NON_WORKING_DAY,
        httpStatus: 400,
        ipAddress,
        internName,
        intern: internSummary,
        message: `Presensi tidak dapat dilakukan pada akhir pekan (${dayStatus.title ?? 'Hari Non-Kerja'}).`,
      });
    }

    const checkInStartDate = setting?.checkInStart ?? DEFAULT_ATTENDANCE_TIME_DATES.checkInStart;
    const checkInEndDate = setting?.checkInEnd ?? DEFAULT_ATTENDANCE_TIME_DATES.checkInEnd;
    const lateAfterDate = setting?.lateAfter ?? DEFAULT_ATTENDANCE_TIME_DATES.lateAfter;
    const checkOutStartDate = setting?.checkOutStart ?? DEFAULT_ATTENDANCE_TIME_DATES.checkOutStart;
    const checkOutEndDate = setting?.checkOutEnd ?? DEFAULT_ATTENDANCE_TIME_DATES.checkOutEnd;

    const checkInStartMin = timeDateToMinutes(checkInStartDate);
    const checkInEndMin = timeDateToMinutes(checkInEndDate);
    const lateAfterMin = timeDateToMinutes(lateAfterDate);
    const checkOutStartMin = timeDateToMinutes(checkOutStartDate);
    const checkOutEndMin = timeDateToMinutes(checkOutEndDate);

    // 8 & 9. Transaksi Atomik + Advisory Lock (berbagi kunci identik dengan kanal GPS)
    type TxOutcome = {
      httpStatus: number;
      action: IotAttendanceAction;
      result: IotAttendanceResult;
      reasonCode: IotReasonCode;
      message: string;
      attendance?: {
        id: string;
        attendanceDate: Date;
        checkInAt: Date | null;
        checkOutAt: Date | null;
        checkInStatus: string | null;
        checkOutStatus: string | null;
        checkInMethod: string | null;
        checkOutMethod: string | null;
        attendanceStatus: string | null;
        totalWorkMinutes: number | null;
      };
    };

    const txOutcome: TxOutcome = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`att_${internship.id}_${dateStr}`}))`;

      const current = await tx.attendance.findUnique({
        where: {
          internshipId_attendanceDate: {
            internshipId: internship.id,
            attendanceDate: todayDate,
          },
        },
      });

      // Kasus A: Belum Check In
      if (!current?.checkInAt) {
        if (currentMinutes < checkInStartMin || currentMinutes > checkInEndMin) {
          return {
            httpStatus: 400,
            action: IotAttendanceAction.REJECTED,
            result: IotAttendanceResult.REJECTED,
            reasonCode: IotReasonCode.OUTSIDE_CHECK_IN_WINDOW,
            message: `Di luar jendela waktu presensi masuk (${formatDateToHHmm(checkInStartDate)}–${formatDateToHHmm(checkInEndDate)} WIB).`,
          };
        }

        const checkInStatus =
          currentMinutes > lateAfterMin ? CheckInStatus.LATE : CheckInStatus.PRESENT;
        const attendanceStatus =
          checkInStatus === CheckInStatus.LATE ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;

        const att = current
          ? await tx.attendance.update({
              where: { id: current.id },
              data: {
                checkInAt: now,
                checkInStatus,
                checkInMethod: AttendanceMethod.RFID,
                checkInDeviceId: device.id,
                attendanceStatus,
              },
            })
          : await tx.attendance.create({
              data: {
                internshipId: internship.id,
                attendanceDate: todayDate,
                checkInAt: now,
                checkInStatus,
                checkInMethod: AttendanceMethod.RFID,
                checkInDeviceId: device.id,
                attendanceStatus,
              },
            });

        if (checkInStatus === CheckInStatus.LATE) {
          await tx.attendanceViolation.create({
            data: {
              attendanceId: att.id,
              violationType: ViolationType.LATE_ATTENDANCE,
              severity: ViolationSeverity.LOW,
              description: 'Check In RFID melebihi batas waktu tepat waktu.',
            },
          });
        }

        const isLate = checkInStatus === CheckInStatus.LATE;
        return {
          httpStatus: 200,
          action: IotAttendanceAction.CHECK_IN,
          result: IotAttendanceResult.SUCCESS,
          reasonCode: isLate ? IotReasonCode.OK_CHECK_IN_LATE : IotReasonCode.OK_CHECK_IN,
          message: isLate
            ? 'Presensi masuk RFID berhasil tercatat (Terlambat).'
            : 'Presensi masuk RFID berhasil tercatat (Tepat Waktu).',
          attendance: att,
        };
      }

      // Kasus B: Sudah Check In, Belum Check Out
      if (!current.checkOutAt) {
        if (currentMinutes < checkOutStartMin) {
          return {
            httpStatus: 409,
            action: IotAttendanceAction.REJECTED,
            result: IotAttendanceResult.REJECTED,
            reasonCode: IotReasonCode.ALREADY_CHECKED_IN,
            message: `Anda sudah melakukan presensi masuk hari ini. Presensi pulang dibuka mulai pukul ${formatDateToHHmm(checkOutStartDate)} WIB.`,
            attendance: current,
          };
        }

        if (currentMinutes > checkOutEndMin) {
          return {
            httpStatus: 400,
            action: IotAttendanceAction.REJECTED,
            result: IotAttendanceResult.REJECTED,
            reasonCode: IotReasonCode.OUTSIDE_CHECK_OUT_WINDOW,
            message: `Waktu presensi pulang telah berakhir (batas ${formatDateToHHmm(checkOutEndDate)} WIB).`,
            attendance: current,
          };
        }

        const totalWorkMinutes = Math.max(
          0,
          Math.round((now.getTime() - new Date(current.checkInAt).getTime()) / 60_000),
        );
        const checkOutStatus = CheckOutStatus.COMPLETED;
        const attendanceStatus =
          current.checkInStatus === CheckInStatus.PENDING_REVIEW
            ? AttendanceStatus.PENDING_REVIEW
            : AttendanceStatus.COMPLETED;

        const att = await tx.attendance.update({
          where: { id: current.id },
          data: {
            checkOutAt: now,
            checkOutStatus,
            checkOutMethod: AttendanceMethod.RFID,
            checkOutDeviceId: device.id,
            attendanceStatus,
            totalWorkMinutes,
          },
        });

        return {
          httpStatus: 200,
          action: IotAttendanceAction.CHECK_OUT,
          result: IotAttendanceResult.SUCCESS,
          reasonCode: IotReasonCode.OK_CHECK_OUT,
          message: 'Presensi pulang RFID berhasil tercatat.',
          attendance: att,
        };
      }

      // Kasus C: Sudah Check In & Check Out hari ini
      return {
        httpStatus: 409,
        action: IotAttendanceAction.REJECTED,
        result: IotAttendanceResult.REJECTED,
        reasonCode: IotReasonCode.ALREADY_COMPLETED_TODAY,
        message: 'Presensi masuk dan pulang hari ini sudah lengkap.',
        attendance: current,
      };
    });

    return this.logAndRespond({
      startedAt,
      now,
      device,
      deviceCodeRaw,
      rfidCardId: card.id,
      internshipId: internship.id,
      attendanceId: txOutcome.attendance?.id ?? null,
      scannedUid: normalizedUid,
      action: txOutcome.action,
      result: txOutcome.result,
      reasonCode: txOutcome.reasonCode,
      httpStatus: txOutcome.httpStatus,
      ipAddress,
      internName,
      intern: internSummary,
      attendance: txOutcome.attendance,
      message: txOutcome.message,
    });
  }

  // ── Audit Logs & Reliability Metrics (Tabel 3.8 PK-01..PK-03) ──────────────

  public async listLogs(actor: AuthUser, query: IotAttendanceLogQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const andFilters: Record<string, unknown>[] = [];

    if (hasRole(actor, 'hr_admin')) {
      if (query.officeLocationId) {
        andFilters.push({
          OR: [
            { device: { officeLocationId: query.officeLocationId } },
            { internship: { officeLocationId: query.officeLocationId } },
          ],
        });
      }
    } else if (hasRole(actor, 'receptionist')) {
      if (!actor.officeId) {
        return {
          data: [],
          summary: {
            total: 0,
            successCount: 0,
            rejectedCount: 0,
            errorCount: 0,
            successRatePct: 0,
            avgResponseTimeMs: 0,
          },
          meta: { page, limit, total: 0, totalPages: 1 },
        };
      }
      andFilters.push({
        OR: [
          { device: { officeLocationId: actor.officeId } },
          { internship: { officeLocationId: actor.officeId } },
        ],
      });
    } else if (hasRole(actor, 'supervisor')) {
      const supOr: Record<string, unknown>[] = [
        {
          internship: {
            supervisorAssignments: {
              some: { supervisorId: actor.id, isActive: true },
            },
          },
        },
      ];
      if (actor.officeId) {
        supOr.push({ device: { officeLocationId: actor.officeId } });
      }
      andFilters.push({ OR: supOr });
    } else {
      throw new AppError(
        403,
        'Akses ditolak. Peran Anda tidak diizinkan melihat log presensi IoT.',
      );
    }

    if (query.deviceId) andFilters.push({ deviceId: query.deviceId });
    if (query.rfidCardId) andFilters.push({ rfidCardId: query.rfidCardId });
    if (query.internshipId) andFilters.push({ internshipId: query.internshipId });
    if (query.action) andFilters.push({ action: query.action.toUpperCase() });
    if (query.result) andFilters.push({ result: query.result.toUpperCase() });
    if (query.reasonCode) andFilters.push({ reasonCode: query.reasonCode.toUpperCase() });

    if (query.startDate) {
      const start = new Date(`${query.startDate.slice(0, 10)}T00:00:00.000+07:00`);
      if (!Number.isNaN(start.getTime())) {
        andFilters.push({ createdAt: { gte: start } });
      }
    }

    if (query.endDate) {
      const end = new Date(`${query.endDate.slice(0, 10)}T23:59:59.999+07:00`);
      if (!Number.isNaN(end.getTime())) {
        andFilters.push({ createdAt: { lte: end } });
      }
    }

    if (query.search?.trim()) {
      const q = query.search.trim();
      andFilters.push({
        OR: [
          { scannedUid: { contains: q.toUpperCase(), mode: 'insensitive' } },
          { deviceCodeRaw: { contains: q, mode: 'insensitive' } },
          { reasonCode: { contains: q.toUpperCase(), mode: 'insensitive' } },
          { message: { contains: q, mode: 'insensitive' } },
        ],
      });
    }

    const where =
      andFilters.length === 0 ? {} : andFilters.length === 1 ? andFilters[0] : { AND: andFilters };

    const [items, total, successCount, rejectedCount, errorCount, latencyAgg] = await Promise.all([
      prisma.iotAttendanceLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          device: {
            select: {
              id: true,
              deviceCode: true,
              name: true,
              officeLocation: { select: { id: true, name: true } },
            },
          },
          rfidCard: {
            select: {
              id: true,
              uid: true,
              label: true,
              status: true,
            },
          },
          internship: {
            select: {
              id: true,
              internProfile: {
                select: {
                  id: true,
                  studentNumber: true,
                  user: { select: { id: true, fullName: true } },
                },
              },
              officeLocation: { select: { id: true, name: true } },
            },
          },
        },
      }),
      prisma.iotAttendanceLog.count({ where }),
      prisma.iotAttendanceLog.count({
        where: { AND: [...andFilters, { result: IotAttendanceResult.SUCCESS }] },
      }),
      prisma.iotAttendanceLog.count({
        where: { AND: [...andFilters, { result: IotAttendanceResult.REJECTED }] },
      }),
      prisma.iotAttendanceLog.count({
        where: { AND: [...andFilters, { result: IotAttendanceResult.ERROR }] },
      }),
      prisma.iotAttendanceLog.aggregate({
        where,
        _avg: { responseTimeMs: true },
      }),
    ]);

    const avgMs = latencyAgg?._avg?.responseTimeMs ?? 0;
    const successRatePct = total > 0 ? Number(((successCount / total) * 100).toFixed(2)) : 0;

    return {
      data: items,
      summary: {
        total,
        successCount,
        rejectedCount,
        errorCount,
        successRatePct,
        avgResponseTimeMs: Number(avgMs.toFixed(2)),
      },
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }
}

export default new IotAttendanceService();
