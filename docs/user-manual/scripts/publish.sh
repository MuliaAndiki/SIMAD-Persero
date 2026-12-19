#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MANUAL_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
FE_MANUALS_DIR="$(cd "${MANUAL_ROOT}/../../fe/content/manuals" && pwd)"

mkdir -p "${FE_MANUALS_DIR}"

cp "${MANUAL_ROOT}/mentor/dist/SIMAD-Manual-Mentor.pdf" "${FE_MANUALS_DIR}/SIMAD-Manual-Mentor.pdf"
cp "${MANUAL_ROOT}/hr-admin/dist/SIMAD-Manual-HR-Admin.pdf" "${FE_MANUALS_DIR}/SIMAD-Manual-HR-Admin.pdf"
cp "${MANUAL_ROOT}/receptionist/dist/SIMAD-Manual-Receptionist.pdf" "${FE_MANUALS_DIR}/SIMAD-Manual-Receptionist.pdf"

echo "PDF manual dipublikasikan ke: ${FE_MANUALS_DIR}"
ls -lh "${FE_MANUALS_DIR}"
