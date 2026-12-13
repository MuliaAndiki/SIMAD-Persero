import type { UploadR2Folder } from '@/types/api/file.types';

export const MAX_UPLOAD_FILE_SIZE = 1 * 1024 * 1024; // 1 MB
export const MAX_UPLOAD_FILE_SIZE_LABEL = '1 MB';

export const PDF_ALLOWED_MIME_TYPES = ['application/pdf'] as const;
export const PDF_ALLOWED_EXTENSIONS = ['pdf'] as const;

export const IMAGE_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;
export const IMAGE_ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export const PHOTO_ALLOWED_MIME_TYPES = [
  ...IMAGE_ALLOWED_MIME_TYPES,
  'image/heic',
  'image/heif',
] as const;
export const PHOTO_ALLOWED_EXTENSIONS = [...IMAGE_ALLOWED_EXTENSIONS, 'heic', 'heif'] as const;

export const ATTACHMENT_ALLOWED_MIME_TYPES = [
  ...PDF_ALLOWED_MIME_TYPES,
  ...IMAGE_ALLOWED_MIME_TYPES,
] as const;
export const ATTACHMENT_ALLOWED_EXTENSIONS = [
  ...PDF_ALLOWED_EXTENSIONS,
  ...IMAGE_ALLOWED_EXTENSIONS,
] as const;

/** Format ukuran berkas agar mudah dibaca pada pesan validasi atau pratinjau. */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Cek kecocokan MIME atau fallback ekstensi bila browser HP tidak mengisi `file.type`. */
export function isAcceptedFileType(
  file: File,
  allowedMimes: readonly string[],
  allowedExts: readonly string[],
): boolean {
  const normalizedType = file.type?.toLowerCase() ?? '';
  if (normalizedType && normalizedType !== 'application/octet-stream') {
    if (allowedMimes.includes(normalizedType)) return true;
  }
  const ext = file.name.split('.').pop()?.toLowerCase();
  return ext ? allowedExts.includes(ext) : false;
}

/**
 * Validasi tipe, kekosongan (0 byte), dan ukuran maksimal file di sisi frontend.
 * Mengembalikan pesan error Bahasa Indonesia atau `null` jika valid.
 */
export function validateUploadFile(
  file: File,
  options: {
    label?: string;
    maxSizeBytes?: number;
    allowedMimes?: readonly string[];
    allowedExts?: readonly string[];
    invalidTypeMessage?: string;
  } = {},
): string | null {
  const {
    label = 'Berkas',
    maxSizeBytes = MAX_UPLOAD_FILE_SIZE,
    allowedMimes,
    allowedExts,
    invalidTypeMessage,
  } = options;

  if (file.size === 0) {
    return `${label} tidak boleh kosong (0 byte).`;
  }

  if (allowedMimes && allowedExts && !isAcceptedFileType(file, allowedMimes, allowedExts)) {
    return invalidTypeMessage ?? `Format ${label} tidak didukung.`;
  }

  if (file.size > maxSizeBytes) {
    const limitLabel =
      maxSizeBytes === MAX_UPLOAD_FILE_SIZE
        ? MAX_UPLOAD_FILE_SIZE_LABEL
        : formatFileSize(maxSizeBytes);
    return `Ukuran ${label} (${formatFileSize(file.size)}) melebihi batas maksimal ${limitLabel}.`;
  }

  return null;
}

/**
 * Ekstrak pesan error yang jelas dan tidak ambigu dari exception upload
 * (jaringan, validasi file, maupun respons API backend).
 */
export function getErrorMessage(
  error: unknown,
  fallback = 'Terjadi kesalahan tidak terduga saat mengunggah berkas.',
): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  if (typeof error === 'string' && error.trim()) {
    return error.trim();
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const msg = (error as { message?: unknown }).message;
    if (typeof msg === 'string' && msg.trim()) {
      return msg.trim();
    }
  }
  return fallback;
}

/**
 * Membangun `FormData` standar untuk endpoint upload backend (`POST /files/upload`).
 * Mengisi fallback MIME dari ekstensi file bila browser mengosongkan `file.type`.
 */
export function createUploadFormData(file: File, folder: UploadR2Folder): FormData {
  let mimeType = file.type;
  if (!mimeType || mimeType === 'application/octet-stream') {
    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith('.pdf')) mimeType = 'application/pdf';
    else if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) mimeType = 'image/jpeg';
    else if (lowerName.endsWith('.png')) mimeType = 'image/png';
    else if (lowerName.endsWith('.webp')) mimeType = 'image/webp';
  }

  const normalizedFile =
    mimeType && mimeType !== file.type ? new File([file], file.name, { type: mimeType }) : file;

  const formData = new FormData();
  formData.append('file', normalizedFile);
  formData.append('folder', folder);
  return formData;
}
