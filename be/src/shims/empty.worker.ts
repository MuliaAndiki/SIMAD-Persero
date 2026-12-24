// Shim kosong khusus Cloudflare Workers untuk modul opsional Node-only (pino-pretty, @elysia/opentelemetry).
export const opentelemetry = () => (app: unknown) => app;

export default function emptyWorkerShim() {
  return undefined;
}
