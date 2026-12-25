/**
 * Types modul ID Card (Backend).
 * Kontrak bersama di-re-export dari `@simad/shared/id-card` dengan spesialisasi
 * tipe tanggal `Date` dan payload mentah `unknown` sebelum sanitasi.
 */
import type {
  IdCardSettingResponse as SharedIdCardSettingResponse,
  InternIdCardProfileData as SharedInternIdCardProfileData,
  MyIdCardResponse as SharedMyIdCardResponse,
  SaveIdCardLayoutBody as SharedSaveIdCardLayoutBody,
  UpsertIdCardSettingBody as SharedUpsertIdCardSettingBody,
} from '@simad/shared/id-card';

export type {
  IdCardDispositionMode,
  IdCardFieldType,
  IdCardLayoutField,
  IdCardLayoutResponse,
  IdCardPhotoShape,
  IdCardPrintLayoutMode,
  IdCardSide,
  IdCardTemplateFileSummary,
} from '@simad/shared/id-card';

export type IdCardSettingResponse = SharedIdCardSettingResponse<Date>;
export type UpsertIdCardSettingBody = SharedUpsertIdCardSettingBody<unknown>;
export type SaveIdCardLayoutBody = SharedSaveIdCardLayoutBody<unknown>;
export type InternIdCardProfileData = SharedInternIdCardProfileData<Date>;
export type MyIdCardResponse = SharedMyIdCardResponse<Date>;
