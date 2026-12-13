# Laporan Refactoring Responsive UI SIMAD

Tanggal: 2026-12-13 | Branch: `feat/responsive-refactor` | Baseline Awal: `30b9e8f` | Commit Implementasi Terbaru: `bea53e0`  
Referensi Utama: [SIMAD-RESPONSIVE-READABILITY-AUDIT.md](file:///home/muliaandiki/TA/SIMAD/docs/audits/SIMAD-RESPONSIVE-READABILITY-AUDIT.md), [SIMAD-RESPONSIVE-IMPLEMENTATION-PLAN.md](file:///home/muliaandiki/TA/SIMAD/docs/audits/SIMAD-RESPONSIVE-IMPLEMENTATION-PLAN.md), dan [plan.md](file:///home/muliaandiki/TA/SIMAD/plan.md)

---

## 1. Executive Summary

Refactoring antarmuka responsif **SIMAD (Sistem Informasi Manajemen Magang & Absensi Digital)** pada `fe/` telah dilaksanakan secara bertahap mulai dari **Phase 0 s.d. Phase 3 (`P0`–`P3`)**, serta ditutup dengan pemeriksaan regresi statis dan pelaporan **Phase 5**.

### Ringkasan Capaian Utama
- **Cakupan Pekerjaan**: Menangani seluruh **74 temuan terstruktur (`22 Critical`, `32 High`, `14 Medium`, `6 Low`)** yang teridentifikasi pada audit **81 dari 81 halaman frontend (`fe/src/app`)**.
- **Perubahan Repository (`30b9e8f..bea53e0`)**: **41 commit** pada branch `feat/responsive-refactor` mencakup **224 berkas berubah** (`12.542` baris bertambah, `6.874` baris berkurang): **218 berkas aktif `fe/src` diubah/dibuat**, **5 berkas mati dihapus**, dan `SIMAD-RESPONSIVE-IMPLEMENTATION-PLAN.md` diperbarui.
- **Kepatuhan Batasan Arsitektur**: **0 perubahan pada backend (`be/`)**, struktur database Prisma, kontrak API, skema validasi bisnis, maupun aturan RBAC server.
- **Kualitas Statis & Regresi**:
  - `bunx tsc --noEmit --incremental false`: **PASS (0 error)**.
  - `bunx biome check` pada **seluruh 218 berkas aktif `fe/src` yang disentuh**: **0 error** dan **1 warning pre-existing** (`onLimitChange` di [AttendanceReportTable.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/reporting/AttendanceReportTable.tsx#L128)).
  - `bun run lint` (`biome check src` seluruh repo, 631 berkas): turun dari baseline Phase 0 (**158 error, 4 warning** pada 628 berkas) menjadi **78 error, 3 warning** (berkurang 80 error lint warisan; tanpa regresi baru).
  - `bun test`: **6/6 unit test PASS** (17 assertions di `classname.test.ts` dan `ResponsiveDataView.test.tsx`).
- **Status Kejujuran Verifikasi**:
  - **Phase 4 (Live Visual Verification Browser pada 8 Viewport)**: **NOT VERIFIED** — subagent browser gagal terhubung ke Chrome DevTools MCP (`ENOENT: /home/muliaandiki/.config/google-chrome/DevToolsActivePort`). Server Next.js (`localhost:3000`) terdeteksi sudah berjalan saat percobaan, namun render visual langsung dan screenshot belum dapat diambil tanpa remote debugging Chrome aktif.
  - **`bun run build` (Phase 5)**: **SKIPPED** sesuai instruksi eksplisit pengguna agar tidak menjalankan proses build berat selama verifikasi di lingkungan saat ini.

---

## 2. Foundation Changes (Phase 1: `F1`–`F6`)

Perbaikan fondasi menyelesaikan masalah sistemik yang sebelumnya memengaruhi seluruh halaman privat dan publik secara bersamaan:

| Kode | Fokus & Commit | Perubahan Teknis Terverifikasi | Berkas Kunci |
|---|---|---|---|
| **F1** | Utilitas Kelas CSS (`d4a4bc1`) | Mengaktifkan `twMerge(clsx(inputs))` pada fungsi `cn()` sehingga override kelas Tailwind (seperti `<Card className="p-0">`) menyelesaikan konflik dengan bersih; dilengkapi 3 unit test di `classname.test.ts`. | [classname.ts](file:///home/muliaandiki/TA/SIMAD/fe/src/utils/classname.ts#L1-L8), `classname.test.ts` |
| **F2** | Design Tokens, Kontras & Container Query (`10b4b48`) | Menambahkan `@theme { --container-wide: 60rem; }` untuk container query `@wide/main`; menghapus override `--font-geist-*` mati agar `--font-sans` memakai stack `"Poppins"`; memperbaiki rasio kontras WCAG AA (`--primary` light `#0077b6`, dark `#1479c9`, `--muted-foreground` `rgba(11, 45, 77, 0.72)` / `rgba(245, 250, 255, 0.74)`, `--input` `rgba(11, 45, 77, 0.5)`); memperbaiki kontras `StatusBadge` (`bg-green-700`, `bg-amber-100 text-amber-900`, `bg-emerald-700`); membatasi transisi global, menambah `@utility scrollbar-none`, dan mendukung `prefers-reduced-motion`. | [globals.css](file:///home/muliaandiki/TA/SIMAD/fe/src/styles/globals.css#L13-L170), [StatusBadge.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/table/StatusBadge.tsx#L30-L35), [layout.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/app/layout.tsx) |
| **F3** | Primitif Input, Tombol & Dialog Sentuh (`f25a2f9`) | Menegakkan target sentuh `pointer-coarse:` minimum `44px` tanpa menggemukkan tampilan mouse desktop; memperbaiki `Input` (`disabled:cursor-not-allowed`), `SelectTrigger`, `Textarea`, ikon tutup & `max-h-[90dvh] overflow-y-auto` pada `DialogContent` dan `AlertDialog`, serta `DropdownMenuItem` & `RowActionsMenu`. | `button.tsx`, `input.tsx`, `dialog.tsx`, `alert-dialog.tsx`, `select.tsx`, `textarea.tsx`, `dropdown-menu.tsx`, `RowActionsMenu.tsx` |
| **F4** | `AppShell` & Sidebar Tablet (`ddb81dd`) | Menambahkan hook `useShellSidebar()` pada `AppShell` agar sidebar otomatis masuk mode ikon (`48px`) di iPad Portrait (`768–1023px`), terbuka penuh mulai `1024px`, serta menghormati toggle manual user; memasang `@container/main` pada area konten utama, `min-w-0` pada `SidebarInset`, serta menghapus `SidebarProvider` ganda dan `console.log`. | [app-shell.layout.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/layouts/app-shell.layout.tsx#L20-L90), `providers.tsx`, `sidebar.layout.tsx`, `sidebar.tsx` |
| **F5** | Navigasi Mobile 4 Role (`0958a2d`) | Membatasi `BottomNav` menjadi maksimal 5 slot seimbang (`splitBottomNavItems()` dengan 4 menu harian + drawer `"Lainnya"` via `Sheet` untuk Intern aktif); menambah [mobile-account-menu.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/components/mobile-account-menu.tsx) di header mobile untuk membuka Profil, Sesi, Ganti Sandi, dan Keluar lintas 4 role. | [bottom-nav.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/components/bottom-nav.tsx#L37-L68), [mobile-account-menu.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/components/mobile-account-menu.tsx), [app-shell.layout.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/layouts/app-shell.layout.tsx#L86) |
| **F6** | Komponen Data & Dialog Bersama (`45d8d43`) | Mengubah footer `TablePagination` menjadi `flex-col gap-3 ... sm:flex-row sm:items-center sm:justify-between` agar aman pada `288px`; menstandarkan `px-4` pada `DataTableCard` beserta 12 tabel pemanggil; memperbarui `DocumentPreview`, `PasswordStrengthField`, `DetailField`, `FormDialogShell`, dan `InputWrapper`. | [TablePagination.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/table/TablePagination.tsx#L28-L54), `DataTableCard.tsx`, `DocumentPreview.tsx`, `PasswordStrengthField.tsx`, `FormDialogShell.tsx` |

---

## 3. Components Refactored

Selain perubahan fondasi di atas, lapisan presenter dan komponen modular utama berikut dibangun atau direfaktor selama **Phase 2 (`f0697be`, `48cf3ce`)** dan **Phase 3 (`d19a1a4`..`31a9eee`)**:

1. **Sistem Penyajian Data Modular (Phase 2 — `f0697be`)**:
   - [ResponsiveDataView.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/table/ResponsiveDataView.tsx): Memisahkan presenter desktop (`hidden @wide/main:block` default pada `60rem / 960px`, atau `2xl`/`3xl`/`4xl`/`5xl`) dari tampilan ringkas layar sempit (`flex flex-col gap-3 @wide/main:hidden`), dengan grid kartu `1` atau `2` kolom di `@2xl/main:grid-cols-2`, satu sumber `rows`, satu `emptyState`, dan satu slot `pagination`.
   - [DataCard.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/table/DataCard.tsx): Presenter kartu mobile/tablet yang memakai kontrak `RowActionItem[]` identik dengan `RowActionsMenu` (menampilkan aksi tunggal secara langsung atau multi-aksi via bottom/side `Sheet` dengan target sentuh `min-h-11`).
   - [KeyValueList.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/table/KeyValueList.tsx): Grid label-nilai berbasis `@container/kv` (`1` kolom di bawah `384px`, `2` kolom di `@sm/kv:grid-cols-2`) dengan `min-w-0 break-words`.
   - [TimelineList.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/table/TimelineList.tsx): Linimasa kronologis responsif dengan semantic `TimelineTone` untuk log aktivitas, absensi, dan audit.
   - **Adopsi Terverifikasi**: Saat ini `ResponsiveDataView` dipakai aktif pada **22 call site** di **21 berkas tabel & halaman** (selain definisi & test-nya), termasuk direktori HR Admin, Receptionist, Supervisor, dan tabel pelaporan.

2. **Komponen Auth, Pembaca & Utilitas Bersama (Phase 1–3)**:
   - **Auth Fallback Bersama**: [AuthStatusFallback.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/page/auth/AuthStatusFallback.tsx) (`31a9eee`) menggantikan `Suspense fallback={null}` pada `/verify-email` dan `/magic-link`.
   - **Halaman 404**: [not-found.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/components/not-found.tsx) (`31a9eee`) memperketat kontras CTA/badge `#006B9E` (`>= 4.5:1`), menambah `<MotionConfig reducedMotion="user">` + `useReducedMotion()`, dan memindahkan `<main>` agar tidak bersarang pada [[...not-found]/page.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/app/%5B...not-found%5D/page.tsx).
   - **Sertifikat, Grafik & Panduan**: `CertificateStatusTracker`, `CertificateActions`, `CertificatePreview`, `CertificateEmpty`, `GenerateCertificateModal`, `InternAttendanceChart`, `GuideVideoPlayer` (YouTube `/shorts/` & `/live/` + `object-contain`), `GuideDetailSection`, dan `GuideFormSection`.
   - **Lenis Provider**: [lenis.provinder.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/providers/lenis.provinder.tsx) (`76a0768`) membatasi smooth scroll hanya pada rute landing (`/`, `/home`, `/home/*`) dan menghormati `prefers-reduced-motion`.

3. **Pembersihan 5 Berkas Mati Tanpa Referensi (`L-06`, `31a9eee`)**:
   - `fe/src/components/organisms/profile/ActiveSessionsCard.tsx`
   - `fe/src/app/(private)/receptionist/dashboard/_containers/ReceptionistDashboardContainer.tsx`
   - `fe/src/components/organisms/office/OfficeFormDialog.tsx`
   - `fe/src/components/organisms/office/OfficeMapPicker.tsx`
   - `fe/src/components/organisms/office/OfficeDepartmentDialog.tsx`

---

## 4. Modules Completed (Phase 2 & Phase 3)

| Fase / Tier | Temuan Diselesaikan | Commit | Ringkasan Cakupan Modul |
|---|---|---|---|
| **Phase 2 Pilot** | `C-15` | `f0697be`, `48cf3ce`, `b3b2bab` | Pembangunan presenter `ResponsiveDataView` + pilot penuh `/hr_admin/internships` (kompresi 9 -> 7 kolom, filter adaptif, `DataCard` + action sheet, modal ber-scroll). |
| **Phase 3 — P0.2** | `C-03`, `C-04`, `C-05` | `d19a1a4` | **Intern Critical**: `/intern/application` (Accordion PDF, tombol utama visible), `/intern/history` (kalender kerja 5 hari desktop + list mingguan mobile), `/intern/profile/intern` (perbaikan overflow footer & combobox). |
| **Phase 3 — P0.3** | `C-06` s.d. `C-09` | `e855a24` | **Supervisor Critical**: `/supervisor/attendance`, `/supervisor/attendance/[attendanceId]` (`TimelineList`), `/supervisor/attendance-corrections` (alasan utuh tanpa terpotong), `/supervisor/evaluations/[id]` (split 1 col `<xl`, bar skor sentuh). |
| **Phase 3 — P0.4** | `C-10`, `C-11` | `c68a2e0` | **Shared & Public Critical**: `/notifications` (KPI `@container/main`, tab scroll + search bebas jepit) & `/home` (`LandingNavbar`, Hero wrap, VideoSection responsif). |
| **Phase 3 — P0.5** | `C-12`, `C-13` | `00ba2c0` | **Receptionist Critical & RBAC**: `/receptionist/availability` & `/hr_admin/quotas/[id]` (perbaikan form tanggal `40px` di iPad Portrait), guard RBAC `/receptionist/profile/edit` selaras aturan server, serta pembukaan menu Ubah Kata Sandi bagi `SUPERVISOR` dan `RECEPTIONIST` di `ProfileSection`. |
| **Phase 3 — P0.6** | `C-14`, `C-16` s.d. `C-19` | `644f013`, `3db6929`, `9379bc5` | **HR Operational Critical**: `/hr_admin/applications/[id]` (split + ringkasan kuota adaptif), `/hr_admin/quotas/create` & `[id]/edit` (matriks stepper lebar penuh), `/hr_admin/certificate-setting` & `certificate-builder` (Mobile/Portrait Inspector Drawer Sheet + kanvas A4 aman), `/hr_admin/reports` (4 tab paginasi + combobox searchable aman). |
| **Phase 3 — P0.7** | `C-20`, `C-21`, `C-22` | `a05a20f`, `80adae5`, `5f17ac3`, `ea30bf6` | **HR Org & Config Critical**: `/hr_admin/supervisors`, `/hr_admin/offices`, `/hr_admin/receptionists`, `/hr_admin/universities`, `/hr_admin/guides` (seluruh direktori menggunakan `ResponsiveDataView` + `DataCard`, filter bebas penyempitan iPad, dan perbaikan pencarian/kategori panduan). |
| **Phase 3 — P1.1–P1.8** | `H-10` s.d. `H-32` | `b36168f`, `9d98971`, `87ee5bd`, `7bed595`, `f26c7b7`, `1cc5c26`, `4d1b44a`, `12c5a60`, `5337b55`, `ed5b5f4`, `ef8c607` | **High Priority Lintas Modul**: Keluarga Profil (`ProfileSection`, `SessionsSection`, `ChangePasswordSection`), Intern (perbaikan keyboard unmount pada `/intern/profile/skills`, guide card `<Link>`, onboarding/detail), Supervisor & Receptionist charts/detail, seluruh halaman HR Admin ops/org High, Auth padding & Google CTA, dispatcher `/dashboard`, serta **consistency sweep** (`150–350ms` debounce, `Coba Lagi` error recovery, `Reset Filter`). |
| **Phase 3 — P2.1–P2.5** | `M-01` s.d. `M-14`, `L-04`, `L-05` | `a832585`, `13c240b`, `742ff20`, `76a0768`, `eb1d607`, `c21eb9b` | **Medium Priority Lintas Modul**: Detail intern mentor, sertifikat tracker/actions/preview/modal, live attendance schedule & `<HistoryCard>`, edit profil & forgot/check-email, guide player/detail & bug spinner `edit-guide.tsx`, Lenis scoping, receptionist applications server pagination (`ResponsiveDataView`), serta server pagination `meta` pada `/hr_admin/applications` & `/hr_admin/audit-logs` (+ batas katalog `skills.tsx`). |
| **Phase 3 — P3** | `L-01` s.d. `L-03`, `L-06` | `31a9eee`, `bea53e0` | **Low Priority & Cleanup**: `<AuthStatusFallback>` pada `/verify-email` & `/magic-link`, timeout 30 detik pada `/magic-link`, kontras AA `#006B9E` + `prefers-reduced-motion` halaman 404, serta penghapusan 5 berkas mati tanpa referensi. |

---

## 5. Data Presentation Decisions

Seluruh keputusan penyajian data mengikuti matriks **Section 5** di [SIMAD-RESPONSIVE-READABILITY-AUDIT.md](file:///home/muliaandiki/TA/SIMAD/docs/audits/SIMAD-RESPONSIVE-READABILITY-AUDIT.md#L330-L417) dan prinsip anti-duplikasi **Phase 2**:

1. **Container-Width Driven Threshold (`@container/main` + `--container-wide: 60rem`)**:
   - Karena `AppSidebar` mengambil ruang `48px` (mode ikon `768–1023px`) hingga `256px` (`>=1024px`), pergantian antara presenter tabel penuh dan tampilan ringkas tidak memakai breakpoint viewport `md:` (`768px`) melainkan lebar aktual kontainer konten utama melalui `ResponsiveDataView` (`@wide/main` = `960px`, `@2xl/main` = `672px`, `@4xl/main`, `@xl/main`).
2. **Pemilihan Pola Sesuai Karakteristik Data (Anti "Semua Jadi Card" / "Semua Jadi Tabel")**:
   - **Data Table (`DataTableCard px-4`)** tetap dipertahankan di Desktop (`>= 960px` area konten) untuk halaman perbandingan administratif banyak baris (Applications, Internships, Quotas, Offices, Supervisors, Receptionists, Universities, Departments, Evaluations, Audit Logs, Reports, Certificate Approvals).
   - **Compact Card List (`DataCard` + `KeyValueList`)** diterapkan di `< wide` (Mobile & iPad Portrait/bagian sempit Landscape), dengan **1–2 kolom adaptif** (`@2xl/main:grid-cols-2`), `RowActionItem[]` bersama untuk aksi langsung/Sheet, dan `break-all` untuk email/nomor sertifikat.
   - **Timeline (`TimelineList`)** digunakan untuk data log peristiwa kronologis (`/intern/history/[id]`, `/supervisor/attendance/[attendanceId]`).
   - **Accordion & Progressive Disclosure** diterapkan pada pratinjau dokumen PDF (`/intern/application`, `/intern/application/[id]`, `/receptionist/applications/[id]`) agar tombol aksi utama tetap terlihat tanpa tertutup `iframe` ganda di layar pendek.
   - **Workweek 5-Kolom Grid (`/intern/history`)** memadatkan tampilan Desktop menjadi Senin–Jumat dan berubah ke list kronologis per hari/minggu pada Mobile/Portrait.
   - **Sticky Inspector / Sheet Drawer (`/hr_admin/certificate-setting/certificate-builder`)** memisahkan panel kontrol X/Y/Skala ke bottom/side `Sheet` di Mobile/iPad Portrait agar kanvas pratinjau A4 tidak terjepit menjadi `0px` atau `96px`.
3. **Single Source of Truth Data & State**:
   - Container tetap memegang query TanStack (`useApi`), pencarian debounce, filter, sorting, mutasi, dan paginasi server (`meta`). `ResponsiveDataView` menerima data hasil pemrosesan yang sama dan merender `TablePagination` **sekali saja**, mencegah request API ganda maupun perbedaan jumlah baris/halaman antara Desktop dan Mobile.

---

## 6. Responsive Verification Results

### A. Pemeriksaan Statis & Regresi Otomatis (Dieksekusi Pasca Commit Terakhir `bea53e0`)

| Pemeriksaan | Cakupan | Baseline Phase 0 | Hasil Akhir Phase 5 | Status |
|---|---|---|---|---|
| `bunx tsc --noEmit --incremental false` | Seluruh codebase TypeScript `fe/` | 0 error | **0 error** | **PASS** |
| `bunx biome check` (berkas tersentuh) | **218 berkas aktif `fe/src`** berubah pada `30b9e8f..HEAD` | Wajib 0 error pada file berubah | **0 error**, 1 warning pre-existing (`AttendanceReportTable.tsx:128` `onLimitChange`) | **PASS** |
| `bun run lint` (`biome check src`) | Seluruh `fe/src` (631 berkas; baseline 628 berkas) | 158 error, 4 warning | **78 error**, **3 warning** (berkurang 80 error & 1 warning pada file lama; 0 regresi baru) | **IMPROVED (Pre-existing tetap terpisah)** |
| `bun test` | `src/utils/classname.test.ts` & `src/components/organisms/table/ResponsiveDataView.test.tsx` | 0 test (unit test belum ada di baseline) | **6 pass, 0 fail** (17 assertions) | **PASS** |
| `git diff --name-only 30b9e8f..HEAD -- be` | Backend `be/` | 0 perubahan direncanakan | **0 berkas berubah** | **PASS** |
| `bun run build` (`next build`) | Kompilasi produksi Next.js `fe/` | PASS (`72/72` routes) | **Tidak dijalankan** atas instruksi pengguna (`"jangan lakukan build, karena terlalu berat"`) | **SKIPPED** |

### B. Pemeriksaan Visual Browser Langsung (`Phase 4`)

| Target Viewport / Rute | Metode | Hasil | Status |
|---|---|---|---|
| 8 Viewport (`320x568`, `375x812`, `430x932`, `768x1024`, `820x1180`, `1024x768`, `1366x768`, `1440x900`) pada rute publik, auth, `/halaman-tidak-ada`, & probe `/dashboard` | Subagent Chrome DevTools MCP ke `http://localhost:3000` (dev server terdeteksi berjalan pada port 3000) | Koneksi MCP gagal: `Could not connect to Chrome... ENOENT: no such file or directory, open '/home/muliaandiki/.config/google-chrome/DevToolsActivePort'` | **NOT VERIFIED** |

> [!IMPORTANT]
> Sesuai aturan ketat pada [plan.md](file:///home/muliaandiki/TA/SIMAD/plan.md#L322-L324), tidak ada klaim render visual browser, tangkapan layar, atau pengukuran DOM live yang dikarang karena Chrome remote debugging tidak aktif saat sesi Phase 4 berlangsung.

---

## 7. Before/After Evidence

- **Screenshot Before/After Browser**: **NOT VERIFIED / Tidak Tersedia** — direktori `docs/audits/evidence/` belum berisi tangkapan layar karena Chrome DevTools MCP (`DevToolsActivePort`) belum aktif pada mesin host.
- **Bukti Perubahan Arsitektur & Kode Terverifikasi (Before -> After di Source Code)**:
  1. **Shell & iPad Portrait (`768px`)**:
     - *Before*: `SidebarProvider` ganda, `AppSidebar` terbuka `256px` permanen sejak `768px` (hanya menyisakan `448px` efektif di 768px dan memecah grid `sm:`/`md:`), tanpa tautan Profil/Logout di Mobile.
     - *After*: [app-shell.layout.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/core/layouts/app-shell.layout.tsx#L20-L90) memakai `useShellSidebar()` (mode ikon `48px` di `768–1023px`), `@container/main` (`--container-wide: 60rem`), `BottomNav` max 5 slot (`+ "Lainnya"` drawer untuk Intern), dan `MobileAccountMenu` di header untuk 4 role.
  2. **Token Kontras & Font**:
     - *Before*: `--primary: #00a2e9` (2.86:1 putih-atas-biru), `--muted-foreground` < 4.5:1, `--input` 1.10:1, `--font-sans` menunjuk `--font-geist-sans` yang tidak dimuat, dan class override di `cn()` tidak digabung oleh `tailwind-merge`.
     - *After*: `--primary: #0077b6` (light) & `#1479c9` (dark), `--muted-foreground` & `--input` disesuaikan di [globals.css](file:///home/muliaandiki/TA/SIMAD/fe/src/styles/globals.css#L95-L169), `StatusBadge` kontras aman, stack font `"Poppins"`, dan `cn()` memakai `twMerge(clsx(...))` dengan unit test.
  3. **Pola Tabel & Interaksi Data-Heavy**:
     - *Before*: 18 halaman daftar merender `<table>` horisontal `px-6` tanpa presenter layar sempit, `/intern/profile/skills` meng-unmount input saat fetch, `/hr_admin/guides/[slug]/edit` macet spinner saat error, dan `/hr_admin/certificate-setting/certificate-builder` menjepit kanvas A4 hingga `0px` di Mobile.
     - *After*: **22 call site `ResponsiveDataView`** membagi tampilan Desktop vs `DataCard`/`TimelineList`, input pencarian tetap termount + debounce terstandar `150–350ms`, tombol error `Coba Lagi` & `Reset Filter` konsisten, `edit-guide.tsx` mengecek error sebelum `!isInitialized`, dan Certificate Builder menyediakan `Sheet` inspector pada Mobile/Portrait.
  4. **Auth & Halaman Error (`P3`)**:
     - *Before*: `Suspense fallback={null}` di `/verify-email` dan `/magic-link`, tanpa timeout 30 detik di `/magic-link`, tombol `#00A2E9` (2.86:1) serta loop animasi mengabaikan `prefers-reduced-motion` di 404, plus 5 berkas komponen mati tanpa referensi.
     - *After*: [AuthStatusFallback.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/page/auth/AuthStatusFallback.tsx), `VERIFY_TIMEOUT_MS = 30000` di `/magic-link`, tombol & badge `#006B9E` + `MotionConfig reducedMotion="user"` di 404, dan 5 berkas mati dihapus bersih (`31a9eee`).

---

## 8. Remaining Issues

1. **78 Error & 3 Warning Pre-existing Biome pada Berkas Lama yang Tidak Disentuh (`bun run lint`)**:
   - Tersebar pada berkas utilitas/kontainer/halaman lama di luar cakupan refactor responsif (seperti `src/utils/profile-path.ts`, `src/app/(private)/notifications/_containers/notifications.tsx`, `src/components/atoms/loading.tsx`, `src/app/api/geocode/route.ts`) serta **1 warning unused prop** `onLimitChange` pada [AttendanceReportTable.tsx](file:///home/muliaandiki/TA/SIMAD/fe/src/components/organisms/reporting/AttendanceReportTable.tsx#L128). Tidak ada error lint baru pada 218 berkas aktif yang diubah.
2. **Pemuatan Webfont `Poppins` via `next/font`**:
   - Override mati `--font-geist-*` telah dihapus sehingga stack `"Poppins"` sistem/lokal aktif, tetapi instalasi `next/font/google` belum dilakukan karena lingkungan sandbox offline (`fonts.googleapis.com` tidak terjangkau saat build); perlu dipertimbangkan `next/font/local` atau `next/font/google` saat build di lingkungan online.
3. **RBAC `PATCH /users/profile` untuk Role `RECEPTIONIST` (`C-13`)**:
   - Mengikuti batasan ketat frontend-only (tanpa mengubah `be/`), `/receptionist/profile/edit` dicegah secara UX di frontend agar resepsionis tidak terjebak gagal simpan `403 Forbidden`. Jika di masa depan resepsionis memang diizinkan mengubah profil, kebijakan route backend (`be/`) perlu dibuka oleh pemilik sistem.

---

## 9. Known Limitations

1. **Verifikasi Visual Browser Langsung (`Phase 4`) Belum Terlaksana**:
   - Pengukuran live `document.documentElement.scrollWidth <= window.innerWidth`, bounding box `44x44px`, interaksi modal di layar pendek, dan alur login pada 4 role nyata (`INTERN`, `SUPERVISOR`, `RECEPTIONIST`, `HR_ADMIN`) belum dapat diautomatisasi karena Chrome remote debugging belum aktif dan kredensial sesi uji tidak dijalankan.
2. **Production Build (`bun run build`) Tidak Dijalankan Ulang Pasca Phase 3**:
   - Build kompilasi `next build` tercatat lulus pada Phase 0 baseline (`72/72` routes), namun dilewati selama Phase 3 dan Phase 5 sesuai permintaan eksplisit pengguna (`"jangan lakukan build, karena terlalu berat"`).

---

## 10. Final Status

- **Phase 0 (Inspeksi & Baseline)**: **SELESAI** (`54d8cb0`)
- **Phase 1 (Responsive Foundation `F1`–`F6`)**: **SELESAI** (`d4a4bc1`..`a8ee802`)
- **Phase 2 (`ResponsiveDataView` + Pilot `/hr_admin/internships`)**: **SELESAI** (`f0697be`, `48cf3ce`, `b3b2bab`)
- **Phase 3 (Module Refactoring `P0`–`P3`, 74 Temuan, Pembersihan 5 Berkas Mati)**: **SELESAI** (`d19a1a4`..`bea53e0`; task MoraSpace di **In Review**)
- **Phase 4 (Live Browser Visual Verification)**: **NOT VERIFIED** (dilewati/terblokir tidak tersedianya Chrome DevTools remote debugging; wajib diuji manual atau via browser setelah `chrome://inspect/#remote-debugging` aktif)
- **Phase 5 (Final Static Regression & Documentation)**: **SELESAI (Lint/Typecheck/Unit Test/Report selesai; `bun run build` SKIPPED sesuai instruksi pengguna)**

### Checklist Penutupan di Lingkungan Produksi / Mesin Pengguna
1. Aktifkan `chrome://inspect/#remote-debugging` pada Google Chrome jika ingin menjalankan verifikasi screenshot & pengukuran DOM live 8 viewport terhadap branch `feat/responsive-refactor`.
2. Jalankan `cd fe && bun run build` pada mesin dengan kapasitas memori memadai sebelum melakukan merge `feat/responsive-refactor` ke `dev`/`main`.
3. Lakukan uji ketuk singkat pada perangkat atau DevTools nyata (`320px`, `768px`, `1024px`, `1366px`) minimal untuk `/intern/application`, `/supervisor/evaluations/[id]`, `/receptionist/availability`, `/hr_admin/internships`, dan `/hr_admin/certificate-setting/certificate-builder`.
