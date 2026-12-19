import { z } from 'zod';

export const DocAudienceSchema = z.enum(['candidate', 'intern']);
export type DocAudience = z.infer<typeof DocAudienceSchema>;

export const DocFrontmatterSchema = z.object({
  title: z.string().min(2).max(160),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug wajib menggunakan format kebab-case huruf kecil'),
  audience: DocAudienceSchema,
  category: z.string().min(2).max(60),
  order: z.number().int().min(1),
  summary: z.string().min(10).max(300),
  updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal updated wajib YYYY-MM-DD'),
  related: z.array(z.string()).default([]),
  verifiedAgainst: z.array(z.string().min(1)).min(1),
});

export type DocFrontmatter = z.infer<typeof DocFrontmatterSchema>;

export interface DocHeading {
  level: 2 | 3;
  text: string;
  id: string;
}

export interface DocSummary extends DocFrontmatter {
  href: string;
  readingMinutes: number;
}

export interface DocArticle extends DocSummary {
  content: string;
  plainText: string;
  headings: DocHeading[];
}

export interface DocCategoryGroup {
  category: string;
  items: DocSummary[];
}

export interface DocSearchResult {
  slug: string;
  title: string;
  summary: string;
  category: string;
  audience: DocAudience;
  href: string;
  score: number;
}

export interface DocsAccessState {
  authenticated: boolean;
  role: string | null;
  isArchived: boolean;
  hasInternship: boolean;
  canReadInternDocs: boolean;
  canReadMentorManual: boolean;
  canReadHrManual: boolean;
  canReadReceptionistManual: boolean;
  allowedAudiences: DocAudience[];
}

export const AUDIENCE_DIR_MAP: Record<DocAudience, string> = {
  candidate: 'calon-peserta',
  intern: 'peserta',
};

export const AUDIENCE_BASE_PATH: Record<DocAudience, string> = {
  candidate: '/panduan',
  intern: '/intern/guide/docs',
};

export const AUDIENCE_LABEL: Record<DocAudience, string> = {
  candidate: 'Calon Peserta',
  intern: 'Peserta Magang',
};
