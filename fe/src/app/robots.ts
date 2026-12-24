import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const isStaging =
    process.env.NEXT_PUBLIC_APP_ENV === 'staging' ||
    (process.env.NEXT_PUBLIC_APP_URL ?? '').includes('staging.');

  if (isStaging) {
    return {
      rules: {
        userAgent: '*',
        disallow: '/',
      },
    };
  }

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: '/private/',
    },
    sitemap: [
      `${process.env.NEXT_PUBLIC_APP_URL}/sitemap.xml`,
      `${process.env.NEXT_PUBLIC_APP_URL}/sitemap-general.xml`,
    ],
  };
}
