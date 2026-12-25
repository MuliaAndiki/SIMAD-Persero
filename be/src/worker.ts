import type { ExecutionContext, ScheduledController } from '@cloudflare/workers-types';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PrismaClient as DefaultPrismaClient } from '@prisma/client';
import { CloudflareAdapter } from 'elysia/adapter/cloudflare-worker';
import { Pool } from 'pg';
import { buildPgConnectionString, runWithPrisma } from '../prisma/client';
import { PrismaClient as WorkerPrismaClient } from '../prisma/generated/worker/client';
import { createApp } from './app';
import { runWithEnv } from './config/env.config';
import { executeLogRetentionCron } from './cron/log-retention.cron';
import { getLogger } from './utils/logger';

export interface WorkerEnv extends Record<string, unknown> {
  HYPERDRIVE?: { connectionString: string };
  DATABASE_URL?: string;
}

// Elysia AoT `.compile()` wajib dijalankan pada top-level startup Worker, karena Cloudflare Workers
// hanya mengizinkan code-gen (`new Function`) selama fase inisialisasi startup, bukan di dalam `fetch()`.
const workerApp = createApp({
  adapter: CloudflareAdapter,
  enableOtel: false,
}).compile();

/**
 * Membungkus handler HTTP maupun Cron Trigger Cloudflare Workers dengan env per-invocation
 * dan lazy per-invocation `pg.Pool({ max: 1 })` + `WorkerPrismaClient`.
 */
async function runInWorkerScope<T>(
  cfEnv: WorkerEnv,
  ctx: ExecutionContext,
  handler: () => Promise<T>,
): Promise<T> {
  return runWithEnv(cfEnv, async () => {
    const dbState: { pool: Pool | null; prisma: WorkerPrismaClient | null } = {
      pool: null,
      prisma: null,
    };

    // Lazy per-invocation Prisma Client: route tanpa DB tidak membuka socket TCP sama sekali,
    // sementara route DB / scheduled job mendapat 1 koneksi terisolasi dan ditutup di ctx.waitUntil.
    const getPerRequestPrisma = (): DefaultPrismaClient => {
      if (!dbState.prisma) {
        const rawConn = cfEnv.HYPERDRIVE?.connectionString || String(cfEnv.DATABASE_URL ?? '');
        if (!rawConn) {
          throw new Error(
            'DATABASE_URL atau HYPERDRIVE binding belum dikonfigurasi pada Worker simad-be-staging.',
          );
        }

        dbState.pool = new Pool({
          connectionString: buildPgConnectionString(rawConn),
          max: 1,
          connectionTimeoutMillis: 15_000,
        });
        const adapter = new PrismaPg(dbState.pool);
        dbState.prisma = new WorkerPrismaClient({
          adapter,
          log: ['error'],
        });
      }
      return dbState.prisma as unknown as DefaultPrismaClient;
    };

    try {
      return await runWithPrisma(getPerRequestPrisma, handler);
    } finally {
      if (dbState.prisma || dbState.pool) {
        const prismaToClose = dbState.prisma;
        const poolToClose = dbState.pool;
        ctx.waitUntil(
          Promise.resolve()
            .then(() => prismaToClose?.$disconnect())
            .catch(() => {})
            .finally(() => poolToClose?.end().catch(() => {})),
        );
      }
    }
  });
}

export default {
  async fetch(request: Request, cfEnv: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    return runInWorkerScope(cfEnv, ctx, async () => await workerApp.fetch(request));
  },

  async scheduled(
    controller: ScheduledController,
    cfEnv: WorkerEnv,
    ctx: ExecutionContext,
  ): Promise<void> {
    await runInWorkerScope(cfEnv, ctx, async () => {
      switch (controller.cron) {
        case '30 21 * * *':
          await executeLogRetentionCron();
          break;
        default:
          getLogger().warn(
            { cron: controller.cron },
            '[worker:scheduled] Cron trigger tidak dikenal, dilewati.',
          );
      }
    });
  },
};
