/**
 * Geofence & Attendance Time Window Utility
 * Haversine formula calculation & WIB (UTC+7) time validation for Check-In and Check-Out.
 */

import { DEFAULT_ATTENDANCE_HOURS } from '@/constants/attendance.constants';

const EARTH_RADIUS_METERS = 6_371_000;

function splitHhmm(hhmm: string): [number, number] {
  const [h, m] = hhmm.split(':').map(Number);
  return [h, m];
}

const [DEFAULT_CHECK_IN_START_H, DEFAULT_CHECK_IN_START_M] = splitHhmm(
  DEFAULT_ATTENDANCE_HOURS.checkInStart,
);
const [DEFAULT_CHECK_IN_END_H, DEFAULT_CHECK_IN_END_M] = splitHhmm(
  DEFAULT_ATTENDANCE_HOURS.checkInEnd,
);
const [DEFAULT_CHECK_OUT_START_H, DEFAULT_CHECK_OUT_START_M] = splitHhmm(
  DEFAULT_ATTENDANCE_HOURS.checkOutStart,
);
const [DEFAULT_CHECK_OUT_END_H, DEFAULT_CHECK_OUT_END_M] = splitHhmm(
  DEFAULT_ATTENDANCE_HOURS.checkOutEnd,
);

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Menghitung jarak garis lurus (lingkaran besar) dalam satuan meter
 * antara dua koordinat GPS menggunakan formula Haversine.
 */
export function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
}

/**
 * Memvalidasi apakah posisi pengguna berada di dalam radius kantor.
 */
export function checkInsideGeofence(
  userLat: number,
  userLon: number,
  centerLat: number,
  centerLon: number,
  radiusMeter: number,
): { distance: number; inside: boolean } {
  const distance = haversineDistance(userLat, userLon, centerLat, centerLon);
  return {
    distance: Math.round(distance * 10) / 10,
    inside: distance <= radiusMeter,
  };
}

/**
 * Mendapatkan waktu sekarang dalam zona WIB (UTC+7).
 */
export function getWibTime(date: Date = new Date()): {
  hours: number;
  minutes: number;
  totalMinutes: number;
  timeStr: string;
} {
  const utc = date.getTime() + date.getTimezoneOffset() * 60000;
  const wibDate = new Date(utc + 7 * 3600000);
  const hours = wibDate.getHours();
  const minutes = wibDate.getMinutes();

  return {
    hours,
    minutes,
    totalMinutes: hours * 60 + minutes,
    timeStr: `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} WIB`,
  };
}

function parseTimeMinutes(
  timeStr?: string | null,
  fallbackHours = 0,
  fallbackMinutes = 0,
): { minutes: number; label: string } {
  if (timeStr) {
    const trimmed = timeStr.trim();
    const hhmm = /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(trimmed);
    if (hhmm) {
      const h = Number(hhmm[1]);
      const m = Number(hhmm[2]);
      return {
        minutes: h * 60 + m,
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} WIB`,
      };
    }

    const d = new Date(trimmed);
    if (!Number.isNaN(d.getTime())) {
      const h = d.getUTCHours();
      const m = d.getUTCMinutes();
      return {
        minutes: h * 60 + m,
        label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} WIB`,
      };
    }
  }
  return {
    minutes: fallbackHours * 60 + fallbackMinutes,
    label: `${String(fallbackHours).padStart(2, '0')}:${String(fallbackMinutes).padStart(2, '0')} WIB`,
  };
}

export interface TimeWindowValidationResult {
  allowed: boolean;
  message: string;
  currentWib: string;
  windowLabel: string;
}

/**
 * Memvalidasi batasan jam absensi menggunakan setting kantor dengan fallback
 * terpusat dari DEFAULT_ATTENDANCE_HOURS (06:00–10:00 & 16:00–20:00 WIB).
 */
export function validateAttendanceTime(
  type: 'CHECK_IN' | 'CHECK_OUT',
  setting?: {
    checkInStart?: string | null;
    checkInEnd?: string | null;
    checkOutStart?: string | null;
    checkOutEnd?: string | null;
  } | null,
  now: Date = new Date(),
): TimeWindowValidationResult {
  const current = getWibTime(now);

  if (type === 'CHECK_IN') {
    const start = parseTimeMinutes(
      setting?.checkInStart,
      DEFAULT_CHECK_IN_START_H,
      DEFAULT_CHECK_IN_START_M,
    );
    const end = parseTimeMinutes(
      setting?.checkInEnd,
      DEFAULT_CHECK_IN_END_H,
      DEFAULT_CHECK_IN_END_M,
    );
    const windowLabel = `${start.label.replace(' WIB', '')} - ${end.label}`;

    if (current.totalMinutes < start.minutes) {
      return {
        allowed: false,
        message: `Waktu Check-in belum dimulai. Jadwal Check-in adalah pukul ${windowLabel}.`,
        currentWib: current.timeStr,
        windowLabel,
      };
    }

    if (current.totalMinutes > end.minutes) {
      return {
        allowed: false,
        message: `Batas waktu Check-in telah berakhir. Jadwal Check-in adalah pukul ${windowLabel}.`,
        currentWib: current.timeStr,
        windowLabel,
      };
    }

    return {
      allowed: true,
      message: `Waktu Check-in aktif (${windowLabel}).`,
      currentWib: current.timeStr,
      windowLabel,
    };
  }

  // CHECK_OUT fallback dari DEFAULT_ATTENDANCE_HOURS
  const start = parseTimeMinutes(
    setting?.checkOutStart,
    DEFAULT_CHECK_OUT_START_H,
    DEFAULT_CHECK_OUT_START_M,
  );
  const end = parseTimeMinutes(
    setting?.checkOutEnd,
    DEFAULT_CHECK_OUT_END_H,
    DEFAULT_CHECK_OUT_END_M,
  );
  const windowLabel = `${start.label.replace(' WIB', '')} - ${end.label}`;

  if (current.totalMinutes < start.minutes) {
    return {
      allowed: false,
      message: `Waktu Check-out belum dimulai. Jadwal Check-out adalah pukul ${windowLabel}.`,
      currentWib: current.timeStr,
      windowLabel,
    };
  }

  if (current.totalMinutes > end.minutes) {
    return {
      allowed: false,
      message: `Batas waktu Check-out telah berakhir. Jadwal Check-out adalah pukul ${windowLabel}.`,
      currentWib: current.timeStr,
      windowLabel,
    };
  }

  return {
    allowed: true,
    message: `Waktu Check-out aktif (${windowLabel}).`,
    currentWib: current.timeStr,
    windowLabel,
  };
}
