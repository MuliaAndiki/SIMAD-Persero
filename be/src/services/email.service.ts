import { env } from '@/config/env.config';
import { type EmailDetailRow, generateEmailHtml } from '@/utils/email-template.util';
import { Resend } from 'resend';
import { getLogger } from '../utils/logger';

export interface MailOptions {
  to: string;
  subject: string;
  text?: string;
  html?: string;
}

let cachedResendKey = '';
let cachedResendClient: Resend | null = null;

function resolveResendClient(): { client: Resend | null; fromEmail: string } {
  const resendApiKey = (env.RESEND_API_KEY ?? process.env.RESEND_API_KEY ?? '').trim();
  const isConfigured = resendApiKey !== '' && !resendApiKey.startsWith('xxxx');
  const fromEmail =
    env.RESEND_FROM_EMAIL || process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

  if (!isConfigured) {
    return { client: null, fromEmail };
  }
  if (!cachedResendClient || cachedResendKey !== resendApiKey) {
    cachedResendClient = new Resend(resendApiKey);
    cachedResendKey = resendApiKey;
  }
  return { client: cachedResendClient, fromEmail };
}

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

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|h2|h3|div|tr|li)>/gi, '\n')
    .replace(/<td[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&bull;/g, '-')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function sendEmail(options: MailOptions): Promise<void> {
  const resolvedText =
    options.text?.trim() || (options.html ? htmlToPlainText(options.html) : undefined);

  const { client: resend, fromEmail } = resolveResendClient();

  if (!resend) {
    getLogger().info(
      {
        to: options.to,
        subject: options.subject,
        text: resolvedText,
        html: options.html,
      },
      '[EMAIL][DEV MODE - RESEND NOT CONFIGURED]',
    );
    return;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: fromEmail,
      to: options.to,
      subject: options.subject,
      text: resolvedText,
      html: options.html || resolvedText || '<p></p>',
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

interface TemplatedEmailDispatch {
  to: string;
  subject: string;
  recipientName: string;
  title: string;
  bodyText: string;
  buttonText: string;
  buttonUrl: string;
  badge?: { text: string; tone?: 'info' | 'success' | 'warning' | 'danger' };
  details?: EmailDetailRow[];
  note?: string;
  expiryText?: string;
}

async function dispatchTemplatedEmail(input: TemplatedEmailDispatch): Promise<void> {
  const html = generateEmailHtml({
    recipientName: input.recipientName,
    title: input.title,
    badge: input.badge,
    bodyText: input.bodyText,
    details: input.details,
    note: input.note,
    buttonText: input.buttonText,
    buttonUrl: input.buttonUrl,
    expiryText: input.expiryText,
  });
  await emailService.sendEmail({
    to: input.to,
    subject: input.subject,
    html,
  });
}

export interface ApplicationRejectedMailInput {
  to: string;
  fullName: string;
  applicationNumber?: string | null;
  officeName?: string | null;
  reason: string;
}

/** E-01: Email pemberitahuan penolakan pengajuan magang disertai alasan HR. */
export async function sendApplicationRejectedEmail(
  input: ApplicationRejectedMailInput,
): Promise<void> {
  const appNo = input.applicationNumber ?? '-';
  const office = input.officeName?.trim() || null;

  await dispatchTemplatedEmail({
    to: input.to,
    subject: `Pembaruan Status Pengajuan Magang (${appNo}) — Perlu Pengajuan Ulang`,
    recipientName: input.fullName,
    title: 'Pengajuan Magang Belum Dapat Disetujui',
    badge: { text: 'Pengajuan Ditolak', tone: 'danger' },
    bodyText: `Terima kasih atas ketertarikan Anda mengikuti program magang di PT PLN (Persero). Setelah pemeriksaan berkas oleh tim HR, pengajuan Anda (${appNo}) belum dapat disetujui pada tahap ini.`,
    details: [
      { label: 'No. Pengajuan', value: appNo, highlight: true },
      ...(office ? [{ label: 'Kantor Tujuan', value: office }] : []),
      { label: 'Status Saat Ini', value: 'Ditolak' },
      { label: 'Alasan Penolakan HR', value: input.reason, highlight: true },
    ],
    note: 'Anda tetap dapat memperbaiki data profil atau berkas lamaran (CV / Surat Permohonan) sesuai catatan HR di atas, lalu mengirimkan pengajuan magang baru melalui portal SIMAD.',
    buttonText: 'Perbaiki & Ajukan Ulang',
    buttonUrl: buildFrontendUrl('/intern/application'),
    expiryText: 'Hubungi tim HR unit terkait apabila membutuhkan klarifikasi lanjut.',
  });
}

export interface NewApplicationHrMailInput {
  to: string;
  hrName: string;
  applicantName: string;
  applicationNumber?: string | null;
  officeName?: string | null;
  institutionName?: string | null;
  requestedStartDate?: Date | null;
  requestedEndDate?: Date | null;
}

/** E-07: Email pemberitahuan ke HR Admin saat pengajuan magang baru masuk antrean. */
export async function sendNewApplicationHrEmail(input: NewApplicationHrMailInput): Promise<void> {
  const appNo = input.applicationNumber ?? '-';
  const startFmt = formatDateId(input.requestedStartDate);
  const endFmt = formatDateId(input.requestedEndDate);
  const periodDisplay =
    input.requestedStartDate && input.requestedEndDate ? `${startFmt} s.d. ${endFmt}` : '-';

  await dispatchTemplatedEmail({
    to: input.to,
    subject: `[SIMAD PLN] Pengajuan Magang Baru: ${input.applicantName} (${appNo})`,
    recipientName: input.hrName,
    title: 'Pengajuan Magang Baru Menunggu Verifikasi',
    badge: { text: 'Antrean Verifikasi HR', tone: 'info' },
    bodyText: `Calon peserta ${input.applicantName} telah mengirimkan pengajuan magang baru melalui SIMAD dan membutuhkan pemeriksaan berkas dari tim HR.`,
    details: [
      { label: 'No. Pengajuan', value: appNo, highlight: true },
      { label: 'Nama Pendaftar', value: input.applicantName, highlight: true },
      ...(input.institutionName?.trim()
        ? [{ label: 'Asal Institusi', value: input.institutionName.trim() }]
        : []),
      ...(input.officeName?.trim()
        ? [{ label: 'Kantor Tujuan', value: input.officeName.trim() }]
        : []),
      { label: 'Usulan Periode', value: periodDisplay },
    ],
    note: 'Silakan periksa kelengkapan CV, Surat Permohonan, dan sisa kuota unit sebelum menyetujui atau menolak pengajuan ini.',
    buttonText: 'Periksa Antrean Pengajuan',
    buttonUrl: buildFrontendUrl('/hr_admin/applications'),
    expiryText: 'Notifikasi operasional otomatis untuk tim HR / Administrator SIMAD.',
  });
}

export interface CertificateStatusMailInput {
  to: string;
  recipientName: string;
  internName?: string | null;
  variant: 'APPROVED' | 'REGENERATED' | 'REJECTED';
  certificateNumber?: string | null;
  verificationCode?: string | null;
  expiresAt?: Date | null;
  reason?: string | null;
}

/** E-02 & E-03: Email penerbitan hari ke-1, penerbitan ulang PDF, atau penolakan sertifikat. */
export async function sendCertificateStatusEmail(input: CertificateStatusMailInput): Promise<void> {
  const verifyCode = input.verificationCode ?? '-';
  const certNo = input.certificateNumber ?? '-';
  const expiresFmt = formatDateId(input.expiresAt);

  if (input.variant === 'REJECTED') {
    const subjectTarget = input.internName ? ` (${input.internName})` : '';
    await dispatchTemplatedEmail({
      to: input.to,
      subject: `[SIMAD PLN] Penerbitan Sertifikat Magang Ditunda/Ditolak${subjectTarget}`,
      recipientName: input.recipientName,
      title: 'Penerbitan Sertifikat Belum Disetujui',
      badge: { text: 'Perlu Tindak Lanjut HR', tone: 'danger' },
      bodyText: `Tim HR belum menyetujui penerbitan sertifikat magang${input.internName ? ` atas nama ${input.internName}` : ' Anda'}. Silakan tinjau alasan di bawah ini.`,
      details: [
        ...(input.internName ? [{ label: 'Nama Peserta', value: input.internName }] : []),
        { label: 'Alasan Penolakan HR', value: input.reason?.trim() || '-', highlight: true },
      ],
      note: 'Mohon berkoordinasi dengan Mentor pembimbing atau tim HR/Admin unit penempatan untuk penyelesaian berkas atau data evaluasi sebelum sertifikat diterbitkan ulang.',
      buttonText: 'Lihat Status Sertifikat',
      buttonUrl: buildFrontendUrl('/intern/certificate'),
      expiryText: 'Pesan pemberitahuan resmi dari sistem pengelolaan sertifikat SIMAD.',
    });
    return;
  }

  const isRegenerated = input.variant === 'REGENERATED';
  await dispatchTemplatedEmail({
    to: input.to,
    subject: isRegenerated
      ? `[SIMAD PLN] File PDF Sertifikat Tersedia Kembali (${certNo})`
      : `[SIMAD PLN] Selamat! Sertifikat Magang Anda Telah Terbit (${certNo})`,
    recipientName: input.recipientName,
    title: isRegenerated
      ? 'File PDF Sertifikat Diterbitkan Ulang'
      : 'Sertifikat Magang Resmi Terbit',
    badge: {
      text: isRegenerated ? 'Tersedia Kembali 15 Hari' : 'Sertifikat QR Siap Unduh',
      tone: 'success',
    },
    bodyText: isRegenerated
      ? 'Tim HR Admin telah membuat ulang file PDF sertifikat magang Anda. Segera unduh dan simpan file tersebut sebelum masa penyimpanan otomatis 15 hari berakhir.'
      : 'Selamat telah menyelesaikan program magang di PT PLN (Persero)! Sertifikat digital berkode QR Anda telah disetujui HR dan sudah siap diunduh.',
    details: [
      { label: 'Nomor Sertifikat', value: certNo, highlight: true },
      { label: 'Kode Verifikasi QR', value: verifyCode, highlight: true },
      ...(input.expiresAt ? [{ label: 'Batas Waktu Unduh PDF', value: expiresFmt }] : []),
    ],
    note: 'Penting: File PDF hanya tersimpan di server selama 15 hari demi efisiensi penyimpanan, namun kode verifikasi QR pada sertifikat tetap dapat dipindai dan diakui selamanya.',
    buttonText: 'Unduh Sertifikat PDF',
    buttonUrl: buildFrontendUrl('/intern/certificate'),
    expiryText: input.expiresAt
      ? `File PDF tersedia hingga ${expiresFmt}. Simpan salinan di perangkat Anda.`
      : 'Kode verifikasi QR sertifikat berlaku permanen.',
  });
}

export type InternshipLifecycleMailVariant =
  | 'STARTED'
  | 'EXTENDED'
  | 'FINISHED_INTERN'
  | 'FINISHED_MENTOR'
  | 'DEPARTMENT_CHANGED'
  | 'SUPERVISOR_CHANGED';

export interface InternshipLifecycleMailInput {
  to: string;
  recipientName: string;
  internName?: string | null;
  variant: InternshipLifecycleMailVariant;
  departmentName?: string | null;
  departmentCode?: string | null;
  officeName?: string | null;
  supervisorName?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  previousEndDate?: Date | null;
  reason?: string | null;
}

/** E-04, E-05, E-06: Email perubahan siklus magang aktif (mulai, selesai, perpanjangan, mutasi). */
export async function sendInternshipLifecycleEmail(
  input: InternshipLifecycleMailInput,
): Promise<void> {
  const deptDisplay = formatDepartmentLabel(input.departmentName, input.departmentCode);
  const startFmt = formatDateId(input.startDate);
  const endFmt = formatDateId(input.endDate);
  const prevEndFmt = formatDateId(input.previousEndDate);

  switch (input.variant) {
    case 'STARTED':
      await dispatchTemplatedEmail({
        to: input.to,
        subject: '[SIMAD PLN] Masa Magang Resmi Dimulai — Menu Absensi Sudah Aktif',
        recipientName: input.recipientName,
        title: 'Selamat Memulai Magang di PT PLN (Persero)!',
        badge: { text: 'Status Magang Aktif', tone: 'success' },
        bodyText:
          'Masa magang Anda kini berstatus Aktif. Fitur Absensi Harian berbasis lokasi kantor dan halaman ID Card kini dapat digunakan sesuai jadwal jam kerja kantor.',
        details: [
          ...(deptDisplay
            ? [{ label: 'Bidang Penempatan', value: deptDisplay, highlight: true }]
            : []),
          ...(input.officeName ? [{ label: 'Kantor Penempatan', value: input.officeName }] : []),
          ...(input.supervisorName
            ? [{ label: 'Mentor Pembimbing', value: input.supervisorName }]
            : []),
          ...(input.startDate && input.endDate
            ? [{ label: 'Periode Magang', value: `${startFmt} s.d. ${endFmt}` }]
            : []),
        ],
        note: 'Pastikan layanan lokasi (GPS) ponsel diaktifkan dan Anda berada dalam area jangkauan kantor saat melakukan check-in dan check-out harian.',
        buttonText: 'Buka Dashboard & Absensi',
        buttonUrl: buildFrontendUrl('/intern/attendance'),
        expiryText: 'Selamat belajar dan berkarya bersama PT PLN (Persero).',
      });
      return;

    case 'EXTENDED':
      await dispatchTemplatedEmail({
        to: input.to,
        subject: `[SIMAD PLN] Perpanjangan Masa Magang hingga ${endFmt}`,
        recipientName: input.recipientName,
        title: 'Masa Magang Diperpanjang',
        badge: { text: 'Perpanjangan Periode', tone: 'info' },
        bodyText: input.internName
          ? `Masa magang peserta bimbingan Anda (${input.internName}) telah diperpanjang oleh HR Admin.`
          : 'Selamat, permohonan atau jadwal masa magang Anda telah resmi diperpanjang oleh HR Admin.',
        details: [
          ...(input.internName
            ? [{ label: 'Nama Peserta', value: input.internName, highlight: true }]
            : []),
          ...(input.previousEndDate ? [{ label: 'Tanggal Selesai Awal', value: prevEndFmt }] : []),
          { label: 'Tanggal Selesai Baru', value: endFmt, highlight: true },
          ...(deptDisplay ? [{ label: 'Bidang / Departemen', value: deptDisplay }] : []),
          ...(input.reason?.trim() ? [{ label: 'Catatan HR', value: input.reason.trim() }] : []),
        ],
        note: 'Jadwal presensi hari kerja pada rentang perpanjangan otomatis ditambahkan ke riwayat kehadiran.',
        buttonText: input.internName ? 'Lihat Peserta Bimbingan' : 'Lihat Jadwal Magang',
        buttonUrl: buildFrontendUrl(input.internName ? '/supervisor/interns' : '/intern/dashboard'),
        expiryText: 'Simpan informasi perubahan periode ini untuk kelancaran absensi.',
      });
      return;

    case 'FINISHED_INTERN':
      await dispatchTemplatedEmail({
        to: input.to,
        subject: '[SIMAD PLN] Masa Magang Anda Selesai — Menunggu Penilaian Mentor',
        recipientName: input.recipientName,
        title: 'Selamat! Masa Magang Telah Selesai',
        badge: { text: 'Menunggu Penilaian', tone: 'info' },
        bodyText:
          'Periode magang Anda di PT PLN (Persero) telah selesai. Tahap berikutnya adalah pengisian nilai evaluasi akhir oleh Mentor pembimbing dan persetujuan sertifikat oleh tim HR.',
        details: [
          ...(deptDisplay ? [{ label: 'Bidang Penempatan', value: deptDisplay }] : []),
          ...(input.supervisorName
            ? [{ label: 'Mentor Penilai', value: input.supervisorName }]
            : []),
          ...(input.endDate ? [{ label: 'Tanggal Selesai', value: endFmt, highlight: true }] : []),
        ],
        note: 'Jika ada pengajuan koreksi absensi yang belum diproses oleh Mentor, segera komunikasikan sebelum nilai akhir dikunci karena nilai kedisiplinan dihitung otomatis dari catatan absensi.',
        buttonText: 'Pantau Status Sertifikat',
        buttonUrl: buildFrontendUrl('/intern/certificate'),
        expiryText: 'Anda akan menerima email berikutnya saat nilai final dan sertifikat terbit.',
      });
      return;

    case 'FINISHED_MENTOR':
      await dispatchTemplatedEmail({
        to: input.to,
        subject: `[SIMAD PLN] Pengingat Evaluasi Akhir: ${input.internName || 'Peserta Magang'}`,
        recipientName: input.recipientName,
        title: 'Peserta Magang Selesai — Siap Dinilai',
        badge: { text: 'Menunggu Penilaian Mentor', tone: 'warning' },
        bodyText: `Masa magang peserta bimbingan Anda (${input.internName || 'Peserta'}) telah berakhir. Mohon segera mengisi dan mengunci Penilaian Akhir 6 Aspek agar sertifikat peserta dapat diproses oleh tim HR.`,
        details: [
          { label: 'Nama Peserta', value: input.internName || '-', highlight: true },
          ...(deptDisplay ? [{ label: 'Bidang', value: deptDisplay }] : []),
          ...(input.endDate ? [{ label: 'Tanggal Selesai', value: endFmt }] : []),
        ],
        note: 'Aspek Kedisiplinan & Kehadiran terhitung otomatis dari absensi. Tinjau lebih dulu seluruh pengajuan koreksi absensi peserta sebelum menekan Finalisasi Nilai.',
        buttonText: 'Isi Penilaian Magang',
        buttonUrl: buildFrontendUrl('/supervisor/evaluations'),
        expiryText: 'Pemberitahuan otomatis untuk pembimbing lapangan SIMAD.',
      });
      return;

    case 'DEPARTMENT_CHANGED':
      await dispatchTemplatedEmail({
        to: input.to,
        subject: `[SIMAD PLN] Perubahan Bidang / Lokasi Penempatan (${deptDisplay || 'Baru'})`,
        recipientName: input.recipientName,
        title: 'Informasi Pemindahan Penempatan Magang',
        badge: { text: 'Mutasi Penempatan', tone: 'info' },
        bodyText:
          'HR Admin telah memperbarui bidang dan/atau kantor penempatan magang Anda. Pastikan jadwal absensi dan lokasi gedung baru sudah sesuai.',
        details: [
          ...(deptDisplay ? [{ label: 'Bidang Baru', value: deptDisplay, highlight: true }] : []),
          ...(input.officeName ? [{ label: 'Kantor Penempatan', value: input.officeName }] : []),
        ],
        note: 'Jika Anda pindah lokasi kantor, pastikan absensi harian dilakukan dari area gedung kantor yang baru sesuai batas GPS.',
        buttonText: 'Lihat Penempatan Terbaru',
        buttonUrl: buildFrontendUrl('/intern/dashboard'),
        expiryText: 'Pesan perubahan penempatan resmi dari tim HR/Admin SIMAD.',
      });
      return;

    case 'SUPERVISOR_CHANGED':
      await dispatchTemplatedEmail({
        to: input.to,
        subject: `[SIMAD PLN] Pembaruan Mentor Pembimbing: ${input.supervisorName || 'Baru'}`,
        recipientName: input.recipientName,
        title: 'Pembaruan Mentor Pembimbing Magang',
        badge: { text: 'Mentor Diperbarui', tone: 'info' },
        bodyText:
          'HR Admin telah menugaskan Mentor pembimbing terbaru untuk mendampingi masa magang Anda di PT PLN (Persero).',
        details: [
          { label: 'Mentor Baru', value: input.supervisorName || '-', highlight: true },
          ...(deptDisplay ? [{ label: 'Bidang Penempatan', value: deptDisplay }] : []),
          ...(input.officeName ? [{ label: 'Kantor', value: input.officeName }] : []),
        ],
        note: 'Pengajuan koreksi absensi dan penilaian akhir Anda ke depannya akan ditinjau oleh Mentor pembimbing baru tersebut.',
        buttonText: 'Lihat Informasi Pembimbing',
        buttonUrl: buildFrontendUrl('/intern/dashboard'),
        expiryText: 'Hubungi tim HR atau resepsionis unit bila membutuhkan bantuan pengenalan.',
      });
      return;
  }
}

export interface EvaluationFinalizedMailInput {
  to: string;
  recipientName: string;
  target: 'INTERN' | 'HR_ADMIN';
  internName: string;
  finalScore: number;
  grade: string;
  gradePredicate: string;
  departmentName?: string | null;
}

/** E-08: Email pemberitahuan nilai akhir dikunci Mentor ke Peserta dan HR Admin. */
export async function sendEvaluationFinalizedEmail(
  input: EvaluationFinalizedMailInput,
): Promise<void> {
  const isHr = input.target === 'HR_ADMIN';

  await dispatchTemplatedEmail({
    to: input.to,
    subject: isHr
      ? `[SIMAD PLN] Evaluasi Final Selesai — Sertifikat ${input.internName} Menunggu Persetujuan`
      : `[SIMAD PLN] Penilaian Akhir Magang Selesai (Nilai: ${input.finalScore} / Grade ${input.grade})`,
    recipientName: input.recipientName,
    title: isHr ? 'Antrean Baru Persetujuan Sertifikat' : 'Hasil Penilaian Akhir Magang Anda',
    badge: {
      text: isHr ? 'Menunggu Persetujuan HR' : `Grade ${input.grade} (${input.gradePredicate})`,
      tone: isHr ? 'info' : 'success',
    },
    bodyText: isHr
      ? `Mentor telah mengunci evaluasi akhir atas nama ${input.internName}. Peserta tersebut kini masuk daftar antrean persetujuan penerbitan sertifikat.`
      : 'Mentor pembimbing telah menyelesaikan dan mengunci penilaian akhir program magang Anda di PT PLN (Persero). Berikut ringkasan hasil penilaian Anda:',
    details: [
      { label: 'Nama Peserta', value: input.internName, highlight: true },
      ...(input.departmentName ? [{ label: 'Bidang', value: input.departmentName }] : []),
      { label: 'Skor Akhir', value: `${input.finalScore} / 100`, highlight: true },
      { label: 'Predikat Huruf', value: `Grade ${input.grade} — ${input.gradePredicate}` },
    ],
    note: isHr
      ? 'Buka menu Operasional → Persetujuan Sertifikat untuk meninjau dan menerbitkan sertifikat berkode QR.'
      : 'Setelah HR Admin menyetujui penerbitan, Anda akan menerima email pemberitahuan bahwa sertifikat berkode QR sudah siap diunduh.',
    buttonText: isHr ? 'Buka Persetujuan Sertifikat' : 'Pantau Sertifikat Saya',
    buttonUrl: buildFrontendUrl(isHr ? '/hr_admin/certificates/approvals' : '/intern/certificate'),
    expiryText: 'Pesan pemberitahuan resmi sistem penilaian SIMAD.',
  });
}

export type SecurityAlertVariant =
  | 'PASSWORD_CHANGED'
  | 'PASSWORD_RESET'
  | 'EMAIL_CHANGED_OLD'
  | 'EMAIL_CHANGED_NEW';

export interface SecurityAlertMailInput {
  to: string;
  fullName: string;
  variant: SecurityAlertVariant;
  newEmail?: string | null;
}

/** E-10: Email peringatan keamanan saat kata sandi atau alamat surel akun berubah. */
export async function sendSecurityAlertEmail(input: SecurityAlertMailInput): Promise<void> {
  const isPassword = input.variant === 'PASSWORD_CHANGED' || input.variant === 'PASSWORD_RESET';
  const titleMap: Record<SecurityAlertVariant, string> = {
    PASSWORD_CHANGED: 'Kata Sandi Akun SIMAD Telah Diubah',
    PASSWORD_RESET: 'Kata Sandi Akun SIMAD Berhasil Direset',
    EMAIL_CHANGED_OLD: 'Pemberitahuan Perubahan Alamat Email Akun SIMAD',
    EMAIL_CHANGED_NEW: 'Alamat Email Akun SIMAD Berhasil Diperbarui',
  };
  const bodyMap: Record<SecurityAlertVariant, string> = {
    PASSWORD_CHANGED:
      'Kata sandi untuk akun SIMAD Anda baru saja diperbarui melalui menu Profil, dan seluruh sesi login di perangkat lain otomatis dikeluarkan demi keamanan.',
    PASSWORD_RESET:
      'Kata sandi untuk akun SIMAD Anda baru saja diatur ulang melalui tautan pemulihan kata sandi.',
    EMAIL_CHANGED_OLD: `Alamat email masuk akun SIMAD Anda baru saja berhasil diubah ke ${input.newEmail ?? 'alamat baru'}. Alamat email ini tidak lagi terhubung ke akun tersebut.`,
    EMAIL_CHANGED_NEW: `Selamat datang kembali! Alamat email masuk untuk akun SIMAD Anda kini resmi menggunakan ${input.newEmail ?? input.to}.`,
  };

  await dispatchTemplatedEmail({
    to: input.to,
    subject: `[SIMAD PLN] Keamanan Akun: ${titleMap[input.variant]}`,
    recipientName: input.fullName,
    title: titleMap[input.variant],
    badge: {
      text:
        isPassword || input.variant === 'EMAIL_CHANGED_OLD'
          ? 'Peringatan Keamanan'
          : 'Email Terverifikasi',
      tone: input.variant === 'EMAIL_CHANGED_NEW' ? 'success' : 'warning',
    },
    bodyText: bodyMap[input.variant],
    note: 'Apabila Anda merasa tidak pernah melakukan perubahan ini, segera hubungi tim HR / Administrator SIMAD atau gunakan fitur Lupa Kata Sandi untuk mengamankan kembali akun Anda.',
    buttonText: 'Masuk ke SIMAD',
    buttonUrl: buildFrontendUrl('/login'),
    expiryText: 'Notifikasi keamanan otomatis untuk melindungi akun Anda.',
  });
}

export interface StaffWelcomeMailInput {
  to: string;
  fullName: string;
  roleLabel: 'Mentor / Pembimbing' | 'Resepsionis Unit Kantor';
  officeName?: string | null;
  departmentName?: string | null;
}

/** E-11: Email penyambutan akun aktif untuk Mentor / Resepsionis (tanpa mencetak kata sandi). */
export async function sendStaffAccountWelcomeEmail(input: StaffWelcomeMailInput): Promise<void> {
  await dispatchTemplatedEmail({
    to: input.to,
    subject: `[SIMAD PLN] Akun ${input.roleLabel} Anda Telah Aktif`,
    recipientName: input.fullName,
    title: `Akun ${input.roleLabel} Siap Digunakan`,
    badge: { text: 'Akun Aktif', tone: 'success' },
    bodyText: `HR Admin PT PLN (Persero) telah mengaktifkan akun SIMAD Anda dengan peran ${input.roleLabel}. Silakan masuk menggunakan alamat email ini dan kata sandi awal dari HR.`,
    details: [
      { label: 'Email Login', value: input.to, highlight: true },
      { label: 'Peran Sistem', value: input.roleLabel },
      ...(input.officeName ? [{ label: 'Kantor Penempatan', value: input.officeName }] : []),
      ...(input.departmentName
        ? [{ label: 'Bidang / Departemen', value: input.departmentName }]
        : []),
    ],
    note: 'Demi keamanan, kami tidak menyertakan kata sandi di dalam email ini. Segera ganti kata sandi Anda melalui menu Profil setelah berhasil masuk, atau gunakan fitur Lupa Kata Sandi bila belum mengetahui kata sandinya.',
    buttonText: 'Masuk ke Portal SIMAD',
    buttonUrl: buildFrontendUrl('/login'),
    expiryText: 'Tersedia buku panduan PDF resmi pada pojok kanan atas setelah Anda masuk.',
  });
}

export interface InstitutionActionMailInput {
  to: string;
  fullName: string;
  variant: 'DETACHED_RESELECT' | 'MASTER_DATA_REMOVED';
  itemName: string;
  itemType?: 'Institusi Pendidikan' | 'Keterampilan';
}

/** E-12: Email pemberitahuan bila institusi di profil dilepas oleh HR agar peserta memilih ulang. */
export async function sendInstitutionActionEmail(input: InstitutionActionMailInput): Promise<void> {
  const isReselect = input.variant === 'DETACHED_RESELECT';
  const kind = input.itemType ?? 'Institusi Pendidikan';

  await dispatchTemplatedEmail({
    to: input.to,
    subject: isReselect
      ? '[SIMAD PLN] Perlu Pilih Ulang Institusi Pendidikan pada Profil Magang'
      : `[SIMAD PLN] Pembaruan Usulan ${kind} (${input.itemName})`,
    recipientName: input.fullName,
    title: isReselect
      ? 'Silakan Pilih Ulang Institusi Pendidikan'
      : `Pembaruan Status Usulan ${kind}`,
    badge: { text: 'Perlu Tindakan Profil', tone: 'warning' },
    bodyText: isReselect
      ? `Data institusi pendidikan "${input.itemName}" sebelumnya telah dihapus oleh HR Admin dari daftar referensi SIMAD. Agar pengajuan magang Anda dapat diproses, silakan buka Profil Magang lalu pilih ulang kampus atau sekolah Anda.`
      : `Usulan ${kind.toLowerCase()} "${input.itemName}" yang pernah Anda ajukan telah dihapus dari antrean oleh HR Admin. Anda dapat memilih entri resmi yang tersedia atau mengajukan ulang data dengan informasi yang lengkap.`,
    buttonText: 'Buka Profil Magang',
    buttonUrl: buildFrontendUrl('/intern/profile/intern'),
    expiryText: 'Lengkapi data institusi sebelum mengirimkan atau melanjutkan pengajuan magang.',
  });
}
