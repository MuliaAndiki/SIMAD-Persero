import type { IdCardLayoutField } from '@/config/id-card.layout';

export type IdCardPrintLayoutMode = 'card' | 'a4';
export type IdCardDispositionMode = 'attachment' | 'inline';

export interface IdCardTemplateFileSummary {
  id: string;
  url: string | null;
  originalName: string | null;
}

export interface IdCardSettingResponse {
  id: string | null;
  officeLocationId: string | null;
  officeLocation: {
    id: string;
    name: string | null;
    address: string | null;
  } | null;
  frontTemplateFileId: string | null;
  backTemplateFileId: string | null;
  frontTemplateUrl: string | null;
  backTemplateUrl: string | null;
  frontTemplateFile: IdCardTemplateFileSummary | null;
  backTemplateFile: IdCardTemplateFileSummary | null;
  isFrontTemplateInherited?: boolean;
  isBackTemplateInherited?: boolean;
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
  isLayoutInherited?: boolean;
  isActive: boolean;
  updatedAt: Date | null;
}

export interface UpsertIdCardSettingBody {
  officeLocationId?: string | null;
  frontTemplateFileId?: string | null;
  backTemplateFileId?: string | null;
  frontLayout?: unknown;
  backLayout?: unknown;
  isActive?: boolean;
}

export interface SaveIdCardLayoutBody {
  officeLocationId?: string | null;
  frontLayout: unknown;
  backLayout: unknown;
}

export interface InternIdCardProfileData {
  internshipId: string | null;
  internshipStatus: string | null;
  fullName: string;
  email: string;
  studentNumber: string;
  photoUrl: string | null;
  institutionName: string;
  institutionShortName: string | null;
  institutionLogoUrl: string | null;
  majorName: string;
  departmentName: string;
  officeLocationId: string | null;
  officeName: string;
  startDate: Date | null;
  endDate: Date | null;
  periodText: string;
}

export interface MyIdCardResponse {
  eligible: boolean;
  canDownload: boolean;
  reason?: string;
  missingFields: Array<'photo' | 'studentNumber' | 'institutionLogo'>;
  hasPhoto: boolean;
  hasInstitutionLogo: boolean;
  internshipStatus: string | null;
  applicationStatus: string | null;
  profile: InternIdCardProfileData | null;
  setting: {
    frontTemplateUrl: string | null;
    backTemplateUrl: string | null;
    frontLayout: IdCardLayoutField[];
    backLayout: IdCardLayoutField[];
  };
}
