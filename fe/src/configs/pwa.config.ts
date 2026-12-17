export const PWA_SW_VERSION = 'v3';
export const PWA_ASSET_VERSION = '20261217-1';
export const PWA_SW_PATH = '/sw.js';
export const PWA_VERSION_ENDPOINT = '/api/app-version';
export const PWA_BRAND_LOGO_PATH = '/images/logo.png';

export const PWA_ICON_PATHS = {
  ico: '/favicon/favicon.ico',
  svg: '/favicon/favicon.svg',
  png96: '/favicon/favicon-96x96.png',
  png32: '/favicon/favicon-32x32.png',
  apple: '/favicon/apple-touch-icon.png',
  manifest192: '/favicon/web-app-manifest-192x192.png',
  manifest512: '/favicon/web-app-manifest-512x512.png',
} as const;

export const PWA_MONITORED_ASSET_FILES = [
  'favicon/favicon.ico',
  'favicon/favicon.svg',
  'favicon/favicon-96x96.png',
  'favicon/favicon-32x32.png',
  'favicon/apple-touch-icon.png',
  'favicon/web-app-manifest-192x192.png',
  'favicon/web-app-manifest-512x512.png',
  'images/logo.png',
] as const;

/**
 * Menyisipkan query `?v=<version>` pada path aset statis internal (favicon, manifest icons, logo)
 * agar browser, WebAPK, dan bookmark langsung memperbarui ikon ketika versi rilis berubah.
 */
export function withAssetVersion(assetPath: string, version?: string): string {
  const activeVersion = (version ?? getClientAssetVersion()).trim();
  if (!assetPath || !activeVersion || /^(https?:|data:|blob:)/i.test(assetPath)) {
    return assetPath;
  }

  const hashIndex = assetPath.indexOf('#');
  const hashPart = hashIndex >= 0 ? assetPath.slice(hashIndex) : '';
  const withoutHash = hashIndex >= 0 ? assetPath.slice(0, hashIndex) : assetPath;

  const queryIndex = withoutHash.indexOf('?');
  const pathname = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const params = new URLSearchParams(queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '');
  params.set('v', activeVersion);

  return `${pathname}?${params.toString()}${hashPart}`;
}

/** Versi build Next.js yang di-inline saat `next build` untuk deteksi selisih versi client/server. */
export function getClientBuildId(): string {
  return process.env.NEXT_PUBLIC_BUILD_ID?.trim() || 'dev';
}

/** Versi fingerprint ikon & logo publik yang disematkan ke metadata & API versi. */
export function getClientAssetVersion(): string {
  return process.env.NEXT_PUBLIC_ASSET_VERSION?.trim() || PWA_ASSET_VERSION;
}
