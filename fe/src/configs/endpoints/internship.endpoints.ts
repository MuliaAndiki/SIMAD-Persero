/**
 * Daftar endpoint modul Internship.
 *
 * Path relatif terhadap base URL API yang dibangun di lapisan fetch
 * (fe/src/api/client/client-http.ts & fe/src/api/server/server-fetch.ts,
 * dari NEXT_PUBLIC_BACKEND_URL + NEXT_PUBLIC_GATE_API + NEXT_PUBLIC_VERSION_API).
 * Disamakan dengan rute backend (be/src/routes/internshipRoutes.ts).
 */

export const INTERNSHIP_ENDPOINTS = {
  /** GET /internships — Daftar semua magang (HR_ADMIN) */
  BASE: '/internships',
  /** GET /internships/me — Magang saya (INTERN) */
  MY: '/internships/me',
  /** PATCH /internships/:id/onboarding — Selesaikan onboarding (INTERN) */

  /** GET /internships/:id — Detail magang (HR_ADMIN, SUPERVISOR) */
  DETAIL: (id: string) => `/internships/${id}`,
  /** PATCH /internships/:id/start — Mulai magang (HR_ADMIN) */
  START: (id: string) => `/internships/${id}/start`,
  /** PATCH /internships/:id/finish — Selesaikan magang (HR_ADMIN) */
  FINISH: (id: string) => `/internships/${id}/finish`,
  /** PATCH /internships/:id/extend — Perpanjang magang (HR_ADMIN) */
  EXTEND: (id: string) => `/internships/${id}/extend`,
  /** PATCH /internships/:id/start-date — Ubah tanggal masuk (HR_ADMIN) */
  START_DATE: (id: string) => `/internships/${id}/start-date`,
  /** PATCH /internships/:id/assign-supervisor — Assign supervisor (HR_ADMIN) */
  ASSIGN_SUPERVISOR: (id: string) => `/internships/${id}/assign-supervisor`,
  /** PATCH /internships/:id/change-department — Pindah departemen (HR_ADMIN) */
  CHANGE_DEPARTMENT: (id: string) => `/internships/${id}/change-department`,
  /** PATCH /internships/:id/archive — Arsipkan magang (HR_ADMIN) */
  ARCHIVE: (id: string) => `/internships/${id}/archive`,
  /** POST /internships/profile — Simpan profil peserta magang (INTERN) */
  PROFILE: '/internships/profile',
  /** GET /internships/profile — Ambil profil peserta magang (INTERN) */
  MY_PROFILE: '/internships/profile',
  /** GET /internships/skill — Ambil daftar skill (INTERN) */
  SKILLS: '/internships/skill',
  /** POST /internships/skill — Buat skill baru (HR_ADMIN) */
  CREATE_SKILL: '/internships/skill',
  /** POST /internships/propose-skill — Usulkan skill baru (INTERN) */
  PROPOSE_SKILL: '/internships/propose-skill',
  /** PUT /internships/skill/:id — Update skill (HR_ADMIN) */
  UPDATE_SKILL: (id: string) => `/internships/skill/${id}`,
  /** PATCH /internships/skill/:id/verify — Verifikasi usulan skill (HR_ADMIN/SUPERVISOR) */
  VERIFY_SKILL: (id: string) => `/internships/skill/${id}/verify`,
  /** POST /internships/skill/:id/merge — Gabungkan skill duplikat (HR_ADMIN/SUPERVISOR) */
  MERGE_SKILL: (id: string) => `/internships/skill/${id}/merge`,
  /** DELETE /internships/skill/:id — Hapus skill (HR_ADMIN) */
  DELETE_SKILL: (id: string) => `/internships/skill/${id}`,
  /** POST /internships/add-skills — Tambahkan skill ke profil magang (INTERN) */
  ADD_SKILLS: '/internships/add-skills',
  /** DELETE /internships/remove-skill/:skillId — Hapus skill dari profil (INTERN) */
  REMOVE_SKILL: (skillId: string) => `/internships/remove-skill/${skillId}`,
} as const;
