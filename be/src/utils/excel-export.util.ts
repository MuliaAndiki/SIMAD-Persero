import type ExcelJS from 'exceljs';

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Format header row Excel secara konsisten untuk seluruh workbook ekspor SIMAD. */
export function styleExcelHeaderRow(worksheet: ExcelJS.Worksheet): void {
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
}

/** Tambahkan sheet ringkasan filter agar penerima file selalu mengetahui cakupan data ekspor. */
export function appendFilterSummarySheet(
  workbook: ExcelJS.Workbook,
  reportName: string,
  filters: Array<[string, string]>,
): void {
  const metaSheet = workbook.addWorksheet('Keterangan Ekspor');
  metaSheet.columns = [
    { header: 'Parameter', key: 'param', width: 26 },
    { header: 'Nilai Filter', key: 'value', width: 48 },
  ];
  styleExcelHeaderRow(metaSheet);

  metaSheet.addRow({ param: 'Jenis Laporan', value: reportName });
  metaSheet.addRow({
    param: 'Waktu Ekspor (WIB)',
    value: new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Asia/Jakarta',
    }).format(new Date()),
  });

  for (const [label, value] of filters) {
    metaSheet.addRow({ param: label, value });
  }
}

/** Bangun nama file unduhan `.xlsx` yang mencerminkan tanggal dan cakupan filter. */
export function buildExcelFilename(baseName: string, scopeSlug?: string): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const safeSlug = scopeSlug
    ? scopeSlug
        .trim()
        .replace(/[^a-zA-Z0-9_-]+/g, '-')
        .replace(/^-|-$/g, '')
    : '';
  return safeSlug ? `${baseName}-${safeSlug}-${dateStamp}.xlsx` : `${baseName}-${dateStamp}.xlsx`;
}

/** Membungkus buffer `.xlsx` menjadi HTTP Response siap unduh. */
export function buildExcelDownloadResponse(
  buffer: ArrayBuffer | Uint8Array,
  filename: string,
): Response {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': MIME_XLSX,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}
