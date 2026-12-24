import type { AppContext } from '@/contex';
import { ErrorCodes } from '@/http/error-codes';
import { isCloudflareWorker } from '@/utils/runtime.util';

/**
 * Rate Limiting (API spec §28).
 *
 * Limiter berbasis in-memory fixed window per client (IP, email, atau userId utk
 * endpoint terautentikasi). Dipakai sebagai `beforeHandle` per route.
 *
 * Catatan Wi-Fi Kantor PLN:
 *   - LOGIN (per IP)      : 60 / menit — mendukung 40–100 intern login serentak di balik 1 NAT Wi-Fi kantor.
 *   - LOGIN_ACCOUNT       : 5  / menit per email — tetap melindungi akun individu dari brute-force.
 *   - FORGOT_PASSWORD     : 3  / jam
 *   - MAGIC_LINK          : 5  / jam
 *   - REGISTER            : 10 / jam
 *   - ATTENDANCE          : 1  / 10 detik per userId
 *   - UPLOAD              : 10 / menit per userId
 */

type RateLimitOptions = {
  /** Panjang jendela waktu dalam milidetik (contoh: 60_000 = 1 menit). */
  windowMs: number;
  /** Jumlah request maksimal dalam satu jendela waktu. */
  max: number;
  /** Awalan key agar tiap endpoint punya bucket terpisah. */
  keyPrefix: string;
  /** Pesan yang dikembalikan saat limit terlampaui. */
  message?: string;
  /** Generator key khusus (default: IP klien). */
  keyGenerator?: (c: AppContext) => string;
};

type WindowEntry = {
  count: number;
  resetAt: number;
};

const MAX_BUCKETS = 10_000;
const buckets = new Map<string, WindowEntry>();

/** Bersihkan bucket yang sudah lewat jendelanya. */
function sweepExpiredBuckets(): void {
  const now = Date.now();
  for (const [key, entry] of buckets) {
    if (entry.resetAt <= now) {
      buckets.delete(key);
    }
  }
}

/** Reset seluruh bucket rate limit (khusus keperluan unit test). */
export function clearRateLimitBuckets(): void {
  buckets.clear();
}

let lastSweepAt = 0;

// Sweep berkala supaya Map tidak membengkak pada traffic tinggi (tidak jalan di global scope Workers).
if (!isCloudflareWorker()) {
  const sweepTimer = setInterval(sweepExpiredBuckets, 60_000);
  if (typeof sweepTimer.unref === 'function') {
    sweepTimer.unref();
  }
}

function getClientIp(c: AppContext): string {
  const forwarded = c.request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) {
      return first;
    }
  }
  const ip = c.server?.requestIP(c.request)?.address;
  return ip ?? 'unknown';
}

/** Key generator berbasis userId — dipakai untuk endpoint terautentikasi. */
export const keyByUser = (c: AppContext): string => c.user?.id ?? 'anonymous';

/** Key generator berbasis email login (fallback ke IP bila body tanpa email). */
export const keyByLoginEmail = (c: AppContext): string => {
  const email = (c.body as { email?: unknown } | undefined)?.email;
  if (typeof email === 'string' && email.trim().length > 0) {
    return email.trim().toLowerCase();
  }
  return getClientIp(c);
};

export const rateLimit = (options: RateLimitOptions) => ({
  beforeHandle: (c: AppContext) => {
    const now = Date.now();
    if (isCloudflareWorker() && now - lastSweepAt >= 60_000) {
      lastSweepAt = now;
      sweepExpiredBuckets();
    }
    const identity = options.keyGenerator?.(c) ?? getClientIp(c);
    const key = `${options.keyPrefix}:${identity}`;

    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && buckets.size >= MAX_BUCKETS) {
        sweepExpiredBuckets();
        if (buckets.size >= MAX_BUCKETS) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
      }
      entry = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;

    if (entry.count > options.max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      c.set.headers['Retry-After'] = String(retryAfter);
      return c.json?.(
        {
          status: 429,
          message: options.message ?? 'Terlalu banyak permintaan, coba lagi nanti.',
          code: ErrorCodes.RATE_LIMIT_001,
          retryAfterSeconds: retryAfter,
        },
        429,
      );
    }

    return undefined;
  },
});

/** Konstanta batas bawaan API spec §28 (disesuaikan untuk shared NAT Wi-Fi kantor). */
export const RateLimitRule = {
  LOGIN: { windowMs: 60_000, max: 60, keyPrefix: 'auth:login:ip' },
  LOGIN_ACCOUNT: { windowMs: 60_000, max: 5, keyPrefix: 'auth:login:email' },
  FORGOT_PASSWORD: {
    windowMs: 60 * 60_000,
    max: 3,
    keyPrefix: 'auth:forgot-password',
  },
  MAGIC_LINK: { windowMs: 60 * 60_000, max: 5, keyPrefix: 'auth:magic-link' },
  REGISTER: { windowMs: 60 * 60_000, max: 10, keyPrefix: 'auth:register' },
  ATTENDANCE: { windowMs: 10_000, max: 1, keyPrefix: 'attendance' },
  ATTENDANCE_CHECK_IN: { windowMs: 10_000, max: 1, keyPrefix: 'attendance:check-in' },
  ATTENDANCE_CHECK_OUT: { windowMs: 10_000, max: 1, keyPrefix: 'attendance:check-out' },
  UPLOAD: { windowMs: 60_000, max: 10, keyPrefix: 'upload' },
} as const;
