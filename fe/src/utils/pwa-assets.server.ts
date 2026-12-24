import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PWA_ASSET_VERSION, PWA_MONITORED_ASSET_FILES } from '@/configs/pwa.config';

function resolveFrontendRoot(): string {
  const cwd = process.cwd();
  if (fs.existsSync(path.join(cwd, 'public'))) {
    return cwd;
  }
  const nested = path.join(cwd, 'fe');
  if (fs.existsSync(path.join(nested, 'public'))) {
    return nested;
  }
  return cwd;
}

/**
 * Menghitung digest singkat SHA-256 seluruh berkas favicon & logo di `public/`.
 * Setiap penggantian file favicon/logo otomatis menghasilkan `assetVersion` baru.
 */
export function computePublicAssetsVersion(): string {
  try {
    const feRoot = resolveFrontendRoot();
    const publicDir = path.join(feRoot, 'public');
    const hash = crypto.createHash('sha256');
    hash.update(PWA_ASSET_VERSION);

    let hashedCount = 0;
    for (const relPath of PWA_MONITORED_ASSET_FILES) {
      const fullPath = path.join(publicDir, relPath);
      if (!fs.existsSync(fullPath)) continue;
      hash.update(relPath);
      hash.update(fs.readFileSync(fullPath));
      hashedCount += 1;
    }

    if (hashedCount === 0) {
      return process.env.NEXT_PUBLIC_ASSET_VERSION?.trim() || PWA_ASSET_VERSION;
    }
    return `${PWA_ASSET_VERSION}-${hash.digest('hex').slice(0, 8)}`;
  } catch {
    return process.env.NEXT_PUBLIC_ASSET_VERSION?.trim() || PWA_ASSET_VERSION;
  }
}

/** Membaca `.next/BUILD_ID` hasil `next build` untuk mendeteksi deploy frontend baru secara real-time. */
export function readRuntimeBuildId(): string {
  try {
    const feRoot = resolveFrontendRoot();
    const buildIdPath = path.join(feRoot, '.next', 'BUILD_ID');
    if (fs.existsSync(buildIdPath)) {
      const content = fs.readFileSync(buildIdPath, 'utf8').trim();
      if (content) return content;
    }
  } catch {
    // fallback ke env
  }
  return process.env.NEXT_PUBLIC_BUILD_ID?.trim() || 'dev';
}

/** Membaca versi cache dari header `public/sw.js` untuk verifikasi sinkronisasi. */
export function readServiceWorkerVersion(): string {
  try {
    const feRoot = resolveFrontendRoot();
    const swPath = path.join(feRoot, 'public', 'sw.js');
    if (fs.existsSync(swPath)) {
      const content = fs.readFileSync(swPath, 'utf8');
      const match = content.match(/CACHE_VERSION\s*=\s*["']([^"']+)["']/);
      if (match?.[1]) return match[1];
    }
  } catch {
    // fallback
  }
  return 'v3';
}
