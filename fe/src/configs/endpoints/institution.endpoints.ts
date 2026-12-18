export const INSTITUTION_ENDPOINTS = {
  LIST: '/institutions',
  EDUCATION_LEVELS: '/institutions/education-levels',
  DETAIL: (id: string) => `/institutions/${id}`,
  CREATE: '/institutions',
  PROPOSE: '/institutions/propose',
  UPDATE: (id: string) => `/institutions/${id}`,
  VERIFY: (id: string) => `/institutions/${id}/verify`,
  MERGE: (id: string) => `/institutions/${id}/merge`,
  DELETE: (id: string) => `/institutions/${id}`,
} as const;
