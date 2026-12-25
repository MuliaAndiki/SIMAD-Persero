import { t } from 'elysia';

/**
 * DTO (Data Transfer Object) modul IoT RFID Hybrid Attendance.
 * Dipisahkan dari route handler agar skema validasi TypeBox tetap terpusat
 * dan mudah diuji secara independen.
 */

const IotDeviceModeSchema = t.Union([t.Literal('ATTENDANCE'), t.Literal('ENROLLMENT')]);
const RfidCardStatusSchema = t.Union([
  t.Literal('ACTIVE'),
  t.Literal('INACTIVE'),
  t.Literal('LOST'),
  t.Literal('REVOKED'),
]);

// ─── ESP32-S3 Gateway DTOs ───────────────────────────────────────────────────

// POST /api/v1/iot/provision/poll
export const IotProvisionPollDto = t.Object({
  chipId: t.String({
    minLength: 4,
    maxLength: 64,
    description: 'Identitas chip unik ESP32-S3 (eFuse MAC / Chip ID)',
  }),
  firmwareVersion: t.Optional(t.String({ maxLength: 40 })),
  ipAddress: t.Optional(t.String({ maxLength: 100 })),
});

// POST /api/v1/iot/heartbeat
export const IotHeartbeatDto = t.Optional(
  t.Object({
    firmwareVersion: t.Optional(t.String({ maxLength: 40 })),
    ipAddress: t.Optional(t.String({ maxLength: 100 })),
    wifiRssi: t.Optional(t.Number({ minimum: -120, maximum: 0 })),
  }),
);

// POST /api/v1/iot/attendance/tap
// minLength: 1 agar UID rusak/tidak valid tetap diproses IotAttendanceService
// untuk dicatat ke IotAttendanceLog (INVALID_UID) & mengembalikan feedback OLED/DFPlayer.
export const IotAttendanceTapDto = t.Object({
  uid: t.String({
    minLength: 1,
    maxLength: 64,
    description: 'UID heksadesimal kartu RFID ISO/IEC 14443A',
  }),
  deviceCode: t.Optional(t.String({ maxLength: 64 })),
  timestamp: t.Optional(t.Union([t.String(), t.Number()])),
});

// ─── Admin / Receptionist Device DTOs ────────────────────────────────────────

export const IotDeviceParamsDto = t.Object({
  deviceId: t.String({ minLength: 1, description: 'UUID perangkat IoT' }),
});

export const IotDeviceQueryDto = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  officeLocationId: t.Optional(t.String()),
  provisioningStatus: t.Optional(t.String()),
  isActive: t.Optional(t.Union([t.Boolean(), t.String()])),
  mode: t.Optional(t.String()),
  search: t.Optional(t.String()),
});

export const IotLatestScanQueryDto = t.Object({
  windowSeconds: t.Optional(t.Numeric({ minimum: 5, maximum: 300 })),
});

export const CreateIotDeviceDto = t.Object({
  name: t.String({ minLength: 2, maxLength: 150 }),
  officeLocationId: t.String({ minLength: 1 }),
  deviceCode: t.Optional(t.String({ minLength: 3, maxLength: 50 })),
  mode: t.Optional(IotDeviceModeSchema),
  isActive: t.Optional(t.Boolean()),
  firmwareVersion: t.Optional(t.String({ maxLength: 40 })),
});

export const ClaimIotDeviceDto = t.Object({
  claimCode: t.String({ minLength: 4, maxLength: 12 }),
  name: t.String({ minLength: 2, maxLength: 150 }),
  officeLocationId: t.String({ minLength: 1 }),
  deviceCode: t.Optional(t.String({ minLength: 3, maxLength: 50 })),
});

export const UpdateIotDeviceDto = t.Partial(
  t.Object({
    name: t.String({ minLength: 2, maxLength: 150 }),
    officeLocationId: t.String({ minLength: 1 }),
    isActive: t.Boolean(),
    mode: IotDeviceModeSchema,
    firmwareVersion: t.String({ maxLength: 40 }),
  }),
);

export const ToggleIotDeviceModeDto = t.Object({
  mode: IotDeviceModeSchema,
});

// ─── Admin / Receptionist RFID Card DTOs ─────────────────────────────────────

export const RfidCardParamsDto = t.Object({
  cardId: t.String({ minLength: 1, description: 'UUID kartu RFID' }),
});

export const RfidCardQueryDto = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  status: t.Optional(t.String()),
  internProfileId: t.Optional(t.String()),
  officeLocationId: t.Optional(t.String()),
  search: t.Optional(t.String()),
});

export const CreateRfidCardDto = t.Object({
  uid: t.String({ minLength: 1, maxLength: 64 }),
  internProfileId: t.Optional(t.Union([t.String({ minLength: 1 }), t.Null()])),
  label: t.Optional(t.String({ maxLength: 100 })),
  replaceExisting: t.Optional(t.Boolean()),
});

export const UpdateRfidCardDto = t.Object({
  internProfileId: t.Optional(t.Union([t.String({ minLength: 1 }), t.Null()])),
  label: t.Optional(t.Union([t.String({ maxLength: 100 }), t.Null()])),
  status: t.Optional(RfidCardStatusSchema),
  replaceExisting: t.Optional(t.Boolean()),
});

export const RevokeRfidCardDto = t.Optional(
  t.Object({
    status: t.Optional(t.Union([t.Literal('REVOKED'), t.Literal('LOST')])),
    reason: t.Optional(t.String({ maxLength: 500 })),
  }),
);

// ─── IoT Logs & Reliability Metrics DTO ──────────────────────────────────────

export const IotLogQueryDto = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  deviceId: t.Optional(t.String()),
  rfidCardId: t.Optional(t.String()),
  internshipId: t.Optional(t.String()),
  officeLocationId: t.Optional(t.String()),
  action: t.Optional(t.String()),
  result: t.Optional(t.String()),
  reasonCode: t.Optional(t.String()),
  startDate: t.Optional(t.String()),
  endDate: t.Optional(t.String()),
  search: t.Optional(t.String()),
});
