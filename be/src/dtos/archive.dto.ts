import { t } from 'elysia';

export const ArchiveQueryDto = t.Object({
  page: t.Optional(t.Numeric({ minimum: 1 })),
  limit: t.Optional(t.Numeric({ minimum: 1, maximum: 100 })),
  keyword: t.Optional(t.String()),
  institutionId: t.Optional(t.String({ format: 'uuid' })),
  educationLevelId: t.Optional(t.String({ format: 'uuid' })),
  officeLocationId: t.Optional(t.String({ format: 'uuid' })),
  departmentId: t.Optional(t.String({ format: 'uuid' })),
  year: t.Optional(t.Numeric({ minimum: 2000, maximum: 2100 })),
  status: t.Optional(
    t.Union([
      t.Literal('ALL_FINISHED'),
      t.Literal('ARCHIVED'),
      t.Literal('COMPLETED'),
      t.Literal('CERTIFICATE_GENERATED'),
      t.Literal('ELIGIBLE_CRON'),
    ]),
  ),
  grade: t.Optional(t.String({ maxLength: 10 })),
});

export const RunArchiveBodyDto = t.Optional(
  t.Object({
    internshipId: t.Optional(t.String({ format: 'uuid' })),
    limit: t.Optional(t.Numeric({ minimum: 1, maximum: 200 })),
  }),
);
