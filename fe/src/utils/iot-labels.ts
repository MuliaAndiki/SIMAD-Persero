import { AttendanceMethod } from '@/types/api/attendance.types';
import {
  IotAttendanceAction,
  IotAttendanceResult,
  IotDeviceMode,
  IotProvisioningStatus,
  IotReasonCode,
  RfidCardStatus,
} from '@/types/api/iot.types';

/** Ambang batas heartbeat sebelum perangkat dianggap offline (menit, selaras BE 2 menit). */
export const IOT_ONLINE_THRESHOLD_MINUTES = 2;

export interface IotLabelMeta {
  label: string;
  description?: string;
  toneClass: string;
}

const PROVISIONING_META: Record<string, IotLabelMeta> = {
  [IotProvisioningStatus.PENDING]: {
    label: 'Menunggu Klaim',
    description: 'Perangkat menyala dan siap diklaim memakai kode OLED.',
    toneClass:
      'border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100',
  },
  [IotProvisioningStatus.CLAIMED]: {
    label: 'Terdaftar',
    description: 'Perangkat sudah diklaim dan terpasang ke unit kantor.',
    toneClass:
      'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600 dark:bg-emerald-700',
  },
  [IotProvisioningStatus.ACTIVE]: {
    label: 'Aktif',
    toneClass:
      'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600 dark:bg-emerald-700',
  },
  [IotProvisioningStatus.REVOKED]: {
    label: 'Dicabut',
    toneClass: 'border-destructive bg-destructive text-destructive-foreground',
  },
};

const DEVICE_MODE_META: Record<string, IotLabelMeta> = {
  [IotDeviceMode.ATTENDANCE]: {
    label: 'Mode Presensi',
    description: 'Tap kartu langsung dicatat sebagai masuk atau pulang peserta.',
    toneClass: 'border-primary bg-primary text-primary-foreground',
  },
  [IotDeviceMode.ENROLLMENT]: {
    label: 'Mode Daftar Kartu',
    description: 'Tap kartu dibaca untuk pendaftaran UID tanpa mencatat absensi.',
    toneClass:
      'border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100',
  },
};

const CARD_STATUS_META: Record<string, IotLabelMeta> = {
  [RfidCardStatus.ACTIVE]: {
    label: 'Aktif',
    toneClass:
      'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600 dark:bg-emerald-700',
  },
  [RfidCardStatus.INACTIVE]: {
    label: 'Nonaktif',
    toneClass: 'border-border bg-secondary text-secondary-foreground',
  },
  [RfidCardStatus.REVOKED]: {
    label: 'Dicabut',
    toneClass:
      'border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100',
  },
  [RfidCardStatus.LOST]: {
    label: 'Hilang / Diblokir',
    toneClass: 'border-destructive bg-destructive text-destructive-foreground',
  },
};

const LOG_ACTION_LABELS: Record<string, string> = {
  [IotAttendanceAction.CHECK_IN]: 'Absen Masuk',
  [IotAttendanceAction.CHECK_OUT]: 'Absen Pulang',
  [IotAttendanceAction.ENROLL_SCAN]: 'Pindai Kartu',
  [IotAttendanceAction.REJECTED]: 'Ditolak',
};

const LOG_RESULT_META: Record<string, IotLabelMeta> = {
  [IotAttendanceResult.SUCCESS]: {
    label: 'Berhasil',
    toneClass:
      'border-emerald-700 bg-emerald-700 text-white dark:border-emerald-600 dark:bg-emerald-700',
  },
  [IotAttendanceResult.REJECTED]: {
    label: 'Ditolak',
    toneClass:
      'border-amber-300 bg-amber-100 text-amber-950 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100',
  },
  [IotAttendanceResult.ERROR]: {
    label: 'Gangguan',
    toneClass: 'border-destructive bg-destructive text-destructive-foreground',
  },
};

const REASON_CODE_LABELS: Record<string, string> = {
  [IotReasonCode.OK_CHECK_IN]: 'Check-in tepat waktu berhasil dicatat.',
  [IotReasonCode.OK_CHECK_IN_LATE]: 'Check-in berhasil (terlambat).',
  [IotReasonCode.OK_CHECK_OUT]: 'Check-out berhasil dicatat.',
  [IotReasonCode.OK_ENROLL_SCAN]: 'UID kartu terbaca untuk pendaftaran.',
  [IotReasonCode.MISSING_API_KEY]: 'Header kunci perangkat tidak dikirim.',
  [IotReasonCode.INVALID_API_KEY]: 'Kunci perangkat (API Key) tidak valid.',
  [IotReasonCode.DEVICE_NOT_FOUND]: 'Perangkat tidak dikenali.',
  [IotReasonCode.DEVICE_INACTIVE]: 'Perangkat sedang dinonaktifkan admin.',
  [IotReasonCode.DEVICE_NOT_CLAIMED]: 'Perangkat belum diklaim ke unit kantor.',
  [IotReasonCode.INVALID_UID]: 'Format UID kartu RFID tidak valid.',
  [IotReasonCode.CARD_NOT_REGISTERED]: 'Kartu belum terdaftar di SIMAD.',
  [IotReasonCode.CARD_INACTIVE]: 'Kartu tidak aktif atau sudah dicabut.',
  [IotReasonCode.CARD_UNASSIGNED]: 'Kartu belum ditautkan ke peserta.',
  [IotReasonCode.NO_ACTIVE_INTERNSHIP]: 'Peserta tidak memiliki magang aktif.',
  [IotReasonCode.ONBOARDING_INCOMPLETE]: 'Peserta belum menyelesaikan orientasi.',
  [IotReasonCode.OFFICE_MISMATCH]: 'Kartu digunakan bukan pada kantor penempatan.',
  [IotReasonCode.NON_WORKING_DAY]: 'Tap dilakukan pada akhir pekan atau hari libur.',
  [IotReasonCode.OUTSIDE_CHECK_IN_WINDOW]: 'Di luar jam layanan absen masuk kantor.',
  [IotReasonCode.OUTSIDE_CHECK_OUT_WINDOW]: 'Di luar jam layanan absen pulang kantor.',
  [IotReasonCode.DUPLICATE_COOLDOWN]: 'Tap berulang terlalu cepat (masa jeda 60 detik).',
  [IotReasonCode.ALREADY_CHECKED_IN]: 'Sudah check-in dan belum masuk jam pulang.',
  [IotReasonCode.ALREADY_COMPLETED_TODAY]: 'Presensi masuk dan pulang hari ini sudah lengkap.',
};

const ATTENDANCE_METHOD_LABELS: Record<string, string> = {
  [AttendanceMethod.GPS]: 'GPS',
  [AttendanceMethod.RFID]: 'RFID',
  [AttendanceMethod.CORRECTION]: 'Koreksi',
  [AttendanceMethod.MANUAL]: 'Manual',
};

export function getProvisioningMeta(status: string | null | undefined): IotLabelMeta {
  return (
    PROVISIONING_META[status ?? ''] ?? {
      label: status || '-',
      toneClass: 'border-border bg-muted text-foreground',
    }
  );
}

export function getDeviceModeMeta(mode: string | null | undefined): IotLabelMeta {
  return (
    DEVICE_MODE_META[mode ?? ''] ?? {
      label: mode || '-',
      toneClass: 'border-border bg-muted text-foreground',
    }
  );
}

export function getCardStatusMeta(status: string | null | undefined): IotLabelMeta {
  return (
    CARD_STATUS_META[status ?? ''] ?? {
      label: status || '-',
      toneClass: 'border-border bg-muted text-foreground',
    }
  );
}

export function getIotActionLabel(action: string | null | undefined): string {
  if (!action) return '-';
  return LOG_ACTION_LABELS[action] ?? action;
}

export function getIotResultMeta(result: string | null | undefined): IotLabelMeta {
  return (
    LOG_RESULT_META[result ?? ''] ?? {
      label: result || '-',
      toneClass: 'border-border bg-muted text-foreground',
    }
  );
}

export function getIotReasonLabel(reasonCode: string | null | undefined): string {
  if (!reasonCode) return '-';
  return REASON_CODE_LABELS[reasonCode] ?? reasonCode;
}

export function getAttendanceMethodLabel(method: string | null | undefined): string {
  if (!method) return '-';
  const normalized = method.trim().toUpperCase();
  return ATTENDANCE_METHOD_LABELS[normalized] ?? normalized;
}

/**
 * Menentukan status koneksi perangkat berdasarkan flag server atau lastSeenAt
 * terhadap ambang heartbeat 5 menit.
 */
export function isDeviceOnline(
  device: { isOnline?: boolean; lastSeenAt?: string | null },
  nowMs = Date.now(),
): boolean {
  if (typeof device.isOnline === 'boolean') return device.isOnline;
  if (!device.lastSeenAt) return false;
  const seenMs = new Date(device.lastSeenAt).getTime();
  if (Number.isNaN(seenMs)) return false;
  return nowMs - seenMs <= IOT_ONLINE_THRESHOLD_MINUTES * 60 * 1000;
}

/**
 * Memformat input UID mentah ("04a1b2c3" atau "04-A1-B2-C3") menjadi
 * format kanonik uppercase bertitik dua ("04:A1:B2:C3") sesuai ISO/IEC 14443A.
 */
export function formatRfidUidInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (!cleaned) return '';
  const pairs: string[] = [];
  for (let i = 0; i < cleaned.length; i += 2) {
    pairs.push(cleaned.slice(i, i + 2));
  }
  return pairs.join(':');
}

/** Memvalidasi UID RFID kanonik (4, 7, atau 10 byte heksadesimal). */
export function isValidRfidUid(uid: string): boolean {
  const hex = uid.replace(/[^0-9a-fA-F]/g, '');
  return hex.length === 8 || hex.length === 14 || hex.length === 20;
}
