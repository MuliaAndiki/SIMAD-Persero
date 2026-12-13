import type { AppContext } from '@/contex';
import { HttpResponse } from '@/http';
import type { AuthUser } from '@/types/auth.types';
import { DEFAULT_ROLE_CODE, verifyJwtToken } from '@/utils/auth.util';
import prisma from '../../prisma/client';
import { getLogger } from '../utils/logger';

interface CachedAuthUser {
  user: AuthUser;
  expiresAt: number;
}

const AUTH_CACHE_TTL_MS = 30_000; // 30 detik — memangkas ~90% query join di jam puncak absensi
const AUTH_CACHE_MAX_SIZE = 500;
const LAST_ACTIVE_TOUCH_INTERVAL_MS = 60 * 60 * 1000; // Update lastActiveAt maks 1x/jam per user
const authUserCache = new Map<string, CachedAuthUser>();
const lastActiveTouchCache = new Map<string, number>();

function touchUserLastActive(userId: string): void {
  const now = Date.now();
  const lastTouched = lastActiveTouchCache.get(userId) ?? 0;
  if (now - lastTouched < LAST_ACTIVE_TOUCH_INTERVAL_MS) {
    return;
  }
  lastActiveTouchCache.set(userId, now);
  if (lastActiveTouchCache.size > AUTH_CACHE_MAX_SIZE) {
    const oldest = lastActiveTouchCache.keys().next().value;
    if (oldest !== undefined) lastActiveTouchCache.delete(oldest);
  }
  if (typeof prisma?.user?.update === 'function') {
    void prisma.user
      .update({
        where: { id: userId },
        data: { lastActiveAt: new Date(now) },
      })
      .catch(() => null);
  }
}

/** Invalidasi cache user tertentu (atau seluruh cache bila userId tidak diberikan). */
export function invalidateAuthUserCache(userId?: string): void {
  if (userId) {
    authUserCache.delete(userId);
    return;
  }
  authUserCache.clear();
}

function getCachedAuthUser(userId: string): AuthUser | null {
  const entry = authUserCache.get(userId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    authUserCache.delete(userId);
    return null;
  }
  return entry.user;
}

function setCachedAuthUser(userId: string, user: AuthUser): void {
  if (authUserCache.size >= AUTH_CACHE_MAX_SIZE && !authUserCache.has(userId)) {
    const now = Date.now();
    for (const [k, v] of authUserCache) {
      if (v.expiresAt <= now) {
        authUserCache.delete(k);
      }
    }
    if (authUserCache.size >= AUTH_CACHE_MAX_SIZE) {
      const oldestKey = authUserCache.keys().next().value;
      if (oldestKey !== undefined) {
        authUserCache.delete(oldestKey);
      }
    }
  }
  authUserCache.set(userId, { user, expiresAt: Date.now() + AUTH_CACHE_TTL_MS });
}

async function loadAuthUserFromDb(userId: string): Promise<
  | {
      status: 'ok';
      user: AuthUser;
    }
  | {
      status: 'not_found' | 'deactivated';
    }
> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      userRoles: { include: { role: true } },
      avatarFile: true,
      officeLocation: { select: { id: true, name: true } },
      department: { select: { id: true, name: true } },
    },
  });

  if (!user || user.deletedAt) {
    return { status: 'not_found' };
  }

  if (!user.isActive) {
    return { status: 'deactivated' };
  }

  const authUser: AuthUser = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    emailVerified: user.emailVerified,
    isActive: user.isActive,
    // Konsisten dengan login & /auth/me: akun tanpa penugasan role
    // dianggap ber-role default (INTERN), bukan daftar kosong.
    roles:
      user.userRoles.length > 0
        ? user.userRoles.map((ur) => ur.role.code.toLowerCase())
        : [DEFAULT_ROLE_CODE.toLowerCase()],
    isArchived: Boolean(user.archivedAt),
    avatarUrl: user.avatarFile?.url ?? null,
    officeId: user.officeId ?? null,
    departmentId: user.departmentId ?? null,
    officeLocation: user.officeLocation ?? null,
    department: user.department ?? null,
  };

  setCachedAuthUser(user.id, authUser);
  return { status: 'ok', user: authUser };
}

/**
 * Middleware autentikasi. Memvalidasi Bearer Token (Access Token JWT),
 * memuat user dari cache/database beserta role-nya (via tabel join UserRole),
 * kemudian melampirkan `AuthUser` ke `c.user`.
 */
export const verifyToken = () => ({
  async beforeHandle(c: AppContext) {
    try {
      const authHeader = c.request.headers.get('authorization');
      const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

      if (!token) {
        return HttpResponse(c).unauthorized('Access denied. No token provided.');
      }

      const decoded = verifyJwtToken(token);

      const cached = getCachedAuthUser(decoded.id);
      if (cached) {
        c.user = cached;
        touchUserLastActive(cached.id);
        return;
      }

      const loaded = await loadAuthUserFromDb(decoded.id);
      if (loaded.status === 'not_found') {
        return HttpResponse(c).unauthorized('Account not found.');
      }
      if (loaded.status === 'deactivated') {
        return HttpResponse(c).forbidden('Account is deactivated.');
      }
      if (loaded.status === 'ok') {
        c.user = loaded.user;
        touchUserLastActive(loaded.user.id);
      }
    } catch (error: any) {
      if (error?.name === 'TokenExpiredError') {
        return HttpResponse(c).unauthorized(
          'Sesi login Anda telah berakhir (token expired). Silakan login kembali.',
        );
      }
      if (error?.name === 'JsonWebTokenError') {
        return HttpResponse(c).forbidden('Token autentikasi tidak valid.');
      }
      if (error?.code === 'P2024' || error?.code === 'P1001' || error?.name?.includes('Prisma')) {
        getLogger().error({ err: error }, 'Database connection error during JWT verification');
        return HttpResponse(c).serviceUnavailable(
          'Gagal terhubung ke database. Silakan coba beberapa saat lagi.',
        );
      }
      getLogger().error({ err: error }, 'JWT verification error');
      return HttpResponse(c).internalError(
        error,
        'Terjadi kesalahan saat memverifikasi autentikasi.',
      );
    }
  },
});

/**
 * Middleware autentikasi opsional (untuk endpoint publik yang menyesuaikan response bila login).
 */
export const optionalAuth = () => ({
  async beforeHandle(c: AppContext) {
    try {
      const authHeader = c.request.headers.get('authorization');
      const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
      if (!token) return;

      const decoded = verifyJwtToken(token);
      const cached = getCachedAuthUser(decoded.id);
      if (cached) {
        c.user = cached;
        return;
      }

      const loaded = await loadAuthUserFromDb(decoded.id);
      if (loaded.status === 'ok') {
        c.user = loaded.user;
      }
    } catch {
      // ignore token parse errors on optional auth
    }
  },
});

export const requireRole = (roles: string[]) => ({
  beforeHandle: (c: AppContext) => {
    const user = c.user;
    if (!user) {
      return HttpResponse(c).forbidden('Access denied. Insufficient role.');
    }
    const userRolesLower = (user.roles ?? []).map((r) => r.toLowerCase());
    const allowedLower = roles.map((r) => r.toLowerCase());
    const hasRole = allowedLower.some((role) => userRolesLower.includes(role));
    if (!hasRole) {
      return HttpResponse(c).forbidden('Access denied. Insufficient role.');
    }
  },
});
