import { PWA_ICON_PATHS, withAssetVersion } from '@/configs/pwa.config';
import type { Metadata } from 'next';

export const siteConfig = {
  name: 'SIMAD (Sistem Informasi Manajemen Magang & Absensi Digital)',
  description: 'Platform digital pengelolaan administrasi magang dan absensi PLN Persero.',
  url: 'https://your-domain.com',
  locale: 'id-ID',
  keywords: ['simad', 'magang', 'absensi', 'next.js', 'pln', 'persero'],
};

export const metadata: Metadata = {
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: siteConfig.keywords,
  icons: {
    icon: [
      { url: withAssetVersion(PWA_ICON_PATHS.ico), sizes: 'any' },
      { url: withAssetVersion(PWA_ICON_PATHS.svg), type: 'image/svg+xml' },
      { url: withAssetVersion(PWA_ICON_PATHS.png96), sizes: '96x96', type: 'image/png' },
      { url: withAssetVersion(PWA_ICON_PATHS.png32), sizes: '32x32', type: 'image/png' },
    ],
    shortcut: withAssetVersion(PWA_ICON_PATHS.ico),
    apple: [{ url: withAssetVersion(PWA_ICON_PATHS.apple), sizes: '180x180', type: 'image/png' }],
  },
  manifest: '/manifest.webmanifest',
  metadataBase: new URL(siteConfig.url),
  openGraph: {
    type: 'website',
    locale: siteConfig.locale,
    alternateLocale: 'en_US',
    url: siteConfig.url,
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.name,
    images: [
      {
        url: withAssetVersion(PWA_ICON_PATHS.manifest512),
        width: 512,
        height: 512,
        alt: siteConfig.name,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: siteConfig.name,
    description: siteConfig.description,
    images: [withAssetVersion(PWA_ICON_PATHS.manifest512)],
  },
  other: {
    'google-site-verification': 'your-verification-code',
    'msvalidate.01': 'your-verification-code',
    'msapplication-TileColor': '#0D2E4F',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
    },
  },
  appleWebApp: {
    title: 'SIMAD',
    statusBarStyle: 'black-translucent',
    capable: true,
  },
};
