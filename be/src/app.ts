import { opentelemetry } from '@elysia/opentelemetry';
import cors from '@elysiajs/cors';
import Elysia, { type ElysiaConfig } from 'elysia';
import { helmet } from 'elysia-helmet';
import { env } from './config/env.config';
import healthController from './controllers/HealthController';
import apiRoutes from './routes/apiRoutes';
import iotGatewayRoutes from './routes/iotGatewayRoutes';
import { resolveCorsOrigins } from './utils/cors';
import { Lifecycle } from './utils/lifecycle';
import { isCloudflareWorker } from './utils/runtime.util';

export interface CreateAppOptions {
  adapter?: ElysiaConfig<''>['adapter'];
  enableOtel?: boolean;
}

export function createApp(options: CreateAppOptions = {}): Elysia {
  const app = new Elysia(options.adapter ? { adapter: options.adapter } : undefined);

  app.use(helmet());
  app.use(
    cors({
      origin: (request: Request) => {
        const origin = request.headers.get('origin');
        if (!origin) return true;
        return resolveCorsOrigins().includes(origin);
      },
      exposeHeaders: ['Content-Disposition', 'Content-Length'],
    }),
  );

  // Aktifkan OpenTelemetry hanya bila OTEL_ENABLED=true di server penuh (tidak aktif di Cloudflare Workers).
  const shouldEnableOtel =
    options.enableOtel !== false && !isCloudflareWorker() && env.OTEL_ENABLED === 'true';
  if (shouldEnableOtel) {
    app.use(opentelemetry({ serviceName: 'simad-be' }));
  }

  const lifecycle = new Lifecycle(app);
  lifecycle.setup();
  app.use(iotGatewayRoutes);
  app.use(apiRoutes);

  app.get('/', () => 'Hello Elysia! Bun js');
  app.get('/health', async (c: any) => healthController.check(c));
  app.get('/ping', async (c: any) => healthController.check(c));

  return app;
}

// Default singleton app untuk runtime server Bun/Docker (`src/serve.ts`) & unit test.
// Di Cloudflare Workers (`src/worker.ts`), `createApp({ adapter: CloudflareAdapter })` dipanggil secara eksplisit.
const defaultApp = isCloudflareWorker() ? (null as unknown as Elysia) : createApp();

export default defaultApp;
