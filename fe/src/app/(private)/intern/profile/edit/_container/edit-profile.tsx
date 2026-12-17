'use client';

import { EditProfileSection } from '@/components/page/profile/EditProfileSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useProfilePhotoUploadAction } from '@/hooks/useProfilePhotoUploadAction';
import { useApi } from '@/hooks/useService/useApi';
import { useSearchParams } from 'next/navigation';

/**
 * Container halaman ubah profil (GET /users/profile; PATCH /users/profile; POST /users/profile/photo).
 *
 * Logika, state, & API ada di sini; EditProfileSection hanya presentasi.
 * Jika dibuka dari alur ID Card (`?from=id-card`), arahkan pengguna kembali ke `/intern/id-card`.
 */
export default function EditProfileContainer() {
  const api = useApi();
  const ns = useAppNameSpace();
  const searchParams = useSearchParams();
  const fromIdCard = searchParams.get('from') === 'id-card';

  const profile = api.user.query.profile();
  const updateProfile = api.user.mutate.updateProfile();
  const { uploadPhotoAction, isUploadingPhoto } = useProfilePhotoUploadAction();

  const returnHref = fromIdCard ? '/intern/id-card' : '/intern/profile';

  const handleUpdateProfile = (data: { fullName: string }) => {
    updateProfile.mutate(data, {
      onSuccess: () => ns.router.replace(returnHref),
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
        fromIdCard,
        backHref: returnHref,
        backLabel: fromIdCard ? 'Kembali ke ID Card' : 'Kembali ke Profil',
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
