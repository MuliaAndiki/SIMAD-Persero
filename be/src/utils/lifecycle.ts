// lifecycle.ts
import { getLogger } from '@/utils/logger';
import { type Elysia, StatusMap } from 'elysia';
import { getFriendlyErrorMessage } from '../http';

export interface RequestMeta {
  startedAt: number;
  requestId: string;
  route: string;
  finalized: boolean;
}

/**
 * WeakMap per HTTP Request agar metadata timing/requestId/finalized terisolasi penuh
 * antar-request paralel (di Elysia.js, `c.store` adalah singleton global yang dibagi
 * seluruh request sehingga tidak aman untuk state per-request).
 */
const requestMetaMap = new WeakMap<Request, RequestMeta>();

export function getRequestMeta(request: Request | undefined): RequestMeta | undefined {
  if (!request) return undefined;
  return requestMetaMap.get(request);
}

function resolveStatus(c: any, error?: unknown): number {
  const status = c.set.status as any;
  if (typeof status === 'number') return status;
  if (typeof status === 'string' && status in StatusMap) {
    return StatusMap[status as keyof typeof StatusMap];
  }
  if (error && typeof error === 'object' && 'status' in error) return (error as any).status;
  return 200;
}

export class Lifecycle {
  constructor(private app: Elysia) {}

  public setup() {
    this.app.onRequest((c: any) => {
      const requestId = crypto.randomUUID();
      let route = c.path;
      if (!route) {
        try {
          route = new URL(c.request.url).pathname;
        } catch {
          route = '/';
        }
      }

      const meta: RequestMeta = {
        startedAt: performance.now(),
        requestId,
        route,
        finalized: false,
      };
      requestMetaMap.set(c.request, meta);
      c.set.headers['X-Request-Id'] = requestId;
    });

    const finalize = (c: any, error?: unknown) => {
      let meta = requestMetaMap.get(c.request);
      if (!meta) {
        meta = {
          startedAt: performance.now(),
          requestId: crypto.randomUUID(),
          route: c.route || c.path || '/',
          finalized: false,
        };
        requestMetaMap.set(c.request, meta);
      }

      if (meta.finalized) return;
      meta.finalized = true;

      const matchedRoute = c.route || meta.route || c.path;
      const status = resolveStatus(c, error);
      const durationMs = Math.max(0, Math.round(performance.now() - meta.startedAt));

      const logData = {
        requestId: meta.requestId,
        method: c.request.method,
        route: matchedRoute,
        status,
        durationMs,
        ip: c.request.headers.get('x-forwarded-for') ?? 'unknown',
        userAgent: c.request.headers.get('user-agent') ?? 'unknown',
      };

      if (error) {
        getLogger().error({ ...logData, err: error }, 'request failed');
      } else {
        getLogger().info(logData, 'request completed');
      }
    };

    this.app.onAfterHandle((c: any) => finalize(c));
    this.app.onError((c: any) => {
      finalize(c, c.error);
      const code = c.code;
      const error = c.error;

      if (code === 'INVALID_FILE_TYPE') {
        c.set.status = 422;
        return {
          status: 422,
          message: 'Format file tidak valid atau tidak sesuai dengan tipe yang diizinkan',
        };
      }

      if (code === 'VALIDATION') {
        c.set.status = 422;
        const rawBodyValue = (error as any)?.value as Record<string, unknown> | undefined;
        const formattedErrors = Array.isArray(error?.all)
          ? error.all.map((err: any) => {
              const field = err.path ? String(err.path).replace(/^\//, '') : 'body';
              const rawField = rawBodyValue?.[field];
              const isPhotoField = field === 'photo';
              const targetLabel = isPhotoField ? 'foto profil' : 'file';

              // Berikan pesan spesifik untuk kegagalan validasi ukuran/format file dari t.File().
              if (
                rawField &&
                typeof rawField === 'object' &&
                'size' in rawField &&
                'type' in rawField
              ) {
                const fileSize = Number((rawField as { size: number }).size);
                const fileType = String((rawField as { type: string }).type || '').toLowerCase();
                const maxSize = Number(err?.schema?.maxSize || 0);
                const allowedTypes = Array.isArray(err?.schema?.extension)
                  ? (err.schema.extension as string[])
                  : null;

                if (fileSize === 0) {
                  return {
                    field,
                    message: `${isPhotoField ? 'Foto profil' : 'File'} tidak boleh kosong (0 byte)`,
                  };
                }
                if (maxSize > 0 && fileSize > maxSize) {
                  const limitLabel =
                    maxSize >= 1024 * 1024
                      ? `${Number((maxSize / (1024 * 1024)).toFixed(2))} MB`
                      : `${Math.round(maxSize / 1024)} KB`;
                  return {
                    field,
                    message: `Ukuran ${targetLabel} melebihi batas maksimal ${limitLabel}`,
                  };
                }
                if (allowedTypes && fileType && !allowedTypes.includes(fileType)) {
                  return {
                    field,
                    message: isPhotoField
                      ? 'Format foto profil tidak valid. Gunakan JPG, JPEG, PNG, atau WebP'
                      : 'Format file tidak valid. Gunakan PDF, JPG, JPEG, PNG, atau WebP',
                  };
                }
              }

              const customMsg =
                typeof err?.schema?.error === 'string' && err.schema.error.trim()
                  ? err.schema.error
                  : null;
              return {
                field,
                message: customMsg || err.message || 'Nilai tidak valid',
              };
            })
          : null;
        const firstErrorMsg = formattedErrors?.[0]?.message;
        return {
          status: 422,
          message: firstErrorMsg || 'Data yang dikirimkan tidak valid atau tidak sesuai format',
          errors: formattedErrors,
        };
      }

      if (code === 'NOT_FOUND') {
        c.set.status = 404;
        return {
          status: 404,
          message: 'Resource atau rute tidak ditemukan',
        };
      }

      const { message, status } = getFriendlyErrorMessage(error);
      c.set.status = status;
      return {
        status,
        message,
      };
    });
  }
}
