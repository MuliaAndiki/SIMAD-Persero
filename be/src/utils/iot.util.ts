import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  type GeneratedIotApiKey,
  IotAudioTrack,
  type IotDeviceFeedback,
  IotReasonCode,
} from '@/types/iot.types';

const API_KEY_PREFIX = 'simad_iot_';
const CLAIM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CLAIM_CODE_LENGTH = 6;

/**
 * Menormalisasi UID kartu RFID ISO/IEC 14443A (4-byte, 7-byte, atau 10-byte)
 * menjadi string heksadesimal huruf besar tanpa pemisah (`:`, `-`, spasi).
 * Mengembalikan `null` jika format tidak valid.
 */
export function normalizeRfidUid(rawUid: string | null | undefined): string | null {
  if (!rawUid || typeof rawUid !== 'string') return null;

  const cleaned = rawUid.replace(/[\s:\-]+/g, '').toUpperCase();
  if (!/^[0-9A-F]{8,20}$/.test(cleaned) || cleaned.length % 2 !== 0) {
    return null;
  }

  return cleaned;
}

/** Menghasilkan hash SHA-256 heksadesimal dari X-API-Key perangkat IoT. */
export function hashIotApiKey(rawKey: string): string {
  return createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

/**
 * Memverifikasi X-API-Key perangkat IoT secara konstan-waktu (`timingSafeEqual`)
 * terhadap hash SHA-256 yang tersimpan di kolom `iot_devices.api_key_hash`.
 */
export function verifyIotApiKey(
  rawKey: string | null | undefined,
  expectedHash: string | null | undefined,
): boolean {
  if (!rawKey || !expectedHash) return false;

  const providedHash = hashIotApiKey(rawKey.trim());
  const a = Buffer.from(providedHash, 'utf8');
  const b = Buffer.from(expectedHash.trim().toLowerCase(), 'utf8');
  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

/**
 * Membuat kredensial X-API-Key baru untuk perangkat IoT (256-bit entropy).
 * `rawKey` hanya ditampilkan / dikirim satu kali; hanya `hash` & `prefix` disimpan permanen.
 */
export function generateIotApiKey(): GeneratedIotApiKey {
  const secretHex = randomBytes(32).toString('hex');
  const rawKey = `${API_KEY_PREFIX}${secretHex}`;
  const prefix = rawKey.slice(0, API_KEY_PREFIX.length + 8);
  const hash = hashIotApiKey(rawKey);
  return { rawKey, prefix, hash };
}

/**
 * Membuat kode klaim 6 karakter tanpa huruf/angka ambigu (0/O/1/I/L)
 * agar mudah dicocokkan Admin dari layar OLED ESP32-S3 (Gambar 3.8A).
 */
export function generateClaimCode(): string {
  const bytes = randomBytes(CLAIM_CODE_LENGTH);
  let code = '';
  for (let i = 0; i < CLAIM_CODE_LENGTH; i += 1) {
    code += CLAIM_CODE_ALPHABET[(bytes[i] ?? 0) % CLAIM_CODE_ALPHABET.length];
  }
  return code;
}

/** Membentuk kode perangkat unik terstruktur, mis. `IOT-UID-001`. */
export function generateDeviceCode(officeTag: string, sequence: number): string {
  const sanitized =
    officeTag
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 6) || 'PLN';
  const seq = String(Math.max(1, Math.floor(sequence))).padStart(3, '0');
  return `IOT-${sanitized}-${seq}`;
}

function truncateOled(text: string, maxChars = 20): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1)}.`;
}

/**
 * Memetakan `IotReasonCode` hasil validasi backend ke baris teks ringkas OLED 128×64
 * dan nomor track audio DFPlayer Mini.
 */
export function resolveIotDeviceFeedback(
  reasonCode: IotReasonCode,
  internName?: string | null,
): IotDeviceFeedback {
  const shortName = internName ? truncateOled(internName, 20) : 'Peserta Magang';

  switch (reasonCode) {
    case IotReasonCode.OK_CHECK_IN:
      return {
        oledLine1: 'MASUK BERHASIL',
        oledLine2: shortName,
        audioTrack: IotAudioTrack.CHECK_IN_SUCCESS,
      };
    case IotReasonCode.OK_CHECK_IN_LATE:
      return {
        oledLine1: 'MASUK TERLAMBAT',
        oledLine2: shortName,
        audioTrack: IotAudioTrack.CHECK_IN_LATE,
      };
    case IotReasonCode.OK_CHECK_OUT:
      return {
        oledLine1: 'PULANG BERHASIL',
        oledLine2: shortName,
        audioTrack: IotAudioTrack.CHECK_OUT_SUCCESS,
      };
    case IotReasonCode.OK_ENROLL_SCAN:
      return {
        oledLine1: 'KARTU TERBACA',
        oledLine2: 'Cek Web Admin',
        audioTrack: IotAudioTrack.CHECK_IN_SUCCESS,
      };
    case IotReasonCode.CARD_NOT_REGISTERED:
    case IotReasonCode.CARD_UNASSIGNED:
    case IotReasonCode.INVALID_UID:
      return {
        oledLine1: 'KARTU TIDAK SAH',
        oledLine2: 'Belum Terdaftar',
        audioTrack: IotAudioTrack.CARD_UNREGISTERED,
      };
    case IotReasonCode.DUPLICATE_COOLDOWN:
    case IotReasonCode.ALREADY_CHECKED_IN:
    case IotReasonCode.ALREADY_COMPLETED_TODAY:
      return {
        oledLine1: 'SUDAH ABSEN',
        oledLine2: shortName,
        audioTrack: IotAudioTrack.DUPLICATE_OR_ALREADY_DONE,
      };
    case IotReasonCode.OFFICE_MISMATCH:
      return {
        oledLine1: 'KANTOR BERBEDA',
        oledLine2: 'Cek Penempatan',
        audioTrack: IotAudioTrack.REJECTED_GENERAL,
      };
    case IotReasonCode.OUTSIDE_CHECK_IN_WINDOW:
    case IotReasonCode.OUTSIDE_CHECK_OUT_WINDOW:
    case IotReasonCode.NON_WORKING_DAY:
      return {
        oledLine1: 'DI LUAR JADWAL',
        oledLine2: 'Bukan Jam Absen',
        audioTrack: IotAudioTrack.REJECTED_GENERAL,
      };
    case IotReasonCode.NO_ACTIVE_INTERNSHIP:
    case IotReasonCode.ONBOARDING_INCOMPLETE:
      return {
        oledLine1: 'MAGANG TDK AKTIF',
        oledLine2: 'Hubungi HR Admin',
        audioTrack: IotAudioTrack.REJECTED_GENERAL,
      };
    default:
      return {
        oledLine1: 'PRESENSI DITOLAK',
        oledLine2: 'Cek Status Alat',
        audioTrack: IotAudioTrack.REJECTED_GENERAL,
      };
  }
}
