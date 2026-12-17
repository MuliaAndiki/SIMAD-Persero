import { PWA_ICON_PATHS, withAssetVersion } from '@/configs/pwa.config';
import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'SIMAD (Sistem Informasi Manajemen Magang & Absensi Digital)',
    short_name: 'SIMAD',
    description: 'Platform digital pengelolaan administrasi magang dan absensi PLN Persero.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    theme_color: '#0D2E4F',
    background_color: '#0D2E4F',
    categories: ['business', 'productivity'],
    icons: [
      {
        src: withAssetVersion(PWA_ICON_PATHS.png96),
        sizes: '96x96',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: withAssetVersion(PWA_ICON_PATHS.manifest192),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: withAssetVersion(PWA_ICON_PATHS.manifest512),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: withAssetVersion(PWA_ICON_PATHS.manifest192),
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: withAssetVersion(PWA_ICON_PATHS.manifest512),
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: withAssetVersion(PWA_ICON_PATHS.apple),
        sizes: '180x180',
        type: 'image/png',
        purpose: 'any',
      },
    ],
    shortcuts: [
      {
        name: 'Dashboard',
        short_name: 'Dashboard',
        description: 'Buka dashboard aplikasi',
        url: '/dashboard?utm_source=pwa-shortcut',
        icons: [
          {
            src: withAssetVersion(PWA_ICON_PATHS.png96),
            sizes: '96x96',
            type: 'image/png',
          },
        ],
      },
    ],
  };
}
