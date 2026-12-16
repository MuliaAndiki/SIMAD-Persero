import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/utils/storage.util';
import { t } from 'elysia';

/**
 * DTO (Data Transfer Object) modul File.
 * Skema validasi TypeBox dipisah dari routes agar route handler tetap bersih
 * dan skema bisa dipakai ulang / diuji secara terpisah.
 * Sumber aturan: docs/07-api-specification.md §25.
 */

export const UploadFolderEnum = t.UnionEnum([
  'avatars',
  'cv',
  'surat-pengantar',
  'univImage',
  'skillImage',
  'certificate-templates',
  'id-card-templates',
  'signatures',
  'corrections',
  'fileuniv',
]);

// POST /files/upload
export const UploadFileDto = t.Object({
  file: t.Optional(
    t.File({
      type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      maxSize: MAX_FILE_SIZE,
      description: `File PDF/JPG/JPEG/PNG/WebP maksimal ${MAX_FILE_SIZE_LABEL}`,
      error: `Format file harus PDF/JPG/JPEG/PNG/WebP dengan ukuran maksimal ${MAX_FILE_SIZE_LABEL}`,
    }),
  ),
  folder: t.Optional(UploadFolderEnum),
  url: t.Optional(t.String({ description: 'Public URL R2 dari file' })),
  originalName: t.Optional(t.String()),
  mimeType: t.Optional(t.String()),
  size: t.Optional(t.Numeric()),
});

// GET /files/preview
export const PreviewFileQueryDto = t.Object({
  key: t.Optional(t.String()),
  url: t.Optional(t.String()),
  fileId: t.Optional(t.String()),
  download: t.Optional(t.String()),
});

// GET /files/:fileId, GET /files/:fileId/download, DELETE /files/:fileId
export const FileParamsDto = t.Object({
  fileId: t.String({ description: 'ID file' }),
});
