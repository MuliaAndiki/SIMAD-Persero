import { t } from 'elysia';

// ── Query ──────────────────────────────────────────────────────────────

export const ReportingQuery = t.Object({
  officeLocationId: t.Optional(t.String()),
  departmentId: t.Optional(t.String()),
  internshipId: t.Optional(t.String()),
  month: t.Optional(t.Numeric({ minimum: 1, maximum: 12 })),
  year: t.Optional(t.Numeric()),
  format: t.Optional(t.String()),
  page: t.Optional(t.Numeric({ minimum: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
});

export const InternshipReportQueryDto = t.Object({
  status: t.Optional(t.String({ maxLength: 40 })),
  officeLocationId: t.Optional(t.String()),
  departmentId: t.Optional(t.String()),
  search: t.Optional(t.String({ maxLength: 120 })),
});

export const CertificateReportQueryDto = t.Object({
  departmentId: t.Optional(t.String()),
  officeLocationId: t.Optional(t.String()),
  internshipStatus: t.Optional(t.String({ maxLength: 40 })),
  retentionStatus: t.Optional(
    t.Union([t.Literal('ALL'), t.Literal('ACTIVE'), t.Literal('WARNING'), t.Literal('EXPIRED')]),
  ),
  search: t.Optional(t.String({ maxLength: 120 })),
});
