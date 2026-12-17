'use client';

import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/atoms/dialog';
import {
  MAX_UPLOAD_FILE_SIZE,
  PHOTO_ALLOWED_EXTENSIONS,
  PHOTO_ALLOWED_MIME_TYPES,
  formatFileSize,
  validateUploadFile,
} from '@/utils/upload-error';
import { type ChangeEvent, useCallback, useRef, useState } from 'react';
import { PhotoCropper } from './PhotoCropper';

/**
 * Hook bersama untuk validasi, crop, kompresi (.webp maks. 1 MB),
 * serta pratinjau penuh foto profil di halaman Profil maupun Ubah Profil.
 */
export function useProfilePhotoUpload({
  onUploadPhoto,
}: {
  onUploadPhoto?: (file: File) => Promise<boolean>;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [viewPhotoOpen, setViewPhotoOpen] = useState(false);
  const [photoToCrop, setPhotoToCrop] = useState<string | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [justUploaded, setJustUploaded] = useState(false);

  const clearCropPreview = useCallback(() => {
    setPhotoToCrop((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const validationError = validateUploadFile(file, {
        label: 'foto profil',
        maxSizeBytes: MAX_UPLOAD_FILE_SIZE,
        allowedMimes: PHOTO_ALLOWED_MIME_TYPES,
        allowedExts: PHOTO_ALLOWED_EXTENSIONS,
        invalidTypeMessage: 'Format foto harus JPG, JPEG, PNG, atau WebP.',
      });
      if (validationError) {
        setLocalError(validationError);
        setJustUploaded(false);
        e.target.value = '';
        return;
      }

      setLocalError(null);
      setJustUploaded(false);
      clearCropPreview();
      setPhotoToCrop(URL.createObjectURL(file));
      setCropModalOpen(true);
      e.target.value = '';
    },
    [clearCropPreview],
  );

  const handleCropComplete = useCallback(
    async (croppedBlob: Blob) => {
      if (!onUploadPhoto) return;

      const mimeType = croppedBlob.type || 'image/webp';
      const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
      const newFile = new File([croppedBlob], `profile-photo.${ext}`, { type: mimeType });

      if (newFile.size > MAX_UPLOAD_FILE_SIZE) {
        setLocalError(
          `Ukuran foto hasil kompresi (${formatFileSize(newFile.size)}) melebihi batas maksimal 1 MB.`,
        );
        return;
      }

      const uploaded = await onUploadPhoto(newFile);
      if (uploaded !== false) {
        setLocalError(null);
        setJustUploaded(true);
        setCropModalOpen(false);
        clearCropPreview();
      }
    },
    [clearCropPreview, onUploadPhoto],
  );

  return {
    fileInputRef,
    localError,
    viewPhotoOpen,
    setViewPhotoOpen,
    photoToCrop,
    cropModalOpen,
    setCropModalOpen,
    justUploaded,
    clearCropPreview,
    handleFileChange,
    handleCropComplete,
  };
}

export interface ProfilePhotoModalsProps {
  profilePhoto: string | null | undefined;
  fullName: string;
  viewPhotoOpen: boolean;
  onViewPhotoOpenChange: (open: boolean) => void;
  cropModalOpen: boolean;
  onCropModalOpenChange: (open: boolean) => void;
  photoToCrop: string | null;
  clearCropPreview: () => void;
  onCropComplete: (croppedBlob: Blob) => void | Promise<void>;
  isUploading?: boolean;
}

export function ProfilePhotoModals({
  profilePhoto,
  fullName,
  viewPhotoOpen,
  onViewPhotoOpenChange,
  cropModalOpen,
  onCropModalOpenChange,
  photoToCrop,
  clearCropPreview,
  onCropComplete,
  isUploading,
}: ProfilePhotoModalsProps) {
  return (
    <>
      <Dialog open={viewPhotoOpen} onOpenChange={onViewPhotoOpenChange}>
        <DialogContent className="sm:max-w-md flex flex-col items-center justify-center p-6 bg-transparent border-none shadow-none [&>button]:text-white">
          {profilePhoto && (
            <img
              src={profilePhoto}
              alt={fullName}
              className="max-w-full max-h-[80vh] rounded-lg object-contain shadow-2xl"
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={cropModalOpen}
        onOpenChange={(open) => {
          onCropModalOpenChange(open);
          if (!open) clearCropPreview();
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sesuaikan Foto</DialogTitle>
          </DialogHeader>
          {photoToCrop && (
            <PhotoCropper
              imageSrc={photoToCrop}
              onCropComplete={onCropComplete}
              onCancel={() => {
                onCropModalOpenChange(false);
                clearCropPreview();
              }}
              isUploading={isUploading}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
