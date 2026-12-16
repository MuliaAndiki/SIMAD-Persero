export type IdCardSide = 'front' | 'back';
export type IdCardFieldType = 'photo' | 'logo' | 'system' | 'custom';
export type IdCardPhotoShape = 'rounded' | 'circle' | 'square';
export type IdCardPrintLayoutMode = 'card' | 'a4';
export type IdCardDispositionMode = 'attachment' | 'inline';

export interface IdCardLayoutField {
  id: string;
  label: string;
  type: IdCardFieldType;
  xPct: number;
  yPct: number;
  scale: number;
  widthPct?: number;
  heightPct?: number;
  visible?: boolean;
  text: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  align?: 'center' | 'left' | 'right';
  letterSpacing?: string;
  baseEm?: number;
  maxWidthPct?: number;
  shape?: IdCardPhotoShape;
  borderRadiusPct?: number;
  borderColor?: string;
  borderWidth?: number;
}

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
  isLayoutInherited?: boolean;
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
  isActive: boolean;
  updatedAt: string | null;
}

export interface UpsertIdCardSettingBody {
  officeLocationId?: string | null;
  frontTemplateFileId?: string | null;
  backTemplateFileId?: string | null;
  frontLayout?: IdCardLayoutField[];
  backLayout?: IdCardLayoutField[];
  isActive?: boolean;
}

export interface SaveIdCardLayoutBody {
  officeLocationId?: string | null;
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
}

export interface IdCardLayoutResponse {
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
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
  startDate: string | null;
  endDate: string | null;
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
  applicationStatus?: string | null;
  profile: InternIdCardProfileData | null;
  setting: {
    frontTemplateUrl: string | null;
    backTemplateUrl: string | null;
    frontLayout: IdCardLayoutField[];
    backLayout: IdCardLayoutField[];
  };
}
