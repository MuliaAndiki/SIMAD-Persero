/**
 * Types modul Certificate (Backend).
 * Enum, DTO request/query, & layout fields di-re-export dari `@simad/shared/certificate`.
 * Tipe respons dengan `Date` Prisma dipertahankan di file ini.
 */
import type {
  CertificateApprovalStatusValue,
  SaveCertificateLayoutBody as SharedSaveCertificateLayoutBody,
} from '@simad/shared/certificate';
import type {
  ICertificate,
  ICertificateTemplate,
  IDepartment,
  IFile,
  IInternProfile,
  IInternship,
  IUser,
} from './models.types';

export {
  CertificateApprovalStatus,
  type ApproveCertificateBody,
  type CertificateApprovalStatusValue,
  type CertificateLayoutField,
  type CertificateParams,
  type CertificateQuery,
  type CertificateSettingsResponse,
  type CertificateVerifyParams,
  type CertificateVerifyResponse,
  type CertificateVerifyResultData,
  type GenerateCertificateBody,
  type OfficeCertificateSettingResponse,
  type RejectCertificateBody,
  type UpdateCertificateSettingsBody,
  type UpsertCertificateSettingBody,
  type UpsertOfficeCertificateSettingBody,
} from '@simad/shared/certificate';

/** PATCH /certificate-settings/layout body (backend menerima payload mentah sebelum sanitasi). */
export type SaveCertificateLayoutBody = SharedSaveCertificateLayoutBody<unknown>;

/** Serialized certificate returned to clients. */
export type CertificateResponse = {
  id: ICertificate['id'];
  internshipId: ICertificate['internshipId'];
  certificateNumber: ICertificate['certificateNumber'];
  templateId: ICertificate['templateId'];
  fileId: ICertificate['fileId'];
  fileUrl: string | null;
  approvalStatus?: CertificateApprovalStatusValue | string;
  approvedById?: string | null;
  approvedAt?: Date | null;
  rejectionReason?: string | null;
  evaluationId?: string | null;
  generatedById: ICertificate['generatedById'];
  generatedBy: string | null;
  generatedAt: ICertificate['generatedAt'];
  verificationToken: ICertificate['verificationToken'];
  fileExpiresAt: ICertificate['fileExpiresAt'];
  fileDeletedAt: ICertificate['fileDeletedAt'];
  hasActiveFile: boolean;
  createdAt: ICertificate['createdAt'];
  internship?: {
    id: IInternship['id'];
    status: IInternship['status'];
    actualStartDate: IInternship['actualStartDate'];
    actualEndDate: IInternship['actualEndDate'];
    department: Pick<IDepartment, 'id' | 'code' | 'name'> | null;
    officeLocation?: { id: string; name: string } | null;
    intern: {
      id: IUser['id'];
      fullName: IUser['fullName'];
      email: IUser['email'];
      studentNumber: IInternProfile['studentNumber'] | null;
    } | null;
    evaluation?: {
      id: string;
      finalScore: number;
      grade: string;
      status: string;
    } | null;
  } | null;
};

/** Detail sertifikat (17.3) — termasuk file & template. */
export type CertificateDetailResponse = CertificateResponse & {
  file?: {
    id: IFile['id'];
    originalName: IFile['originalName'];
    fileName: IFile['fileName'];
    mimeType: IFile['mimeType'];
    size: number | null;
    url: IFile['url'];
  } | null;
  template?: {
    id: ICertificateTemplate['id'];
    name: ICertificateTemplate['name'];
    isDefault: ICertificateTemplate['isDefault'];
  } | null;
};
