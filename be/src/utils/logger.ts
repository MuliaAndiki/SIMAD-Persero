import { env } from '@/config/env.config';
import { isCloudflareWorker } from '@/utils/runtime.util';
import pino, { type Logger } from 'pino';
import pinoPretty from 'pino-pretty';

let logger: Logger | null = null;

function createConsoleLogger(): Logger {
  const write = (level: 'debug' | 'info' | 'warn' | 'error', first: unknown, second?: unknown) => {
    const entry =
      typeof first === 'string'
        ? { level, time: new Date().toISOString(), msg: first }
        : {
            level,
            time: new Date().toISOString(),
            ...(first && typeof first === 'object'
              ? (first as Record<string, unknown>)
              : { data: first }),
            ...(typeof second === 'string' ? { msg: second } : {}),
          };
    const serialized = JSON.stringify(entry);
    if (level === 'error') console.error(serialized);
    else if (level === 'warn') console.warn(serialized);
    else console.log(serialized);
  };

  return {
    debug: (a: unknown, b?: unknown) => write('debug', a, b),
    info: (a: unknown, b?: unknown) => write('info', a, b),
    warn: (a: unknown, b?: unknown) => write('warn', a, b),
    error: (a: unknown, b?: unknown) => write('error', a, b),
    fatal: (a: unknown, b?: unknown) => write('error', a, b),
    trace: (a: unknown, b?: unknown) => write('debug', a, b),
    child: () => createConsoleLogger(),
  } as unknown as Logger;
}

/** Structured logger (pino untuk Bun/Node; console JSON ringan untuk Cloudflare Workers). */
export function getLogger(): Logger {
  if (logger) return logger;

  if (isCloudflareWorker()) {
    logger = createConsoleLogger();
    return logger;
  }

  const isProd = env.NODE_ENV === 'production';

  logger = pino(
    {
      level: env.LOG_LEVEL ?? 'info',
      base: undefined,
      timestamp: pino.stdTimeFunctions.isoTime,
    },
    isProd || typeof pinoPretty !== 'function'
      ? undefined
      : pinoPretty({
          translateTime: 'SYS:HH:MM:ss',
          ignore: 'pid,hostname',
          colorize: true,
          singleLine: true,
        }),
  );

  return logger;
}
