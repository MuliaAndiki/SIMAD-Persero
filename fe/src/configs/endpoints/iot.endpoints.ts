/**
 * Endpoints untuk modul IoT RFID & Hybrid Attendance — HR Admin, Resepsionis, Mentor.
 * Selaras dengan be/src/routes/iotAdminRoutes.ts (/api/v1/iot/*).
 */
export const IOT_ENDPOINTS = {
  DEVICES: '/iot/devices',
  DEVICE_DETAIL: (deviceId: string) => `/iot/devices/${deviceId}`,
  DEVICE_CLAIM: (deviceId: string) => `/iot/devices/${deviceId}/claim`,
  DEVICE_MODE: (deviceId: string) => `/iot/devices/${deviceId}/mode`,
  DEVICE_ROTATE_KEY: (deviceId: string) => `/iot/devices/${deviceId}/rotate-key`,
  DEVICE_LATEST_SCAN: (deviceId: string) => `/iot/devices/${deviceId}/latest-scan`,
  CARDS: '/iot/cards',
  CARD_DETAIL: (cardId: string) => `/iot/cards/${cardId}`,
  CARD_REVOKE: (cardId: string) => `/iot/cards/${cardId}/revoke`,
  LOGS: '/iot/logs',
} as const;
