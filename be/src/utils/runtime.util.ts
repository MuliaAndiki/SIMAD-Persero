/**
 * Mendeteksi apakah kode sedang berjalan di runtime Cloudflare Workers (`workerd`)
 * dibandingkan runtime server penuh (Bun / Node.js).
 */
export function isCloudflareWorker(): boolean {
  if (typeof (globalThis as Record<string, unknown>).WebSocketPair !== 'undefined') {
    return true;
  }
  if (typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers') {
    return true;
  }
  return false;
}
