import { t } from 'elysia';

// ─── Path Params ─────────────────────────────────────────────────
export const InternshipIdParam = t.Object({
  id: t.String({ minLength: 1 }),
});

// ─── Body Schemas ────────────────────────────────────────────────

const TIME_HHMM_PATTERN = String.raw`^([01]\d|2[0-3]):[0-5]\d$`;

/** PATCH /internships/:id/bypass-complete (khusus HR_ADMIN) */
export const BypassCompleteInternshipDto = t.Optional(
  t.Object({
    checkInTime: t.Optional(
      t.String({
        pattern: TIME_HHMM_PATTERN,
        description: 'Jam check-in WIB format HH:mm (default: 07:55)',
      }),
    ),
    checkOutTime: t.Optional(
      t.String({
        pattern: TIME_HHMM_PATTERN,
        description: 'Jam check-out WIB format HH:mm (default: 17:05)',
      }),
    ),
    reason: t.Optional(t.String({ maxLength: 500 })),
    includeAttendanceLogs: t.Optional(t.Boolean()),
    overwriteExisting: t.Optional(t.Boolean()),
  }),
);

/** PATCH /internships/:id/extend */
export const ExtendInternshipDto = t.Object({
  newEndDate: t.String({ format: 'date' }),
  reason: t.Optional(t.String()),
});

/** PATCH /internships/:id/start-date */
export const RescheduleStartDateDto = t.Object({
  newStartDate: t.String({ format: 'date' }),
  reason: t.Optional(t.String()),
});

/** PATCH /internships/:id/assign-supervisor */
export const AssignSupervisorDto = t.Object({
  supervisorId: t.String({ format: 'uuid' }),
});

/** PATCH /internships/:id/change-department */
export const ChangeDepartmentDto = t.Object({
  departmentId: t.String({ format: 'uuid' }),
  officeLocationId: t.Optional(t.String({ format: 'uuid' })),
});

/** Post /internships/Profile */
export const CreateProfileInternDto = t.Object({
  name: t.String({ error: 'Nama jurusan wajib diisi' }),
  institutionId: t.String({ error: 'Institution ID wajib diisi' }),
  address: t.String({ error: 'Alamat wajib diisi' }),
  bio: t.Optional(t.String()),
  birthDate: t.Union([t.Date(), t.String()]),
  birthPlace: t.String({ error: 'Tempat lahir wajib diisi' }),
  emergencyContact: t.String({ error: 'Kontak darurat wajib diisi' }),
  gender: t.String({ error: 'Jenis kelamin wajib diisi' }),
  phone: t.String({ error: 'Nomor telepon wajib diisi' }),
  studentNumber: t.String({ error: 'NIM/NPM wajib diisi' }),
  userId: t.String({ error: 'User ID wajib diisi' }),
  majorId: t.Optional(t.String()),
  id: t.Optional(t.String()),
});

/** POST /internships/skill */
export const CreateSkillDto = t.Object({
  name: t.String({ minLength: 1, maxLength: 100, error: 'Nama skill wajib diisi' }),
  category: t.String({ minLength: 1, maxLength: 100, error: 'Kategori skill wajib diisi' }),
  icon: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
});

/** POST /internships/propose-skill (INTERN) */
export const ProposeSkillDto = t.Object({
  name: t.String({ minLength: 2, maxLength: 100, error: 'Nama keterampilan minimal 2 karakter' }),
  category: t.String({ minLength: 1, maxLength: 100, error: 'Kategori keterampilan wajib diisi' }),
  proficiency: t.Optional(
    t.UnionEnum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED'], {
      error: 'Tingkat keahlian harus BEGINNER, INTERMEDIATE, atau ADVANCED',
    }),
  ),
  attachToProfile: t.Optional(t.Boolean()),
});

/** PUT /internships/skill/:id */
export const UpdateSkillDto = t.Object({
  name: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
  category: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
  icon: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
});

/** PATCH /internships/skill/:id/verify */
export const VerifySkillDto = UpdateSkillDto;

/** POST /internships/skill/:id/merge */
export const MergeSkillDto = t.Object({
  targetSkillId: t.String({
    format: 'uuid',
    error: 'ID keterampilan tujuan penggabungan wajib valid',
  }),
});

/** GET /internships query */
export const InternshipQueryDto = t.Optional(
  t.Object({
    page: t.Optional(t.Numeric()),
    limit: t.Optional(t.Numeric()),
    keyword: t.Optional(t.String()),
    status: t.Optional(t.String()),
    departmentId: t.Optional(t.String()),
    officeLocationId: t.Optional(t.String()),
    officeId: t.Optional(t.String()),
  }),
);
