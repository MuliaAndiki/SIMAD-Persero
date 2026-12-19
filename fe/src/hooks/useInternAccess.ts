'use client';

import { useApi } from '@/hooks/useService/useApi';

/**
 * useInternAccess — status akses modul intern (magang aktif, status PENDING, & prasyarat pengajuan).
 *
 * 1. `hasActiveInternship`: bernilai true jika `internship` tidak null pada GET /dashboard/intern
 *    (dipakai menampilkan menu Orientasi, Sertifikat, dll.).
 * 2. `isInternshipPending` & `canAccessAttendance`:
 *    - Saat status masih `PENDING`, menu & halaman `Absensi` dan `Riwayat` dikunci
 *      hingga tanggal masuk tiba (`status !== 'PENDING'`).
 * 3. Prasyarat Pengajuan Magang (dari GET /internships/profile):
 *    - `hasInternProfile`: profil magang sudah tersimpan (institusi, jurusan, NIM/NPM, telepon).
 *    - `hasSkills`: minimal 1 keterampilan (skill) telah ditambahkan ke profil magang.
 *    - `canApply`: true jika KEDUA syarat (`hasInternProfile && hasSkills`) terpenuhi.
 */
export function useInternAccess() {
  const api = useApi();

  const me = api.auth.query.me();
  const isIntern = me.data?.role?.toUpperCase() === 'INTERN';
  const intern = api.dashboard.query.intern({ enabled: isIntern });
  const myProfile = api.internship.query.myProfile({ enabled: isIntern });

  const internship = isIntern ? (intern.data?.internship ?? null) : null;
  const hasActiveInternship = Boolean(internship);
  const internshipStatus = internship?.status ?? null;
  const isArchived = Boolean(
    isIntern && (intern.data?.isArchived || me.data?.isArchived || internshipStatus === 'ARCHIVED'),
  );
  const isInternshipPending = Boolean(isIntern && internshipStatus === 'PENDING');
  const internshipStartDate = internship?.actualStartDate ?? null;
  const internshipEndDate = internship?.actualEndDate ?? null;
  const canAccessAttendance = Boolean(
    isIntern && internship && internshipStatus !== 'PENDING' && !isArchived,
  );

  const profile = myProfile.data;
  const needsInstitutionReselection = Boolean(
    isIntern &&
      !isArchived &&
      profile?.id &&
      (!profile.institutionId ||
        !profile.institution ||
        profile.institution.verificationStatus === 'REJECTED'),
  );
  const hasInternProfile = Boolean(
    isIntern &&
      profile?.id &&
      !needsInstitutionReselection &&
      profile.institutionId &&
      profile.majorId &&
      profile.studentNumber?.trim() &&
      profile.phone?.trim(),
  );
  const skillsCount = isIntern ? (profile?.profileSkills?.length ?? 0) : 0;
  const hasSkills = skillsCount > 0;
  const canApply = hasInternProfile && hasSkills && !isArchived;
  const completedPrerequisites = (hasInternProfile ? 1 : 0) + (hasSkills ? 1 : 0);

  const isChecking = me.isPending || (isIntern && intern.isPending);
  const isProfileChecking = me.isPending || (isIntern && myProfile.isPending);

  return {
    isIntern,
    internship,
    internshipStatus,
    isArchived,
    isInternshipPending,
    internshipStartDate,
    internshipEndDate,
    canAccessAttendance,
    hasActiveInternship,
    hasInternProfile,
    needsInstitutionReselection,
    hasSkills,
    skillsCount,
    canApply,
    completedPrerequisites,
    isChecking,
    isProfileChecking,
  };
}
