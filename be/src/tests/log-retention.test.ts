import { afterEach, describe, expect, it } from 'bun:test';
import type { ExecutionContext, ScheduledController } from '@cloudflare/workers-types';
import type { PrismaClient } from '@prisma/client';
import { runWithPrisma } from '../../prisma/client';
import app from '../app';
import { executeLogRetentionCron } from '../cron/log-retention.cron';
import { AppError } from '../http/error';
import cleanupService, {
  DEFAULT_LOG_RETENTION_DAYS,
  MIN_LOG_RETENTION_DAYS,
} from '../services/cleanup.service';

interface LogRow {
  id: string;
  createdAt: Date;
}

interface RefreshTokenRow extends LogRow {
  expiresAt: Date | null;
  revokedAt: Date | null;
}

interface InMemoryLogDb {
  iotAttendanceLogs: LogRow[];
  auditLogs: Array<LogRow & { module?: string | null; action?: string | null; newData?: unknown }>;
  activityLogs: LogRow[];
  refreshTokens: RefreshTokenRow[];
  attendanceLogDeleteCalled: boolean;
}

function createInMemoryLogPrisma(db: InMemoryLogDb): PrismaClient {
  const matchDateFilter = (value: Date | null, filter: unknown): boolean => {
    if (!filter || typeof filter !== 'object') return true;
    const f = filter as { not?: unknown; lt?: Date };
    if (f.not === null && value === null) return false;
    if (f.lt && (!value || value.getTime() >= f.lt.getTime())) return false;
    return true;
  };

  const matchRefreshWhere = (row: RefreshTokenRow, where: Record<string, unknown>): boolean => {
    const orList = where.OR as Array<Record<string, unknown>> | undefined;
    if (!orList) return true;
    return orList.some((clause) => {
      if ('expiresAt' in clause) return matchDateFilter(row.expiresAt, clause.expiresAt);
      if ('revokedAt' in clause) return matchDateFilter(row.revokedAt, clause.revokedAt);
      return false;
    });
  };

  const makeCreatedAtDelegate = <T extends LogRow>(rows: T[]) => ({
    count: async (args?: { where?: { createdAt?: unknown } }) =>
      rows.filter((r) => matchDateFilter(r.createdAt, args?.where?.createdAt)).length,
    findMany: async (args?: { where?: { createdAt?: unknown }; take?: number }) => {
      const matched = rows
        .filter((r) => matchDateFilter(r.createdAt, args?.where?.createdAt))
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
      return typeof args?.take === 'number'
        ? matched.slice(0, args.take).map((r) => ({ id: r.id }))
        : matched;
    },
    deleteMany: async (args: { where: { id: { in: string[] } } }) => {
      const idSet = new Set(args.where.id.in);
      const before = rows.length;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (idSet.has(rows[i].id)) rows.splice(i, 1);
      }
      return { count: before - rows.length };
    },
  });

  const auditBase = makeCreatedAtDelegate(db.auditLogs);

  const mock = {
    iotAttendanceLog: makeCreatedAtDelegate(db.iotAttendanceLogs),
    activityLog: makeCreatedAtDelegate(db.activityLogs),
    auditLog: {
      ...auditBase,
      create: async (args: { data: Record<string, unknown> }) => {
        const created = {
          id: `audit-summary-${db.auditLogs.length + 1}`,
          createdAt: new Date(),
          module: (args.data.module as string | null) ?? null,
          action: (args.data.action as string | null) ?? null,
          newData: args.data.newData,
        };
        db.auditLogs.push(created);
        return created;
      },
    },
    refreshToken: {
      count: async (args?: { where?: Record<string, unknown> }) =>
        db.refreshTokens.filter((r) => matchRefreshWhere(r, args?.where ?? {})).length,
      findMany: async (args?: { where?: Record<string, unknown>; take?: number }) => {
        const matched = db.refreshTokens
          .filter((r) => matchRefreshWhere(r, args?.where ?? {}))
          .sort(
            (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
          );
        return typeof args?.take === 'number'
          ? matched.slice(0, args.take).map((r) => ({ id: r.id }))
          : matched;
      },
      deleteMany: async (args: { where: { id: { in: string[] } } }) => {
        const idSet = new Set(args.where.id.in);
        const before = db.refreshTokens.length;
        for (let i = db.refreshTokens.length - 1; i >= 0; i--) {
          if (idSet.has(db.refreshTokens[i].id)) db.refreshTokens.splice(i, 1);
        }
        return { count: before - db.refreshTokens.length };
      },
    },
    attendanceLog: {
      deleteMany: async () => {
        db.attendanceLogDeleteCalled = true;
        return { count: 0 };
      },
    },
  };

  return mock as unknown as PrismaClient;
}

describe('Automasi Retensi & Penghapusan Log Database 30 Hari', () => {
  const originalCronSecret = process.env.CRON_SECRET;
  const originalInternalKey = process.env.INTERNAL_API_SECRET;
  const originalLogRetentionDays = process.env.LOG_RETENTION_DAYS;

  const restoreEnv = (key: string, value: string | undefined) => {
    if (value === undefined) Reflect.deleteProperty(process.env, key);
    else process.env[key] = value;
  };

  afterEach(() => {
    restoreEnv('CRON_SECRET', originalCronSecret);
    restoreEnv('INTERNAL_API_SECRET', originalInternalKey);
    restoreEnv('LOG_RETENTION_DAYS', originalLogRetentionDays);
  });

  it('memvalidasi retentionDays default, env override, dan menolak nilai di bawah batas minimum', () => {
    Reflect.deleteProperty(process.env, 'LOG_RETENTION_DAYS');
    expect(cleanupService.resolveLogRetentionDays()).toBe(DEFAULT_LOG_RETENTION_DAYS);

    process.env.LOG_RETENTION_DAYS = '45';
    expect(cleanupService.resolveLogRetentionDays()).toBe(45);
    expect(cleanupService.resolveLogRetentionDays('14')).toBe(14);

    expect(() => cleanupService.resolveLogRetentionDays(0)).toThrow(AppError);
    expect(() => cleanupService.resolveLogRetentionDays(MIN_LOG_RETENTION_DAYS - 1)).toThrow(
      AppError,
    );
    expect(() => cleanupService.resolveLogRetentionDays('abc')).toThrow(AppError);
  });

  it('previewLogRetention & pruneExpiredLogs memangkas bertahap (>30 hari) tanpa menyentuh data baru atau AttendanceLog', async () => {
    const now = new Date('2026-12-25T10:00:00.000Z');
    const old40d = new Date(now.getTime() - 40 * 24 * 60 * 60 * 1000);
    const old35d = new Date(now.getTime() - 35 * 24 * 60 * 60 * 1000);
    const recent10d = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    const future30d = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    const db: InMemoryLogDb = {
      iotAttendanceLogs: [
        { id: 'iot-1', createdAt: old40d },
        { id: 'iot-2', createdAt: old35d },
        { id: 'iot-3', createdAt: old35d },
        { id: 'iot-fresh', createdAt: recent10d },
      ],
      auditLogs: [
        { id: 'aud-1', createdAt: old40d },
        { id: 'aud-fresh', createdAt: recent10d },
      ],
      activityLogs: [
        { id: 'act-1', createdAt: old40d },
        { id: 'act-fresh', createdAt: recent10d },
      ],
      refreshTokens: [
        { id: 'tok-expired', createdAt: old40d, expiresAt: old35d, revokedAt: null },
        { id: 'tok-revoked', createdAt: old40d, expiresAt: future30d, revokedAt: old35d },
        { id: 'tok-active', createdAt: recent10d, expiresAt: future30d, revokedAt: null },
      ],
      attendanceLogDeleteCalled: false,
    };

    const mockPrisma = createInMemoryLogPrisma(db);

    await runWithPrisma(
      () => mockPrisma,
      async () => {
        const preview = await cleanupService.previewLogRetention(30, now);
        expect(preview.retentionDays).toBe(30);
        expect(preview.eligible).toEqual({
          iotAttendanceLogs: 3,
          auditLogs: 1,
          activityLogs: 1,
          refreshTokens: 2,
          total: 7,
        });

        // Batch size 2 memaksa loop multi-batch pada 3 baris IotAttendanceLog
        const result = await cleanupService.pruneExpiredLogs({
          retentionDays: 30,
          batchSize: 2,
          maxBatchesPerTable: 10,
          now,
        });

        expect(result.deleted).toEqual({
          iotAttendanceLogs: 3,
          auditLogs: 1,
          activityLogs: 1,
          refreshTokens: 2,
        });
        expect(result.totalDeleted).toBe(7);
        expect(result.hasMore).toBe(false);
        expect(result.auditSummaryRecorded).toBe(true);
        expect(db.attendanceLogDeleteCalled).toBe(false);

        // Data < 30 hari & token aktif tetap aman, ditambah 1 ringkasan AuditLog baru
        expect(db.iotAttendanceLogs.map((r) => r.id)).toEqual(['iot-fresh']);
        expect(db.activityLogs.map((r) => r.id)).toEqual(['act-fresh']);
        expect(db.refreshTokens.map((r) => r.id)).toEqual(['tok-active']);
        expect(db.auditLogs.length).toBe(2);
        expect(db.auditLogs[1].module).toBe('CLEANUP');
        expect(db.auditLogs[1].action).toBe('PRUNE_EXPIRED_LOGS');

        // Eksekusi ulang pada hari yang sama idempoten: 0 dihapus & tidak menambah audit kosong
        const secondRun = await cleanupService.pruneExpiredLogs({ retentionDays: 30, now });
        expect(secondRun.totalDeleted).toBe(0);
        expect(secondRun.auditSummaryRecorded).toBe(false);
        expect(db.auditLogs.length).toBe(2);
      },
    );
  });

  it('menandai hasMore = true ketika jumlah data melebihi kapasitas batch per eksekusi', async () => {
    const old40d = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000);
    const db: InMemoryLogDb = {
      iotAttendanceLogs: [
        { id: 'iot-a', createdAt: old40d },
        { id: 'iot-b', createdAt: old40d },
        { id: 'iot-c', createdAt: old40d },
      ],
      auditLogs: [],
      activityLogs: [],
      refreshTokens: [],
      attendanceLogDeleteCalled: false,
    };
    const mockPrisma = createInMemoryLogPrisma(db);

    await runWithPrisma(
      () => mockPrisma,
      async () => {
        const res = await cleanupService.pruneExpiredLogs({
          retentionDays: 30,
          batchSize: 2,
          maxBatchesPerTable: 1,
        });
        expect(res.deleted.iotAttendanceLogs).toBe(2);
        expect(res.hasMore).toBe(true);
        expect(db.iotAttendanceLogs.length).toBe(1);
      },
    );
  });

  it('melayani endpoint HTTP GET /cron/cleanup/logs/preview dan POST /cron/cleanup/logs sesuai otorisasi CRON_SECRET', async () => {
    process.env.CRON_SECRET = 'cron-secret-test-value';
    process.env.INTERNAL_API_SECRET = 'internal-secret-test-value';

    const old35d = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);
    const db: InMemoryLogDb = {
      iotAttendanceLogs: [{ id: 'iot-http-1', createdAt: old35d }],
      auditLogs: [],
      activityLogs: [],
      refreshTokens: [],
      attendanceLogDeleteCalled: false,
    };
    const mockPrisma = createInMemoryLogPrisma(db);

    await runWithPrisma(
      () => mockPrisma,
      async () => {
        const unauthRes = await app.handle(
          new Request('http://localhost/api/v1/cron/cleanup/logs/preview', {
            headers: { 'x-internal-api-key': 'internal-secret-test-value' },
          }),
        );
        expect(unauthRes.status).toBe(401);

        const wrongSecretRes = await app.handle(
          new Request('http://localhost/api/v1/cron/cleanup/logs', {
            method: 'POST',
            headers: {
              'x-internal-api-key': 'internal-secret-test-value',
              authorization: 'Bearer salah',
            },
          }),
        );
        expect(wrongSecretRes.status).toBe(403);

        const badQueryRes = await app.handle(
          new Request('http://localhost/api/v1/cron/cleanup/logs?retentionDays=2', {
            method: 'POST',
            headers: {
              'x-internal-api-key': 'internal-secret-test-value',
              authorization: 'Bearer cron-secret-test-value',
            },
          }),
        );
        expect(badQueryRes.status).toBe(400);

        const previewRes = await app.handle(
          new Request('http://localhost/api/v1/cron/cleanup/logs/preview', {
            headers: {
              'x-internal-api-key': 'internal-secret-test-value',
              authorization: 'Bearer cron-secret-test-value',
            },
          }),
        );
        expect(previewRes.status).toBe(200);
        const previewJson = (await previewRes.json()) as {
          data: { retentionDays: number; eligible: { total: number } };
        };
        expect(previewJson.data.retentionDays).toBe(30);
        expect(previewJson.data.eligible.total).toBe(1);

        const pruneRes = await app.handle(
          new Request('http://localhost/api/v1/cron/cleanup/logs', {
            method: 'POST',
            headers: {
              'x-internal-api-key': 'internal-secret-test-value',
              authorization: 'Bearer cron-secret-test-value',
            },
          }),
        );
        expect(pruneRes.status).toBe(200);
        const pruneJson = (await pruneRes.json()) as {
          data: { totalDeleted: number; deleted: { iotAttendanceLogs: number } };
        };
        expect(pruneJson.data.totalDeleted).toBe(1);
        expect(pruneJson.data.deleted.iotAttendanceLogs).toBe(1);
        expect(db.iotAttendanceLogs.length).toBe(0);
      },
    );
  });

  it('menjalankan executeLogRetentionCron dan Cloudflare Worker scheduled() trigger 30 21 * * *', async () => {
    const old31d = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
    const db: InMemoryLogDb = {
      iotAttendanceLogs: [{ id: 'iot-cron-1', createdAt: old31d }],
      auditLogs: [],
      activityLogs: [],
      refreshTokens: [],
      attendanceLogDeleteCalled: false,
    };
    const mockPrisma = createInMemoryLogPrisma(db);

    await runWithPrisma(
      () => mockPrisma,
      async () => {
        const res = await executeLogRetentionCron();
        expect(res?.totalDeleted).toBe(1);
      },
    );

    const workerModule = await import('../worker');
    const waitUntilPromises: Array<Promise<unknown>> = [];
    const mockController: ScheduledController = {
      cron: '0 0 * * *',
      scheduledTime: Date.now(),
      noRetry: () => {},
    };
    const mockCtx = {
      waitUntil: (promise: Promise<unknown>) => {
        waitUntilPromises.push(promise);
      },
      passThroughOnException: () => {},
      props: {},
    } as unknown as ExecutionContext;

    // Trigger tak dikenal tidak melempar error dan tetap aman tanpa koneksi DB jika tidak dipakai
    await expect(
      workerModule.default.scheduled(mockController, {}, mockCtx),
    ).resolves.toBeUndefined();
    await Promise.all(waitUntilPromises);
  });
});
