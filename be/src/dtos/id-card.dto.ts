import { t } from 'elysia';

export const IdCardInternshipIdParam = t.Object({
  internshipId: t.String({ format: 'uuid' }),
});

export const IdCardOfficeQuery = t.Object({
  officeLocationId: t.Optional(t.String({ format: 'uuid' })),
});

export const IdCardDownloadQuery = t.Object({
  layout: t.Optional(t.UnionEnum(['card', 'a4'])),
  disposition: t.Optional(t.UnionEnum(['attachment', 'inline'])),
});

export const UpsertIdCardSettingDto = t.Object({
  officeLocationId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  frontTemplateFileId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  backTemplateFileId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  frontLayout: t.Optional(t.Array(t.Any(), { maxItems: 40 })),
  backLayout: t.Optional(t.Array(t.Any(), { maxItems: 40 })),
  isActive: t.Optional(t.Boolean()),
});

export const SaveIdCardLayoutDto = t.Object({
  officeLocationId: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
  frontLayout: t.Array(t.Any(), { minItems: 1, maxItems: 40 }),
  backLayout: t.Array(t.Any(), { maxItems: 40 }),
});
