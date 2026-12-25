/**
 * Kontrak bersama modul Institution & Education Level (Backend & Frontend).
 */
import type { MasterDataStatusValue } from './common';
import type { IInstitution } from './models';

export interface InstitutionParams {
  institutionId: string;
}

export interface InstitutionQuery {
  page?: number;
  limit?: number;
  keyword?: string;
  educationLevelId?: string;
  province?: string;
  city?: string;
  verificationStatus?: string;
}

export interface ProposeInstitutionBody {
  name: string;
  shortName?: string;
  educationLevelId: string;
  province?: string;
  city?: string;
  logo?: string;
}

export interface VerifyInstitutionBody {
  name?: string;
  shortName?: string;
  educationLevelId?: string;
  province?: string;
  city?: string;
  logo?: string;
}

export interface MergeInstitutionBody {
  targetInstitutionId: string;
}

export interface EducationLevelResponse {
  id: string;
  code: string | null;
  name: string | null;
}

export type InstitutionVerificationStatus = MasterDataStatusValue;

export interface InstitutionResponse
  extends Partial<
      Pick<
        IInstitution,
        | 'educationLevelId'
        | 'name'
        | 'shortName'
        | 'province'
        | 'city'
        | 'logo'
        | 'verificationStatus'
        | 'proposedByUserId'
      >
    >,
    Pick<IInstitution, 'id'> {
  educationLevel?: EducationLevelResponse | null;
  proposedByUser?: {
    id: string;
    fullName: string;
    email: string;
  } | null;
  _count?: {
    internProfiles: number;
  };
}

export interface ProposeInstitutionResult {
  institution: InstitutionResponse;
  outcome: 'PROPOSED' | 'ALREADY_VERIFIED' | 'ALREADY_PROPOSED';
  created: boolean;
}

export interface MergeInstitutionResult {
  mergedFromId: string;
  targetInstitutionId: string;
  targetInstitution: InstitutionResponse;
}
