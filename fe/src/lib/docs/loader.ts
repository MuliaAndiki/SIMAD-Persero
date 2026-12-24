import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import generatedDocsJson from './generated-docs.json';
import {
  AUDIENCE_BASE_PATH,
  AUDIENCE_DIR_MAP,
  type DocArticle,
  type DocAudience,
  type DocCategoryGroup,
  DocFrontmatterSchema,
  type DocHeading,
  type DocSummary,
} from './schema';

const CONTENT_ROOT = path.join(process.cwd(), 'content', 'guide');
const GENERATED_DOCS = generatedDocsJson as unknown as Record<DocAudience, DocArticle[]>;

const cache = new Map<DocAudience, DocArticle[]>();

/**
 * Menghasilkan ID heading yang selaras dengan `rehype-slug` (`github-slugger`)
 * agar tautan Daftar Isi (TOC) selalu cocok dengan elemen `<h2>`/`<h3>`.
 */
export function createHeadingSlugger() {
  const seen = new Map<string, number>();

  return (rawText: string): string => {
    const base =
      rawText
        .toLowerCase()
        .trim()
        .replace(/<[^>]*>/g, '')
        .replace(/[`*_~]/g, '')
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'bagian';

    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

function stripMdxForSearch(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<Step\s+title=["']([^"']+)["'][^>]*>/gi, ' $1 ')
    .replace(/<Callout[^>]*title=["']([^"']+)["'][^>]*>/gi, ' $1 ')
    .replace(/<Screenshot[^>]*caption=["']([^"']+)["'][^>]*\/>/gi, ' $1 ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#>*_`[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHeadings(markdown: string): DocHeading[] {
  const headings: DocHeading[] = [];
  const slugify = createHeadingSlugger();
  let inFence = false;

  for (const line of markdown.split('\n')) {
    if (line.trim().startsWith('```')) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (!match) continue;

    const level = match[1].length as 2 | 3;
    const text = match[2].replace(/[`*_~]/g, '').trim();
    if (!text) continue;

    headings.push({ level, text, id: slugify(text) });
  }

  return headings;
}

function estimateReadingMinutes(plainText: string): number {
  const words = plainText ? plainText.split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 180));
}

export function loadArticlesFromDisk(audience: DocAudience): DocArticle[] {
  const dir = path.join(CONTENT_ROOT, AUDIENCE_DIR_MAP[audience]);
  let files: string[];
  try {
    if (!fs.existsSync(dir)) return [];

    files = fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.mdx'))
      .sort();
  } catch {
    // Runtime serverless tanpa filesystem disk (mis. Cloudflare Workers V8 isolate)
    return [];
  }

  const seenSlugs = new Set<string>();
  const articles: DocArticle[] = [];

  for (const fileName of files) {
    const filePath = path.join(dir, fileName);
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = matter(raw);
    const frontmatter = DocFrontmatterSchema.parse(parsed.data);

    if (frontmatter.audience !== audience) {
      throw new Error(
        `Audiens frontmatter "${frontmatter.audience}" pada ${fileName} tidak sesuai folder "${audience}".`,
      );
    }
    if (seenSlugs.has(frontmatter.slug)) {
      throw new Error(`Slug duplikat "${frontmatter.slug}" ditemukan pada audiens "${audience}".`);
    }
    seenSlugs.add(frontmatter.slug);

    const content = parsed.content.trim();
    const plainText = stripMdxForSearch(content);
    const headings = extractHeadings(content);

    articles.push({
      ...frontmatter,
      href: `${AUDIENCE_BASE_PATH[audience]}/${frontmatter.slug}`,
      readingMinutes: estimateReadingMinutes(plainText),
      content,
      plainText,
      headings,
    });
  }

  articles.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'id'));
  return articles;
}

function loadArticles(audience: DocAudience): DocArticle[] {
  const fromDisk = loadArticlesFromDisk(audience);
  if (fromDisk.length > 0) return fromDisk;
  return GENERATED_DOCS[audience] ?? [];
}

export function listDocArticles(audience: DocAudience): DocArticle[] {
  if (process.env.NODE_ENV === 'production') {
    const hit = cache.get(audience);
    if (hit) return hit;
    const loaded = loadArticles(audience);
    cache.set(audience, loaded);
    return loaded;
  }
  return loadArticles(audience);
}

export function toDocSummary(article: DocArticle): DocSummary {
  const { content: _content, plainText: _plainText, headings: _headings, ...summary } = article;
  return summary;
}

export function listDocSummaries(audience: DocAudience): DocSummary[] {
  return listDocArticles(audience).map(toDocSummary);
}

export function getGroupedDocs(audience: DocAudience): DocCategoryGroup[] {
  const groups = new Map<string, DocSummary[]>();
  for (const summary of listDocSummaries(audience)) {
    const list = groups.get(summary.category) ?? [];
    list.push(summary);
    groups.set(summary.category, list);
  }
  return Array.from(groups.entries()).map(([category, items]) => ({ category, items }));
}

export function getDocArticle(audience: DocAudience, slug: string): DocArticle | null {
  const cleanSlug = slug.trim().toLowerCase();
  return listDocArticles(audience).find((item) => item.slug === cleanSlug) ?? null;
}

export function getDocPrevNext(
  audience: DocAudience,
  slug: string,
): { prev: DocSummary | null; next: DocSummary | null } {
  const summaries = listDocSummaries(audience);
  const idx = summaries.findIndex((item) => item.slug === slug);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? summaries[idx - 1] : null,
    next: idx < summaries.length - 1 ? summaries[idx + 1] : null,
  };
}

export function getRelatedDocs(audience: DocAudience, article: DocArticle): DocSummary[] {
  const summaries = listDocSummaries(audience);
  const bySlug = new Map(summaries.map((item) => [item.slug, item]));
  const result: DocSummary[] = [];

  for (const relSlug of article.related) {
    const found = bySlug.get(relSlug);
    if (found && found.slug !== article.slug) {
      result.push(found);
    }
  }

  return result;
}
