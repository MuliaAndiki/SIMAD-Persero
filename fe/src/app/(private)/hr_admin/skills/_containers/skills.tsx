'use client';

import { SkillsSection } from '@/components/page/hr/SkillsSection';
import { useAppNameSpace } from '@/hooks/useAppNameSpace';
import { useDebounce } from '@/hooks/useDebounce';
import { useApi } from '@/hooks/useService/useApi';
import type { SkillResponse } from '@/types/api/internship.types';
import { useCallback, useState } from 'react';

export default function SkillsContainer() {
  const api = useApi();
  const ns = useAppNameSpace();
  const [keyword, setKeyword] = useState('');
  const debouncedKeyword = useDebounce(keyword, 350);

  const skillsQuery = api.internship.query.skills({
    search: debouncedKeyword,
    limit: 100,
  });

  const isSearching = skillsQuery.isFetching || keyword !== debouncedKeyword;

  const createSkill = api.internship.mutate.createSkill();
  const updateSkill = api.internship.mutate.updateSkill();
  const deleteSkill = api.internship.mutate.deleteSkill();

  const handleKeywordChange = useCallback((value: string) => {
    setKeyword(value);
  }, []);

  const handleRetry = useCallback(() => {
    void skillsQuery.refetch();
  }, [skillsQuery]);

  const handleResetFilter = useCallback(() => {
    setKeyword('');
  }, []);

  const handleAddSkill = useCallback(
    async (data: { name: string; category: string }) => {
      await createSkill.mutateAsync(data);
    },
    [createSkill],
  );

  const handleUpdateSkill = useCallback(
    async (skill: SkillResponse, data: { name: string; category: string }) => {
      await updateSkill.mutateAsync({ params: { id: skill.id }, body: data });
    },
    [updateSkill],
  );

  const handleDeleteSkill = useCallback(
    async (skill: SkillResponse) => {
      await deleteSkill.mutateAsync({ id: skill.id });
    },
    [deleteSkill],
  );

  return (
    <SkillsSection
      state={{
        isPending: skillsQuery.isPending,
        isFetching: isSearching,
        isError: skillsQuery.isError,
        errorMessage: skillsQuery.error?.message,
        skills: skillsQuery.data ?? [],
        keyword,
        alert: ns.alert,
        isSaving: createSkill.isPending || updateSkill.isPending,
        isDeleting: deleteSkill.isPending,
      }}
      actions={{
        onKeywordChange: handleKeywordChange,
        onSearch: () => {},
        onAddSkill: handleAddSkill,
        onUpdateSkill: handleUpdateSkill,
        onDeleteSkill: handleDeleteSkill,
        onRetry: handleRetry,
        onResetFilter: handleResetFilter,
      }}
    />
  );
}
