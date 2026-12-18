export type InstitutionQuery = Partial<{
  page: number;
  limit: number;
  keyword: string;
  educationLevelId: string;
  verificationStatus: string;
}>;
