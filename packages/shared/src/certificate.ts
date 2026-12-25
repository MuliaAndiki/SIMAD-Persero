/**
 * Kontrak bersama modul Certificate & Certificate Settings (Backend & Frontend).
 */
import type { ICertificate } from './models';

export const CertificateApprovalStatus = {
  WAITING_EVALUATION: 'WAITING_EVALUATION',
  WAITING_APPROVAL: 'WAITING_APPROVAL',
  APPROVED: 'APPROVED',
  GENERATED: 'GENERATED',
  REJECTED: 'REJECTED',
} as const;

export type CertificateApprovalStatusValue =
  (typeof CertificateApprovalStatus)[keyof typeof CertificateApprovalStatus];

export interface GenerateCertificateBody {
  internshipId: string;
}

export interface ApproveCertificateBody {
  notes?: string;
}

export interface RejectCertificateBody {
  reason: string;
}

export interface CertificateParams {
  certificateId: string;
}

export interface CertificateVerifyParams {
  verificationCode: string;
}

export interface CertificateLayoutField {
  id: string;
  label: string;
  type: 'system' | 'custom' | 'qr';
  xPct: number;
  yPct: number;
  scale: number;
  text: string;
  visible?: boolean;
  maxWidthPct?: number;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  uppercase?: boolean;
  align?: 'center' | 'left' | 'right';
  letterSpacing?: string;
  baseEm?: number;
}

export interface CertificateSettingsResponse {
  id?: string | null;
  signerName: string;
  signerRole: string;
  templateFileId?: string | null;
  templateFile?: {
    id: string;
    url: string;
    originalName: string;
  } | null;
  templateUrl?: string | null;
  certificateNumberFormat?: string;
  layout?: CertificateLayoutField[];
  isActive?: boolean;
}

export interface OfficeCertificateSettingResponse {
  id: string | null;
  officeLocationId: string | null;
  signerName: string;
  signerRole: string;
  stampFileId?: string | null;
  templateFileId?: string | null;
  templateUrl?: string | null;
  isTemplateInherited?: boolean;
  layout?: CertificateLayoutField[];
  isLayoutInherited?: boolean;
  certificateNumberFormat: string;
  isActive: boolean;
  officeLocation?: {
    id: string;
    name: string | null;
    address: string | null;
  } | null;
  stampFile?: {
    id: string;
    url: string;
    originalName: string;
  } | null;
  templateFile?: {
    id: string;
    url: string;
    originalName: string;
  } | null;
}

export interface UpsertCertificateSettingBody {
  officeLocationId: string;
  signerName: string;
  signerRole: string;
  stampFileId?: string | null;
  templateFileId?: string | null;
  layout?: unknown;
  certificateNumberFormat?: string;
  isActive?: boolean;
}

export interface UpsertOfficeCertificateSettingBody {
  officeLocationId: string;
  signerName: string;
  signerRole: string;
  stampFileId?: string | null;
  templateFileId?: string | null;
  certificateNumberFormat?: string;
  layout?: CertificateLayoutField[];
  isActive?: boolean;
}

export interface UpdateCertificateSettingsBody {
  signerName?: string;
  signerRole?: string;
  templateFileId?: string | null;
  templateUrl?: string | null;
  certificateNumberFormat?: string;
  layout?: CertificateLayoutField[];
}

export interface SaveCertificateLayoutBody<TFields = CertificateLayoutField[]> {
  officeLocationId?: string | null;
  fields: TFields;
}

export interface CertificateQuery {
  page?: number;
  limit?: number;
  status?: string;
  approvalStatus?: CertificateApprovalStatusValue | string;
  officeLocationId?: string;
  departmentId?: string;
  keyword?: string;
}

export interface CertificateVerifyResultData {
  certificateNumber: string | null;
  verificationCode: string | null;
  recipientName: string;
  studentNumber: string;
  institutionName: string;
  majorName: string;
  department: string;
  officeLocation: string;
  unitName: string;
  signerName: string;
  signerRole: string;
  period: {
    startDate: string | null;
    endDate: string | null;
  };
  evaluation: {
    grade: string | null;
    finalScore: number;
  } | null;
  issuedAt: string | null;
  pdfAvailable: boolean;
  fileExpiresAt: string | null;
  fileDeletedAt: string | null;
}

export interface CertificateVerifyResponse {
  valid: boolean;
  message: string;
  certificate: CertificateVerifyResultData | null;
}

/** Sertifikat hasil serialisasi JSON HTTP */
export interface CertificateResponse
  extends Omit<
    ICertificate,
    | 'internshipId'
    | 'certificateNumber'
    | 'templateId'
    | 'fileId'
    | 'generatedById'
    | 'generatedAt'
    | 'verificationToken'
    | 'createdAt'
  > {
  internshipId: string;
  certificateNumber: string;
  templateId: string;
  fileId: string;
  fileUrl: string | null;
  approvalStatus?: CertificateApprovalStatusValue | string;
  approvedById?: string | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  evaluationId?: string | null;
  generatedById: string | null;
  generatedBy: string | null;
  generatedAt: string | null;
  verificationToken: string | null;
  fileExpiresAt: string | null;
  fileDeletedAt: string | null;
  hasActiveFile: boolean;
  createdAt: string;
  internship?: {
    id: string;
    status: string | null;
    actualStartDate: string | null;
    actualEndDate: string | null;
    department: { id: string; code: string; name: string | null } | null;
    officeLocation?: { id: string; name: string | null } | null;
    intern: {
      id: string;
      fullName: string;
      email: string;
      studentNumber: string | null;
    } | null;
    evaluation?: {
      id: string;
      finalScore: number;
      grade: string | null;
      status: string;
    } | null;
  } | null;
}

/** Detail sertifikat (GET /certificates/:certificateId) — termasuk file & template. */
export interface CertificateDetailResponse extends CertificateResponse {
  file?: {
    id: string;
    originalName: string;
    fileName: string;
    mimeType: string;
    size: number | null;
    url: string;
  } | null;
  template?: {
    id: string;
    name: string;
    isDefault: boolean;
  } | null;
}
