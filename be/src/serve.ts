import type { Server } from 'bun';
import app from './app';
import { connectWithRetry, disconnectDatabase } from './config/databases';
import { env } from './config/env.config';
import { archiveAlumniCronPlugin, stopArchiveAlumniCron } from './cron/archive.cron';
import {
  certificateRetentionCronPlugin,
  stopCertificateRetentionCron,
} from './cron/certificate.cron';
import { logRetentionCronPlugin, stopLogRetentionCron } from './cron/log-retention.cron';
import { getLogger } from './utils/logger';

const SHUTDOWN_TIMEOUT_MS = 10_000;

let isShuttingDown = false;

async function start(): Promise<void> {
  try {
    await connectWithRetry();

    app.use(certificateRetentionCronPlugin);
    app.use(archiveAlumniCronPlugin);
    app.use(logRetentionCronPlugin);
    app.listen(env.PORT, () => {
      getLogger().info(`Server is running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
    });
  } catch (error) {
    getLogger().error({ err: error }, 'Failed to start server');
    await disconnectDatabase().catch(() => {});
    process.exit(1);
  }
}

async function waitForInFlightRequests(
  server: Server<unknown> | null,
  timeoutMs = SHUTDOWN_TIMEOUT_MS,
): Promise<void> {
  if (!server) return;

  const deadline = Date.now() + timeoutMs;
  while (server.pendingRequests > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  if (server.pendingRequests > 0) {
    getLogger().warn(
      `Timeout reached with ${server.pendingRequests} in-flight request(s) still pending.`,
    );
  }
}

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) return;
  isShuttingDown = true;

  getLogger().info(`Shutting down (${signal})...`);

  const server = app.server;

  try {
    // 0. Stop scheduled background cron jobs before draining HTTP requests.
    stopCertificateRetentionCron(app);
    stopArchiveAlumniCron(app);
    stopLogRetentionCron(app);

    // 1. Stop accepting new connections; let in-flight requests finish first.
    await app.stop(false);
    await waitForInFlightRequests(server);

    // 2. Disconnect the database only after all queries have completed.
    await disconnectDatabase();
    getLogger().info('Database disconnected.');
  } catch (error) {
    getLogger().error({ err: error }, 'Error during shutdown');
  }

  process.exit(exitCode);
}

process.once('SIGINT', () => {
  void shutdown('SIGINT');
});

process.once('SIGTERM', () => {
  void shutdown('SIGTERM');
});

process.once('beforeExit', () => {
  void disconnectDatabase();
});

process.on('uncaughtException', (error) => {
  getLogger().error({ err: error }, 'Uncaught exception');
  void shutdown('uncaughtException', 1);
});

process.on('unhandledRejection', (reason) => {
  getLogger().error({ err: reason }, 'Unhandled rejection');
  void shutdown('unhandledRejection', 1);
});

void start();
