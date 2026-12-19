# SIMAD Online User Guide

Panduan pengguna berbasis web (MDX) untuk **Calon Peserta Magang** dan **Peserta Magang Aktif / Alumni**.

## Lokasi Sumber Konten

Seluruh artikel berada di frontend agar terkontrol versi bersama kode aplikasi:

- **Calon Peserta (publik, `/panduan`):** `fe/content/guide/calon-peserta/*.mdx`
- **Peserta Magang (terproteksi server, `/intern/guide/docs`):** `fe/content/guide/peserta/*.mdx`
- **Tangkapan layar WebP:** `fe/public/docs/calon-peserta/<slug>/*.webp` dan `fe/public/docs/peserta/<slug>/*.webp`
- **Manifest screenshot:** `docs/documentation/screenshots.manifest.json`
- **Peta bantuan kontekstual:** `fe/src/configs/help-map.ts`

*Catatan:* Tabel `guide_contents` di database tetap digunakan untuk tab **Video & Pengumuman** (`/intern/guide`, dikelola HR di `/hr_admin/guides`).

## Menambah atau Memperbarui Artikel

1. Tambahkan/edit file `.mdx` di folder audiens yang sesuai dengan frontmatter wajib (`title`, `slug`, `audience`, `category`, `order`, `summary`, `updated`, `related`, `verifiedAgainst`).
2. Gunakan komponen siap pakai: `<Steps>`, `<Step title="...">`, `<Callout type="info|tip|warning" title="...">`, `<Screenshot src="..." alt="..." caption="..." markers={[...]} />`, dan `<Kbd>`.
3. Pastikan setiap prosedur sesuai implementasi aktual (rujuk `docs/documentation/SIMAD-DOCUMENTATION-AUDIT.md`).
4. Jalankan validasi:
   ```bash
   cd fe && bun test src/lib/docs/docs.test.ts
   bunx biome check src/lib/docs src/components/docs
   bunx tsc --noEmit --incremental false
   ```

## Umpan Balik Artikel

Tombol **Ya / Tidak** di akhir artikel mengirim masukan ke `POST /api/v1/guides/feedback` (tabel aditif `guide_feedbacks`). Jalankan migrasi `20261219010000_guide_feedbacks` di database produksi bila belum diterapkan:

```bash
cd be && bunx prisma migrate deploy
```
