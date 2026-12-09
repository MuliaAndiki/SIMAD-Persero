import { Resend } from 'resend';
import { env } from '@/config/env.config';
import { type EmailDetailRow, generateEmailHtml } from '@/utils/email-template.util';
import { getLogger } from '../utils/logger';

export interface MailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

const resendApiKey = env.RESEND_API_KEY ?? process.env.RESEND_API_KEY ?? '';
const isConfigured = resendApiKey !== '' && !resendApiKey.startsWith('xxxx');

const resend = isConfigured ? new Resend(resendApiKey) : null;
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

export async function sendEmail(options: MailOptions): Promise<void> {
  if (!isConfigured || !resend) {
    getLogger().info(
      {
        to: options.to,
        subject: options.subject,
        text: options.text,
        html: options.html,
      },
      '[EMAIL][DEV MODE - RESEND NOT CONFIGURED]',
    );
    return;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html || options.text || '<p></p>',
    });

    if (error) {
      throw new Error(`[EMAIL][RESEND] Gagal mengirim email: ${error.message}`);
    }

    getLogger().info({ id: data?.id, to: options.to }, '[EMAIL][RESEND] Email sent successfully');
  } catch (error) {
    console.error('Failed to send email via Resend:', error);
    throw error;
  }
}

/**
 * Dispatcher object agar unit/integration test dapat melakukan spyOn(emailService, 'sendEmail')
 * tanpa memanggil API Resend sungguhan.
 */
export const emailService = {
  sendEmail,
};

/** Membangun URL frontend (default http://localhost:3000). */
export function buildFrontendUrl(path: string): string {
  const base = (env.FRONTEND_URL ?? process.env.FRONTEND_URL ?? 'http://localhost:3000').replace(
    /\/$/,
    '',
  );
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/**
 * Format tanggal (@db.Date berbasis UTC midnight) ke bahasa Indonesia: "15 Desember 2026".
 * Menggunakan komponen UTC agar tidak bergeser hari oleh timezone server.
 */
export function formatDateId(date: Date | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Format hari + tanggal lengkap ke bahasa Indonesia: "Selasa, 15 Desember 2026". */
export function formatFullDateId(date: Date | null | undefined): string {
  if (!date) return '-';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '-';
  return `${DAYS_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Format nilai @db.Time (wall-clock WIB disimpan sebagai UTC) atau "HH:mm" menjadi "HH:mm WIB". */
export function formatTimeWib(
  timeValue: Date | string | null | undefined,
  fallbackHhmm = '08:00',
): string {
  if (timeValue instanceof Date && !Number.isNaN(timeValue.getTime())) {
    const hh = String(timeValue.getUTCHours()).padStart(2, '0');
    const mm = String(timeValue.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm} WIB`;
  }
  if (typeof timeValue === 'string' && /^\d{1,2}:\d{2}/.test(timeValue.trim())) {
    const [h, m] = timeValue.trim().split(':');
    return `${h.padStart(2, '0')}:${m.slice(0, 2)} WIB`;
  }
  return `${fallbackHhmm} WIB`;
}

function toDateKey(date: Date | null | undefined): string | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function formatDepartmentLabel(name?: string | null, code?: string | null): string | null {
  const trimmedName = name?.trim() || '';
  const trimmedCode = code?.trim() || '';
  if (!trimmedName && !trimmedCode) return null;
  if (!trimmedCode) return trimmedName;
  if (!trimmedName) return trimmedCode;
  if (trimmedName.toLowerCase().includes(trimmedCode.toLowerCase())) {
    return trimmedName;
  }
  return `${trimmedName} (${trimmedCode})`;
}

export interface ApplicationSubmittedMailInput {
  to: string;
  fullName: string;
  applicationNumber?: string | null;
  officeName?: string | null;
  requestedStartDate?: Date | null;
  requestedEndDate?: Date | null;
}

/**
 * Email ucapan terima kasih & konfirmasi saat calon peserta mengirim (submit) pengajuan magang.
 * Best-effort — kegagalan kirim tidak menggagalkan proses submit (ditangani caller).
 */
export async function sendApplicationSubmittedEmail(
  input: ApplicationSubmittedMailInput,
): Promise<void> {
  const appNo = input.applicationNumber ?? '-';
  const office = input.officeName?.trim() || null;
  const startFmt = formatDateId(input.requestedStartDate);
  const endFmt = formatDateId(input.requestedEndDate);
  const periodDisplay =
    input.requestedStartDate && input.requestedEndDate ? `${startFmt} s.d. ${endFmt}` : '-';

  const details: EmailDetailRow[] = [
    { label: 'No. Pengajuan', value: appNo, highlight: true },
    ...(office ? [{ label: 'Kantor Tujuan', value: office }] : []),
    { label: 'Usulan Periode Magang', value: periodDisplay },
    { label: 'Status Saat Ini', value: 'Diajukan — Menunggu Pemeriksaan HR/Admin' },
  ];

  const text = `Halo ${input.fullName},

Terima kasih telah mengirimkan pengajuan magang melalui SIMAD!

Pengajuan Anda telah kami terima dan saat ini sedang menunggu pemeriksaan serta persetujuan dari tim HR/Admin.

Detail Pengajuan:
- No. Pengajuan: ${appNo}
${office ? `- Kantor Tujuan: ${office}\n` : ''}- Usulan Periode: ${periodDisplay}
- Status: Diajukan (Menunggu Pemeriksaan HR/Admin)

Setelah HR selesai memeriksa dan menetapkan jadwal masuk serta departemen penempatan Anda, kami akan mengirimkan email pemberitahuan berikutnya. Mohon pantau kotak masuk (termasuk folder SPAM/promosi) secara berkala.

Pantau status pengajuan Anda di: ${buildFrontendUrl('/intern/application')}`;

  await emailService.sendEmail({
    to: input.to,
    subject: `Terima Kasih! Pengajuan Magang Anda Telah Diterima (${appNo})`,
    text,
    html: generateEmailHtml({
      recipientName: input.fullName,
      title: 'Pengajuan Magang Diterima',
      badge: { text: 'Menunggu Verifikasi HR', tone: 'info' },
      bodyText:
        'Terima kasih telah mengirimkan pengajuan magang di SIMAD. Berkas pengajuan Anda telah berhasil diterima dan saat ini tinggal menunggu pemeriksaan serta persetujuan dari tim HR/Admin.',
      details,
      note: 'Anda akan menerima email pemberitahuan berikutnya setelah HR menetapkan tanggal wajib masuk serta departemen penempatan Anda. Mohon periksa kotak masuk maupun folder SPAM/promosi secara berkala.',
      buttonText: 'Pantau Status Pengajuan',
      buttonUrl: buildFrontendUrl('/intern/application'),
      expiryText: 'Simpan nomor pengajuan ini sebagai referensi Anda.',
    }),
  });
}

export interface SupervisorAssignmentMailInput {
  to: string;
  supervisorName: string;
  internName: string;
  applicationNumber?: string | null;
  departmentName?: string | null;
  officeName?: string | null;
  startDate: Date;
  endDate: Date;
}

/**
 * Email penunjukan mentor/supervisor pembimbing saat pengajuan disetujui HR.
 * Best-effort — kegagalan kirim tidak menggagalkan approval (ditangani caller).
 */
export async function sendSupervisorAssignmentEmail(
  input: SupervisorAssignmentMailInput,
): Promise<void> {
  const startFmt = formatDateId(input.startDate);
  const endFmt = formatDateId(input.endDate);
  const appNo = input.applicationNumber ?? '-';
  const dept = input.departmentName ?? '-';
  const office = input.officeName ?? '-';

  const details: EmailDetailRow[] = [
    { label: 'Nama Peserta', value: input.internName, highlight: true },
    { label: 'No. Pengajuan', value: appNo },
    { label: 'Departemen', value: dept, highlight: true },
    { label: 'Kantor Penempatan', value: office },
    { label: 'Periode Magang', value: `${startFmt} s.d. ${endFmt}` },
  ];

  const text = `Halo ${input.supervisorName},

Anda ditunjuk sebagai mentor pembimbing peserta magang ${input.internName} (No. Pengajuan: ${appNo}).

Departemen: ${dept}
Kantor penempatan: ${office}
Periode magang: ${startFmt} s.d. ${endFmt}

PENTING: Jika email ini tidak muncul di kotak masuk, periksa folder SPAM/promosi agar penunjukan ini tidak kelewat.

Kelola peserta bimbingan Anda di: ${buildFrontendUrl('/supervisor/interns')}`;

  await emailService.sendEmail({
    to: input.to,
    subject: `Penunjukan Mentor: ${input.internName} (${startFmt})`,
    text,
    html: generateEmailHtml({
      recipientName: input.supervisorName,
      title: 'Penunjukan Mentor Pembimbing',
      badge: { text: 'Penunjukan Mentor', tone: 'info' },
      bodyText: `Anda ditunjuk sebagai mentor pembimbing untuk peserta magang ${input.internName}. Berikut ringkasan jadwal dan penempatan peserta:`,
      details,
      note: 'Mohon periksa folder SPAM atau promosi apabila email ini tidak muncul di kotak masuk utama.',
      buttonText: 'Kelola Peserta Bimbingan',
      buttonUrl: buildFrontendUrl('/supervisor/interns'),
      expiryText: 'Pantau kehadiran dan isi evaluasi peserta tepat waktu.',
    }),
  });
}

export interface StartDateMailInput {
  to: string;
  fullName: string;
  applicationNumber?: string | null;
  oldStartDate?: Date | null;
  newStartDate: Date;
  endDate?: Date | null;
  departmentName?: string | null;
  departmentCode?: string | null;
  officeName?: string | null;
  officeAddress?: string | null;
  supervisorName?: string | null;
  checkInTime?: string | null;
  notes?: string | null;
  badgeText?: string;
  badgeTone?: 'success' | 'warning' | 'info';
  isReschedule?: boolean;
  /** Kalimat pembuka, mis. persetujuan atau pemberitahuan perubahan. */
  headline: string;
}

/**
 * Email penetapan/perubahan tanggal masuk & informasi penempatan departemen saat HR menyetujui
 * pengajuan atau menjadwal ulang tanggal masuk magang.
 */
export async function sendStartDateEmail(input: StartDateMailInput): Promise<void> {
  const startFmt = formatDateId(input.newStartDate);
  const startFullFmt = formatFullDateId(input.newStartDate);
  const endFmt = input.endDate ? formatDateId(input.endDate) : null;
  const changed =
    toDateKey(input.oldStartDate) !== null &&
    toDateKey(input.oldStartDate) !== toDateKey(input.newStartDate);
  const changePart = changed
    ? `Tanggal masuk disesuaikan dari ${formatDateId(input.oldStartDate)} menjadi ${startFmt} mengikuti ketersediaan kuota dan jadwal penempatan.`
    : '';
  const appNo = input.applicationNumber ?? '-';
  const deptDisplay = formatDepartmentLabel(input.departmentName, input.departmentCode);
  const officeDisplay = input.officeName?.trim()
    ? input.officeAddress?.trim()
      ? `${input.officeName.trim()} — ${input.officeAddress.trim()}`
      : input.officeName.trim()
    : null;
  const supervisorDisplay = input.supervisorName?.trim() || null;
  const checkInDisplay = input.checkInTime?.trim() || null;
  const notesDisplay = input.notes?.trim() || null;

  const details: EmailDetailRow[] = [
    { label: 'No. Pengajuan', value: appNo },
    { label: 'Tanggal Wajib Masuk', value: startFullFmt, highlight: true },
    ...(endFmt ? [{ label: 'Periode Magang', value: `${startFmt} s.d. ${endFmt}` }] : []),
    ...(deptDisplay
      ? [{ label: 'Departemen Penempatan', value: deptDisplay, highlight: true }]
      : []),
    ...(officeDisplay ? [{ label: 'Kantor Penempatan', value: officeDisplay }] : []),
    ...(supervisorDisplay ? [{ label: 'Mentor Pembimbing', value: supervisorDisplay }] : []),
    ...(checkInDisplay ? [{ label: 'Batas Jam Masuk', value: `Maksimal ${checkInDisplay}` }] : []),
    ...(notesDisplay ? [{ label: 'Catatan HR', value: notesDisplay }] : []),
  ];

  const noteLines: string[] = [];
  if (changePart) noteLines.push(changePart);
  noteLines.push(
    'Pada hari pertama magang, harap hadir tepat waktu dan melapor kepada Resepsionis atau tim HR di lokasi penempatan sebelum mulai bertugas.',
  );
  noteLines.push(
    'Jika email ini tidak muncul di kotak masuk utama, mohon periksa folder SPAM/promosi agar informasi jadwal masuk Anda tidak terlewat.',
  );

  const subject = input.isReschedule
    ? `Perubahan Jadwal Masuk Magang: ${startFmt}`
    : deptDisplay
      ? `Pengajuan Magang Disetujui — Jadwal Masuk ${startFmt} (${deptDisplay})`
      : `Pengajuan Magang Disetujui — Jadwal Masuk ${startFmt}`;

  const textLines = [
    `Halo ${input.fullName},`,
    '',
    `${input.headline} (No. Pengajuan: ${appNo}).`,
    '',
    'Informasi Penempatan & Jadwal Masuk:',
    `- Tanggal Wajib Masuk: ${startFullFmt}`,
    ...(endFmt ? [`- Periode Magang: ${startFmt} s.d. ${endFmt}`] : []),
    ...(deptDisplay ? [`- Departemen Penempatan: ${deptDisplay}`] : []),
    ...(officeDisplay ? [`- Kantor Penempatan: ${officeDisplay}`] : []),
    ...(supervisorDisplay ? [`- Mentor Pembimbing: ${supervisorDisplay}`] : []),
    ...(checkInDisplay ? [`- Batas Jam Masuk: Maksimal ${checkInDisplay}`] : []),
    ...(notesDisplay ? [`- Catatan HR: ${notesDisplay}`] : []),
    ...(changePart ? ['', changePart] : []),
    '',
    'Arahan Hari Pertama: Harap hadir tepat waktu dan melapor kepada Resepsionis atau tim HR di lokasi penempatan.',
    'PENTING: Jika email ini tidak muncul di kotak masuk, periksa folder SPAM/promosi agar informasi tanggal masuk ini tidak kelewat.',
    '',
    `Lihat detail penempatan Anda di: ${buildFrontendUrl('/intern/application')}`,
  ];

  const badgeText =
    input.badgeText ?? (input.isReschedule ? 'Perubahan Jadwal Masuk' : 'Pengajuan Disetujui');
  const badgeTone = input.badgeTone ?? (input.isReschedule ? 'warning' : 'success');

  await emailService.sendEmail({
    to: input.to,
    subject,
    text: textLines.join('\n'),
    html: generateEmailHtml({
      recipientName: input.fullName,
      title: input.isReschedule ? 'Perubahan Jadwal Masuk Magang' : 'Pengajuan Magang Disetujui',
      badge: { text: badgeText, tone: badgeTone },
      bodyText: `${input.headline} Berikut rincian jadwal wajib masuk serta departemen penempatan magang Anda:`,
      details,
      note: noteLines.join('\n\n'),
      buttonText: 'Lihat Detail Penempatan',
      buttonUrl: buildFrontendUrl('/intern/application'),
      expiryText: 'Simpan email ini sebagai pengingat jadwal mulai magang Anda.',
    }),
  });
}
