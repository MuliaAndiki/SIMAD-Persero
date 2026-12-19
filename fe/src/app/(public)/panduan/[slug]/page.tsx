import { DocsArticleView } from '@/components/docs/DocsArticleView';
import { DocsShell } from '@/components/docs/DocsShell';
import { DocsToc } from '@/components/docs/DocsToc';
import { resolveDocsAccess } from '@/lib/docs/gate';
import { getDocArticle, getDocPrevNext, getGroupedDocs, getRelatedDocs } from '@/lib/docs/loader';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getDocArticle('candidate', slug);
  if (!article) return { title: 'Artikel Tidak Ditemukan — SIMAD' };
  return {
    title: `${article.title} — Panduan SIMAD`,
    description: article.summary,
  };
}

export default async function PanduanArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getDocArticle('candidate', slug);
  if (!article) notFound();

  const groups = getGroupedDocs('candidate');
  const { prev, next } = getDocPrevNext('candidate', article.slug);
  const related = getRelatedDocs('candidate', article);
  const access = await resolveDocsAccess();

  return (
    <DocsShell
      audience="candidate"
      groups={groups}
      showInternSwitch={access.canReadInternDocs}
      toc={<DocsToc headings={article.headings} variant="desktop" />}
    >
      <DocsArticleView article={article} prev={prev} next={next} related={related} />
    </DocsShell>
  );
}
