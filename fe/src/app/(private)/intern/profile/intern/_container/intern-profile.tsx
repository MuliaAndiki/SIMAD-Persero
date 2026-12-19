'use client';

import { ArchivedAlumniNoticeCard } from '@/components/organisms/dashboard/ArchivedAlumniNoticeCard';
import type {
  UniversityFormField,
  UniversityFormState,
} from '@/components/organisms/institution/UniversityFormDialog';
import { InternProfileSection } from '@/components/page/profile/InternProfileSection';
import type {
  ProficiencyValue,
  SelectedSkill,
} from '@/components/page/profile/ProfileSkillsSection';
import { useDebounce } from '@/hooks/useDebounce';
import { useInternAccess } from '@/hooks/useInternAccess';
import { useApi } from '@/hooks/useService/useApi';
import type { InstitutionResponse } from '@/types/api/institution.types';
import type { PickMergeInternship } from '@/types/api/internship.types';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

const EMPTY_PROPOSE_INSTITUTION: UniversityFormState = {
  name: '',
  shortName: '',
  educationLevelId: '',
  province: '',
  city: '',
  logo: '',
};

/**
 * Container halaman terpadu Profil Magang & Keterampilan (`/intern/profile/intern`).
 * Menyatukan Langkah 1 (POST /internships/profile) dan Langkah 2 (POST /internships/add-skills)
 * serta mendukung usulan institusi & keterampilan baru bila belum tersedia di master data.
 */
export default function InternProfileContainer() {
  const api = useApi();
  const { isArchived, internship, isChecking, hasInternProfile, needsInstitutionReselection } =
    useInternAccess();

  const me = api.auth.query.me();
  const myProfile = api.internship.query.myProfile();
  const createProfile = api.internship.mutate.createProfile();
  const educationLevelsQuery = api.institution.query.educationLevels();
  const proposeInstitution = api.institution.mutate.propose();
  const proposeSkill = api.internship.mutate.proposeSkill();
  const userId = me.data?.id;

  const [institutionId, setInstitutionId] = useState<string>('');
  const [institutionSearch, setInstitutionSearch] = useState('');
  const debouncedInstitutionSearch = useDebounce(institutionSearch, 300);
  const [selectedInstitutionCache, setSelectedInstitutionCache] =
    useState<InstitutionResponse | null>(null);

  const [proposeOpen, setProposeOpen] = useState(false);
  const [proposeForm, setProposeForm] = useState<UniversityFormState>(EMPTY_PROPOSE_INSTITUTION);

  const institutions = api.institution.query.list({
    page: 1,
    limit: 30,
    keyword: debouncedInstitutionSearch.trim() || undefined,
  });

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

    const institutionNeedsReselection =
      !profile.institutionId ||
      !profile.institution ||
      profile.institution.verificationStatus === 'REJECTED';

    setFormApplication((prev) => ({
      ...prev,
      id: profile.id ?? prev.id,
      name: profile.major?.name ?? '',
      address: profile.address ?? prev.address,
      bio: profile.bio ?? prev.bio,
      birthDate: profile.birthDate?.slice(0, 10) ?? prev.birthDate,
      birthPlace: profile.birthPlace ?? prev.birthPlace,
      emergencyContact: profile.emergencyContact ?? prev.emergencyContact,
      gender: profile.gender ?? prev.gender,
      institutionId: institutionNeedsReselection ? '' : (profile.institutionId ?? ''),
      majorId: institutionNeedsReselection ? '' : (profile.majorId ?? ''),
      phone: profile.phone ?? prev.phone,
      studentNumber: profile.studentNumber ?? prev.studentNumber,
      userId: profile.userId ?? prev.userId,
    }));
    setInstitutionId(institutionNeedsReselection ? '' : (profile.institutionId ?? ''));
    if (institutionNeedsReselection) {
      setSelectedInstitutionCache(null);
    } else if (profile.institution) {
      setSelectedInstitutionCache(profile.institution as InstitutionResponse);
    }
  }, [myProfile.data]);

  const savedSkills = myProfile.data?.profileSkills ?? [];

  const handleInstitutionChange: React.Dispatch<React.SetStateAction<string>> = (
    valueOrUpdater,
  ) => {
    const nextId =
      typeof valueOrUpdater === 'function' ? valueOrUpdater(institutionId) : valueOrUpdater;
    setInstitutionId(nextId);
    if (nextId !== institutionId) {
      const matchedInstitution =
        (institutions.data?.data ?? []).find((inst) => inst.id === nextId) ?? null;
      if (!nextId) {
        setSelectedInstitutionCache(null);
      } else if (matchedInstitution) {
        setSelectedInstitutionCache(matchedInstitution);
      }
      setFormApplication((prev) => ({
        ...prev,
        institutionId: nextId,
        majorId: '',
      }));
    }
  };
  const skillsCount = savedSkills.length;
  const hasSkills = skillsCount > 0;

  const addedSkillIds = useMemo(() => new Set(savedSkills.map((ps) => ps.skillId)), [savedSkills]);

  const removingSkillIds = useMemo(() => {
    if (!removeSkill.isPending || !removeSkill.variables) return new Set<string>();
    return new Set([removeSkill.variables.skillId]);
  }, [removeSkill.isPending, removeSkill.variables]);

  const handleOpenProposeInstitution = (prefillName: string) => {
    setProposeForm({
      ...EMPTY_PROPOSE_INSTITUTION,
      name: prefillName,
    });
    setProposeOpen(true);
  };

  const handleCloseProposeInstitution = () => {
    if (proposeInstitution.isPending) return;
    setProposeOpen(false);
  };

  const handleProposeFieldChange = (field: UniversityFormField, value: string) => {
    setProposeForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmitProposeInstitution = async () => {
    if (!proposeForm.name.trim() || !proposeForm.educationLevelId) return;
    try {
      const res = await proposeInstitution.mutateAsync({
        name: proposeForm.name.trim(),
        shortName: proposeForm.shortName.trim() || undefined,
        educationLevelId: proposeForm.educationLevelId,
        province: proposeForm.province.trim() || undefined,
        city: proposeForm.city.trim() || undefined,
        logo: proposeForm.logo.trim() || undefined,
      });
      const chosen = res.data?.institution;
      if (chosen?.id) {
        setInstitutionId(chosen.id);
        setSelectedInstitutionCache(chosen);
        setFormApplication((prev) => ({
          ...prev,
          institutionId: chosen.id,
          majorId: '',
        }));
      }
      setProposeOpen(false);
      setProposeForm(EMPTY_PROPOSE_INSTITUTION);
    } catch {
      // Toast error otomatis ditangani useAppMutation
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!userId) return;

    if (!institutionId.trim()) {
      toast.error('Silakan pilih Institusi Pendidikan (SMK atau Universitas) terlebih dahulu.');
      return;
    }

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

  const handleProposeSkill = async (data: {
    name: string;
    category: string;
    proficiency: ProficiencyValue;
  }): Promise<boolean> => {
    try {
      const res = await proposeSkill.mutateAsync({
        name: data.name,
        category: data.category,
        proficiency: data.proficiency,
        attachToProfile: hasInternProfile,
      });
      const resultSkill = res.data?.skill;
      if (resultSkill && !res.data?.attached) {
        setSelectedSkills((prev) =>
          prev.some((s) => s.skill.id === resultSkill.id)
            ? prev
            : [...prev, { skill: resultSkill, proficiency: data.proficiency }],
        );
      }
      setSearch('');
      return true;
    } catch {
      return false;
    }
  };

  const isSearchingSkills = skills.isFetching || search !== debouncedSearch;
  const isSearchingInstitutions =
    institutions.isFetching || institutionSearch !== debouncedInstitutionSearch;

  if (!isChecking && isArchived) {
    return <ArchivedAlumniNoticeCard section="profile" archivedAt={internship?.archivedAt} />;
  }

  return (
    <InternProfileSection
      state={{
        isPending: me.isPending || myProfile.isPending,
        isError: Boolean(me.isError || institutions.isError),
        errorMessage: institutions.error?.message ?? me.error?.message,
        institutions: institutions.data?.data ?? [],
        selectedInstitution: institutionId
          ? (selectedInstitutionCache ??
            (myProfile.data?.institution as InstitutionResponse | null | undefined) ??
            null)
          : null,
        institutionSearch,
        isSearchingInstitutions,
        educationLevels: educationLevelsQuery.data ?? [],
        proposeOpen,
        proposeForm,
        isProposingInstitution: proposeInstitution.isPending,
        formApplication,
        setFormApplication,
        institutionId,
        setInstitutionId: handleInstitutionChange,
        isSubmitting: createProfile.isPending,
        hasInternProfile,
        needsInstitutionReselection,
        hasSkills,
        skillsCount,
        skillsState: {
          search,
          proficiency,
          skills: skills.data ?? [],
          savedSkills,
          isLoading: skills.isLoading,
          isSearching: isSearchingSkills,
          isError: skills.isError,
          errorMessage: (skills.error as Error | undefined)?.message,
          addedSkillIds,
          removingSkillIds,
          isProfileLoading: myProfile.isLoading,
          hasProfile: hasInternProfile,
          selectedSkills,
          isSubmitting: addSkill.isPending,
          isProposingSkill: proposeSkill.isPending,
        },
      }}
      service={{
        handleSubmit,
        onInstitutionSearchChange: setInstitutionSearch,
        onOpenProposeInstitution: handleOpenProposeInstitution,
        onCloseProposeInstitution: handleCloseProposeInstitution,
        onProposeFieldChange: handleProposeFieldChange,
        onSubmitProposeInstitution: handleSubmitProposeInstitution,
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
          onProposeSkill: handleProposeSkill,
        },
      }}
    />
  );
}
