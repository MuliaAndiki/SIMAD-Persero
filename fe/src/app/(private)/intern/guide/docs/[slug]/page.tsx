import { DocsArticleView } from '@/components/docs/DocsArticleView';
import { DocsShell } from '@/components/docs/DocsShell';
import { DocsToc } from '@/components/docs/DocsToc';
import { getRoleDashboardRedirect, resolveDocsAccess } from '@/lib/docs/gate';
import { getDocArticle, getDocPrevNext, getGroupedDocs, getRelatedDocs } from '@/lib/docs/loader';
import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getDocArticle('intern', slug);
  if (!article) return { title: 'Panduan Tidak Ditemukan — SIMAD' };
  return {
    title: `${article.title} — Panduan Peserta SIMAD`,
    description: article.summary,
  };
}

export default async function InternDocsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const access = await resolveDocsAccess();
  if (!access.authenticated) {
    redirect('/login');
  }
  if (!access.canReadInternDocs) {
    redirect(getRoleDashboardRedirect(access.role));
  }

  const { slug } = await params;
  const article = getDocArticle('intern', slug);
  if (!article) notFound();

  const groups = getGroupedDocs('intern');
  const { prev, next } = getDocPrevNext('intern', article.slug);
  const related = getRelatedDocs('intern', article);

  return (
    <DocsShell
      audience="intern"
      groups={groups}
      embeddedInApp
      toc={<DocsToc headings={article.headings} variant="desktop" />}
    >
      <DocsArticleView article={article} prev={prev} next={next} related={related} />
    </DocsShell>
  );
}
