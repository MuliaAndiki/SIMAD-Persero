# SIMAD Responsive Implementation Plan & Checklist

Tanggal: 2026-12-13 | Branch: `feat/responsive-refactor` | Referensi: [SIMAD-RESPONSIVE-READABILITY-AUDIT.md](file:///home/muliaandiki/TA/SIMAD/docs/audits/SIMAD-RESPONSIVE-READABILITY-AUDIT.md) & [plan.md](file:///home/muliaandiki/TA/SIMAD/plan.md)

---

## 1. Phase 0: Repository Inspection & Baseline Results

- **Git Preparation**:
  - `dev` diamankan menjadi 3 commit bersih (`5d7e6af` Mentor evaluation, `a9489cf` 1 MB upload/WebP, `30b9e8f` 81-page audit & plan).
  - Branch aktif kerja: `feat/responsive-refactor`.
- **Automated Baseline (`fe/`)**:
  - `bunx tsc --noEmit`: **PASS** (`0` error).
  - `bun run lint` (`biome check src` across 628 files): **FAIL (pre-existing)**, `158` errors dan `4` warnings (formatting/style lama). Semua file yang diubah selama refactor wajib lolos `bunx biome check <changed-files>` dengan `0` error.
  - `bun run build` (`bun --bun next build`): **PASS** (`EXIT:0`, `72/72` routes terkompilasi).
- **Verified Architectural Facts**:
  - `tailwind-merge` (`^3.6.0`) & `clsx` (`^2.1.1`) sudah terpasang di `node_modules`, namun [classname.ts](file:///home/muliaandiki/TA/SIMAD/fe/src/utils/classname.ts#L33-L35) belum memakainya.
  - [app-sidebar.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/components/app-sidebar.tsx#L90) sudah memakai `collapsible="icon"`, sehingga mode ikon tablet (`48px`) dapat dikontrol di `AppShell`.
  - `SidebarProvider` ganda ada di `providers.tsx:21`, `app-shell.layout.tsx:35`, dan `sidebar.layout.tsx:34` (`useSidebar` hanya dipanggil di dalam `AppSidebar` & `sidebar.tsx`).
  - Tidak ada `next/font` di `fe/src`; `globals.css:23` menimpa `--font-sans` ke `--font-geist-sans` yang tidak dimuat.
  - Dark mode `--primary` (`#1685d4`) dan Light mode `--primary` (`#00a2e9`) bersama `--muted-foreground` dan `--input` gagal WCAG AA/Non-text contrast.
  - Tailwind v4 `@theme` mendukung `--container-wide: 60rem` dan `@container/main` + `@wide/main:*`.

---

## 2. Architecture Decisions Locked (Gate A Approved)

1. **Kontras Brand**: `--primary` mode terang digelapkan ke `#0077B6` (rasio putih >=4.8:1) dan mode gelap dinaikkan kontrasnya (mis. `#0F6EB4` / `#1070B8` rasio >=4.5:1 dengan teks putih), `--muted-foreground` >=4.5:1, `--input` dipertegas >=3:1, `StatusBadge` amber & emerald memakai kontras teks aman `>=4.5:1`.
2. **Font**: Override mati `--font-geist-sans` & `--font-geist-mono` di `globals.css` sudah dihapus sehingga `--font-sans` memakai stack `"Poppins"`. Pemuatan `Poppins` via `next/font/google` tidak dapat dijalankan di sandbox offline (gagal menghubungi `fonts.googleapis.com` saat build), sehingga sementara dicatat sebagai catatan terbuka untuk diselesaikan saat build online atau self-hosted `next/font/local`.
3. **SelectTrigger**: Default `SelectTrigger` tetap dipertahankan (`w-fit`) agar tidak merusak komponen yang mengandalkan lebar konten; `w-full` diterapkan spesifik per halaman bermasalah.
4. **Touch Target**: Gunakan variant `pointer-coarse:` Tailwind v4 (`44x44px`) sehingga kepadatan mouse desktop tetap terjaga.
5. **Sidebar & Container Query**: Sidebar otomatis mode ikon (`48px`) pada `768-1023px`, penuh mulai `1024px`, menghormati toggle manual pengguna; konten `AppShell` memakai `@container/main` dengan `--container-wide: 60rem`.
6. **RBAC Constraint**: `/receptionist/profile/edit` diarahkan kembali / ditangani di frontend tanpa mengubah aturan backend `userRoutes.ts`; tautan "Ganti Kata Sandi" di `ProfileSection.tsx` dibuka untuk `SUPERVISOR` dan `RECEPTIONIST` karena backend `PATCH /users/change-password` sudah mengizinkannya.

---

## 3. Master Execution Checklist

### Phase 0: Persiapan
- [x] Inspeksi repo, audit 81 halaman, git diff, dan `package.json`
- [x] Commit pekerjaan sebelumnya secara terpisah di `dev` & buat branch `feat/responsive-refactor`
- [x] Rekam baseline `tsc`, `biome`, `next build`
- [x] Tulis `docs/audits/SIMAD-RESPONSIVE-IMPLEMENTATION-PLAN.md`
- [x] Sinkronkan task milestone di MoraSpace & baca skill `antislop-ui`, `antislop-layoutmobile`, `simad-engineering-constitution`

### Phase 1: Responsive Foundation (Gerbang B setelah selesai - Selesai / In Review)
- [x] **F1**: `cn()` memakai `tailwind-merge` + `classname.test.ts` + audit dampak override `Card` (`d4a4bc1`)
- [x] **F2**: `globals.css` & `layout.tsx` (stack font Poppins, kontras `--primary`/`--muted-foreground`/`--input`, `StatusBadge`, `--container-wide`, `prefers-reduced-motion`, `@utility scrollbar-none`, persempit transisi `*`) (`10b4b48`; `next/font/google` tertunda karena sandbox offline)
- [x] **F3**: Primitif sentuh (`Button`, `Input` fix `disabled:cursor-not-allowed`, `SelectTrigger`, `Textarea`, `DialogContent max-h-[90dvh] overflow-y-auto`, tombol tutup 44px, `DropdownMenuItem`, `RowActionsMenu`) (`f25a2f9`)
- [x] **F4**: `AppShell` (`useShellSidebar`, `@container/main`, `SidebarInset min-w-0`, padding responsif, hapus `SidebarProvider` ganda & `console.log`) (`ddb81dd`)
- [x] **F5**: `BottomNav` <=5 slot ("Lainnya" sheet untuk Intern) + `MobileAccountMenu` (Profil, Sesi, Ganti Sandi, Keluar untuk 4 role) (`0958a2d`)
- [x] **F6**: Komponen bersama (`TablePagination`, `DocumentPreview`, `PasswordStrengthField`, `DetailField`, `DataTableCard px-4` beserta penyesuaian `px-4` pada 12 tabel pemanggil, `FormDialogShell`)

### Phase 2: Responsive Data Presentation System + Pilot (Gerbang C setelah selesai - Selesai / In Review)
- [x] **P2.1**: Bangun `ResponsiveDataView` (`@wide/main:block` desktop + `@wide/main:hidden` compact list, zero duplicate state/fetch) (`f0697be`)
- [x] **P2.2**: Presenter terstandar sesuai kebutuhan (`DataCard`, `TimelineList`, `KeyValueList`) (`f0697be`)
- [x] **P2.3 (Pilot)**: Refactor penuh `/hr_admin/internships` (C-15: 9 col -> 7 col `px-4`, Card List `<wide`, filter `@xl/main:grid-cols-2`, modal scroll + `w-full`)

### Phase 3: Module-by-Module Refactoring (Gerbang D setelah P0)
- [x] **P0.2**: Intern Critical (`/intern/application`, `/intern/history`, `/intern/profile/intern`) (`d19a1a4`)
- [x] **P0.3**: Supervisor Critical (`/supervisor/attendance`, `/supervisor/attendance/[attendanceId]`, `/supervisor/attendance-corrections`, `/supervisor/evaluations/[id]`) (`e855a24`)
- [x] **P0.4**: Shared & Public Critical (`/notifications`, `/home`) (`c68a2e0`)
- [x] **P0.5**: Receptionist Critical & RBAC (`/receptionist/availability` + `/hr_admin/quotas/[id]`, `/receptionist/profile/edit`, `ProfileSection`) (`00ba2c0`)
- [x] **P0.6**: HR Operational Critical (`/hr_admin/applications/[id]`, `/hr_admin/quotas/create`, `/hr_admin/quotas/[id]/edit`, `/hr_admin/certificate-setting`, `/hr_admin/certificate-setting/certificate-builder`, `/hr_admin/reports`) (`644f013`, `3db6929`, `9379bc5`)
- [x] **P0.7**: HR Org & Config Critical (`/hr_admin/supervisors`, `/hr_admin/offices`, `/hr_admin/receptionists`, `/hr_admin/universities`, `/hr_admin/guides`) (`a05a20f`, `80adae5`, commit `C-22`)
- [x] **P1.1**: Shared Profile, Settings, Sessions, Alert Modal & Change Password (`H-10`, `H-11`, `H-22` verified) (`b36168f`)
- [x] **P1.2**: Intern High (`/intern/profile/skills`, `/intern/guide`, detail & onboarding) (`H-12`, `H-13`, `H-14`) (`9d98971`)
- [x] **P1.3**: Supervisor High (Dashboard overview & charts, `/supervisor/interns`, `/supervisor/evaluations`) (`H-15`, `H-16`, `H-17`) (`87ee5bd`)
- [x] **P1.4**: Receptionist High (Dashboard chart/cards, `/receptionist/applications/[id]`, `/receptionist/interns`) (`H-19`, `H-20`, `H-21`) (`7bed595`)
- [x] **P1.5**: HR Operational High (`/hr_admin/dashboard`, `/hr_admin/applications`, `/hr_admin/quotas`, `/hr_admin/certificates/approvals`, `/hr_admin/evaluations`, `/hr_admin/audit-logs`) (`H-23` s.d. `H-27`) (`f26c7b7`, `1cc5c26`)
- [x] **P1.6**: HR Org & Config High (`/hr_admin/departments`, `/hr_admin/skills`, `/hr_admin/offices/*`, `/hr_admin/universities/[id]`, `/hr_admin/supervisors/[id]`) (`H-28` s.d. `H-31`) (`4d1b44a`, `12c5a60`)
- [x] **P1.7**: Auth & Dashboard Dispatcher High (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/dashboard`) (`H-18`) (`5337b55`)
- [x] **P1.8**: Cross-Module Consistency Sweep (standarisasi debounce `150ms`/`350ms`, tombol `Coba Lagi` di seluruh error state, & `Reset Filter` saat hasil kosong) (`H-32`) (`ed5b5f4`)
- [x] **P2.1**: Detail Magang, Pelacak Sertifikat, Grafik Kehadiran & Absensi Intern (`/supervisor/interns/[internshipId]`, `/intern/certificate`, `/intern/attendance`) (`M-01`, `M-03`, `M-04`) (`a832585`)
- [x] **P2.2**: Edit Profil, Lupa Kata Sandi & Cek Email (`/profile/edit`, `/forgot-password`, `/check-email`) (`M-02`, `M-08`, `M-10`, `L-05`) (`13c240b`)
- [x] **P2.3**: Pemutar Video, Detail Panduan & Formulir Panduan (`/intern/guide/[slug]`, `/hr_admin/guides/[slug]`, `/hr_admin/guides/create`, `/hr_admin/guides/[slug]/edit`) (`M-05`, `M-06`, `M-07`, `L-04`) (`742ff20`)
- [x] **P2.4**: Modal Sertifikat, Baris Ringkasan Laporan, Lenis Smooth Scroll & Daftar Pendaftaran Resepsionis (`/receptionist/applications`, `OfficeDetailSection`, `lenis.provinder.tsx`) (`M-09`, `M-12`, `M-13`, `M-14`) (`76a0768`)
- [x] **P2.5**: Konsistensi Paginasi Server & Batas Master Data HR (`/hr_admin/applications`, `/hr_admin/audit-logs`, `/hr_admin/skills`) (`M-11`) (`eb1d607`)
- [x] **P3**: Seluruh temuan Low (`L-01` s.d. `L-03`, `L-06` pembersihan 5 file mati; `L-04` & `L-05` selesai di `P2.2`/`P2.3`) (`31a9eee`)

### Phase 4 & 5: Visual Verification, Regression & Final Report
- [ ] Uji browser di 8 viewport (`320x568` s.d. `1440x900`) apabila Chrome remote debugging & backend/akun uji tersedia (**NOT VERIFIED** — subagent browser gagal terhubung ke Chrome DevTools MCP karena `/home/muliaandiki/.config/google-chrome/DevToolsActivePort` tidak ditemukan)
- [x] Pemeriksaan regresi statis vs baseline Phase 0 (`tsc --noEmit`: 0 error; `biome check` 218 file berubah: 0 error & 1 warning pre-existing; `bun run lint`: 78 error / 3 warning vs baseline 158/4; `bun test`: 6/6 pass; `be/`: 0 perubahan; `bun run build`: **SKIPPED** sesuai instruksi pengguna)
- [x] Tulis [SIMAD-RESPONSIVE-REFACTORING-REPORT.md](file:///home/muliaandiki/TA/SIMAD/docs/audits/SIMAD-RESPONSIVE-REFACTORING-REPORT.md) & sinkronkan MoraSpace
