import { opentelemetry } from '@elysia/opentelemetry';
import cors from '@elysiajs/cors';
import Elysia from 'elysia';
import { helmet } from 'elysia-helmet';
import { env } from './config/env.config';
import healthController from './controllers/HealthController';
import apiRoutes from './routes/apiRoutes';
import { resolveCorsOrigins } from './utils/cors';
import { Lifecycle } from './utils/lifecycle';

class App {
  public app: Elysia;

  constructor() {
    this.app = new Elysia();
    this.middlewares();
    this.routes();
  }

  private routes(): void {
    this.app.get('/', () => 'Hello Elysia! Bun js');
    this.app.get('/health', async (c: any) => healthController.check(c));
    this.app.get('/ping', async (c: any) => healthController.check(c));
  }

  private middlewares() {
    this.app.use(helmet());
    this.app.use(
      cors({
        origin: resolveCorsOrigins(),
        exposeHeaders: ['Content-Disposition', 'Content-Length'],
      }),
    );
    // Aktifkan OpenTelemetry hanya bila OTEL_ENABLED=true untuk menghindari
    // overhead pembuatan span & export saat collector tidak tersedia (L1).
    if (env.OTEL_ENABLED === 'true') {
      this.app.use(opentelemetry({ serviceName: 'simad-be' }));
    }
    const lifecycle = new Lifecycle(this.app);
    lifecycle.setup();
    this.app.use(apiRoutes);
  }
}

export default new App().app;
