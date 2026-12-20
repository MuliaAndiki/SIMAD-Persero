/** Unduh respons file `.xlsx` dari API dengan nama file dari header `Content-Disposition`. */
export async function downloadExcelFromResponse(
  response: Response,
  fallbackFilename: string,
): Promise<string> {
  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(errorText || 'Gagal mengunduh file Excel');
  }

  let filename = fallbackFilename;
  const disposition = response.headers.get('content-disposition') || '';
  const match = disposition.match(/filename=["']?([^"';]+)["']?/);
  if (match?.[1]) {
    filename = match[1].trim();
  }

  const blob = await response.blob();
  const downloadUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.parentNode?.removeChild(link);
  window.URL.revokeObjectURL(downloadUrl);

  return filename;
}
