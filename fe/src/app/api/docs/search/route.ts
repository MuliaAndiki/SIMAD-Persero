import { buildRefreshedSessionCookieConfig, resolveDocsAccessWithRefresh } from '@/lib/docs/gate';
import type { DocAudience } from '@/lib/docs/schema';
import { searchDocs } from '@/lib/docs/search';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') ?? '';
  const requestedAudience = searchParams.get('audience') as DocAudience | null;

  const access = await resolveDocsAccessWithRefresh();
  let audiences: DocAudience[] = access.allowedAudiences;

  if (requestedAudience === 'candidate') {
    audiences = ['candidate'];
  } else if (requestedAudience === 'intern') {
    audiences = access.canReadInternDocs ? ['intern', 'candidate'] : ['candidate'];
  }

  try {
    const results = searchDocs(query, audiences, 12);
    const response = NextResponse.json({ results, allowedAudiences: access.allowedAudiences });
    if (access.refreshedSession) {
      response.cookies.set(buildRefreshedSessionCookieConfig(access.refreshedSession));
    }
    return response;
  } catch {
    return NextResponse.json(
      { results: [], error: 'Indeks pencarian gagal dimuat.' },
      { status: 500 },
    );
  }
}
