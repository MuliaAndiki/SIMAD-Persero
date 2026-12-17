import {
  computePublicAssetsVersion,
  readRuntimeBuildId,
  readServiceWorkerVersion,
} from '@/utils/pwa-assets.server';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

let cachedAssetVersion: string | null = null;

/**
 * Mengembalikan metadata versi rilis & fingerprint favicon/logo terkini
 * tanpa cache browser agar PWA dapat mendeteksi pembaruan seketika.
 */
export async function GET() {
  const buildId = readRuntimeBuildId();
  const swVersion = readServiceWorkerVersion();

  if (process.env.NODE_ENV === 'production') {
    if (!cachedAssetVersion) {
      cachedAssetVersion = computePublicAssetsVersion();
    }
  } else {
    cachedAssetVersion = computePublicAssetsVersion();
  }

  return NextResponse.json(
    {
      buildId,
      assetVersion: cachedAssetVersion,
      swVersion,
      checkedAt: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    },
  );
}
