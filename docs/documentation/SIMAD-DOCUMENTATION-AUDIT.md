# SIMAD Documentation Audit

**Tanggal Audit:** 25 Desember 2026  
**Basis Kode:** `/home/muliaandiki/TA/SIMAD` (`fe/`, `be/`, `be/prisma/schema.prisma`)  
**Cakupan:** Seluruh modul Publik, Autentikasi, Peserta Magang (`intern`), Mentor (`supervisor`), HR Admin (`hr_admin`), serta batasan Resepsionis (`receptionist`).

> Dokumen ini adalah hasil audit faktual langsung terhadap source code frontend dan backend. Tidak ada fitur yang diasumsikan atau dikarang.

---

## 1. Ringkasan Arsitektur & Sistem Identitas

| Aspek | Temuan Aktual | Bukti |
|---|---|---|
| Frontend | Next.js 16 (App Router) + React 19, Tailwind v4, shadcn/Radix, `cmdk`, Bun, Biome | `fe/package.json` |
| Backend | ElysiaJS + Prisma 7 (PostgreSQL/Neon), global `InternalApiKey` pada `/api/v1` | `be/src/app.ts`, `be/src/routes/apiRoutes.ts` |
| Auth & Guard | JWT Bearer (access 1 jam, refresh 7 hari), `verifyToken()`, `requireRole(roles[])` (case-insensitive), `optionalAuth()` | `be/src/middlewares/auth.ts`, `be/src/utils/auth.util.ts` |
| Role Code & Label UI | `intern` (Peserta), `supervisor` (`Mentor`), `hr_admin` (`HR Admin`), `receptionist` (`Resepsionis`) | `fe/src/configs/app.config.ts` |
| Font Aplikasi | **Parkinsans** (variable, `next/font/google`) — *Catatan:* `docs/brand/SIMAD-BRAND-GUIDELINES.md` masih menyebut Poppins | `fe/src/app/layout.tsx`, `fe/src/styles/globals.css` |
| Token Warna Utama | Navy ikon `#0D2E4F`, foreground `#0B2D4D`, primary `#0077B6`, cyan `#38BDF8`, energy gold `#FDB913`, muted `#F3F8FC`, success `#15803D`, destructive `#DC2626` | `fe/src/styles/globals.css`, `docs/brand/SIMAD-BRAND-GUIDELINES.md` |
| Modul Panduan Eksisting | Tabel `guide_contents` (teks polos, kategori enum, video URL), dikelola HR di `/hr_admin/guides/*`, dibaca di `/intern/guide/*` dan landing `GuideSection` | `be/prisma/schema.prisma:704`, `be/src/routes/guideRoutes.ts` |

---

## 2. Matriks Ketersediaan Fitur (Permintaan vs Implementasi Aktual)

### 2.1 Tersedia & Siap Didokumentasikan

| Audiens | Fitur | Status | Route / Bukti |
|---|---|---|---|
| Publik | Landing page & info lokasi/syarat | Tersedia | `/home` |
| Publik | Verifikasi keaslian sertifikat QR / nomor | Tersedia | `/verify`, `/verify/[verificationCode]`, `GET /api/v1/certificates/verify/:verificationCode` |
| Auth | Registrasi, verifikasi email, kirim ulang email | Tersedia | `/register`, `/check-email`, `/verify-email` |
| Auth | Login email/sandi, Google OAuth, lupa & reset sandi | Tersedia | `/login`, `/forgot-password`, `/reset-password` |
| Auth | Verifikasi magic link (halaman penerima `?token=...`) | Parsial | `/magic-link` ada, **tidak ada UI pemicu kirim** |
| Calon Peserta / Intern | Dashboard (onboarding checklist, tracker sertifikat, mode arsip alumni) | Tersedia | `/intern/dashboard` |
| Calon Peserta / Intern | Profil akun, foto `.webp` (crop 1:1, maks 1 MB → 512px/~50 KB), ubah email, sandi, sesi aktif, hapus akun | Tersedia | `/intern/profile/*` |
| Calon Peserta / Intern | Profil Magang + Keterampilan terpadu, usul institusi (maks 3 `PENDING`) & skill (maks 5 `PENDING`), pilih ulang institusi terhapus | Tersedia | `/intern/profile/intern`, `/intern/profile/skills` |
| Calon Peserta | Pengajuan magang (CV terstruktur berstandar panduan + Surat Permohonan bertanda tangan, mencantumkan periode, & berstempel resmi fakultas/sekolah, PDF maks 1 MB; panduan memuat contoh tersensor/inisial), draft/edit/submit/batal, detail status | Tersedia | `/intern/application`, `/intern/application/[id]` |
| Peserta | Orientasi (informasi baca-saja: jadwal, pakaian, tata tertib, mentor) | Tersedia (baca-saja) | `/intern/onboarding` |
| Peserta (termasuk `PENDING`) | ID Card preview depan/belakang (flip 3D), unduh PDF CR80 `55×85 mm` & lembar A4, serta status koneksi Kartu RFID, reader lobi unit & tap terakhir (`rfidConnection`) | Tersedia | `/intern/id-card`, `GET /api/v1/id-cards/me` |
| Peserta (`ACTIVE`) | Absensi check-in/out berbasis GPS & geofence multi-kantor | Tersedia | `/intern/attendance` |
| Peserta (`ACTIVE`) | Riwayat absensi (kalender Bulanan), detail + peta Leaflet, ekspor Excel (saat `COMPLETED`) | Tersedia | `/intern/history`, `/intern/history/[id]` |
| Peserta (`ACTIVE`) | Pengajuan koreksi absensi (jam masuk/pulang/keduanya/invalid + bukti maks 1 MB) | Tersedia | Dari `/intern/history` & `/intern/history/[id]` |
| Peserta | Sertifikat QR-only, hitung mundur retensi R2 15 hari (HTTP 410 setelah kedaluwarsa), tautan verifikasi permanen | Tersedia | `/intern/certificate` |
| Peserta | Notifikasi (personal & broadcast, tandai baca, push) & Panduan CMS (video/artikel lama) | Tersedia | `/notifications`, `/intern/guide` |
| Mentor | Beranda (4 KPI, donut status hari ini, tren 7/30 hari) | Tersedia | `/supervisor/dashboard` |
| Mentor | Peserta bimbingan (daftar, detail identitas/institusi/magang, ekspor Excel) | Tersedia | `/supervisor/interns`, `/supervisor/interns/[internshipId]` |
| Mentor | Absensi bimbingan (filter hari ini/kemarin/tanggal, detail log GPS/jarak/akurasi/geofence/pelanggaran, override `08:00–10:00`/`17:00–19:00`/Invalid) | Tersedia | `/supervisor/attendance`, `/supervisor/attendance/[attendanceId]` |
| Mentor | Review pengajuan koreksi absensi (setujui/tolak dengan alasan wajib saat tolak) | Tersedia | `/supervisor/attendance-corrections` |
| Mentor | Penilaian magang 6 aspek (aspek kedisiplinan terkunci otomatis dari absensi, draf & finalisasi) | Tersedia | `/supervisor/evaluations`, `/supervisor/evaluations/[id]` (`[id]` = `internshipId`) |
| HR Admin | Beranda KPI, grafik tren 6 bulan, aktivitas terbaru | Tersedia | `/hr_admin/dashboard` |
| HR Admin | Pengajuan (review, approve dengan durasi terkunci & advisory lock kuota, reject) | Tersedia | `/hr_admin/applications`, `/hr_admin/applications/[id]` |
| HR Admin | Magang (mulai, selesai, perpanjang, ubah tanggal masuk, pindah dept+mentor, terbitkan sertifikat, arsip manual) | Tersedia | `/hr_admin/internships` |
| HR Admin | Kuota kantor & alokasi departemen (`totalCapacity >= SUM(allocations)`) | Tersedia | `/hr_admin/quotas/*` |
| HR Admin | Persetujuan & retensi sertifikat QR-only (setujui/terbitkan, tolak, regenerasi, unduh, cron 15 hari) | Tersedia | `/hr_admin/certificates/approvals` |
| HR Admin | Departemen, Kantor (peta geofence, jam absensi WIB), Mentor (detail lengkap aktif+riwayat+evaluasi+audit), Resepsionis (halaman detail profil kantor, jadwal, cakupan unit & audit) | Tersedia | `/hr_admin/{departments,offices,supervisors/[id],receptionists/[id]}` |
| HR Admin | Laporan (4 tab: Absensi, Peserta Magang, Sertifikat, Ringkasan; ekspor `.xlsx` terfilter maks 10.000 baris di 3 tab + dialog prasetel cepat & status real) | Tersedia | `/hr_admin/reports` |
| HR Admin | Arsip & analitik alumni 60 hari inaktif (ekspor `.xlsx` 2 sheet) | Tersedia | `/hr_admin/archives` |
| HR Admin | Rekapitulasi penilaian (baca-saja) & Log Audit | Tersedia | `/hr_admin/evaluations/*`, `/hr_admin/audit-logs` |
| HR Admin | Konfigurasi Keterampilan & Universitas/Institusi (kurasi, gabungkan, unggah `.webp`, hapus dengan deteksi 409) | Tersedia | `/hr_admin/skills`, `/hr_admin/universities/*` |
| HR Admin | Builder Sertifikat QR-only & Builder ID Card depan/belakang (global & override per kantor) | Tersedia | `/hr_admin/certificate-setting/*`, `/hr_admin/id-card-setting/*` |
| HR Admin | Manajemen Perangkat IoT RFID (Self-Provisioning Claim, API Key sekali tampil, rotasi kunci, toggle mode), Kartu RFID & Quick-Scan (`409 replaceExisting`), Log & metrik keandalan Tabel 3.8 | Tersedia | `/hr_admin/iot`, `be/src/routes/iotAdminRoutes.ts`, `iotGatewayRoutes.ts` |
| Resepsionis | Manajemen Kartu & Alat RFID khusus kantor penempatan (Quick-Scan `ENROLLMENT`, binding peserta aktif unit, blokir kartu hilang, log unit) | Tersedia | `/receptionist/iot`, `be/src/routes/iotAdminRoutes.ts` |
| Lintas Peran | Penanda kanal presensi hybrid (`GPS` / `RFID` / `CORRECTION` / `MANUAL`) di absensi hari ini, riwayat, monitoring mentor, dashboard resepsionis, laporan HR & ekspor Excel | Tersedia | `AttendanceMethodBadge.tsx`, `be/src/services/{attendance,reporting,dashboard}.service.ts` |
| HR Admin | CMS Panduan lama (`guide_contents`) | Tersedia | `/hr_admin/guides/*` |

### 2.2 Tidak Tersedia (Jangan Ditulis sebagai Prosedur)

| Fitur yang Disebutkan di Brief | Status Aktual | Bukti |
|---|---|---|
| **Jurnal / Logbook Harian** | **Tidak ada** (hanya teks pemasaran di landing & label kategori `LOGBOOK` di CMS) | Tidak ada model Prisma, route, atau UI |
| **Pengumpulan / Penilaian Laporan Akhir** | **Tidak ada** (hanya teks pemasaran & label kategori `FINAL_REPORT` di CMS) | Tidak ada model Prisma, route, atau UI |
| **Tap ID Card PDF sebagai Kartu RFID** | **Terpisah** (ID Card cetak PDF adalah identitas visual; absensi RFID memakai Kartu RFID fisik terdaftar terpisah di `/hr_admin/iot` atau `/receptionist/iot`) | `be/src/services/rfid-card.service.ts`, `be/src/utils/id-card-pdf.util.ts` |
| **Input Catatan Peserta saat Check-In/Check-Out** | **Tidak ada** (field `notes` hanya dipakai untuk label hari libur/override) | `AttendanceLocationDialog.tsx`, `CheckInDto`/`CheckOutDto` |
| **Deteksi Fake GPS Aktif di Client/Server** | **Tidak aktif** (kolom & UI log ada, namun FE mengirim `fakeGpsDetected: false` hardcoded saat check-in dan tidak mengirimnya saat check-out) | `fe/src/app/(private)/intern/attendance/_containers/attendance.tsx` |
| **Tombol Kirim Magic Link** | **Tidak ada UI** (backend `POST /auth/magic-link/send` ada, hanya halaman verifikasi `/magic-link` yang aktif) | `fe/src/app/(auth)/` |
| **Tombol Ajukan Ulang (Resubmit) Pengajuan** | **Tidak ada** (pengajuan `REJECTED` mengembalikan form pengajuan baru) | `ApplicationSection.tsx` |
| **Checkbox Persetujuan Orientasi** | **Tidak ada** (halaman baca-saja; `onboardingCompleted` otomatis `true` saat magang dimulai) | `OnboardingSection.tsx`, `be/src/routes/internshipRoutes.ts` |
| **Status Evaluasi `SUBMITTED` / `REVISION_REQUIRED` & Catatan Revisi HR** | **Tidak digunakan** (`evaluation.service.ts` hanya menulis `DRAFT` & `FINAL`; HR hanya baca-saja) | `be/src/services/evaluation.service.ts`, `EvaluationsOverviewSection.tsx` |
| **Minta Revisi Pengajuan / Batal Magang / Revoke Sertifikat** | **Tidak ada** | `application.service.ts`, `internship.service.ts`, `certificate.service.ts` |
| **Ekspor Laporan CSV atau PDF** | **Tidak ada** (format resmi `.xlsx` terfilter di tab Absensi, Peserta Magang, dan Sertifikat `/hr_admin/reports` serta `/hr_admin/archives`) | `ReportsSection.tsx`, `ArchiveAlumniSection.tsx` |
| **Kelola Template di dalam Detail Kantor** | **Tidak ada** (scope per kantor berada di `/hr_admin/certificate-setting?officeId=...` dan `/hr_admin/id-card-setting?officeId=...`) | `OfficeDetailSection.tsx` |
| **Bypass Complete Magang di UI HR** | **Backend-only** (`PATCH /internships/:id/bypass-complete` tidak dipanggil UI) | `be/src/routes/internshipRoutes.ts` |

---

## 3. Aturan Bisnis, Formula & Enum Kunci

### 3.1 Kebijakan Kata Sandi & Token
- Kata sandi: minimal **8 karakter**, wajib huruf besar (`A–Z`), huruf kecil (`a–z`), angka (`0–9`), dan simbol (`!@#$%^&*()_+-=[]{};':"\|,.<>/?`~`).
- Token: Access JWT **1 jam**, Refresh Token **7 hari**, token email (verifikasi/reset/magic link/ubah surel) **24 jam**.

### 3.2 Prasyarat & Penguncian Menu Peserta (`useInternAccess.ts`)
- `hasInternProfile`: `profile.id`, `institutionId`, `institution` ada & bukan `REJECTED`, `majorId`, `studentNumber`, dan `phone`.
- `hasSkills`: minimal **1 keterampilan** tersimpan.
- `canApply`: `hasInternProfile && hasSkills && !isArchived`.
- Saat `status === 'PENDING'`: menu **ID Card** dan **Orientasi** sudah terbuka; **Absensi** dan **Riwayat** terkunci hingga `actualStartDate`.
- Saat `status === 'ARCHIVED'`: hanya **Beranda** (kartu resume alumni), **Sertifikat** (status & verifikasi QR), dan **Panduan** yang tampil.

### 3.3 Rumus Penilaian Magang (`evaluation.service.ts`, `evaluation-grade.ts`)
6 aspek berbobot sama (`16,67%` = `1/6`, skala `0–100`, langkah `0,5`, default input manual `80`):
1. **Kedisiplinan & Kehadiran** (`disciplineScore`) — **terkunci otomatis dari absensi** (server mengabaikan nilai dari client):
   - Mengecualikan `WEEKEND` & `HOLIDAY` (tanggal masa depan dikecualikan untuk magang non-final).
   - Tepat waktu (`PRESENT`/`COMPLETED`, bukan `LATE`) = `100%` (`1.0`); Terlambat (`LATE` atau `checkInStatus === 'LATE'`) = `75%` (`0.75`); Alpha/`INVALID`/`PENDING_REVIEW` = `0%`.
   - `disciplineScore = round2(clamp(((onTime * 1.0 + late * 0.75) / totalWorkdays) * 100, 0, 100))`.
2. **Tanggung Jawab & Integritas** (`responsibilityScore`)
3. **Kerjasama & Hubungan Tim** (`teamworkScore`)
4. **Komunikasi & Etika** (`communicationScore`)
5. **Kemampuan Teknis / Keterampilan** (`technicalScore`)
6. **Inisiatif & Keaktifan** (`initiativeScore`)

- `finalScore = round2((jumlah 6 aspek) / 6)`
- Skala grade: **A** `85–100` (*Sangat Kompeten*), **B** `75–84,99` (*Kompeten*), **C** `60–74,99` (*Cukup Kompeten*), **D** `50–59,99` (*Kurang Kompeten*), **E** `< 50` (*Tidak Kompeten*).
- Status aktif yang ditulis sistem: **`DRAFT`** dan **`FINAL`** (terkunci permanen & otomatis masuk antrean persetujuan sertifikat HR).

### 3.4 Enum Status Lintas Modul
- **Pengajuan (`ApplicationStatus`):** `DRAFT` (*Draf*), `SUBMITTED` (*Diajukan*), `UNDER_REVIEW` (*Sedang Direview*), `RESUBMITTED` (*Diajukan Ulang*), `APPROVED` (*Disetujui*), `REJECTED` (*Ditolak*).
- **Magang (`InternshipStatus`):** `PENDING`, `ACTIVE`, `COMPLETED`, `CERTIFICATE_GENERATED`, `ARCHIVED`.
- **Absensi (`attendanceStatus`):** `ON_TIME` (*Tepat Waktu*), `PRESENT` (*Hadir*), `LATE` (*Terlambat*), `COMPLETED` (*Selesai*), `PENDING_REVIEW` (*Menunggu Review*), `INVALID` (*Tidak Valid*), `ABSENT` (*Tidak Hadir*).
- **Koreksi Absensi:** Tipe `CHECK_IN`, `CHECK_OUT`, `BOTH`, `INVALID_OVERRIDE`; Status `PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`.
- **Sertifikat (`CertificateApprovalStatus`):** `WAITING_EVALUATION`, `WAITING_APPROVAL`, `APPROVED`, `GENERATED`, `REJECTED`. Retensi file PDF R2: **15 hari** (notifikasi & email terbit hari ke-1, regenerasi PDF, penolakan sertifikat, serta pengingat H-3), setelah itu unduhan mengembalikan **HTTP 410** namun verifikasi QR tetap permanen.
- **Notifikasi & Email (`email.service.ts`, `notification.service.ts`):**
  - Email + In-App: pengajuan dikirim (calon peserta + HR Admin unit terkait), pengajuan disetujui (BR-HR-007: peserta + mentor) dan ditolak beserta alasan (peserta), mulai/perpanjangan/pindah bidang/ganti mentor/selesai magang (peserta & mentor), evaluasi final terkunci (peserta + HR Admin), sertifikat terbit hari ke-1 / regenerasi / ditolak (peserta + mentor saat tolak), pengingat retensi H-3, arsip otomatis 60 hari, penghapusan institusi terpakai / usulan pending dihapus, akun staf aktif saat bypass verifikasi (`supervisor` & `receptionist`), serta peringatan keamanan saat reset/ubah sandi atau ubah email (ke alamat lama & baru).
  - In-App + Web Push saja (non-email agar tidak spam): pengajuan/keputusan koreksi absensi (`correction.service.ts`) serta notifikasi verifikasi/merge usulan master data.
- **Arsip Alumni & Retensi Log:** Inaktivitas **60 hari** (`CRON_60D` wajib evaluasi `FINAL`; cron `04:00` WIB). Retensi sertifikat PDF `03:30` WIB. Pemangkasan log & token kedaluwarsa otomatis setiap **30 hari** (`LOG_RETENTION_DAYS=30`, min 7 hari: `IotAttendanceLog`, `AuditLog`, `ActivityLog`, & `RefreshToken` via `CleanupService.pruneExpiredLogs`, `log-retention.cron.ts` pukul `04:30` WIB, `worker.ts scheduled()` `30 21 * * *` UTC, `/cron/cleanup/logs(/preview)`, & `cron.yml`; `AttendanceLog` GPS peserta aktif dipertahankan hingga arsip alumni 60 hari).
- **Kurasi Master Data (`VERIFIED` / `PENDING` / `REJECTED`):** Batas usulan `PENDING` per peserta: **3 institusi**, **5 keterampilan**.

### 3.5 Rentang Override Mentor vs Jadwal Absensi
- Default sistem (`DEFAULT_ATTENDANCE_HOURS`, WIB): check-in `06:00–10:00` (terlambat setelah `08:00`), check-out `16:00–20:00`, `allowWeekend: false`.
- Override mentor (`PATCH /attendance/:attendanceId/override`): `CHECK_IN` (`08:00–10:00` WIB), `CHECK_OUT` (`17:00–19:00` WIB), atau `INVALID` (tanpa jam). Catatan: override tidak menghitung ulang `totalWorkMinutes` dan tidak membuat `AttendanceLog` baru (berbeda dengan persetujuan koreksi yang menghitung ulang durasi dan menulis log `OVERRIDE`).

---

## 4. Temuan Teknis / Inkonsistensi Minor di Kode (Dicatat Tanpa Mengubah Logic)

| # | Lokasi | Temuan | Dampak Dokumentasi |
|---|---|---|---|
| 1 | `fe/src/components/organisms/attendance/AttendanceLocationDialog.tsx:217-218` | Teks jadwal hardcoded `08:00 - 10:00 WIB` & `17:00 - 20:00 WIB`, padahal default BE `06:00–10:00` & `16:00–20:00` WIB | Dokumentasi menjelaskan jadwal mengikuti pengaturan kantor masing-masing (dan menyebut contoh default secara akurat) |
| 2 | `fe/src/components/page/intern/IdCardSection.tsx:251-363` | Banner Hari-1 untuk `PENDING` ter-render ganda | Dicatat di QA; tidak menghalangi dokumentasi |
| 3 | `fe/src/app/(private)/hr_admin/evaluations/[id]/_containers/evaluation-detail.tsx` | `backHref` saat `?from=certificates` menunjuk `/hr_admin/certificates` (seharusnya `/hr_admin/certificates/approvals`) | Tidak ditautkan sebagai prosedur |
| 4 | `fe/src/components/organisms/reporting/InternshipsReportTable.tsx` | Opsi status memakai `IN_PROGRESS`/`APPROVED` (enum BE: `ACTIVE`, tanpa `APPROVED`) | Dicatat di manual HR sebagai keterbatasan filter |
| 5 | `be/src/routes/attendanceRoutes.ts`, `correctionRoutes.ts` | `GET /attendance/:attendanceId` dan `GET /attendance/corrections/:id` belum memeriksa ownership `supervisorAssignment` untuk mentor | Tidak diungkap sebagai panduan keamanan; dicatat untuk backlog |
| 6 | `be/src/routes/fileRoutes.ts` | `GET /files/preview`, `/:fileId/view`, `/:fileId/download` tidak memakai `verifyToken` | Backlog keamanan |
| 7 | `be/src/routes/userRoutes.ts` | `PATCH /users/profile` mengecualikan `receptionist` | Di luar cakupan manual utama |
| 8 | `fe/src/app/(private)/supervisor/attendance/[attendanceId]` | Tidak menampilkan peta Leaflet (hanya koordinat teks, jarak, akurasi, geofence, fake GPS) | Manual Mentor tidak menampilkan peta pada detail absensi |
| 9 | `fe/src/components/page/supervisor/AttendanceCorrectionSection.tsx` | Tidak ada filter/pencarian/paginasi dan `StatusBadge` belum memetakan `CANCELLED` | Didokumentasikan apa adanya |
| 10 | `fe/src/components/page/hr/SkillsSection.tsx`, `UniversitiesSection.tsx` | Tab filter tidak menampilkan tab `Ditolak` (`REJECTED`) meski BE mendukungnya | Manual HR mencatat tab yang tersedia |
| 11 | `be/src/services/supervisor.service.ts` vs `internship.service.ts` | Assign mentor lewat halaman `/supervisors/[id]` tidak memvalidasi kesamaan departemen, sedangkan lewat `/internships` memvalidasi | Manual HR menyarankan assign sesuai departemen |

---

## 5. Batasan Peran Resepsionis (Manual Resmi Tersedia)

Role `receptionist` berfokus pada operasional kantor penempatan terkait (`/receptionist/dashboard`, `/availability`, `/applications`, `/interns`, serta manajemen kartu & Quick-Scan perangkat RFID khusus unit kantornya di `/receptionist/iot`). Tidak dapat menyetujui pengajuan, mengelola master data/klaim perangkat baru/rotasi API Key, menilai, menerbitkan sertifikat, melihat laporan global/arsip/audit log, atau mengubah nama/kantor pada profil sendiri (dikelola HR Admin melalui RBAC `PATCH /users/profile`). Panduan resmi tersedia di `docs/user-manual/receptionist/` (`SIMAD-Manual-Receptionist.pdf`).
