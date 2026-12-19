#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MANUAL_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
TARGETS=("mentor" "hr-admin" "receptionist")

if [[ $# -gt 0 ]]; then
  TARGETS=("$@")
fi

build_one() {
  local target="$1"
  local dir="${MANUAL_ROOT}/${target}"
  local out_name="SIMAD-Manual-Mentor.pdf"
  if [[ "${target}" == "hr-admin" ]]; then
    out_name="SIMAD-Manual-HR-Admin.pdf"
  elif [[ "${target}" == "receptionist" ]]; then
    out_name="SIMAD-Manual-Receptionist.pdf"
  fi

  echo "==> Kompilasi manual: ${target}"
  mkdir -p "${dir}/dist"
  (
    cd "${dir}"
    latexmk -xelatex -interaction=nonstopmode -halt-on-error -outdir=dist main.tex
    cp "dist/main.pdf" "dist/${out_name}"
  )
  echo "    Selesai: ${dir}/dist/${out_name}"
}

for t in "${TARGETS[@]}"; do
  build_one "${t}"
done
