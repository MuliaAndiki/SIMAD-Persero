import notificationService from '@/services/notification.service';
import { createAuditLog } from '@/utils/audit.util';
import { deleteFromR2, extractR2Key, isAllowedR2Key } from '@/utils/r2-utils';
import prisma from '../../prisma/client';

export const MASTER_DATA_STATUS = {
  VERIFIED: 'VERIFIED',
  PENDING: 'PENDING',
  REJECTED: 'REJECTED',
} as const;

export type MasterDataStatusValue = (typeof MASTER_DATA_STATUS)[keyof typeof MASTER_DATA_STATUS];

export const MAX_PENDING_INSTITUTIONS_PER_USER = 3;
export const MAX_PENDING_SKILLS_PER_USER = 5;

export interface MasterDataViewer {
  userId?: string | null;
  role?: string | null;
  roles?: string[] | null;
}

/** Cek apakah viewer memiliki salah satu kode role yang diizinkan (case-insensitive). */
export function viewerHasRole(
  viewer: MasterDataViewer | undefined,
  allowedRoles: string[],
): boolean {
  if (!viewer) return false;
  const targets = new Set(allowedRoles.map((r) => r.toLowerCase()));
  if (viewer.role && targets.has(viewer.role.toLowerCase())) return true;
  if (Array.isArray(viewer.roles)) {
    return viewer.roles.some((r) => targets.has(r.toLowerCase()));
  }
  return false;
}

/** Normalisasi teks nama/kategori master data: trim dan rapikan spasi ganda. */
export function normalizeMasterDataName(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

/** Validasi URL icon skill / logo institusi terhadap skema berbahaya dan prefix R2. */
export function normalizeMasterImageUrl(
  value: string | null | undefined,
  label: string,
  onInvalid: (message: string) => Error,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;

  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) {
    throw onInvalid(`URL ${label} terlalu panjang`);
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:')
  ) {
    throw onInvalid(`URL ${label} tidak valid`);
  }

  const isHttpUrl = lower.startsWith('https://') || lower.startsWith('http://');
  const isRelativePath = trimmed.startsWith('/');
  if (!isHttpUrl && !isRelativePath && !isAllowedR2Key(trimmed)) {
    throw onInvalid(`URL ${label} tidak valid`);
  }

  return trimmed;
}

/** Hapus aset gambar di R2 secara best-effort bila tidak lagi direferensikan. */
export async function cleanupUnusedMasterAsset(
  assetUrl: string | null | undefined,
  folderPrefix: 'skillImage/' | 'univImage/',
  countRemainingReferences: () => Promise<number>,
): Promise<void> {
  if (!assetUrl) return;
  const key = extractR2Key(assetUrl);
  if (!key.startsWith(folderPrefix)) return;

  try {
    const refCount = await countRemainingReferences();
    if (refCount > 0) return;

    if (typeof prisma.file?.findFirst === 'function') {
      const activeFile = await prisma.file.findFirst({
        where: { url: assetUrl, deletedAt: null },
        select: { id: true },
      });
      if (activeFile?.id && typeof prisma.file.update === 'function') {
        await prisma.file.update({
          where: { id: activeFile.id },
          data: { deletedAt: new Date() },
        });
      }
    }

    await deleteFromR2(assetUrl).catch(() => {});
  } catch {
    // Cleanup bersifat best-effort agar mutasi master data tetap andal.
  }
}

/** Bangun filter visibilitas master data (curator melihat semua; non-curator hanya VERIFIED + miliknya yang PENDING). */
export function buildMasterDataVisibilityWhere(params: {
  viewer?: MasterDataViewer;
  isCurator: boolean;
  requestedStatus?: string;
}): Record<string, unknown> {
  const { viewer, isCurator, requestedStatus } = params;

  if (isCurator) {
    if (requestedStatus && requestedStatus in MASTER_DATA_STATUS) {
      return { verificationStatus: requestedStatus };
    }
    return {};
  }

  const orConditions: Array<Record<string, unknown>> = [
    { verificationStatus: MASTER_DATA_STATUS.VERIFIED },
  ];
  if (viewer?.userId) {
    orConditions.push({
      verificationStatus: MASTER_DATA_STATUS.PENDING,
      proposedByUserId: viewer.userId,
    });
  }

  return { OR: orConditions };
}

/** Catat AuditLog best-effort untuk aktivitas kurasi master data. */
export async function recordMasterDataAudit(params: {
  userId?: string | null;
  module: 'INSTITUTION' | 'SKILL';
  action: string;
  tableName: 'institutions' | 'skills';
  recordId: string;
  oldData?: unknown;
  newData?: unknown;
}): Promise<void> {
  if (typeof prisma.auditLog?.create !== 'function') return;
  try {
    await createAuditLog(prisma, {
      userId: params.userId ?? null,
      module: params.module,
      action: params.action,
      tableName: params.tableName,
      recordId: params.recordId,
      oldData: (params.oldData ?? null) as any,
      newData: (params.newData ?? null) as any,
    });
  } catch {
    // Best-effort audit logging
  }
}

/** Ambil daftar HR Admin aktif (terfilter kantor penempatan + HR global). */
export async function findActiveHrAdmins(
  officeLocationId?: string | null,
): Promise<Array<{ id: string; fullName: string; email: string }>> {
  if (typeof prisma.user?.findMany !== 'function') {
    return [];
  }

  try {
    return await prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        userRoles: {
          some: { role: { code: 'hr_admin' } },
        },
        ...(officeLocationId
          ? {
              OR: [{ officeId: null }, { officeId: officeLocationId }],
            }
          : {}),
      },
      select: { id: true, fullName: true, email: true },
    });
  } catch {
    return [];
  }
}

/** Kirim notifikasi ke seluruh HR Admin aktif saat ada usulan master data baru. */
export async function notifyHrAdminsMasterDataProposed(params: {
  proposerUserId: string;
  title: string;
  message: string;
}): Promise<void> {
  if (typeof notificationService?.send !== 'function') {
    return;
  }

  try {
    const hrAdmins = await findActiveHrAdmins();
    const hrUserIds = hrAdmins.map((u) => u.id).filter(Boolean);
    if (hrUserIds.length === 0) return;

    await notificationService.send(params.proposerUserId, {
      typeCode: 'MASTER_DATA_PROPOSED',
      title: params.title,
      message: params.message,
      userIds: hrUserIds,
    });
  } catch {
    // Notifikasi bersifat best-effort agar pengajuan intern tidak gagal.
  }
}

/** Beri tahu pengusul saat usulan master data diverifikasi atau digabung oleh curator. */
export async function notifyMasterDataCurated(params: {
  adminUserId?: string | null;
  proposerUserId?: string | null;
  title: string;
  message: string;
}): Promise<void> {
  if (
    !params.proposerUserId ||
    params.proposerUserId === params.adminUserId ||
    typeof notificationService?.send !== 'function'
  ) {
    return;
  }

  try {
    await notificationService.send(params.adminUserId ?? null, {
      typeCode: 'MASTER_DATA_CURATED',
      title: params.title,
      message: params.message,
      userIds: [params.proposerUserId],
    });
  } catch {
    // Notifikasi bersifat best-effort.
  }
}
