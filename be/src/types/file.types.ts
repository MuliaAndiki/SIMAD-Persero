/**
 * Types modul File (Backend).
 * Params & `UploadR2Folder` di-re-export dari `@simad/shared/file`.
 */
import type { UploadR2Folder } from '@simad/shared/file';
import type { IFile } from './models.types';

export {
  ALLOWED_R2_FOLDERS,
  type FileParams,
  type UploadR2Folder,
} from '@simad/shared/file';

/** Input upload dari service layer (buffer hasil parsing multipart). */
export type UploadFileInput = {
  originalName: string;
  mimeType: string;
  size: number;
  buffer: Buffer;
  folder?: UploadR2Folder;
};

export type FileResponse = Omit<IFile, 'deletedAt' | 'size'> & {
  /** `BigInt` DB dikonversi ke `number` oleh serializer. */
  size: number | null;
};
