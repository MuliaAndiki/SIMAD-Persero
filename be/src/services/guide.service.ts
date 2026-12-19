import { createHash } from 'node:crypto';
import { BadRequestError, NotFoundError } from '@/http/error';
import type {
  CreateGuideBody,
  GuideQuery,
  SubmitGuideFeedbackBody,
  UpdateGuideBody,
} from '@/types/guide.types';
import prisma from '../../prisma/client';

const FEEDBACK_DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;

class GuideService {
  private generateSlug(text: string): string {
    return text
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /**
   * Mengambil daftar panduan & video tutorial (publik/authenticated).
   */
  public async list(query: GuideQuery, isHrAdmin = false) {
    const where: any = {};

    if (!isHrAdmin) {
      where.isPublished = true;
    } else if (query.isPublished !== undefined) {
      where.isPublished = String(query.isPublished) === 'true';
    }

    if (query.category) {
      where.category = query.category.toUpperCase();
    }

    if (query.keyword) {
      const kw = query.keyword.trim();
      where.OR = [
        { title: { contains: kw, mode: 'insensitive' } },
        { description: { contains: kw, mode: 'insensitive' } },
        { content: { contains: kw, mode: 'insensitive' } },
      ];
    }

    const items = await prisma.guideContent.findMany({
      where,
      orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
    });

    return items;
  }

  /**
   * Mengambil detail panduan berdasarkan slug atau ID.
   */
  public async getBySlug(slugOrId: string, isHrAdmin = false) {
    // ponytail: pg rejects non-uuid in uuid column (P2007) — only match id when uuid-like
    const or: Array<Record<string, string>> = [{ slug: slugOrId }];
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId)) {
      or.push({ id: slugOrId });
    }
    const guide = await prisma.guideContent.findFirst({ where: { OR: or } });

    if (!guide) {
      throw new NotFoundError('Konten panduan tidak ditemukan');
    }

    if (!guide.isPublished && !isHrAdmin) {
      throw new NotFoundError('Konten panduan belum dipublikasikan');
    }

    return guide;
  }

  /**
   * Menambahkan konten panduan baru (HR Admin).
   */
  public async create(body: CreateGuideBody) {
    let slug = body.slug?.trim() || this.generateSlug(body.title);

    // Pastikan slug unik
    const existing = await prisma.guideContent.findUnique({ where: { slug } });
    if (existing) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const created = await prisma.guideContent.create({
      data: {
        title: body.title.trim(),
        slug,
        description: body.description?.trim() || null,
        videoUrl: body.videoUrl?.trim() || null,
        content: body.content,
        category: body.category.toUpperCase(),
        displayOrder: body.displayOrder !== undefined ? Number(body.displayOrder) : 0,
        isPublished: body.isPublished ?? true,
      },
    });

    return created;
  }

  /**
   * Memperbarui konten panduan (HR Admin).
   */
  public async update(id: string, body: UpdateGuideBody) {
    const existing = await prisma.guideContent.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Konten panduan tidak ditemukan');
    }

    const updateData: any = {};
    if (body.title) updateData.title = body.title.trim();
    if (body.slug) updateData.slug = body.slug.trim();
    if (body.description !== undefined) updateData.description = body.description?.trim() || null;
    if (body.videoUrl !== undefined) updateData.videoUrl = body.videoUrl?.trim() || null;
    if (body.content !== undefined) updateData.content = body.content;
    if (body.category) updateData.category = body.category.toUpperCase();
    if (body.displayOrder !== undefined) updateData.displayOrder = Number(body.displayOrder);
    if (body.isPublished !== undefined) updateData.isPublished = Boolean(body.isPublished);

    const updated = await prisma.guideContent.update({
      where: { id },
      data: updateData,
    });

    return updated;
  }

  /**
   * Mengubah status publikasi panduan (HR Admin).
   */
  public async updateStatus(id: string, isPublished: boolean) {
    const existing = await prisma.guideContent.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Konten panduan tidak ditemukan');
    }

    return prisma.guideContent.update({
      where: { id },
      data: { isPublished },
    });
  }

  /**
   * Menghapus konten panduan (HR Admin).
   */
  public async remove(id: string) {
    const existing = await prisma.guideContent.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Konten panduan tidak ditemukan');
    }

    await prisma.guideContent.delete({ where: { id } });
    return { message: 'Konten panduan berhasil dihapus' };
  }

  /**
   * Menyimpan atau memperbarui umpan balik artikel dokumentasi online.
   * Deduplikasi satu suara per artikel per 24 jam tanpa menyimpan IP mentah.
   */
  public async submitFeedback(
    body: SubmitGuideFeedbackBody,
    meta: { userId?: string | null; ip?: string; userAgent?: string },
  ) {
    const slug = body.articleSlug.trim().toLowerCase();
    if (!/^[a-z0-9-]+$/.test(slug)) {
      throw new BadRequestError('Slug artikel tidak valid');
    }

    const comment = body.comment?.trim() ? body.comment.trim().slice(0, 500) : null;
    const salt = process.env.JWT_SECRET || 'simad-guide-feedback';
    const rawFingerprint = `${meta.ip ?? 'unknown'}|${meta.userAgent ?? 'unknown'}|${salt}`;
    const clientHash = createHash('sha256').update(rawFingerprint).digest('hex');
    const cutoff = new Date(Date.now() - FEEDBACK_DEDUPE_WINDOW_MS);

    const existing = await prisma.guideFeedback.findFirst({
      where: {
        articleSlug: slug,
        audience: body.audience,
        createdAt: { gte: cutoff },
        ...(meta.userId ? { userId: meta.userId } : { clientHash }),
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existing) {
      const updated = await prisma.guideFeedback.update({
        where: { id: existing.id },
        data: {
          helpful: body.helpful,
          comment,
          clientHash,
          userId: meta.userId ?? existing.userId,
        },
        select: { id: true, articleSlug: true, audience: true, helpful: true, createdAt: true },
      });
      return { ...updated, updated: true };
    }

    const created = await prisma.guideFeedback.create({
      data: {
        articleSlug: slug,
        audience: body.audience,
        helpful: body.helpful,
        comment,
        userId: meta.userId ?? null,
        clientHash,
      },
      select: { id: true, articleSlug: true, audience: true, helpful: true, createdAt: true },
    });
    return { ...created, updated: false };
  }
}

export default new GuideService();
