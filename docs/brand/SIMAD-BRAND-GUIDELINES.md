# SIMAD Brand Identity & Visual Guidelines

**Versi Dokumen:** 1.0  
**Tanggal:** 14 Desember 2026  
**Brand Mark Terpilih:** Ref 1 — *Kinetic Monogram "S"* ([simad-favicon-final.png](file:///home/muliaandiki/TA/SIMAD/img/simad-favicon-final.png))  
**Cakupan:** Sub-brand Resmi Sistem Informasi Manajemen Magang & Absensi Digital — PT PLN (Persero) UID Aceh (siap direplikasi ke unit kerja PLN lainnya).

---

## 1. Brand Discovery & Foundation Summary

| Elemen | Definisi Resmi |
|---|---|
| **Nama Brand** | **SIMAD** (*Sistem Informasi Manajemen Magang & Absensi Digital*) |
| **Brand Essence** | *Presisi Energi Digital untuk Pembinaan Talenta.* |
| **Vision** | Menjadi standar platform digital pengelolaan talenta magang yang presisi, transparan, dan terpercaya di lingkungan PT PLN UID Aceh serta siap direplikasi ke unit kerja PLN lainnya. |
| **Mission** | Mendigitalisasi siklus magang *end-to-end*, menjamin integritas kehadiran *Hybrid Attendance* (GPS & IoT RFID), memberi kontrol *real-time* bagi HR & Mentor, serta menjaga rekam alumni dan verifikasi sertifikat QR permanen. |
| **Core Values** | **Precision** (Presisi), **Reliability** (Andal), **Transparency** (Transparan), **Efficiency** (Ringkas). |
| **Brand Positioning** | Platform manajemen magang khusus ekosistem PLN yang modern, berstandar *enterprise*, dan terintegrasi hardware lapangan (IoT RFID), namun ringan dan mudah digunakan oleh mahasiswa/siswa SMK. |
| **Brand Promise** | Pengalaman magang yang terukur, adil, bebas berkas rumit, dan terdokumentasi sah. |
| **Personality & Archetype** | Presisi, Modern, Dapat Dipercaya, Lugas, Progresif (*The Architect / Ruler-Creator Hybrid*). |

---

## 2. Brand Strategy & Storytelling

- **Brand Story:** Berawal dari inisiatif Kuliah Kerja Praktik (KKP) di PT PLN (Persero) UID Aceh untuk menuntaskan keterbatasan surat pengantar fisik, absen manual rawan manipulasi, dan sertifikat ketik manual, SIMAD berkembang menjadi ekosistem *Hybrid Attendance* berbasis GPS + Kartu Pintar RFID (`ESP32-S3` + `RC522`), sertifikat QR-only, dan arsip alumni ringkas 60 hari.
- **Brand Philosophy:** *Setiap jam kehadiran, bimbingan mentor, dan karya talenta muda layak tercatat akurat tanpa gesekan birokrasi.*
- **Core Message:** *"Kelola magang dan absensi dengan presisi digital berstandar PLN."*
- **Functional Message:** Satu portal terpusat untuk pendaftaran, kuota multi-kantor, presensi GPS/RFID, evaluasi 6 aspek, sertifikat QR, dan analitik alumni.
- **Emotional Message:** Rasa tenang, tertib, dan percaya diri bagi peserta magang, pembimbing, maupun manajemen HR.
- **Tagline:** *Presisi Digital untuk Talenta Magang.*

---

## 3. Logo Philosophy & Architecture

### 3.1 Makna Simbol (*Kinetic Monogram "S"*)
- **Monogram Huruf "S" Terbelah Dua Segmen:** Melambangkan alur *end-to-end* SIMAD dari registrasi masuk hingga kelulusan/sertifikasi — terstruktur dalam dua lintasan kinetik biru (`#0077B6` di atas untuk tata kelola institusional, `#38BDF8` di bawah untuk energi talenta muda & teknologi *real-time*).
- **Kilatan Petir Ruang Negatif (`#FDB913` + `#FFFFFF`):** Reinterpretasi modern yang halus atas energi listrik PLN. Alih-alih menempelkan ikon petir korporat murni secara mentah, percikan energi emas ditempatkan secara proporsional tepat di jantung huruf "S" sebagai titik temu antara sistem dan talenta.
- **Wadah Squircle `#0D2E4F`:** Sudut membulat memberi karakter antarmuka digital modern yang bersahabat tanpa kehilangan wibawa korporat.

### 3.2 Jenis & Variasi Sistem Logo
1. **Standalone Brandmark / Favicon (Aktif Terpasang):** Squircle navy ber-monogram "S" untuk tab browser, bookmark, PWA Android/iOS, dan thumbnail sosial.
   - Master transparan: [simad-favicon-final.png](file:///home/muliaandiki/TA/SIMAD/img/simad-favicon-final.png) (`1024×1024` PNG RGBA).
   - 3 Referensi historis desain tersimpan di [SIMAD/img](file:///home/muliaandiki/TA/SIMAD/img).
2. **Primary Horizontal Combination Mark:** `[Brandmark S]` + wordmark **`SIMAD`** (`Poppins Bold`, huruf kapital tegas, `#0B2D4D` pada latar terang atau `#FFFFFF` pada latar gelap) untuk header situs web, laporan PDF, dan kop digital.
3. **Vertical / Stacked Lockup:** Brandmark di atas wordmark `SIMAD` (+ sub-label `PT PLN (Persero) UID Aceh`) untuk kartu ID / RFID peserta magang, halaman splash, dan sampul presentasi.
4. **Monochrome & Reversed Version:** Untuk cetak hitam-putih / stempel / *silkscreen*, seluruh elemen monogram menggunakan satu warna solid `#0B2D4D` (atau `#FFFFFF` di atas latar gelap) sambil mempertahankan celah petir kosong (*cutout*).

---

## 4. Color System

Diturunkan langsung dan diselaraskan dengan token antarmuka aktif ([globals.css](file:///home/muliaandiki/TA/SIMAD/fe/src/styles/globals.css)):

| Peran Warna | Nama Token | HEX | RGB | CMYK (C / M / Y / K) | Penggunaan Utama |
|---|---|---|---|---|---|
| **Primary Dark** | Deep PLN Navy | `#0D2E4F` | `13, 46, 79` | `84% / 42% / 0% / 69%` | Latar squircle ikon, ikon PWA/iOS *full-bleed*, `msapplication-TileColor` |
| **Primary Core** | Electric Ocean Blue | `#0077B6` | `0, 119, 182` | `100% / 35% / 0% / 29%` | Segmen atas monogram "S", tombol primer UI, fokus aksesibilitas |
| **Secondary Accent** | Kinetic Cyan | `#38BDF8` | `56, 189, 248` | `77% / 24% / 0% / 3%` | Segmen bawah monogram "S", aksen grafis & highlight terang |
| **Brand Energy Accent** | Energy Gold | `#FDB913` | `253, 185, 19` | `0% / 27% / 92% / 1%` | Kilatan petir inti, indikator perhatian (*warning/pending badge*) |
| **Ink Text** | UI Foreground Navy | `#0B2D4D` | `11, 45, 77` | `86% / 42% / 0% / 70%` | Teks utama aplikasi & wordmark di atas latar terang |
| **Surface Tint** | Sky Ice / Crisp White | `#EAF5FC` / `#FFFFFF` | `234,245,252` / `255,255,255` | `7% / 3% / 0% / 1%` | Ruang negatif sorotan kilat, latar kartu/section terang |

---

## 5. Typography System

- **Primary Font:** **Poppins** (`600 SemiBold` / `700 Bold` untuk judul dan wordmark *SIMAD*; `400 Regular` / `500 Medium` untuk isi antarmuka).
- **Secondary / Technical Font:** System Monospace (`ui-monospace`, `SFMono-Regular`, `Menlo`, `Consolas`) untuk kode sertifikat (`SIMAD-XXXX-XXXX`), nomor pengajuan, angka statistik *tabular-nums*, dan UID kartu RFID.
- **Aturan Keterbacaan:** Ukuran `16×16` px favicon wajib murni simbol/monogram tanpa menyertakan tulisan `"SIMAD"`. Wordmark hanya ditampilkan berdampingan pada komponen berukuran lebar `>= 120px`.

---

## 6. Usage Rules & Technical Icon Matrix

### Clear Space & Minimum Size
- **Clear Space Minimum:** `0.25 × Lebar Brandmark` di keempat sisi saat digunakan bebas di dokumen atau navbar.
- **PWA / Android Maskable Safe Zone:** Isi utama monogram "S" berada dalam area aman **~80%** tengah kanvas di atas bidang solid `#0D2E4F` sehingga pemotongan lingkaran/squircle OS tidak pernah memotong sudut "S".
- **Minimum Size:** `16×16` px untuk tab favicon; `28×28` px untuk ikon sidebar/header UI.

### Hal yang Dilarang (*Incorrect Usage*)
- Dilarang menarik atau memipihkan rasio aspek `1:1` monogram.
- Dilarang memiringkan sudut kilat inti secara terpisah dari kurva huruf "S".
- Dilarang mengganti warna kilatan emas ke merah tua di atas biru gelap (menurunkan kontras WCAG) atau memberi efek *drop shadow*/neon blur di sekeliling favicon.
- Dilarang menaruh versi putih polos di atas tab putih tanpa wadah squircle `#0D2E4F`.

---

## 7. Application & Web/PWA Inventory

Paket ikon telah diekspor bersih dan dihubungkan pada website SIMAD:

| Lokasi Berkas | Dimensi & Format | Peran |
|---|---|---|
| [favicon.ico](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/favicon.ico) | Multi-frame ICO (`16px`, `32px`, `48px` transparan RGBA) | Tab browser desktop & bookmark klasik |
| [favicon.svg](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/favicon.svg) | Vector-wrapped SVG `256×256` | Favicon browser modern |
| [favicon-32x32.png](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/favicon-32x32.png) | `32×32` PNG RGBA sudut squircle transparan | Tab browser resolusi standar |
| [favicon-96x96.png](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/favicon-96x96.png) | `96×96` PNG RGBA sudut squircle transparan | Shortcut & tab HiDPI |
| [apple-touch-icon.png](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/apple-touch-icon.png) | `180×180` *Full-bleed* `#0D2E4F` | Ikon Home Screen iOS / iPadOS |
| [web-app-manifest-192x192.png](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/web-app-manifest-192x192.png) | `192×192` *Full-bleed* `#0D2E4F` (82% *safe zone*) | Ikon PWA Android (`any` & `maskable`) |
| [web-app-manifest-512x512.png](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/web-app-manifest-512x512.png) | `512×512` *Full-bleed* `#0D2E4F` (82% *safe zone*) | Splash PWA & OpenGraph/Twitter image |
| [metadata.ts](file:///home/muliaandiki/TA/SIMAD/fe/src/app/metadata.ts) | Next.js `Metadata` | Mengarahkan seluruh `icons`, `apple`, `shortcut`, `openGraph`, `twitter`, & `msapplication-TileColor` ke paket baru (memperbaiki tautan lama `/images/logo.png` yang tidak ada) |
| [manifest.webmanifest](file:///home/muliaandiki/TA/SIMAD/fe/public/manifest.webmanifest) & [site.webmanifest](file:///home/muliaandiki/TA/SIMAD/fe/public/favicon/site.webmanifest) | JSON PWA Manifest | Menyelaraskan `theme_color` & `background_color` ke `#0D2E4F` dan ikon baru |

> **Penerapan Lanjutan:** Untuk kartu fisik **RFID Smart Card** peserta magang (Tugas Akhir) dan kop/footer sertifikat PDF, gunakan `simad-favicon-final.png` berdampingan dengan wordmark `SIMAD` (*Poppins Bold*) dan keterangan unit `PT PLN (Persero) UID Aceh`.
