'use client';

import { EditProfileSection } from '@/components/page/profile/EditProfileSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useProfilePhotoUploadAction } from '@/hooks/useProfilePhotoUploadAction';
import { useApi } from '@/hooks/useService/useApi';

/**
 * Container halaman ubah profil HR Admin (GET /users/profile; PATCH /users/profile; POST /users/profile/photo).
 *
 * Logika, state, & API ada di sini; EditProfileSection hanya presentasi.
 * Setelah sukses disimpan, kembali ke halaman profil utama.
 */
export default function HrEditProfileContainer() {
  const api = useApi();
  const ns = useAppNameSpace();

  const profile = api.user.query.profile();
  const updateProfile = api.user.mutate.updateProfile();
  const { uploadPhotoAction, isUploadingPhoto } = useProfilePhotoUploadAction();

  const handleUpdateProfile = (data: { fullName: string }) => {
    updateProfile.mutate(data, {
      onSuccess: () => ns.router.replace('/hr_admin/profile'),
    });
  };

  return (
    <EditProfileSection
      state={{
        isPending: profile.isPending,
        isError: profile.isError,
        errorMessage: profile.error?.message,
        profile: profile.data ?? null,
        isUpdating: updateProfile.isPending,
        isUploadingPhoto,
      }}
      service={{
        onUpdateProfile: handleUpdateProfile,
        onUploadPhoto: uploadPhotoAction,
        onRetry: () => {
          void profile.refetch();
        },
      }}
    />
  );
}
