/**
 * Kontrak bersama modul File & Object Storage R2 (Backend & Frontend).
 */
import type { IFile } from './models';

export const ALLOWED_R2_FOLDERS = [
  'avatars',
  'cv',
  'surat-pengantar',
  'univImage',
  'skillImage',
  'certificate-templates',
  'id-card-templates',
  'signatures',
  'sertifikat',
  'fileuniv',
  'corrections',
] as const;

export type UploadR2Folder = (typeof ALLOWED_R2_FOLDERS)[number];

export interface FileParams {
  fileId: string;
}

/** Metadata file hasil upload / detail JSON wire (POST /files/upload, GET /files/:fileId). */
export interface FileResponse
  extends Pick<
    IFile,
    | 'id'
    | 'originalName'
    | 'fileName'
    | 'mimeType'
    | 'extension'
    | 'size'
    | 'storageProvider'
    | 'publicId'
    | 'url'
    | 'uploadedById'
    | 'createdAt'
  > {}
