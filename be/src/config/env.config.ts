import { AsyncLocalStorage } from 'node:async_hooks';
import { isCloudflareWorker } from '@/utils/runtime.util';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  NODE_ENV: z.string().default('production'),
  APP_ENV: z.string().optional(),
  PORT: z.string().default('5000'),
  JWT_SECRET: z.string(),
  FRONTEND_URL: z.string().url(),
  CORS_ORIGINS: z.string().optional(),
  INTERNAL_API_SECRET: z.string(),
  IOT_TAP_COOLDOWN_SECONDS: z.string().optional(),
  LOG_RETENTION_DAYS: z.string().optional(),
  CRON_SECRET: z.string().optional(),
  VAPID_PUBLIC_KEY: z.string(),
  VAPID_PRIVATE_KEY: z.string(),
  VAPID_SUBJECT: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
  GOOGLE_CLIENT_ID: z.string(),
  RESEND_API_KEY: z.string(),
  GOOGLE_CALENDER_API: z.string(),
  LOG_LEVEL: z.string().optional(),
  OTEL_ENABLED: z.string().optional(),
  CLOUDFLARE_ACCOUNT_ID: z.string(),
  R2_ACCOUNT_ID: z.string().optional(),
  RESEND_FROM_EMAIL: z.string(),
  PUBLIC_R2_URL: z.string().url(),
  ACCESS_KEY_ID: z.string(),
  SECRET_ACCESS_KEY: z.string(),
});

export type AppEnv = z.infer<typeof envSchema>;

const requestEnvStorage = new AsyncLocalStorage<Record<string, string | undefined>>();
let cachedNodeEnv: AppEnv | null = null;

function collectRawEnv(override?: Record<string, unknown>): Record<string, string | undefined> {
  const merged: Record<string, string | undefined> = {};
  if (typeof process !== 'undefined' && process.env) {
    for (const [k, v] of Object.entries(process.env)) {
      if (v !== undefined) merged[k] = v;
    }
  }
  if (override) {
    for (const [k, v] of Object.entries(override)) {
      if (typeof v === 'string') {
        merged[k] = v;
      }
    }
  }
  return merged;
}

/**
 * Menjalankan handler Cloudflare Worker dengan env binding/secrets per-request
 * dan menyinkronkannya ke `process.env` agar modul yang membaca `process.env` tetap konsisten.
 */
export function runWithEnv<T>(cfEnv: Record<string, unknown>, fn: () => Promise<T>): Promise<T> {
  const merged = collectRawEnv(cfEnv);
  if (typeof process !== 'undefined' && process.env) {
    for (const [k, v] of Object.entries(cfEnv)) {
      if (typeof v === 'string') {
        process.env[k] = v;
      }
    }
  }
  return requestEnvStorage.run(merged, fn);
}

/** Validasi eksplisit seluruh variabel lingkungan (digunakan pada startup server Bun). */
export function validateEnv(): AppEnv {
  const raw = requestEnvStorage.getStore() ?? collectRawEnv();
  const parsed = envSchema.safeParse(raw);

  if (!parsed.success) {
    console.error(' Invalid Env Variables:', parsed.error.format());
    if (!isCloudflareWorker()) {
      process.exit(1);
    }
    throw new Error('Konfigurasi environment variable tidak lengkap pada Cloudflare Worker');
  }

  if (!isCloudflareWorker()) {
    cachedNodeEnv = parsed.data;
  }
  return parsed.data;
}

function getEnvValue(prop: string): string | undefined {
  const reqStore = requestEnvStorage.getStore();
  if (reqStore) {
    if (prop in reqStore && reqStore[prop] !== undefined) {
      return reqStore[prop];
    }
    if (prop === 'NODE_ENV') return 'production';
    if (prop === 'PORT') return '5000';
    return undefined;
  }

  if (isCloudflareWorker()) {
    const val = typeof process !== 'undefined' ? process.env?.[prop] : undefined;
    if (val !== undefined) return val;
    if (prop === 'NODE_ENV') return 'production';
    if (prop === 'PORT') return '5000';
    return undefined;
  }

  const validated = cachedNodeEnv ?? validateEnv();
  return validated[prop as keyof AppEnv];
}

// Pada runtime Bun/Node normal, tetap lakukan validasi fail-fast saat startup kecuali di Cloudflare Workers.
if (!isCloudflareWorker()) {
  validateEnv();
}

export const env: AppEnv = new Proxy({} as AppEnv, {
  get(_target, prop) {
    if (typeof prop !== 'string') return undefined;
    return getEnvValue(prop);
  },
});
