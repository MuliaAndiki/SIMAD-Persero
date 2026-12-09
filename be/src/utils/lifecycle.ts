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

      if (code === 'VALIDATION') {
        c.set.status = 422;
        const formattedErrors = Array.isArray(error?.all)
          ? error.all.map((err: any) => ({
              field: err.path ? String(err.path).replace(/^\//, '') : 'body',
              message: err.message || 'Nilai tidak valid',
            }))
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
