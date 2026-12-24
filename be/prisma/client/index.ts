import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { env } from '../../src/config/env.config';

const PRISMA_ONLY_URL_PARAMS = ['pool_timeout', 'connection_limit', 'pgbouncer'];

/**
 * Membersihkan parameter khusus Prisma Engine agar `node-postgres` (`pg.Pool`)
 * menerima connectionString bersih, sementara batas pool & timeout dibaca
 * dari environment (`DATABASE_CONNECTION_LIMIT`, `DATABASE_POOL_TIMEOUT`).
 */
export function buildPgConnectionString(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    for (const param of PRISMA_ONLY_URL_PARAMS) {
      url.searchParams.delete(param);
    }
    return url.toString();
  } catch {
    return rawUrl;
  }
}

interface RequestPrismaStore {
  getClient: () => PrismaClient;
}

const requestPrismaStorage = new AsyncLocalStorage<RequestPrismaStore>();

let defaultPool: Pool | null = null;
let defaultAdapter: PrismaPg | null = null;
let defaultPrisma: PrismaClient | null = null;

function ensureDefaultClient(): { pool: Pool; adapter: PrismaPg; prisma: PrismaClient } {
  if (!defaultPrisma || !defaultPool || !defaultAdapter) {
    const maxConnections = Math.max(5, Number(process.env.DATABASE_CONNECTION_LIMIT) || 20);
    const connectionTimeoutMillis = Math.max(
      5_000,
      (Number(process.env.DATABASE_POOL_TIMEOUT) || 30) * 1000,
    );

    const connectionString = buildPgConnectionString(env.DATABASE_URL);

    defaultPool = new Pool({
      connectionString,
      max: maxConnections,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis,
    });

    // Cegah unhandled error event dari idle PG client menjatuhkan proses Bun.
    defaultPool.on('error', (err) => {
      console.error('[pg.Pool] Unexpected error on idle PostgreSQL client:', err);
    });

    defaultAdapter = new PrismaPg(defaultPool);
    defaultPrisma = new PrismaClient({
      adapter: defaultAdapter,
      log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
  }

  return { pool: defaultPool, adapter: defaultAdapter, prisma: defaultPrisma };
}

/**
 * Menjalankan callback dalam scope Prisma Client per-request (dipakai Cloudflare Workers
 * agar socket TCP `pg.Pool` tidak pernah dibagikan lintas request).
 */
export function runWithPrisma<T>(getClient: () => PrismaClient, fn: () => Promise<T>): Promise<T> {
  return requestPrismaStorage.run({ getClient }, fn);
}

/** Tutup default singleton pool/client bila pernah diinisialisasi (untuk graceful shutdown Bun). */
export async function disconnectDefaultClient(): Promise<void> {
  if (defaultPrisma) {
    await defaultPrisma.$disconnect().catch(() => {});
  }
  if (defaultPool) {
    await defaultPool.end().catch(() => {});
  }
}

function getActivePrisma(): PrismaClient {
  const store = requestPrismaStorage.getStore();
  if (store) {
    return store.getClient();
  }
  return ensureDefaultClient().prisma;
}

const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getActivePrisma();
    const value = Reflect.get(client as object, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
  set(_target, prop, value) {
    const client = getActivePrisma();
    return Reflect.set(client as object, prop, value, client);
  },
  defineProperty(_target, prop, descriptor) {
    const client = getActivePrisma();
    return Reflect.defineProperty(client as object, prop, descriptor);
  },
  deleteProperty(_target, prop) {
    const client = getActivePrisma();
    return Reflect.deleteProperty(client as object, prop);
  },
  getOwnPropertyDescriptor(_target, prop) {
    const client = getActivePrisma();
    return Reflect.getOwnPropertyDescriptor(client as object, prop);
  },
  has(_target, prop) {
    const client = getActivePrisma();
    return Reflect.has(client as object, prop);
  },
  ownKeys() {
    const client = getActivePrisma();
    return Reflect.ownKeys(client as object);
  },
});

const pool = new Proxy({} as Pool, {
  get(_target, prop) {
    const activePool = ensureDefaultClient().pool;
    const value = Reflect.get(activePool as object, prop, activePool);
    return typeof value === 'function' ? value.bind(activePool) : value;
  },
  set(_target, prop, value) {
    const activePool = ensureDefaultClient().pool;
    return Reflect.set(activePool as object, prop, value, activePool);
  },
});

export { pool, prisma };
export default prisma;
