export interface AppVersionPayload {
  buildId: string;
  assetVersion: string;
  swVersion: string;
  checkedAt: string;
}

export interface VersionComparisonResult {
  hasBuildUpdate: boolean;
  hasAssetUpdate: boolean;
  hasUpdate: boolean;
}

const SIMAD_CACHE_PREFIXES = [
  'simad-',
  'html-cache',
  'api-cache',
  'static-cache',
  'image-cache',
  'font-cache',
];

/**
 * Membandingkan versi aplikasi berjalan dengan payload `/api/app-version`.
 * Mengabaikan perbedaan `buildId` dev-vs-stale `.next/BUILD_ID` saat `currentBuildId === 'dev'`
 * kecuali bila `baseline` awal dalam sesi yang sama benar-benar berubah.
 */
export function isNewerServerVersion(
  currentBuildId: string,
  currentAssetVersion: string,
  serverPayload: Partial<AppVersionPayload> | null | undefined,
  sessionBaseline?: Partial<AppVersionPayload> | null,
): VersionComparisonResult {
  if (!serverPayload) {
    return { hasBuildUpdate: false, hasAssetUpdate: false, hasUpdate: false };
  }

  const nextBuildId = serverPayload.buildId?.trim() || '';
  const nextAssetVersion = serverPayload.assetVersion?.trim() || '';

  const hasProdBuildMismatch = Boolean(
    nextBuildId &&
      currentBuildId &&
      currentBuildId !== 'dev' &&
      nextBuildId !== 'dev' &&
      nextBuildId !== currentBuildId,
  );

  const hasBaselineBuildMismatch = Boolean(
    sessionBaseline?.buildId && nextBuildId && sessionBaseline.buildId !== nextBuildId,
  );

  const hasAssetMismatch = Boolean(
    nextAssetVersion && currentAssetVersion && nextAssetVersion !== currentAssetVersion,
  );

  const hasBaselineAssetMismatch = Boolean(
    sessionBaseline?.assetVersion &&
      nextAssetVersion &&
      sessionBaseline.assetVersion !== nextAssetVersion,
  );

  const hasBuildUpdate = hasProdBuildMismatch || hasBaselineBuildMismatch;
  const hasAssetUpdate = hasAssetMismatch || hasBaselineAssetMismatch;

  return {
    hasBuildUpdate,
    hasAssetUpdate,
    hasUpdate: hasBuildUpdate || hasAssetUpdate,
  };
}

/**
 * Memperbarui tag `<link rel="icon">`, `<link rel="shortcut icon">`, dan
 * `<link rel="apple-touch-icon">` langsung di DOM agar browser tab segera
 * mengambil favicon terbaru tanpa menunggu invalidasi database favicon bawaan browser.
 */
export function refreshBrowserFaviconLinks(
  version: string,
  doc: Document | undefined = typeof document !== 'undefined' ? document : undefined,
): number {
  if (!doc || !version.trim()) return 0;

  const links = doc.querySelectorAll<HTMLLinkElement>(
    'link[rel*="icon"], link[rel="apple-touch-icon"]',
  );
  let updatedCount = 0;

  for (const link of Array.from(links)) {
    const rawHref = link.getAttribute('href');
    if (!rawHref || /^(data:|blob:)/i.test(rawHref)) continue;

    try {
      const origin = doc.location?.origin || 'http://localhost';
      const parsed = new URL(rawHref, origin);
      parsed.searchParams.set('v', version.trim());
      const nextHref =
        rawHref.startsWith('http://') || rawHref.startsWith('https://')
          ? parsed.toString()
          : `${parsed.pathname}${parsed.search}${parsed.hash}`;

      const cloned = link.cloneNode(true) as HTMLLinkElement;
      cloned.setAttribute('href', nextHref);
      if (link.parentNode) {
        link.parentNode.replaceChild(cloned, link);
      } else {
        link.setAttribute('href', nextHref);
      }
      updatedCount += 1;
    } catch {
      // Abaikan URL link yang tidak valid
    }
  }

  return updatedCount;
}

/**
 * Menghapus seluruh runtime cache SIMAD dari CacheStorage agar bundel HTML/JS/CSS
 * dan aset favicon/logo dimuat bersih dari server setelah pembaruan.
 */
export async function clearAllPwaCaches(
  storage: CacheStorage | undefined = typeof caches !== 'undefined' ? caches : undefined,
): Promise<number> {
  if (!storage) return 0;
  try {
    const keys = await storage.keys();
    const targetKeys = keys.filter((key) =>
      SIMAD_CACHE_PREFIXES.some((prefix) => key.startsWith(prefix)),
    );
    await Promise.all(targetKeys.map((key) => storage.delete(key)));
    return targetKeys.length;
  } catch {
    return 0;
  }
}

/** Menghapus query parameter `?pwaUpdate=1` dari address bar sebelum reload agar prompt tidak berulang. */
export function stripPwaUpdateQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('pwaUpdate')) {
      url.searchParams.delete('pwaUpdate');
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    // abaikan
  }
}
