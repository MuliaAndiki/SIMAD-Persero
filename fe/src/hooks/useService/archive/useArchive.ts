import { useExportArchiveExcel, useRunArchiveBatch } from './state/mutate';
import { useArchiveAlumniList, useArchivePreview, useArchiveSummary } from './state/query';

export const useArchive = () => {
  return {
    query: {
      summary: useArchiveSummary,
      alumni: useArchiveAlumniList,
      preview: useArchivePreview,
    },
    mutate: {
      runBatch: useRunArchiveBatch,
      exportExcel: useExportArchiveExcel,
    },
  };
};
