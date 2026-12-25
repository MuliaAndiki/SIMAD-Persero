/**
 * Kontrak bersama modul Internship Application (Backend & Frontend).
 * Source: docs/07-api-specification.md §14, docs/05-state-machine.md §8.
 */
import type { IInternshipApplication } from './models';

export const ApplicationStatus = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER_REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  RESUBMITTED: 'RESUBMITTED',
} as const;

export type ApplicationStatusValue = (typeof ApplicationStatus)[keyof typeof ApplicationStatus];

/** Statuses considered "active" — only one active application per intern. */
export const ACTIVE_APPLICATION_STATUSES: ApplicationStatusValue[] = [
  ApplicationStatus.DRAFT,
  ApplicationStatus.SUBMITTED,
  ApplicationStatus.UNDER_REVIEW,
  ApplicationStatus.APPROVED,
  ApplicationStatus.RESUBMITTED,
];

/** Valid status transitions (current -> allowed next). */
export const APPLICATION_TRANSITIONS: Record<ApplicationStatusValue, ApplicationStatusValue[]> = {
  [ApplicationStatus.DRAFT]: [ApplicationStatus.SUBMITTED],
  [ApplicationStatus.SUBMITTED]: [ApplicationStatus.UNDER_REVIEW],
  [ApplicationStatus.UNDER_REVIEW]: [ApplicationStatus.APPROVED, ApplicationStatus.REJECTED],
  [ApplicationStatus.APPROVED]: [],
  [ApplicationStatus.REJECTED]: [ApplicationStatus.RESUBMITTED],
  [ApplicationStatus.RESUBMITTED]: [ApplicationStatus.SUBMITTED],
};

export const ApplicationDocumentType = {
  CV: 'CV',
  FACULTY_REQUEST_LETTER: 'FACULTY_REQUEST_LETTER',
  OTHER: 'OTHER',
} as const;

export type ApplicationDocumentTypeValue =
  (typeof ApplicationDocumentType)[keyof typeof ApplicationDocumentType];

/** POST /applications body — tanggal dikirim sebagai ISO string (API layer). */
export interface CreateApplicationBody {
  requestedStartDate: string;
  requestedEndDate: string;
  motivation?: string;
  coverLetterFileId?: string;
  cvFileId?: string;
  facultyLetterFileId?: string;
  officeLocationId: string;
}

/** PATCH /applications/:id body (draft edit) */
export type UpdateApplicationBody = Partial<CreateApplicationBody>;

/** PATCH /applications/:id/approve body */
export interface ApproveApplicationBody {
  departmentId: string;
  officeLocationId?: string;
  supervisorId: string;
  actualStartDate: string;
  actualEndDate?: string;
  notes?: string;
}

/** PATCH /applications/:id/reject body */
export interface RejectApplicationBody {
  reason: string;
}

export interface ApplicationParams {
  id: string;
}

/** GET /applications query (HR list) */
export interface ApplicationQuery {
  page?: number;
  limit?: number;
  status?: ApplicationStatusValue;
  keyword?: string;
  institution?: string;
  departmentId?: string;
  officeLocationId?: string;
}

// ── Wire Reference Types ─────────────────────────────────────────────────────

export interface ApplicationFileRef {
  id: string;
  originalName: string;
  mimeType: string;
  url: string;
  size?: number | null;
}

export interface ApplicationDocumentItem {
  id: string;
  applicationId: string;
  fileId: string;
  type: ApplicationDocumentTypeValue | string;
  createdAt: string;
  file?: ApplicationFileRef | null;
}

export interface ApplicationUserRef {
  id: string;
  fullName: string;
  email: string;
}

export interface ApplicationOfficeRef {
  id: string;
  name: string | null;
  address?: string | null;
}

export interface ApplicationInternProfile {
  id: string;
  studentNumber: string;
  user: ApplicationUserRef;
  institution: { id: string; name: string } | null;
  major: { id: string; name: string } | null;
  phone?: string | null;
  profileSkills?: {
    skill: { id: string; name: string; category: string; icon?: string | null };
  }[];
}

export interface ApplicationResponse extends Omit<IInternshipApplication, 'status'> {
  status: ApplicationStatusValue | null;
  actualStartDate?: string | null;
  actualEndDate?: string | null;
  introductionLetterFile?: ApplicationFileRef | null;
  documents?: ApplicationDocumentItem[];
  internProfile?: ApplicationInternProfile | null;
  reviewedBy?: ApplicationUserRef | null;
  officeLocation?: ApplicationOfficeRef | null;
  internship?: {
    id: string;
    status: string | null;
    department?: { id: string; name: string; code?: string } | null;
  } | null;
}

export type ApproveApplicationResponse = ApplicationResponse;
