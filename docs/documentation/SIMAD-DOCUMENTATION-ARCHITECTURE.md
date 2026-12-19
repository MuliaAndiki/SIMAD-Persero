# SIMAD Documentation Architecture

**Tanggal:** 19 Desember 2026  
**Acuan:** [SIMAD-DOCUMENTATION-AUDIT.md](file:///home/muliaandiki/TA/SIMAD/docs/documentation/SIMAD-DOCUMENTATION-AUDIT.md)

---

## 1. Tujuan & Prinsip Arsitektur

1. **Satu identitas visual** antara aplikasi web SIMAD, Online User Guide, dan dua Manual PDF LaTeX (warna `#0D2E4F`, `#0077B6`, `#38BDF8`, `#FDB913`, `#F3F8FC`; font heading **Parkinsans**).
2. **Pemisahan sumber konten dari CMS lama:** Artikel langkah-demi-langkah ber-screenshot memakai file **MDX di repo** (`fe/content/guide/`). Tabel `guide_contents` tetap berjalan utuh untuk video tutorial & pengumuman HR.
3. **Zero data leakage & role-based gating server-side:**
   - Panduan **Calon Peserta** bersifat publik di `/panduan`.
   - Panduan **Peserta Magang** dilindungi di server (`/intern/guide/docs/[slug]`) — hanya `intern` yang sudah memiliki record `Internship` (bukan `ARCHIVED` untuk prosedur aktif; alumni tetap dapat membaca artikel sertifikat/FAQ/arsip).
   - **Manual PDF** tidak ditaruh di `public/`, disimpan di `fe/content/manuals/` dan dialirkan lewat `GET /api/docs/manual/[role]` yang memverifikasi sesi & role ke backend `GET /api/v1/auth/me`:
     - `mentor` → diizinkan untuk `supervisor` dan `hr_admin`.
     - `hr-admin` → diizinkan hanya untuk `hr_admin`.
     - `receptionist` → diizinkan untuk `receptionist` dan `hr_admin`.
4. **Tanpa mengarang fitur:** Artikel dan bab hanya merujuk route/endpoint terverifikasi di `SIMAD-DOCUMENTATION-AUDIT.md`. Fitur yang belum ada (jurnal harian, laporan akhir, absensi RFID) dijawab jujur di FAQ.

---

## 2. Struktur Direktori

```
docs/
├── documentation/
│   ├── SIMAD-DOCUMENTATION-AUDIT.md
│   ├── SIMAD-DOCUMENTATION-ARCHITECTURE.md
│   └── screenshots.manifest.json
├── online-guide/
│   └── README.md                        # Penunjuk ke fe/content/guide/ + panduan menulis artikel
└── user-manual/
    ├── README.md                        # Prasyarat, perintah build, publish, pemeliharaan
    ├── _shared/
    │   ├── simad-manual.cls
    │   ├── styles/
    │   │   ├── simad-colors.sty
    │   │   ├── simad-fonts.sty
    │   │   ├── simad-layout.sty
    │   │   ├── simad-components.sty
    │   │   └── simad-diagrams.sty
    │   ├── fonts/                       # Parkinsans*.ttf + OFL.txt
    │   └── assets/                      # simad-favicon-final.png
    ├── mentor/
    │   ├── main.tex
    │   ├── chapters/                    # 01–08 + appendix
    │   ├── assets/screenshots/
    │   └── dist/SIMAD-Manual-Mentor.pdf
    ├── hr-admin/
    │   ├── main.tex
    │   ├── chapters/                    # 01–13
    │   ├── assets/screenshots/
    │   └── dist/SIMAD-Manual-HR-Admin.pdf
    └── scripts/
        ├── build.sh
        └── publish.sh                   # Menyalin dist/*.pdf -> fe/content/manuals/

fe/
├── content/
│   ├── guide/
│   │   ├── calon-peserta/*.mdx
│   │   └── peserta/*.mdx
│   └── manuals/
│       ├── SIMAD-Manual-Mentor.pdf
│       └── SIMAD-Manual-HR-Admin.pdf
├── public/docs/
│   ├── calon-peserta/<slug>/*.webp
│   └── peserta/<slug>/*.webp
└── src/
    ├── lib/docs/
    │   ├── schema.ts                    # Validasi frontmatter Zod + tipe
    │   ├── loader.ts                    # Pembaca MDX, daftar artikel, TOC heading, prev/next, related
    │   ├── search.ts                    # Indeks MiniSearch per audiens
    │   └── gate.ts                      # Helper otorisasi server-side (anonim/calon/peserta/mentor/hr_admin)
    ├── components/docs/
    │   ├── DocsShell.tsx                # Layout responsif (sidebar desktop / drawer mobile, TOC, main)
    │   ├── DocsSidebar.tsx
    │   ├── DocsBreadcrumb.tsx
    │   ├── DocsToc.tsx                  # Sticky desktop / collapsible mobile
    │   ├── DocsSearchDialog.tsx         # Ctrl+K berbasis cmdk + /api/docs/search
    │   ├── MdxComponents.tsx            # Steps, Step, Callout, Screenshot, Kbd, Badge/Link aman
    │   ├── ArticleNav.tsx               # Artikel sebelumnya / berikutnya
    │   ├── RelatedArticles.tsx
    │   ├── FeedbackWidget.tsx           # Ya/Tidak + komentar opsional -> POST /guides/feedback
    │   └── ContextualHelpButton.tsx     # Tombol bantuan kontekstual (header AppShell & auth)
    ├── configs/help-map.ts              # Pemetaan route aplikasi -> URL panduan / manual PDF
    └── app/
        ├── (public)/panduan/
        │   ├── page.tsx                 # Beranda panduan publik (Calon Peserta)
        │   └── [slug]/page.tsx
        ├── (private)/intern/guide/docs/
        │   ├── page.tsx                 # Beranda panduan peserta aktif (gated)
        │   └── [slug]/page.tsx
        └── api/docs/
            ├── search/route.ts          # Mengembalikan hasil sesuai audiens yang diizinkan
            └── manual/[role]/route.ts   # Streaming PDF manual berotorisasi
```

---

## 3. Kontrak Frontmatter MDX

```yaml
---
title: "Mengajukan Magang"
slug: mengajukan-magang
audience: candidate          # candidate | intern
category: Pendaftaran
order: 7
summary: "Langkah mengisi formulir pengajuan, mengunggah CV & surat permohonan, dan mengirim ke HR."
updated: "2026-12-19"
related:
  - melengkapi-profil-magang
  - status-dan-hasil-seleksi
verifiedAgainst:
  - /intern/application
  - /intern/application/[id]
---
```

Validasi di `fe/src/lib/docs/schema.ts` menggunakan Zod: `audience` (`'candidate' | 'intern'`), `slug` kebab-case unik per audiens, `order` bilangan bulat >= 1, `updated` ISO date `YYYY-MM-DD`, `verifiedAgainst` array path non-kosong.

Komponen MDX (didaftarkan ke `compileMDX` dari `next-mdx-remote/rsc` dengan `blockJS: true` agar aman):
- `<Steps>` / `<Step title="...">`: daftar langkah bernomor modern dengan garis konektor vertikal.
- `<Callout type="tip" | "info" | "warning" title="...">`: kotak callout sesuai token warna SIMAD (kontras WCAG AA di light & dark mode).
- `<Screenshot src="..." alt="..." caption="..." markers={[{x: 50, y: 30, n: 1}]} />`: gambar `.webp` responsif dengan overlay pin angka (persentase `x, y`) sehingga file asli tetap bersih.
- `<Kbd>`: tampilan tombol keyboard/label tombol.

---

## 4. Peta Otorisasi (`fe/src/lib/docs/gate.ts`)

| Kondisi Pengguna | `/panduan/*` (Calon) | `/intern/guide/docs/*` (Peserta) | `/api/docs/search` | `/api/docs/manual/mentor` | `/api/docs/manual/hr-admin` | `/api/docs/manual/receptionist` |
|---|---|---|---|---|---|---|
| Anonim | ✅ | Redirect `/login` | Hanya `candidate` | `401` | `401` | `401` |
| `intern` (tanpa record `Internship`) | ✅ | Redirect `/panduan` | Hanya `candidate` | `403` | `403` | `403` |
| `intern` (punya `Internship`, incl. `PENDING`/`ACTIVE`/`COMPLETED`/`ARCHIVED`) | ✅ | ✅ | `candidate` + `intern` | `403` | `403` | `403` |
| `supervisor` (`Mentor`) | ✅ | Redirect `/supervisor/dashboard` | Hanya `candidate` | ✅ PDF | `403` | `403` |
| `hr_admin` | ✅ | Redirect `/hr_admin/dashboard` | Hanya `candidate` | ✅ PDF | ✅ PDF | ✅ PDF |
| `receptionist` | ✅ | Redirect `/receptionist/dashboard` | Hanya `candidate` | `403` | `403` | ✅ PDF |

*Catatan:* Untuk `intern` dengan status `ARCHIVED`, panduan peserta tetap dapat dibuka agar alumni dapat membaca FAQ, sertifikat, dan penjelasan mode arsip.

---

## 5. Peta Artikel Online User Guide

### 5.1 Calon Peserta Magang (`fe/content/guide/calon-peserta/`, 10 artikel)
| # | Slug | Kategori | Judul | Route Terverifikasi |
|---|---|---|---|---|
| 1 | `pengenalan-simad` | Memulai | Pengenalan SIMAD | `/home` |
| 2 | `mengakses-website-dan-pwa` | Memulai | Mengakses Website & Memasang Aplikasi (PWA) | `/home` |
| 3 | `registrasi-dan-verifikasi-email` | Akun | Registrasi Akun & Verifikasi Surel | `/register`, `/check-email`, `/verify-email` |
| 4 | `login-dan-pemulihan-akun` | Akun | Masuk ke SIMAD & Pemulihan Kata Sandi | `/login`, `/forgot-password`, `/reset-password`, `/magic-link` |
| 5 | `melengkapi-profil-magang` | Persiapan | Melengkapi Profil Magang & Keterampilan | `/intern/profile/intern`, `/intern/profile/skills` |
| 6 | `memilih-atau-mengusulkan-institusi` | Persiapan | Memilih, Mengusulkan & Memilih Ulang Institusi | `/intern/profile/intern` |
| 7 | `mengajukan-magang` | Pendaftaran | Mengajukan Magang & Mengunggah Dokumen | `/intern/application` |
| 8 | `status-dan-hasil-seleksi` | Pendaftaran | Memeriksa Status & Hasil Seleksi | `/intern/application`, `/intern/application/[id]` |
| 9 | `faq-calon-peserta` | Bantuan | FAQ Calon Peserta | `/home`, `/register`, `/intern/application` |
| 10 | `troubleshooting-calon-peserta` | Bantuan | Troubleshooting Pendaftaran & Akun | `/login`, `/verify-email`, `/intern/application` |

### 5.2 Peserta Magang (`fe/content/guide/peserta/`, 12 artikel)
| # | Slug | Kategori | Judul | Route Terverifikasi |
|---|---|---|---|---|
| 1 | `dashboard-peserta` | Ringkasan | Mengenal Beranda Peserta & Mode Arsip Alumni | `/intern/dashboard` |
| 2 | `profil-dan-keamanan-akun` | Akun | Mengelola Profil, Foto, Sandi & Sesi Aktif | `/intern/profile/*` |
| 3 | `informasi-program-magang` | Program | Memahami Status & Periode Program Magang | `/intern/dashboard`, `/intern/onboarding` |
| 4 | `orientasi-hari-pertama` | Program | Panduan Orientasi & Persiapan Hari Pertama | `/intern/onboarding` |
| 5 | `id-card-peserta` | Program | Pratinjau & Unduh ID Card Magang | `/intern/id-card` |
| 6 | `absensi-check-in-check-out` | Presensi | Prosedur Absensi Check-In & Check-Out | `/intern/attendance` |
| 7 | `gps-dan-geofencing` | Presensi | Penggunaan GPS, Geofencing & Akurasi Lokasi | `/intern/attendance`, `/intern/history/[id]` |
| 8 | `riwayat-dan-koreksi-absensi` | Presensi | Riwayat Absensi, Ekspor Excel & Koreksi | `/intern/history`, `/intern/history/[id]` |
| 9 | `sertifikat-dan-verifikasi-qr` | Kelulusan | Sertifikat QR, Retensi 15 Hari & Verifikasi Publik | `/intern/certificate`, `/verify/*` |
| 10 | `notifikasi-dan-pengingat` | Umum | Notifikasi & Pengingat Penting | `/notifications` |
| 11 | `faq-peserta` | Bantuan | FAQ Peserta (Termasuk Status Jurnal/Laporan/RFID) | `/intern/*` |
| 12 | `troubleshooting-peserta` | Bantuan | Troubleshooting Presensi, ID Card & Sertifikat | `/intern/attendance`, `/intern/id-card`, `/intern/certificate` |

---

## 6. Contextual Help Map (`fe/src/configs/help-map.ts`)

Pencocokan prefix terpanjang (*longest prefix match*) di `AppShell` (header) dan tautan bantuan di halaman `(auth)`:
- `/register`, `/check-email`, `/verify-email` → `/panduan/registrasi-dan-verifikasi-email`
- `/login`, `/forgot-password`, `/reset-password`, `/magic-link` → `/panduan/login-dan-pemulihan-akun`
- `/verify` → `/intern/guide/docs/sertifikat-dan-verifikasi-qr` (atau publik `/panduan/pengenalan-simad` bila belum login)
- `/intern/dashboard` → `/intern/guide/docs/dashboard-peserta` (atau `/panduan/pengenalan-simad` bila belum punya magang)
- `/intern/profile/intern`, `/intern/profile/skills` → `/panduan/melengkapi-profil-magang`
- `/intern/profile` → `/intern/guide/docs/profil-dan-keamanan-akun`
- `/intern/application` → `/panduan/mengajukan-magang`
- `/intern/onboarding` → `/intern/guide/docs/orientasi-hari-pertama`
- `/intern/id-card` → `/intern/guide/docs/id-card-peserta`
- `/intern/attendance` → `/intern/guide/docs/absensi-check-in-check-out`
- `/intern/history` → `/intern/guide/docs/riwayat-dan-koreksi-absensi`
- `/intern/certificate` → `/intern/guide/docs/sertifikat-dan-verifikasi-qr`
- `/notifications` → `/intern/guide/docs/notifikasi-dan-pengingat` (khusus intern bermagang)
- `/supervisor/*` → `/api/docs/manual/mentor` (label: `Manual Mentor (PDF)`)
- `/hr_admin/*` → `/api/docs/manual/hr-admin` (label: `Manual HR/Admin (PDF)`)
- `/receptionist/*` → `/api/docs/manual/receptionist` (label: `Manual Resepsionis (PDF)`)

---

## 7. Backend Feedback (`guide_feedbacks`)

- Model aditif `GuideFeedback` pada `be/prisma/schema.prisma`, relasi balik opsional `User.guideFeedbacks`.
- Endpoint `POST /api/v1/guides/feedback` (`optionalAuth`, validasi Zod/Elysia DTO):
  - Input: `{ articleSlug, audience: 'candidate' | 'intern', helpful: boolean, comment?: string (max 500) }`.
  - Anti-spam: `clientHash = sha256(ip + '|' + userAgent + '|' + salt)` (tanpa menyimpan IP mentah); deduplikasi per `(articleSlug, audience, clientHash)` dalam **24 jam** (atau `(articleSlug, audience, userId)` bila login) — jika sudah pernah mengirim dalam 24 jam, suara terakhir diperbarui atau mengembalikan `429`/pesan ramah (pilih *upsert/update dalam 24 jam* agar pengguna yang berubah pikiran bisa memperbarui suara tanpa duplikasi).

---

## 8. Design System Manual LaTeX (`docs/user-manual/_shared/`)

- **Kelas:** `simad-manual.cls` berbasis `report` (A4, margin lega 18mm samping, 22mm atas/bawah, header/footer `fancyhdr` dengan pil nomor halaman biru).
- **Font (`simad-fonts.sty`):** Heading **Parkinsans** (OFL, dibundel di `_shared/fonts/`), Body **Lato**, Monospace **JetBrainsMono Nerd Font Mono** (fallback `DejaVu Sans Mono`).
- **Palet (`simad-colors.sty`):**
  - `simadnavy` `#0D2E4F`, `simadink` `#0B2D4D`, `simadblue` `#0077B6`, `simadbluehover` `#005BAC`, `simadcyan` `#38BDF8`, `simadgold` `#FDB913`, `simadice` `#F3F8FC`, `simadline` `#D6E4EE`, `simadgreen` `#15803D`, `simadred` `#DC2626`, `simadslate` `#475569`.
- **Komponen reusable (`simad-components.sty`):**
  - `\makecover`, `\makebackcover`, `\docinfotable`, `\versionhistory`
  - `\sectiondivider{nomor}{judul}{ringkasan}{ikon}` (pembatas bab visual penuh)
  - `\chapterintro{ringkasan}{durasi/audiens}`
  - `\infobox`, `\tipbox`, `\warningbox`, `\importantbox` (`tcolorbox` enhanced breakable)
  - `steps` + `\stepbox{judul}` (lingkungan langkah bernomor dengan lingkaran biru)
  - `\screenshotfigure[markers]{file}{caption}{lebar}` (frame elegan + bayangan halus + pin nomor TikZ)
  - `\featurecard{ikon}{judul}{deskripsi}` & `\rolebadge{teks}{warna}`
  - Tabel modern `tblr` (`tabularray`) / `tabularx` + `booktabs`
- **Diagram TikZ (`simad-diagrams.sty`):**
  - Alur siklus magang (`DRAFT` → `APPROVED` → `PENDING` → `ACTIVE` → `COMPLETED` → `CERTIFICATE_GENERATED` → `ARCHIVED`)
  - Alur koreksi absensi & override mentor
  - Alur penilaian 6 aspek (aspek 1 terkunci) → `FINAL` → antrean sertifikat
  - Alur persetujuan sertifikat QR & retensi R2 15 hari
  - Alur pengarsipan alumni 60 hari inaktif
  - Alur kurasi master data (usul `PENDING` → verifikasi/gabungkan)

### 8.1 Struktur Bab Manual Mentor (`docs/user-manual/mentor/`)
1. Pengenalan Sistem & Peran Mentor
2. Masuk ke Sistem & Memahami Beranda
3. Mengelola Daftar Peserta Bimbingan
4. Memantau Absensi, Log GPS & Override
5. Meninjau Pengajuan Koreksi Absensi
6. Penilaian Magang (6 Aspek & Skor Kehadiran Terkunci)
7. Profil, Kata Sandi & Keamanan Sesi
8. FAQ, Troubleshooting & Matriks Ketersediaan Fitur

### 8.2 Struktur Bab Manual HR / Administrator (`docs/user-manual/hr-admin/`)
1. Pengenalan Sistem, Peran & Hak Akses
2. Masuk ke Sistem & Beranda Administrasi
3. Pengelolaan Pengajuan & Verifikasi Dokumen
4. Pengelolaan Kuota, Departemen & Lokasi Kantor (Geofence)
5. Pengelolaan Siklus Peserta Magang
6. Pengelolaan Akun Mentor & Resepsionis
7. Rekapitulasi Penilaian & Persetujuan Sertifikat QR
8. Builder Template Sertifikat & ID Card
9. Laporan, Arsip Alumni 60 Hari & Log Audit
10. Konfigurasi Master Data (Keterampilan & Institusi Pendidikan)
11. Pengelolaan CMS Panduan (`guide_contents`) & Notifikasi
12. Profil, Kata Sandi & Keamanan Sesi
13. FAQ, Troubleshooting & Matriks Ketersediaan Fitur
