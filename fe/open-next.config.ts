import { defineCloudflareConfig } from '@opennextjs/cloudflare';

/**
 * Konfigurasi OpenNext untuk Cloudflare Workers (Free Plan — Staging FE).
 * Menggunakan default cache ringan tanpa binding R2/KV/Durable Object berbayar.
 */
export default defineCloudflareConfig({});
