# SIMAD Mobile Layout Density, Hierarchy & Navigation Audit

**Tanggal Audit:** 15 Desember 2026  
**Cakupan:** Seluruh modul privat & publik frontend SIMAD (`SIMAD/fe`) — peran `INTERN`, `SUPERVISOR`, `HR_ADMIN`, `RECEPTIONIST`, Profil Akun, Panduan, dan App Shell  
**Viewport Target:** Smartphone `360 × 800` hingga `430 × 932` (area konten efektif di atas `BottomNav`: tinggi `~640–700 px`, lebar `@container/main` setelah `p-3`: `336–406 px`)  
**Dokumen Terkait:** `docs/audits/SIMAD-RESPONSIVE-READABILITY-AUDIT.md`

---

## 1. Ringkasan Eksekutif

Audit ini membedah keluhan utama pengalaman mobile SIMAD (didokumentasikan dalam 4 screenshot pada `SIMAD/asset`): **tampilan layar pertama mobile dipenuhi tumpukan kartu statistik 1-kolom yang tinggi serta menara filter/tombol, sehingga aksi utama pengguna (Check-In, grafik, daftar data, tombol unduh) terdorong 1–2+ layar penuh ke bawah.**

### Temuan Utama (6 Akar Masalah Sistemik)

1. **RC-1 — Kebocoran `gap-6` & Double Padding pada Atom `<Card>` (`src/components/atoms/card.tsx`):**
   - `Card` menetapkan `gap-6 py-6` (`px-6` pada `CardHeader`/`CardContent`/`CardFooter`) tanpa register ukuran mobile.
   - `StatCard` dan >10 kartu KPI/detail hanya menimpa padding (`p-3`/`p-4`), tidak menimpa `gap-6` (`24 px`), lalu menambahkan `mt-2`/`space-y-3`/`pt-6` sehingga menghasilkan **32–52 px ruang mati** di dalam setiap kartu KPI dan **48 px jurang kosong** di bawah divider header.
   - Pemakaian `<Card>` bersama `<CardContent className="p-4">` tanpa `py-0` menghasilkan **48–80 px double padding**, dan kartu bersarang (`OnboardingSection`, `AvailabilitySection`, `HistorySection`) memakan **104–144 px (30–40%) lebar layar 360 px**.
2. **RC-2 — Jebakan Container Query (`@xl/main` = `576 px`, `@md/main` = `448 px`):**
   - Karena lebar `@container/main` di smartphone hanya `336–406 px`, seluruh grid `grid-cols-1 @xl/main:grid-cols-2` dan `grid-cols-1 @md/main:grid-cols-2` **terkunci pada 1 kolom di 100% ponsel**.
   - Akibatnya, 3 hingga 14 kartu KPI ditumpuk vertikal: `DashboardReportGrid` (`~2.324 px`), `HrOverview` (`~828 px`), `AttendanceSection` (`~792 px`), `AttendanceReportTable` (`~574 px`), `ArchiveAlumniSection` (`~560 px`), dan `SupervisorOverview` (`~508 px`).
3. **RC-3 — Hierarki Mobile Terbalik (Aksi Utama di Bawah Fold):**
   - `AttendanceSection`: tombol Check-In berada di `~1.250 px` di bawah 6 `StatCard`.
   - `InternOverview`: `Absensi Hari Ini` berada di `~1.478 px` di bawah `CertificateStatusTracker` & grafik.
   - `CertificateSection`: tombol Unduh PDF & QR berada di `~1.440 px` di bawah 4 kartu langkah & pratinjau.
   - `ReceptionistDashboardSection`: daftar kehadiran hari ini berada di `~1.200–1.350 px` di bawah 3 KPI + grafik departemen + filter.
   - `AvailabilitySection` / `quota-detail`: hasil cek slot berada di `~1.121–1.500 px` di bawah header ganda + 3 KPI + 5 baris form (termasuk field readonly kantor yang sudah menjadi `<h1>`).
4. **RC-4 — Menara Filter & Tombol Header Bertumpuk:**
   - 2–3 tombol header `w-full` + 3–5 dropdown filter `grid-cols-1` + pil status multi-baris memakan `260–560 px` di atas tabel (`AttendanceReportTable`, `ArchiveAlumniSection`, `InternshipsSection`, `ReceptionistInternsSection`, `SupervisorAttendanceSection`, `UniversityDetailSection`, `ProfileSection`).
5. **RC-5 — Pemotongan Label `BottomNav` & Tab Horizontal:**
   - `bottom-nav.tsx` membatasi setiap label dengan `max-w-[68px]` tanpa `mobileLabel`, memotong **8 label di seluruh 4 peran** (`Profil Ma...`, `Operasion...`, `Konfigura...`, `Magang Bi...`, `Koreksi A...`, `Penilaian...`, `Cek Keter...`, `Magang Ak...`), ditambah ikon `Clock` ganda pada `Absensi` & `Koreksi Absensi` Mentor.
   - Tab panjang pada `StatisticsGrid`, `ArchiveAlumniSection`, dan `CertificateApprovalSection` terpotong diam-diam akibat `scrollbar-none`.
6. **RC-6 — Overflow `whitespace-nowrap`, Target Sentuh <44 px & Copy Slop:**
   - `Badge` / `Button` berlabel panjang meluber pada 360 px (`InternAlumniResumeCard`, `IdCardSection`, `CertificateActions`, `ApplicationSection`).
   - Preview ID Card admin (`IdCardSettingSection`) memakai `grid-cols-2` pada 360 px sehingga kartu menyusut ke `136 px` (~6,5 px ukuran font).
   - Double bottom padding (`pb-28` + `pb-20` = `192 px`) di `EvaluationsSection` & `EvaluationDetailSection`; 1 em-dash (`—`) pada `AttendanceSection.tsx:108`; ikon AI `<Sparkles>` di `ArchiveAlumniSection.tsx:190`.

---

## 2. Inventaris Pemotongan Label `BottomNav` (4 Peran)

| Peran | Label Desktop (`app.config.ts`) | Status Mobile 360–430 px | Standar `mobileLabel` | Catatan Ikon |
|---|---|---|---|---|
| `INTERN` | `Profil Magang` | Terpotong (`Profil Ma…`) | `Profil` | `GraduationCap` |
| `HR_ADMIN` | `Operasional` | Terpotong (`Operasion…`) | `Operasi` | `BriefcaseBusiness` |
| `HR_ADMIN` | `Konfigurasi` | Terpotong (`Konfigur…`) | `Setelan` | `SlidersHorizontal` |
| `SUPERVISOR` | `Magang Bimbingan` | Terpotong (`Magang Bi…`) | `Peserta` | `Users` |
| `SUPERVISOR` | `Koreksi Absensi` | Terpotong (`Koreksi A…`) | `Koreksi` | Ganti `Clock` → `CalendarClock` |
| `SUPERVISOR` | `Penilaian Magang` | Terpotong (`Penilaian…`) | `Penilaian` | `ClipboardCheck` |
| `RECEPTIONIST` | `Cek Ketersediaan Slot` | Terpotong (`Cek Keter…`) | `Cek Slot` | `Building2` |
| `RECEPTIONIST` | `Magang Aktif` | Terpotong (`Magang Ak…`) | `Peserta` | `Users` |

---

## 3. Matriks Ketinggian Pre-Content Mobile (`360–430 px`)

| Prioritas | Halaman / Komponen | Sebelum | Target | Strategi Utama |
|---|---|---:|---:|---|
| **P0** | `DashboardReportGrid.tsx` (+ `ReportsSection`) | ~2.580 px | ~900 px | `grid-cols-2`, reset `gap-2.5 p-3`, single-row tabs |
| **P0** | `AttendanceReportTable.tsx` (+ `ReportsSection`) | ~1.420–1.820 px | ~480 px | `grid-cols-2` KPI, single-row status pills, mobile Filter Sheet |
| **P0** | `HrOverview.tsx` + `StatisticsGrid.tsx` | ~1.642 px | ~380 px | `grid-cols-2` KPI, collapsible detail statistik di mobile |
| **P0** | `InternOverview.tsx` + `CertificateStatusTracker.tsx` | ~1.478 px | ~180 px | Primary-first (`Absensi Hari Ini` dulu), compact stepper |
| **P0** | `CertificateSection.tsx` + `CertificatePreview`/`Actions` | ~1.440 px | ~180 px | `CertificateActions` di atas, `py-0 gap-0`, compact tracker |
| **P0** | `ArchiveAlumniSection.tsx` | ~1.206–1.372 px | ~440 px | 2-col header CTA, `grid-cols-2` KPI, Search + Filter toggle, 2-col tabs |
| **P0** | `AttendanceSection.tsx` | ~1.250 px | ~240 px | `TodayCard` Check-In di atas `SummaryGrid`, `grid-cols-2` KPI |
| **P0** | `ReceptionistDashboardSection.tsx` | ~1.200–1.350 px | ~360 px | `grid-cols-3` KPI ringkas, chart di bawah feed pada mobile |
| **P0** | `AvailabilitySection.tsx` + `quota-detail.tsx` | ~1.121–1.500 px | ~460 px | `grid-cols-3` KPI, sembunyikan readonly kantor, collapsible checker, lepas Card-in-Card |
| **P0** | `QuotasSection.tsx` | ~878–934 px | ~420 px | `grid-cols-2` KPI (`gap-1.5`), 2-col filter select |
| **P0** | `SupervisorOverview.tsx` + `SupervisorAttendanceChart.tsx` | ~664 px | ~310 px | `grid-cols-2` KPI, donut `h-40` + legenda 3 kolom |
| **P0** | `ReceptionistInternsSection.tsx` | ~443–631 px | ~280 px | Filter `grid-cols-2`, perbaiki 76 px double-gap/kartu & pagination card |
| **P1** | `EvaluationsOverviewSection.tsx`, `CertificateApprovalSection.tsx`, `InternshipsSection.tsx`, `SupervisorsSection.tsx`, `OfficeDetailSection.tsx`, `UniversityDetailSection.tsx`, `ApplicationReviewSection.tsx`, `CertificateSettingSection.tsx`, `IdCardSettingSection.tsx`, `supervisor-detail.tsx` | ~400–1.520 px | ~220–480 px | Filter collapsible, compact header bar, `py-0` tinted card, `<IdCardFlipPreview />`, hapus duplikasi `<aside>` |
| **P1** | `SupervisorAttendanceSection.tsx`, `AttendanceCorrectionSection.tsx`, `AttendanceDetailSection.tsx`, `EvaluationsSection.tsx`, `EvaluationDetailSection.tsx`, `intern-detail.tsx` | ~400–600 px | ~220–360 px | Hapus jurang `pt-6` 48 px & `pb-20` ganda, `gap-3 p-3.5`, sticky score bar |
| **P1** | `HistorySection.tsx`, `IdCardSection.tsx`, `OnboardingSection.tsx`, `SessionsSection.tsx`, `ProfileSection.tsx`, `InternProfileSection.tsx`, `ProfileSkillsSection.tsx`, `ApplicationSection.tsx`, `InternGuideSection.tsx` | ~430–1.450 px | ~200–420 px | Ratakan nested card, 2-col KPI, settings list profil, sticky save bar, upload tile horizontal |

---

## 4. Standar Mobile Layout SIMAD (Berlaku Mulai Pembaruan Ini)

1. **Atom `<Card>` responsif secara default:** `gap-4 py-4 sm:gap-6 sm:py-6`, dengan `px-4 sm:px-6` pada `CardHeader`/`CardContent`/`CardFooter`. Kartu kustom dengan `p-3`/`p-4` **wajib** menyertakan `gap-*` eksplisit (misal `gap-1.5` atau `gap-3`) dan **dilarang** memakai `space-y-*` di atas flex container.
2. **Grid KPI / Statistik Mobile:** selalu gunakan **`grid-cols-2 gap-2.5`** (atau `grid-cols-3 gap-2` untuk tepat 3 metrik pendek) mulai dari mobile terkecil — jangan pernah mengunci kartu statistik numerik pada `grid-cols-1` hingga `@xl/main` (`576 px`).
3. **Hierarki Primary-First:** pada halaman berbasis aksi (Check-In Absensi, Unduh Sertifikat, Dashboard Harian), aksi utama harus berada **di atas fold (`< 480 px`)** pada mobile.
4. **Filter Toolbar Mobile:** maksimal 2 baris terlihat secara default (Search + tombol `Filter (N)` atau 2 select sejajar); filter 3+ kontrol dibungkus collapsible/sheet.
5. **BottomNav Mobile:** setiap item menggunakan `mobileLabel` singkat (≤10 karakter, tidak pernah terpotong `...`) dengan `aria-label` lengkap, target sentuh minimal `44 × 44 px`, dan ikon unik antar tab.
6. **Tanpa Card-in-Card di Mobile:** jangan membungkus `ResponsiveDataView` (`DataCard`) atau sub-kartu di dalam `<Card><CardContent>` ber-padding ganda pada `<768 px`.
