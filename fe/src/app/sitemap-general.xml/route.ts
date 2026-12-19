import { listDocSummaries } from '@/lib/docs/loader';

function generateSitemap(locations: string[]) {
  const newSitemaps = locations
    .map(
      (location) => `
        <url>
            <loc>${location}</loc>
            <lastmod>${new Date().toISOString()}</lastmod>
            <changeFrequency>daily</changeFrequency>
            <priority>0.7</priority>
        </url>
    `,
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
    <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        ${newSitemaps}
    </urlset>`;
}

export async function GET() {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '');
  const candidateDocs = listDocSummaries('candidate').map((doc) => `${baseUrl}${doc.href}`);
  const locations = [baseUrl, `${baseUrl}/panduan`, `${baseUrl}/verify`, ...candidateDocs];
  const xmlResponse = generateSitemap(locations);

  return new Response(xmlResponse, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml',
      'Cache-control': 'public, s-maxage=86400, stale-while-revalidate',
    },
  });
}
