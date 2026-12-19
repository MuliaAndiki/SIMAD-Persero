# SIMAD Official User Manuals (XeLaTeX → PDF)

Tiga buku panduan resmi berdesain **Modern Corporate Handbook** menggunakan XeLaTeX:

1. **Manual Mentor / Pembimbing** (`mentor/` → `SIMAD-Manual-Mentor.pdf`) — dapat diakses peran `supervisor` & `hr_admin`.
2. **Manual HR / Administrator** (`hr-admin/` → `SIMAD-Manual-HR-Admin.pdf`) — hanya dapat diakses peran `hr_admin`.
3. **Manual Resepsionis** (`receptionist/` → `SIMAD-Manual-Receptionist.pdf`) — dapat diakses peran `receptionist` & `hr_admin`.

PDF hasil kompilasi tidak disimpan di `fe/public/`. Berkas disimpan di `fe/content/manuals/` dan dialirkan melalui route terotorisasi `GET /api/docs/manual/[role]`.

## Struktur Direktori

- `_shared/`: Kelas `simad-manual.cls`, token warna/font/layout/komponen/diagram (`styles/*.sty`), font **Parkinsans** OFL (`fonts/`), dan logo (`assets/`).
- `mentor/`: `main.tex`, `chapters/01..08`, `assets/screenshots/`, `dist/`.
- `hr-admin/`: `main.tex`, `chapters/01..13`, `assets/screenshots/`, `dist/`.
- `receptionist/`: `main.tex`, `chapters/01..07`, `assets/screenshots/`, `dist/`.
- `scripts/`: `build.sh` dan `publish.sh`.

## Prasyarat Kompilasi

- TeX Live (XeLaTeX, `latexmk`, `tcolorbox`, `tikz`, `tabularray`, `fontawesome5`, `fancyhdr`, `titlesec`, `tocloft`, `microtype`, `lastpage`, `hyperref`).
- Font sistem: **Lato** dan **JetBrainsMono Nerd Font Mono** (fallback `DejaVu Sans Mono`). Font heading **Parkinsans** sudah dibundel di `_shared/fonts/`.

## Kompilasi & Publikasi

```bash
cd docs/user-manual
bash scripts/build.sh            # kompilasi mentor & hr-admin
bash scripts/build.sh mentor     # kompilasi satu manual saja
bash scripts/publish.sh          # salin PDF ke fe/content/manuals/
```

## Pemeriksaan Kualitas PDF

```bash
pdffonts mentor/dist/SIMAD-Manual-Mentor.pdf
pdfinfo mentor/dist/SIMAD-Manual-Mentor.pdf
pdftoppm -png -r 110 mentor/dist/SIMAD-Manual-Mentor.pdf /tmp/mentor-page
```
