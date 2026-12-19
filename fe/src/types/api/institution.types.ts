/**
 * Tipe payload & respons modul Institution.
 *
 * Bentuk data disamakan dengan respons backend
 * (be/src/controllers/InstitutionController.ts).
 */

import type { IInstitution, MasterDataStatusValue } from './model.type';

// ---------- Payload (query / path params) ----------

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

// ---------- Response (data dari backend) ----------

export interface EducationLevelResponse {
  id: string;
  code: string | null;
  name: string | null;
}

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

export type InstitutionVerificationStatus = MasterDataStatusValue;
