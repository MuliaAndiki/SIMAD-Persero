import path from 'node:path';
import { env } from '@/configs/env.config';
import { computePublicAssetsVersion } from '@/utils/pwa-assets.server';
import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

const createNextConfig = async (phase: string): Promise<NextConfig> => {
  const isCloudflareBuild = process.env.CLOUDFLARE_BUILD === 'true';

  // Hanya aktifkan bindings Cloudflare lokal jika diminta eksplisit dan bukan di Vercel
  if (process.env.OPENNEXT_CF_DEV === 'true' && !process.env.VERCEL) {
    const { initOpenNextCloudflareForDev } = await import('@opennextjs/cloudflare');
    await initOpenNextCloudflareForDev();
  }

  const isProdBuild = phase === PHASE_PRODUCTION_BUILD;
  const resolvedBuildId = isProdBuild
    ? process.env.NEXT_PUBLIC_BUILD_ID?.trim() ||
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ||
      process.env.GITHUB_SHA?.slice(0, 12) ||
      process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 12) ||
      process.env.SOURCE_COMMIT?.slice(0, 12) ||
      `simad-${Date.now()}`
    : 'dev';
  const resolvedAssetVersion = computePublicAssetsVersion();

  const monorepoRoot = path.resolve(
    typeof __dirname !== 'undefined' ? __dirname : process.cwd(),
    '..',
  );

  return {
    transpilePackages: ['@simad/shared', 'next-mdx-remote'],
    ...(isCloudflareBuild
      ? {
          output: 'standalone' as const,
          outputFileTracingRoot: monorepoRoot,
        }
      : {}),
    env: {
      NEXT_PUBLIC_BUILD_ID: resolvedBuildId,
      NEXT_PUBLIC_ASSET_VERSION: resolvedAssetVersion,
    },
    generateBuildId: async () => resolvedBuildId,
    compiler: {
      styledComponents: true,
    },
    images: {
      // Unoptimized untuk development atau Cloudflare Workers Free Plan; Vercel production tetap optimized
      unoptimized:
        process.env.NODE_ENV === 'development' ||
        isCloudflareBuild ||
        process.env.NEXT_PUBLIC_IMAGE_UNOPTIMIZED === 'true',
      remotePatterns: [
        {
          protocol: 'https',
          hostname: '**',
        },
        {
          protocol: 'https',
          hostname: '*.r2.dev',
        },
        {
          protocol: 'https',
          hostname: '*.cloudflarestorage.com',
        },
      ],
      // Tambahkan domain R2 ke allowed domains
      domains: [
        'pub-2f811af54c344a96ad45cb28d7493156.r2.dev',
        ...(process.env.NEXT_PUBLIC_R2_URL
          ? [new URL(process.env.NEXT_PUBLIC_R2_URL).hostname]
          : []),
      ],
    },
    redirects: async () => {
      return [
        {
          source: '/',
          destination: env.NEXT_PUBLIC_BASEPATH || '/home',
          permanent: true,
        },
        {
          source: '/auth/:path*',
          destination: '/:path*',
          permanent: true,
        },
      ];
    },
    // Tambahkan configuration untuk headers keamanan & revalidasi PWA / aset branding
    async headers() {
      return [
        {
          source: '/:path*',
          headers: [
            {
              key: 'X-DNS-Prefetch-Control',
              value: 'on',
            },
            {
              key: 'X-Content-Type-Options',
              value: 'nosniff',
            },
            {
              key: 'X-Frame-Options',
              value: 'SAMEORIGIN',
            },
            {
              key: 'Referrer-Policy',
              value: 'strict-origin-when-cross-origin',
            },
          ],
        },
        {
          source: '/sw.js',
          headers: [
            {
              key: 'Content-Type',
              value: 'application/javascript; charset=utf-8',
            },
            {
              key: 'Cache-Control',
              value: 'no-cache, no-store, must-revalidate',
            },
            {
              key: 'Content-Security-Policy',
              value: "default-src 'self'; script-src 'self'",
            },
          ],
        },
        {
          source: '/manifest.webmanifest',
          headers: [
            {
              key: 'Content-Type',
              value: 'application/manifest+json; charset=utf-8',
            },
            {
              key: 'Cache-Control',
              value: 'no-cache, max-age=0, must-revalidate',
            },
          ],
        },
        {
          source: '/favicon/:path*',
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=0, must-revalidate',
            },
          ],
        },
        {
          source: '/images/logo.png',
          headers: [
            {
              key: 'Cache-Control',
              value: 'public, max-age=0, must-revalidate',
            },
          ],
        },
      ];
    },
  };
};

export default createNextConfig;
