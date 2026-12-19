% simad-manual.cls — Kelas Dokumen Corporate Handbook SIMAD PT PLN (Persero)
\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{simad-manual}[2026/12/19 SIMAD Official User Manual Class]

\LoadClass[10pt,a4paper,oneside]{report}

% Warna dulu agar opsi [table] pada xcolor aktif sebelum tcolorbox
\RequirePackage{../_shared/styles/simad-colors}

% Paket inti
\RequirePackage[indonesian]{babel}
\RequirePackage{graphicx}
\RequirePackage{float}
\RequirePackage{eso-pic}
\RequirePackage{tikz}
\usetikzlibrary{arrows.meta,positioning,shapes.geometric,fit,backgrounds,calc}
\RequirePackage[most]{tcolorbox}
\RequirePackage{booktabs}
\RequirePackage{tabularx}
\RequirePackage{longtable}
\RequirePackage{tabularray}
\UseTblrLibrary{booktabs}
\RequirePackage{multirow}
\RequirePackage{caption}

\captionsetup{
  font={small,sf},
  labelfont={bf,color=simadnavy},
  textfont={color=simadslate},
  skip=6pt
}

% Muat sisa sistem desain modular SIMAD
\RequirePackage{../_shared/styles/simad-fonts}
\RequirePackage{../_shared/styles/simad-layout}
\RequirePackage{../_shared/styles/simad-components}
\RequirePackage{../_shared/styles/simad-diagrams}

\endinput
