import type { IdCardDispositionMode, IdCardPrintLayoutMode } from '@/types/api/id-card.types';

export const ID_CARD_ENDPOINTS = {
  /** GET /id-cards/me (INTERN) */
  MY: '/id-cards/me',
  /** GET /id-cards/me/download?layout=card|a4&disposition=attachment|inline (INTERN) */
  DOWNLOAD_MY: (
    layout: IdCardPrintLayoutMode = 'card',
    disposition: IdCardDispositionMode = 'attachment',
  ) => `/id-cards/me/download?layout=${layout}&disposition=${disposition}`,
  /** GET /id-cards/:internshipId/download?layout=card|a4&disposition=attachment|inline (HR_ADMIN, SUPERVISOR) */
  DOWNLOAD_INTERN: (
    internshipId: string,
    layout: IdCardPrintLayoutMode = 'card',
    disposition: IdCardDispositionMode = 'attachment',
  ) => `/id-cards/${internshipId}/download?layout=${layout}&disposition=${disposition}`,
  /** GET /id-card-settings (HR_ADMIN) */
  SETTINGS_LIST: '/id-card-settings',
  /** GET /id-card-settings/effective?officeLocationId= (HR_ADMIN) */
  SETTINGS_EFFECTIVE: (officeLocationId?: string | null) =>
    officeLocationId
      ? `/id-card-settings/effective?officeLocationId=${encodeURIComponent(officeLocationId)}`
      : '/id-card-settings/effective',
  /** POST / PATCH /id-card-settings (HR_ADMIN) */
  SETTINGS_UPSERT: '/id-card-settings',
  /** GET /id-card-settings/layout?officeLocationId= (HR_ADMIN) */
  LAYOUT_GET: (officeLocationId?: string | null) =>
    officeLocationId
      ? `/id-card-settings/layout?officeLocationId=${encodeURIComponent(officeLocationId)}`
      : '/id-card-settings/layout',
  /** PATCH /id-card-settings/layout (HR_ADMIN) */
  LAYOUT_SAVE: '/id-card-settings/layout',
} as const;
