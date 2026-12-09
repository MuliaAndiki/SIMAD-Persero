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
function buildPgConnectionString(rawUrl: string): string {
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

const maxConnections = Math.max(
  5,
  Number(process.env.DATABASE_CONNECTION_LIMIT) || 20,
);
const connectionTimeoutMillis = Math.max(
  5_000,
  (Number(process.env.DATABASE_POOL_TIMEOUT) || 30) * 1000,
);

const connectionString = buildPgConnectionString(env.DATABASE_URL);

const pool = new Pool({
  connectionString,
  max: maxConnections,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis,
});

// Cegah unhandled error event dari idle PG client menjatuhkan proses Bun.
pool.on('error', (err) => {
  console.error('[pg.Pool] Unexpected error on idle PostgreSQL client:', err);
});

const adapter = new PrismaPg(pool);

const prisma = new PrismaClient({
  adapter,
  log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
});

export { pool, adapter, prisma };
export default prisma;
