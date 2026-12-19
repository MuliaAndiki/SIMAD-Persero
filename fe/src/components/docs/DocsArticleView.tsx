import type { DocArticle, DocSummary } from '@/lib/docs/schema';
import { AUDIENCE_BASE_PATH, AUDIENCE_LABEL } from '@/lib/docs/schema';
import { Calendar, Clock } from 'lucide-react';
import { compileMDX } from 'next-mdx-remote/rsc';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';
import { ArticleNav } from './ArticleNav';
import { DocsBreadcrumb } from './DocsBreadcrumb';
import { DocsToc } from './DocsToc';
import { FeedbackWidget } from './FeedbackWidget';
import { mdxComponents } from './MdxComponents';
import { RelatedArticles } from './RelatedArticles';

interface DocsArticleViewProps {
  article: DocArticle;
  prev: DocSummary | null;
  next: DocSummary | null;
  related: DocSummary[];
}

function formatUpdatedDate(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export async function DocsArticleView({ article, prev, next, related }: DocsArticleViewProps) {
  const { content } = await compileMDX({
    source: article.content,
    options: {
      parseFrontmatter: false,
      blockJS: true,
      mdxOptions: {
        remarkPlugins: [remarkGfm],
        rehypePlugins: [rehypeSlug],
      },
    },
    components: mdxComponents,
  });

  const basePath = AUDIENCE_BASE_PATH[article.audience];

  return (
    <article className="min-w-0">
      <DocsBreadcrumb
        items={[
          { label: `Panduan ${AUDIENCE_LABEL[article.audience]}`, href: basePath },
          { label: article.category },
          { label: article.title },
        ]}
      />

      <header className="mb-6 border-b border-border pb-5">
        <span className="inline-flex items-center rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
          {article.category}
        </span>
        <h1 className="mt-2.5 text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-tight">
          {article.title}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-muted-foreground leading-relaxed">
          {article.summary}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="size-3.5" aria-hidden="true" />
            Diperbarui {formatUpdatedDate(article.updated)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="size-3.5" aria-hidden="true" />
            Estimasi baca {article.readingMinutes} menit
          </span>
        </div>
      </header>

      <DocsToc headings={article.headings} variant="mobile" />

      <div className="min-w-0">{content}</div>

      <FeedbackWidget articleSlug={article.slug} audience={article.audience} />

      <RelatedArticles items={related} />

      <ArticleNav prev={prev} next={next} />
    </article>
  );
}
