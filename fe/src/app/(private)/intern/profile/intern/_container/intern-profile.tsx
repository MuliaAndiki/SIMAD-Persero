'use client';

import { ArchivedAlumniNoticeCard } from '@/components/organisms/dashboard/ArchivedAlumniNoticeCard';
import { InternProfileSection } from '@/components/page/profile/InternProfileSection';
import type {
  ProficiencyValue,
  SelectedSkill,
} from '@/components/page/profile/ProfileSkillsSection';
import { useDebounce } from '@/hooks/useDebounce';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';
import type { PickMergeInternship } from '@/types/api/internship.types';
import { useEffect, useMemo, useState } from 'react';

/**
 * Container halaman terpadu Profil Magang & Keterampilan (`/intern/profile/intern`).
 * Menyatukan Langkah 1 (POST /internships/profile) dan Langkah 2 (POST /internships/add-skills)
 * agar intern baru dapat melengkapi seluruh prasyarat pengajuan dalam 1 halaman.
 */
export default function InternProfileContainer() {
  const api = useApi();
  const { isArchived, internship, isChecking } = useInternAccess();

  const me = api.auth.query.me();
  const institutions = api.institution.query.list({ page: 1, limit: 100 });
  const myProfile = api.internship.query.myProfile();
  const createProfile = api.internship.mutate.createProfile();
  const userId = me.data?.id;
  const [institutionId, setInstitutionId] = useState<string>('');

  const [formApplication, setFormApplication] = useState<PickMergeInternship>({
    address: '',
    bio: '',
    birthDate: '',
    birthPlace: '',
    emergencyContact: '',
    gender: '',
    id: '',
    institutionId: '',
    majorId: '',
    name: '',
    phone: '',
    studentNumber: '',
    userId: '',
  });

  // State Langkah 2: Kelola Keterampilan
  const [search, setSearch] = useState('');
  const [proficiency, setProficiency] = useState<ProficiencyValue>('BEGINNER');
  const [selectedSkills, setSelectedSkills] = useState<SelectedSkill[]>([]);
  const debouncedSearch = useDebounce(search, 350);

  const skills = api.internship.query.skills({
    search: debouncedSearch.trim() || undefined,
    limit: 20,
  });
  const addSkill = api.internship.mutate.addSkill();
  const removeSkill = api.internship.mutate.removeSkill();

  useEffect(() => {
    const profile = myProfile.data;
    if (!profile) return;

    setFormApplication((prev) => ({
      ...prev,
      id: profile.id ?? prev.id,
      name: profile.major?.name ?? prev.name,
      address: profile.address ?? prev.address,
      bio: profile.bio ?? prev.bio,
      birthDate: profile.birthDate?.slice(0, 10) ?? prev.birthDate,
      birthPlace: profile.birthPlace ?? prev.birthPlace,
      emergencyContact: profile.emergencyContact ?? prev.emergencyContact,
      gender: profile.gender ?? prev.gender,
      institutionId: profile.institutionId ?? prev.institutionId,
      majorId: profile.majorId ?? prev.majorId,
      phone: profile.phone ?? prev.phone,
      studentNumber: profile.studentNumber ?? prev.studentNumber,
      userId: profile.userId ?? prev.userId,
    }));
    setInstitutionId(profile.institutionId ?? '');
  }, [myProfile.data]);

  const savedSkills = myProfile.data?.profileSkills ?? [];
  const hasInternProfile = Boolean(
    myProfile.data?.id &&
      myProfile.data.institutionId &&
      myProfile.data.majorId &&
      myProfile.data.studentNumber?.trim() &&
      myProfile.data.phone?.trim(),
  );
  const skillsCount = savedSkills.length;
  const hasSkills = skillsCount > 0;

  const addedSkillIds = useMemo(() => new Set(savedSkills.map((ps) => ps.skillId)), [savedSkills]);

  const removingSkillIds = useMemo(() => {
    if (!removeSkill.isPending || !removeSkill.variables) return new Set<string>();
    return new Set([removeSkill.variables.skillId]);
  }, [removeSkill.isPending, removeSkill.variables]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userId) return;

    const payload = {
      ...formApplication,
      institutionId: institutionId || undefined,
      majorId: formApplication.majorId || undefined,
      userId: formApplication.userId || userId,
    } as PickMergeInternship;

    if (!payload.id) {
      payload.id = undefined as unknown as string;
    }

    createProfile.mutate(payload, {
      onSuccess: () => {
        if (skillsCount === 0 && typeof document !== 'undefined') {
          document.getElementById('skills')?.scrollIntoView({ behavior: 'smooth' });
        }
      },
    });
  };

  const handleToggleSelect = (skill: SelectedSkill['skill']) => {
    setSelectedSkills((prev) => {
      const exists = prev.some((item) => item.skill.id === skill.id);
      if (exists) {
        return prev.filter((item) => item.skill.id !== skill.id);
      }
      return [...prev, { skill, proficiency }];
    });
  };

  const handleRemoveSelected = (skillId: string) => {
    setSelectedSkills((prev) => prev.filter((item) => item.skill.id !== skillId));
  };

  const handleRemoveSkill = (skillId: string) => {
    removeSkill.mutate({ skillId });
  };

  const handleSubmitSkills = () => {
    if (!myProfile.data?.id || selectedSkills.length === 0) return;
    addSkill.mutate(
      {
        internProfileId: myProfile.data.id,
        skills: selectedSkills.map(({ skill, proficiency: level }) => ({
          skillId: skill.id,
          proficiency: level,
        })),
      },
      { onSuccess: () => setSelectedSkills([]) },
    );
  };

  const isSearching = skills.isFetching || search !== debouncedSearch;

  if (!isChecking && isArchived) {
    return <ArchivedAlumniNoticeCard section="profile" archivedAt={internship?.archivedAt} />;
  }

  return (
    <InternProfileSection
      state={{
        isPending: me.isPending || institutions.isPending || myProfile.isPending,
        isError: Boolean(me.isError || institutions.isError),
        errorMessage: institutions.error?.message ?? me.error?.message,
        institutions: institutions.data?.data ?? [],
        formApplication,
        setFormApplication,
        institutionId,
        setInstitutionId,
        isSubmitting: createProfile.isPending,
        hasInternProfile,
        hasSkills,
        skillsCount,
        skillsState: {
          search,
          proficiency,
          skills: skills.data ?? [],
          savedSkills,
          isLoading: skills.isLoading,
          isSearching,
          isError: skills.isError,
          errorMessage: (skills.error as Error | undefined)?.message,
          addedSkillIds,
          removingSkillIds,
          isProfileLoading: myProfile.isLoading,
          hasProfile: hasInternProfile,
          selectedSkills,
          isSubmitting: addSkill.isPending,
        },
      }}
      service={{
        handleSubmit,
        onRetry: () => {
          void me.refetch();
          void institutions.refetch();
          void myProfile.refetch();
        },
        skillsService: {
          onSearchChange: setSearch,
          onProficiencyChange: setProficiency,
          onToggleSelect: handleToggleSelect,
          onRemoveSelected: handleRemoveSelected,
          onRemoveSkill: handleRemoveSkill,
          onSubmit: handleSubmitSkills,
        },
      }}
    />
  );
}
