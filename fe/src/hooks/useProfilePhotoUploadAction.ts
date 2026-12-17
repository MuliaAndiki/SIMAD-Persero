'use client';

import { useApi } from '@/hooks/useService/useApi';
import { useCallback } from 'react';

/** Hook aksi upload foto profil bersama (POST /users/profile/photo) untuk semua halaman profil. */
export function useProfilePhotoUploadAction() {
  const api = useApi();
  const uploadPhoto = api.user.mutate.uploadPhoto();

  const uploadPhotoAction = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const formData = new FormData();
        formData.append('photo', file);
        await uploadPhoto.mutateAsync(formData);
        return true;
      } catch (err) {
        console.error('Failed to upload avatar to backend:', err);
        return false;
      }
    },
    [uploadPhoto],
  );

  return {
    uploadPhotoAction,
    isUploadingPhoto: uploadPhoto.isPending,
  };
}
