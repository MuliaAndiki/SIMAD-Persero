/**
 * Kontrak bersama modul ID Card (Backend & Frontend).
 */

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

export interface IdCardLayoutResponse {
  frontLayout: IdCardLayoutField[];
  backLayout: IdCardLayoutField[];
}

export interface IdCardSettingResponse<TDate = string> {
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
  updatedAt: TDate | null;
}

export interface UpsertIdCardSettingBody<TLayout = IdCardLayoutField[]> {
  officeLocationId?: string | null;
  frontTemplateFileId?: string | null;
  backTemplateFileId?: string | null;
  frontLayout?: TLayout;
  backLayout?: TLayout;
  isActive?: boolean;
}

export interface SaveIdCardLayoutBody<TLayout = IdCardLayoutField[]> {
  officeLocationId?: string | null;
  frontLayout: TLayout;
  backLayout: TLayout;
}

export interface InternIdCardProfileData<TDate = string> {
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
  startDate: TDate | null;
  endDate: TDate | null;
  periodText: string;
}

export interface InternRfidConnectionCard<TDate = string> {
  id: string;
  uid: string;
  label: string | null;
  status: string;
  issuedAt: TDate | null;
  revokedAt: TDate | null;
  revokeReason: string | null;
}

export interface InternRfidOfficeReader<TDate = string> {
  id: string;
  name: string;
  isOnline: boolean;
  mode: string;
  lastSeenAt: TDate | null;
}

export interface InternRfidLastTap<TDate = string> {
  id: string;
  action: string;
  result: string;
  reasonCode: string | null;
  deviceName: string | null;
  tappedAt: TDate;
}

export interface InternRfidConnectionInfo<TDate = string> {
  isBound: boolean;
  card: InternRfidConnectionCard<TDate> | null;
  readersTotal: number;
  readersOnline: number;
  readers: InternRfidOfficeReader<TDate>[];
  lastTap: InternRfidLastTap<TDate> | null;
}

export interface MyIdCardResponse<TDate = string> {
  eligible: boolean;
  canDownload: boolean;
  reason?: string;
  missingFields: Array<'photo' | 'studentNumber' | 'institutionLogo'>;
  hasPhoto: boolean;
  hasInstitutionLogo: boolean;
  internshipStatus: string | null;
  applicationStatus?: string | null;
  profile: InternIdCardProfileData<TDate> | null;
  setting: {
    frontTemplateUrl: string | null;
    backTemplateUrl: string | null;
    frontLayout: IdCardLayoutField[];
    backLayout: IdCardLayoutField[];
  };
  rfidConnection?: InternRfidConnectionInfo<TDate> | null;
}
