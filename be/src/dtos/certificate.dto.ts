import { t } from 'elysia';

// ── Params ─────────────────────────────────────────────────────────────

export const CertificateIdParam = t.Object({
  certificateId: t.String({ format: 'uuid' }),
});

export const CertificateParamId = t.Object({
  id: t.String({ format: 'uuid' }),
});

export const OfficeLocationIdParam = t.Object({
  officeLocationId: t.String({ format: 'uuid' }),
});

export const CertificateVerifyParam = t.Object({
  verificationCode: t.String({ minLength: 1 }),
});

// ── Body Schemas ───────────────────────────────────────────────────────

export const GenerateCertificateDto = t.Object({
  internshipId: t.String({ format: 'uuid' }),
});

export const ApproveCertificateDto = t.Object({
  notes: t.Optional(t.String()),
});

export const RejectCertificateDto = t.Object({
  reason: t.String({ minLength: 3 }),
});

const CERT_NUMBER_FORMAT_PATTERN = '^[A-Za-z0-9/_{}. -]+$';

export const UpsertCertificateSettingDto = t.Object({
  officeLocationId: t.String({ format: 'uuid' }),
  signerName: t.String({ minLength: 2, maxLength: 150 }),
  signerRole: t.String({ minLength: 2, maxLength: 150 }),
  stampFileId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  templateFileId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  layout: t.Optional(t.Nullable(t.Array(t.Any(), { maxItems: 60 }))),
  certificateNumberFormat: t.Optional(
    t.String({ minLength: 3, maxLength: 100, pattern: CERT_NUMBER_FORMAT_PATTERN }),
  ),
  isActive: t.Optional(t.Boolean()),
});

export const UpdateCertificateSettingsDto = t.Object({
  signerName: t.Optional(t.String({ minLength: 2, maxLength: 150 })),
  signerRole: t.Optional(t.String({ minLength: 2, maxLength: 150 })),
  templateFileId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  templateUrl: t.Optional(t.String({ maxLength: 1000 })),
  certificateNumberFormat: t.Optional(
    t.String({ minLength: 3, maxLength: 100, pattern: CERT_NUMBER_FORMAT_PATTERN }),
  ),
});

export const SaveCertificateLayoutDto = t.Object({
  officeLocationId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  fields: t.Array(t.Any(), { minItems: 1, maxItems: 60 }),
});

export const CertificateLayoutQuery = t.Object({
  officeLocationId: t.Optional(t.String({ format: 'uuid' })),
});

// ── Query Schemas ──────────────────────────────────────────────────────

export const CertificateListQuery = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  approvalStatus: t.Optional(t.String()),
  officeLocationId: t.Optional(t.String()),
  departmentId: t.Optional(t.String()),
  keyword: t.Optional(t.String()),
});
