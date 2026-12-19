import MiniSearch from 'minisearch';
import { listDocArticles } from './loader';
import type { DocAudience, DocSearchResult } from './schema';

interface IndexedDoc {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  audience: DocAudience;
  href: string;
  plainText: string;
}

const indexCache = new Map<DocAudience, MiniSearch<IndexedDoc>>();

function buildIndex(audience: DocAudience): MiniSearch<IndexedDoc> {
  const miniSearch = new MiniSearch<IndexedDoc>({
    fields: ['title', 'summary', 'category', 'plainText'],
    storeFields: ['slug', 'title', 'summary', 'category', 'audience', 'href'],
    searchOptions: {
      boost: { title: 4, summary: 2, category: 1.5, plainText: 1 },
      prefix: true,
      fuzzy: 0.2,
    },
  });

  const docs: IndexedDoc[] = listDocArticles(audience).map((article) => ({
    id: `${audience}:${article.slug}`,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    category: article.category,
    audience: article.audience,
    href: article.href,
    plainText: article.plainText,
  }));

  miniSearch.addAll(docs);
  return miniSearch;
}

function getIndex(audience: DocAudience): MiniSearch<IndexedDoc> {
  if (process.env.NODE_ENV === 'production') {
    const cached = indexCache.get(audience);
    if (cached) return cached;
    const built = buildIndex(audience);
    indexCache.set(audience, built);
    return built;
  }
  return buildIndex(audience);
}

export function searchDocs(
  rawQuery: string,
  audiences: DocAudience[],
  limit = 12,
): DocSearchResult[] {
  const query = rawQuery.trim();
  if (!query) {
    return audiences
      .flatMap((audience) =>
        listDocArticles(audience).map((article) => ({
          slug: article.slug,
          title: article.title,
          summary: article.summary,
          category: article.category,
          audience: article.audience,
          href: article.href,
          score: 0,
        })),
      )
      .slice(0, limit);
  }

  const results: DocSearchResult[] = [];
  for (const audience of audiences) {
    const index = getIndex(audience);
    const hits = index.search(query, {
      prefix: true,
      fuzzy: 0.2,
      boost: { title: 4, summary: 2, category: 1.5, plainText: 1 },
    });

    for (const hit of hits) {
      results.push({
        slug: String(hit.slug),
        title: String(hit.title),
        summary: String(hit.summary),
        category: String(hit.category),
        audience: hit.audience as DocAudience,
        href: String(hit.href),
        score: hit.score,
      });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return results.slice(0, limit);
}
