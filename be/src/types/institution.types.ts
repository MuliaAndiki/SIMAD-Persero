export type InstitutionQuery = Partial<{
  page: number;
  limit: number;
  keyword: string;
  educationLevelId: string;
  province: string;
  city: string;
  verificationStatus: string;
}>;
