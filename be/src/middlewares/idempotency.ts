import type { AppContext } from '@/contex';
import { ErrorCodes } from '@/http/error-codes';
import { isCloudflareWorker } from '@/utils/runtime.util';

/**
 * Idempotency (API spec §29).
 *
 * Endpoint wajib idempotent: Check-in, Check-out, Approve Application,
 * Reject Application, Finish Internship, Bypass Complete, Generate Certificate.
 *
 * Perbaikan keamanan & keandalan:
 * - Key di-scope per `${userId}:${method}:${pathname}:${idempotencyKey}` (anti cross-user/route leak).
 * - Response body di-buffer ke `ArrayBuffer` (anti crash `TypeError: Body already used` saat replay).
 * - Entry `pending` hanya dibersihkan jika menggantung > `PENDING_TIMEOUT_MS` (60 detik).
 * - `ownedPendingRequests` WeakSet memastikan request 409/replay tidak pernah menghapus lock request in-flight.
 * - Kapasitas Map dibatasi (`MAX_ENTRIES = 5_000`) untuk mencegah pertumbuhan memori tak terbatas.
 */

type IdempotencyOptions = {
  /** Masa berlaku key dalam milidetik (default 24 jam). */
  ttlMs?: number;
};

type IdempotencyEntry =
  | { state: 'pending'; startedAt: number }
  | {
      state: 'completed';
      status: number;
      headers: Array<[string, string]>;
      body: ArrayBuffer;
      expiresAt: number;
    };

const IDEMPOTENCY_HEADER = 'idempotency-key';
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const PENDING_TIMEOUT_MS = 60_000;
const MAX_ENTRIES = 5_000;

const store = new Map<string, IdempotencyEntry>();
/** Melacak request mana yang benar-benar memiliki lock `pending` aktif. */
const ownedPendingRequests = new WeakSet<Request>();

function sweepExpiredEntries(): void {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.state === 'completed' && entry.expiresAt <= now) {
      store.delete(key);
    } else if (entry.state === 'pending' && now - entry.startedAt > PENDING_TIMEOUT_MS) {
      // Hanya hapus pending yang benar-benar menggantung lebih dari timeout.
      store.delete(key);
    }
  }
}

/** Bersihkan store idempotency (khusus unit test). */
export function clearIdempotencyStore(): void {
  store.clear();
}

let lastSweepAt = 0;

if (!isCloudflareWorker()) {
  const sweepTimer = setInterval(sweepExpiredEntries, 60_000);
  if (typeof sweepTimer.unref === 'function') {
    sweepTimer.unref();
  }
}

function getScopedKey(c: AppContext): string | null {
  const raw = c.request.headers.get(IDEMPOTENCY_HEADER);
  if (!raw) {
    return null;
  }
  const key = raw.trim();
  if (key.length === 0) {
    return null;
  }

  const userScope = c.user?.id ?? 'anonymous';
  const method = c.request.method.toUpperCase();
  let pathname = c.path ?? '';
  if (!pathname) {
    try {
      pathname = new URL(c.request.url).pathname;
    } catch {
      pathname = '';
    }
  }

  return `${userScope}:${method}:${pathname}:${key}`;
}

export const idempotency = (options: IdempotencyOptions = {}) => {
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;

  return {
    beforeHandle: (c: AppContext) => {
      const key = getScopedKey(c);
      if (!key) {
        return undefined;
      }

      const now = Date.now();
      if (isCloudflareWorker() && now - lastSweepAt >= 60_000) {
        lastSweepAt = now;
        sweepExpiredEntries();
      }
      const entry = store.get(key);

      if (entry) {
        if (entry.state === 'completed' && entry.expiresAt > now) {
          // Replay response dari buffer tersimpan — aman dipanggil berulang kali.
          return new Response(entry.body.slice(0), {
            status: entry.status,
            headers: entry.headers,
          });
        }

        if (entry.state === 'pending' && now - entry.startedAt <= PENDING_TIMEOUT_MS) {
          // Masih diproses oleh request sebelumnya — cegah eksekusi ganda.
          return c.json?.(
            {
              status: 409,
              message:
                'Permintaan dengan Idempotency-Key yang sama sedang diproses. Tunggu hingga selesai atau gunakan key baru.',
              code: ErrorCodes.IDEM_001,
            },
            409,
          );
        }
      }

      if (store.size >= MAX_ENTRIES) {
        sweepExpiredEntries();
        if (store.size >= MAX_ENTRIES) {
          const oldestKey = store.keys().next().value;
          if (oldestKey !== undefined) {
            store.delete(oldestKey);
          }
        }
      }

      store.set(key, { state: 'pending', startedAt: now });
      ownedPendingRequests.add(c.request);
      return undefined;
    },

    afterHandle: async (c: AppContext & { response?: unknown; responseValue?: unknown }) => {
      if (!ownedPendingRequests.has(c.request)) {
        return;
      }
      ownedPendingRequests.delete(c.request);

      const key = getScopedKey(c);
      if (!key) {
        return;
      }

      const rawResponse = c.response ?? c.responseValue;
      if (
        rawResponse instanceof Response &&
        rawResponse.status >= 200 &&
        rawResponse.status < 300
      ) {
        try {
          const cloned = rawResponse.clone();
          const body = await cloned.arrayBuffer();
          const headers: Array<[string, string]> = [];
          cloned.headers.forEach((value, name) => {
            headers.push([name, value]);
          });

          store.set(key, {
            state: 'completed',
            status: cloned.status,
            headers,
            body,
            expiresAt: Date.now() + ttlMs,
          });
        } catch {
          store.delete(key);
        }
      } else {
        // Gagal (4xx/5xx) — hapus pending agar klien bisa retry dengan key sama.
        store.delete(key);
      }
    },
  };
};
