import { t } from 'elysia';

// GET /institutions
export const InstitutionQueryDto = t.Object({
  page: t.Optional(t.Number({ minimum: 1, description: 'Halaman' })),
  limit: t.Optional(
    t.Number({
      minimum: 1,
      maximum: 100,
      description: 'Jumlah data per halaman',
    }),
  ),
  keyword: t.Optional(t.String({ description: 'Kata kunci pencarian' })),
  educationLevelId: t.Optional(t.String({ description: 'Filter ID Tingkat Pendidikan' })),
  province: t.Optional(t.String({ description: 'Filter nama provinsi' })),
  city: t.Optional(t.String({ description: 'Filter nama kota/kabupaten' })),
  verificationStatus: t.Optional(
    t.String({
      description: 'Filter status verifikasi (khusus HR Admin): VERIFIED | PENDING | REJECTED',
    }),
  ),
});

// GET /institutions/:institutionId
export const InstitutionParamsDto = t.Object({
  institutionId: t.String({ description: 'ID institusi' }),
});

// POST /institutions
export const CreateInstitutionDto = t.Object({
  name: t.String({ minLength: 2, maxLength: 200, description: 'Nama universitas / sekolah' }),
  shortName: t.Optional(t.String({ maxLength: 100, description: 'Singkatan / akronim' })),
  educationLevelId: t.Optional(t.String({ description: 'ID Tingkat Pendidikan' })),
  province: t.Optional(t.String({ maxLength: 100, description: 'Provinsi' })),
  city: t.Optional(t.String({ maxLength: 100, description: 'Kota / Kabupaten' })),
  logo: t.Optional(t.String({ maxLength: 500, description: 'URL Logo Institusi' })),
});

// POST /institutions/propose (INTERN)
export const ProposeInstitutionDto = t.Object({
  name: t.String({ minLength: 3, maxLength: 200, description: 'Nama lengkap kampus / sekolah' }),
  shortName: t.Optional(t.String({ maxLength: 100, description: 'Singkatan / akronim' })),
  educationLevelId: t.String({ format: 'uuid', description: 'ID Tingkat Pendidikan (wajib)' }),
  province: t.Optional(t.String({ maxLength: 100, description: 'Provinsi' })),
  city: t.Optional(t.String({ maxLength: 100, description: 'Kota / Kabupaten' })),
  logo: t.Optional(t.String({ maxLength: 500, description: 'URL Logo Institusi (.webp)' })),
});

// PUT /institutions/:institutionId
export const UpdateInstitutionDto = t.Partial(CreateInstitutionDto);

// PATCH /institutions/:institutionId/verify (HR_ADMIN)
export const VerifyInstitutionDto = t.Partial(CreateInstitutionDto);

// POST /institutions/:institutionId/merge (HR_ADMIN)
export const MergeInstitutionDto = t.Object({
  targetInstitutionId: t.String({
    format: 'uuid',
    description: 'ID institusi tujuan terverifikasi untuk penggabungan data',
  }),
});
