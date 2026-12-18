'use client';

import {
  IMAGE_ALLOWED_EXTENSIONS,
  IMAGE_ALLOWED_MIME_TYPES,
  formatFileSize,
  getErrorMessage,
  validateUploadFile,
} from '@/utils/upload-error';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';

export interface UploadedSessionImageResult {
  fileId: string;
  url: string;
  originalSize: number;
  compressedSize: number;
  isWebp: boolean;
}

export interface UseFormImageUploadOptions {
  open: boolean;
  label: string;
  maxSizeBytes: number;
  invalidTypeMessage: string;
  defaultErrorMessage: string;
  currentUrl: string;
  isSaving: boolean;
  onChangeUrl: (url: string) => void;
  onUpload: (file: File) => Promise<UploadedSessionImageResult>;
  onDiscardUploadedFile?: (fileId: string) => void | Promise<void>;
  onClose: () => void;
  onSubmit: () => void | Promise<void>;
}

/**
 * Hook bersama untuk form dialog dengan unggah gambar (.webp) & pembersihan berkas R2
 * sementara jika form dibatalkan atau gagal disimpan.
 */
export function useFormImageUpload({
  open,
  label,
  maxSizeBytes,
  invalidTypeMessage,
  defaultErrorMessage,
  currentUrl,
  isSaving,
  onChangeUrl,
  onUpload,
  onDiscardUploadedFile,
  onClose,
  onSubmit,
}: UseFormImageUploadOptions) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [compressionSummary, setCompressionSummary] = useState<string | null>(null);
  const sessionUploadsRef = useRef<Map<string, string>>(new Map());

  const discardSessionUploadByUrl = (url: string) => {
    const fileId = sessionUploadsRef.current.get(url);
    if (!fileId) return;
    sessionUploadsRef.current.delete(url);
    void onDiscardUploadedFile?.(fileId);
  };

  const discardAllSessionUploads = () => {
    if (sessionUploadsRef.current.size === 0) return;
    const ids = Array.from(sessionUploadsRef.current.values());
    sessionUploadsRef.current.clear();
    for (const fileId of ids) {
      void onDiscardUploadedFile?.(fileId);
    }
  };

  useEffect(() => {
    if (!open) {
      setUploadError(null);
      setCompressionSummary(null);
      sessionUploadsRef.current.clear();
    }
  }, [open]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateUploadFile(file, {
      label,
      maxSizeBytes,
      allowedMimes: IMAGE_ALLOWED_MIME_TYPES,
      allowedExts: IMAGE_ALLOWED_EXTENSIONS,
      invalidTypeMessage,
    });
    if (validationError) {
      setUploadError(validationError);
      e.target.value = '';
      return;
    }

    const previousUrl = currentUrl;

    try {
      setUploadError(null);
      setIsUploading(true);
      const uploaded = await onUpload(file);

      if (previousUrl && previousUrl !== uploaded.url) {
        discardSessionUploadByUrl(previousUrl);
      }
      if (uploaded.fileId) {
        sessionUploadsRef.current.set(uploaded.url, uploaded.fileId);
      }

      onChangeUrl(uploaded.url);
      setCompressionSummary(
        `Terkompresi ke ${uploaded.isWebp ? '.webp' : 'gambar'}: ${formatFileSize(uploaded.compressedSize)} (awal ${formatFileSize(uploaded.originalSize)})`,
      );
    } catch (err) {
      setUploadError(getErrorMessage(err, defaultErrorMessage));
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveImage = () => {
    setUploadError(null);
    setCompressionSummary(null);
    if (currentUrl) {
      discardSessionUploadByUrl(currentUrl);
    }
    onChangeUrl('');
  };

  const handleCancelClose = () => {
    if (isSaving || isUploading) return;
    discardAllSessionUploads();
    onClose();
  };

  const handleSaveSubmit = async () => {
    await onSubmit();
    // Hanya bersihkan pelacakan file sesi setelah submit benar-benar berhasil
    sessionUploadsRef.current.clear();
  };

  return {
    isUploading,
    uploadError,
    compressionSummary,
    handleFileChange,
    handleRemoveImage,
    handleCancelClose,
    handleSaveSubmit,
  };
}
