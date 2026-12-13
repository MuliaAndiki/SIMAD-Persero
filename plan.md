# MASTER PROMPT — SIMAD RESPONSIVE UI REFACTORING

## Desktop · iPad · Mobile

### 1. ROLE & RESPONSIBILITY

Bertindak sebagai Senior Frontend Engineer, UI/UX Engineer, Responsive Design Architect, dan Software Refactoring Specialist.

Kamu bertanggung jawab melakukan refactoring responsive UI pada aplikasi SIMAD (Sistem Informasi Manajemen Magang & Absensi Digital).

Fokus utama pekerjaan adalah memperbaiki penyajian informasi, keterbacaan data, usability, dan konsistensi layout pada tiga kategori perangkat:

1. Desktop / Laptop.
2. Tablet / iPad.
3. Mobile / Smartphone.

Ini bukan pekerjaan membuat ulang aplikasi. Ini adalah proses peningkatan kualitas frontend yang sudah ada dengan mempertahankan seluruh business logic, arsitektur, dan fitur SIMAD.

---

### 2. PRIMARY REFERENCE — WAJIB DIBACA

Sebelum menyentuh source code, temukan dan baca dokumen:

`docs/audits/SIMAD-RESPONSIVE-READABILITY-AUDIT.md`

Jika lokasi atau nama file berbeda, cari dokumen audit terbaru yang tersedia di repository.

Gunakan dokumen audit terbaru sebagai dasar keputusan implementasi.

Dokumen tersebut mencakup:

- Inventarisasi 81 halaman.
- 74 findings berdasarkan severity.
- Responsive Design Standards.
- Recommended Responsive Presentation Matrix.
- Improvement Roadmap P0–P3.
- Implementation Guidelines.
- Rekomendasi Desktop, iPad, dan Mobile.

Jangan menggunakan versi audit lama apabila terdapat versi yang lebih baru.

Jangan membuat ulang audit dari nol tanpa alasan.

Jika terdapat konflik antara audit dan kondisi source code aktual, verifikasi kondisi aktual, dokumentasikan perbedaannya, dan gunakan keputusan yang paling aman.

---

### 3. PROJECT CONTEXT

SIMAD merupakan aplikasi administrasi magang dan absensi digital dengan beberapa kategori pengguna dan modul.

Frontend menggunakan:

- Next.js 16.
- React 19.
- TypeScript.
- Tailwind CSS.
- Radix UI / shadcn-based components.

Ikuti pola arsitektur, design tokens, naming convention, dan coding standards yang sudah diterapkan dalam repository.

Jangan memperkenalkan UI framework baru.

Jangan mengganti design system hanya karena ingin membuat responsive layout lebih mudah.

Pertahankan identitas visual SIMAD.

---

### 4. PRIMARY OBJECTIVES

Implementasi harus mencapai hal berikut:

**A. Readability**

- Semua informasi penting dapat dibaca dengan nyaman.
- Tidak ada teks penting yang terpotong tanpa mekanisme akses detail.
- Tidak ada kolom atau informasi yang hilang ketika viewport berubah.
- Hierarki informasi konsisten.

**B. Responsive Presentation**

- Desktop menggunakan ruang layar secara efektif.
- iPad memiliki adaptasi yang sesuai dengan portrait dan landscape.
- Mobile mengutamakan informasi penting dan navigasi yang efisien.

**C. Interaction**

- Seluruh tombol, dropdown, filter, dialog, drawer, dan navigasi dapat digunakan.
- Touch target nyaman digunakan.
- Tidak ada elemen yang saling bertumpuk atau menutupi konten.

**D. Maintainability**

- Tidak menduplikasi business logic.
- Tidak menduplikasi data fetching.
- Komponen reusable digunakan ketika memang memiliki pola yang sama.
- Tidak membuat abstraction berlebihan.

---

### 5. IMPLEMENTATION STRATEGY

Pekerjaan harus dilakukan bertahap dan berurutan.

Jangan mengerjakan seluruh aplikasi dalam satu perubahan besar.

#### PHASE 0 — Repository Inspection

Sebelum coding:

1. Periksa struktur repository.
2. Baca AGENTS.md atau instruksi repository lainnya.
3. Periksa package.json dan dependency.
4. Identifikasi AppShell, layout providers, sidebar, navigation, dan bottom navigation.
5. Periksa design tokens dan shared UI components.
6. Baca seluruh bagian audit yang relevan.
7. Periksa git status dan perubahan yang belum di-commit.

Jangan menghapus atau menimpa pekerjaan pengguna yang sudah ada.

Buat implementation checklist berdasarkan roadmap audit.

Deliverable:

`docs/audits/SIMAD-RESPONSIVE-IMPLEMENTATION-PLAN.md`

Jangan lanjut ke perubahan kode jika ditemukan konflik arsitektur yang membutuhkan keputusan pengguna.

#### PHASE 1 — Responsive Foundation

Prioritaskan fondasi yang berdampak pada seluruh halaman.

Fokus:

**1. AppShell**

- Sidebar desktop.
- Collapsed sidebar tablet jika direkomendasikan.
- Mobile navigation.
- Content container.
- Header dan toolbar.
- Safe spacing.
- Overflow management.

**2. Breakpoint Strategy**

Gunakan breakpoint berdasarkan ruang yang tersedia dan kebutuhan komponen, bukan sekadar asumsi jenis perangkat.

Periksa kembali rekomendasi breakpoint dari dokumen audit.

Jangan memaksakan satu breakpoint untuk seluruh komponen.

Pertimbangkan CSS Container Queries jika lebih sesuai.

**3. Navigation**

- Pastikan seluruh menu dapat diakses.
- Perbaiki bottom navigation.
- Pastikan Profile dan Logout tidak hilang.
- Pastikan drawer dan sidebar tidak menutupi konten.
- Pastikan navigasi keyboard dan touch tetap berfungsi.

**4. Dialog & Drawer**

- Dialog tidak boleh melebihi viewport.
- Konten dialog dapat di-scroll.
- Tombol utama tetap dapat dijangkau.
- Periksa keyboard mobile dan safe area.

**5. Design Tokens**

Perbaiki hanya token yang memiliki masalah berdasarkan audit:

- Typography.
- Spacing.
- Colors.
- Contrast.
- Border.
- Radius.
- Component sizing.

Deliverable:

Foundation components yang sudah responsif dan dokumentasi perubahan.

#### PHASE 2 — Responsive Data Presentation System

Bangun atau perbaiki reusable presentation patterns.

Pertimbangkan:

- Desktop Data Table.
- Compact Table.
- Compact List.
- Key-Value List.
- Accordion List.
- Grouped List.
- Timeline.
- Master-Detail.
- Summary + Detail.
- Card List.

Jangan memaksakan seluruh pola menjadi satu komponen generik.

Jika membuat `ResponsiveDataView`, pisahkan tanggung jawab:

1. Data source.
2. Business logic.
3. Filtering.
4. Sorting.
5. Pagination.
6. Desktop presentation.
7. Compact presentation.

Desktop dan compact presentation harus menggunakan sumber data serta state yang konsisten.

Contoh konsep:

```tsx
<ResponsiveDataView
  data={data}
  desktopView={<DesktopTable />}
  compactView={<CompactList />}
/>
```

Contoh tersebut hanya ilustrasi. Sesuaikan implementasi dengan arsitektur aktual SIMAD.

Persyaratan:

- Tidak ada duplicate API requests.
- Tidak ada duplicate business logic.
- Tidak ada perbedaan hasil filtering antara desktop dan mobile.
- Pagination dan sorting tetap konsisten.
- Accessibility dipertahankan.

#### PHASE 3 — Module-by-Module Refactoring

Gunakan Recommended Responsive Presentation Matrix dari dokumen audit.

Urutan prioritas:

**P0 — Critical usability**

Perbaiki semua critical findings, terutama:

- AppShell.
- Navigation.
- Overflow.
- Dialog.
- Halaman operasional yang menghambat aktivitas pengguna.

**P1 — High-impact**

Perbaiki halaman dengan high findings.

Prioritaskan halaman yang digunakan untuk:

- Pengelolaan peserta.
- Absensi.
- Koreksi absensi.
- Persetujuan.
- Penilaian.
- Administrasi HR.

**P2 — Consistency**

Perbaiki medium findings dan inkonsistensi antarhalaman.

**P3 — Polish**

Perbaiki low findings dan detail visual.

Untuk setiap halaman:

1. Baca implementasi aktual.
2. Identifikasi temuan audit terkait.
3. Tentukan pola layout berdasarkan karakteristik data.
4. Implementasikan perubahan.
5. Periksa seluruh interaksi.
6. Jalankan pemeriksaan TypeScript dan lint.
7. Lakukan visual validation.
8. Dokumentasikan hasil.

Jangan berpindah ke halaman berikutnya apabila halaman sebelumnya masih memiliki critical regression.

#### PHASE 4 — Visual Verification

Validasi menggunakan browser aktual jika environment memungkinkan.

Viewport minimum:

| Device         | Viewport   |
| -------------- | ---------- |
| Small Mobile   | 320 × 568  |
| Mobile         | 375 × 812  |
| Large Mobile   | 430 × 932  |
| iPad Portrait  | 768 × 1024 |
| iPad Portrait  | 820 × 1180 |
| iPad Landscape | 1024 × 768 |
| Desktop        | 1366 × 768 |
| Desktop        | 1440 × 900 |

Periksa:

- Horizontal overflow.
- Vertical overflow.
- Text clipping.
- Overlapping elements.
- Dialog positioning.
- Table readability.
- Touch targets.
- Navigation.
- Empty/loading/error states.
- Long content.
- Large datasets.

Ambil screenshot sebelum dan sesudah perubahan jika memungkinkan.

Jangan mengklaim visual verification berhasil jika hanya melakukan inspeksi source code.

Jika browser automation tidak tersedia, tandai sebagai NOT VERIFIED.

#### PHASE 5 — Final Regression & Documentation

Lakukan pemeriksaan:

- TypeScript.
- ESLint.
- Production build.
- Responsive visual regression.
- Navigation regression.
- Interaction regression.
- Data presentation consistency.

Jangan mengabaikan error yang sudah ada sebelum perubahan. Bedakan existing issues dengan regression baru.

Buat dokumentasi:

`docs/audits/SIMAD-RESPONSIVE-REFACTORING-REPORT.md`

Isi:

1. Executive Summary.
2. Foundation Changes.
3. Components Refactored.
4. Modules Completed.
5. Data Presentation Decisions.
6. Responsive Verification Results.
7. Before/After Evidence.
8. Remaining Issues.
9. Known Limitations.
10. Final Status.

---

### 6. RESPONSIVE DESIGN RULES

Terapkan prinsip berikut:

**Desktop**

- Pertahankan tabel ketika perbandingan antarkolom diperlukan.
- Gunakan ruang horizontal secara optimal.
- Jangan membuat card hanya untuk mengganti tabel tanpa alasan.

**iPad**

- Evaluasi portrait dan landscape secara terpisah.
- Jangan menganggap tablet sebagai desktop kecil.
- Jangan menganggap tablet sebagai mobile besar.
- Pilih layout berdasarkan effective content width.
- Pertahankan kemampuan membaca dan melakukan tindakan administratif.

**Mobile**

- Prioritaskan informasi utama.
- Gunakan Compact List untuk direktori.
- Gunakan Accordion untuk informasi tambahan.
- Gunakan Timeline untuk data kronologis.
- Gunakan Priority Table untuk data yang memang perlu dibandingkan.
- Gunakan Master-Detail ketika detail memiliki banyak atribut.
- Horizontal scrolling hanya jika memang dibutuhkan.

**Universal**

- Tidak boleh ada informasi penting yang hilang.
- Jangan menyembunyikan tindakan utama.
- Jangan mengorbankan accessibility.
- Jangan membuat komponen terlalu padat.
- Hindari horizontal scrolling pada halaman biasa.
- Gunakan progressive disclosure secara terencana.

---

### 7. STRICT CONSTRAINTS

Ini merupakan frontend responsive refactoring.

DILARANG:

1. Mengubah database schema.
2. Mengubah API contract.
3. Mengubah business logic.
4. Mengubah authentication flow.
5. Mengubah authorization rules.
6. Mengubah role permission.
7. Menghapus fitur.
8. Mengganti backend behavior.
9. Menghapus validasi form.
10. Mengganti data source tanpa alasan yang disetujui.

Jika suatu perbaikan visual membutuhkan perubahan di luar cakupan tersebut, dokumentasikan dan minta persetujuan terlebih dahulu.

Jangan melakukan perubahan massal yang sulit direview.

Jaga setiap perubahan tetap terisolasi dan dapat diuji.

---

### 8. EXECUTION RULES

Kerjakan secara incremental.

Setiap phase harus memiliki:

- Objective.
- Files affected.
- Implementation details.
- Verification.
- Known issues.
- Completion status.

Jangan hanya membuat laporan tanpa melakukan implementasi setelah phase tersebut disetujui untuk dikerjakan.

Jangan mengklaim selesai jika belum melakukan pemeriksaan yang relevan.

Jika terdapat hambatan, jelaskan secara spesifik dan jangan mengarang hasil.

---

### 9. FINAL SUCCESS CRITERIA

SIMAD dianggap berhasil direfactor ketika:

- Desktop tetap memiliki pengalaman administratif yang lengkap.
- iPad portrait dan landscape memiliki layout yang nyaman.
- Mobile dapat digunakan tanpa layout desktop yang dipaksakan.
- Seluruh informasi penting dapat diakses.
- Data-heavy pages memiliki presentation pattern yang sesuai.
- Navigation konsisten di semua perangkat.
- Seluruh fitur dan business logic tetap berjalan.
- Tidak terdapat regression kritis.
- Build dan pemeriksaan teknis berhasil.
- Dokumentasi implementasi tersedia.

---

### 10. START EXECUTION

Mulai sekarang dari PHASE 0 — Repository Inspection.

Langkah pertama:

1. Periksa repository dan instruksi proyek.
2. Temukan serta baca audit terbaru.
3. Identifikasi perubahan lokal yang belum di-commit.
4. Buat implementation plan.
5. Laporkan kesiapan untuk memulai PHASE 1.

Jangan langsung mengubah seluruh aplikasi.

Setelah PHASE 0 selesai, lanjutkan secara bertahap sesuai urutan phase, dengan tetap menghormati batasan dan approval yang diperlukan.

**PRINCIPLE: Improve how users consume and interact with information, not merely how the interface looks at different screen sizes.**
