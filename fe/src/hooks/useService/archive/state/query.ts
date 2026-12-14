import { queryKey } from '@/configs/query-key';
import Api from '@/services/props.service';
import type { ArchiveListQuery } from '@/types/api/archive.types';
import { useQuery } from '@tanstack/react-query';

export function useArchiveSummary(query?: ArchiveListQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKey.archive.summary(query),
    queryFn: async () => {
      const res = await Api.Archive.Summary(query);
      return res.data;
    },
    enabled: options?.enabled,
  });
}

export function useArchiveAlumniList(query?: ArchiveListQuery, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKey.archive.alumni(query),
    queryFn: async () => {
      const res = await Api.Archive.AlumniList(query);
      return res;
    },
    enabled: options?.enabled,
  });
}

export function useArchivePreview(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: queryKey.archive.preview(),
    queryFn: async () => {
      const res = await Api.Archive.Preview();
      return res.data;
    },
    enabled: options?.enabled,
  });
}
