/**
 * Domain types & constants modul IoT RFID Smart Card (Backend).
 * Seluruh kontrak lintas-aplikasi (enums, DTO, feedback, wire responses)
 * di-re-export dari sumber kebenaran tunggal `@simad/shared/iot`.
 */
export * from '@simad/shared/iot';

export interface GeneratedIotApiKey {
  rawKey: string;
  prefix: string;
  hash: string;
}

export interface AuthenticatedIotDevice {
  id: string;
  deviceCode: string | null;
  chipId: string | null;
  name: string;
  officeLocationId: string | null;
  officeName: string | null;
  provisioningStatus: string;
  mode: string;
  isActive: boolean;
  firmwareVersion: string | null;
}

export interface IotRequestMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}
