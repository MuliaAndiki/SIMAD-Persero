import { AppError } from '@/http/error';
import webPushService from '@/services/webPush.service';
import type {
  NotificationQuery,
  NotificationResponse,
  SendNotificationBody,
} from '@/types/notification.types';
import prisma from '../../prisma/client';

/**
 * Service layer modul Notification.
 * - Notifikasi personal hanya terlihat oleh penerima (BR-NOTIF-006);
 *   keterkaitan pengguna disimpan via tabel `notification_reads`
 *   (baris readAt = null berarti status "Delivered" — BR-NOTIF-004/005).
 * - Notifikasi broadcast terlihat oleh seluruh pengguna (BR-NOTIF-007).
 * - Seluruh notifikasi tersimpan sebagai histori (BR-NOTIF-008) —
 *   DELETE hanya menghapus keterkaitan pengguna (soft delete per user).
 * Sumber aturan: docs/07-api-specification.md §18, docs/04-business-rules.md §24.
 */
class NotificationService {
  private readonly notificationInclude = {
    type: { select: { id: true, code: true, name: true } },
    sender: { select: { id: true, fullName: true, email: true } },
  } as const;

  private serialize(notification: any, readAt: Date | null = null): NotificationResponse {
    return {
      id: notification.id,
      typeId: notification.typeId,
      typeCode: notification.type?.code ?? null,
      typeName: notification.type?.name ?? null,
      title: notification.title,
      message: notification.message,
      isBroadcast: notification.isBroadcast,
      senderId: notification.senderId,
      senderName: notification.sender?.fullName ?? null,
      createdAt: notification.createdAt,
      readAt,
      isRead: readAt != null,
    };
  }

  /** Ambil notifikasi dengan include + readAt milik user tertentu. */
  private async findForUser(notificationId: string, userId: string) {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
      include: {
        ...this.notificationInclude,
        notificationReads: {
          where: { userId },
          select: { readAt: true, isDismissed: true },
        },
      },
    });

    if (!notification) {
      throw new AppError(404, 'Notification not found');
    }

    // Baris dismissed = sudah dihapus user → anggap tidak ada.
    if (notification.notificationReads[0]?.isDismissed) {
      throw new AppError(404, 'Notification not found');
    }

    // BR-NOTIF-006: user hanya dapat melihat notifikasi miliknya sendiri,
    // kecuali broadcast (BR-NOTIF-007).
    const isVisible = notification.isBroadcast || notification.notificationReads.length > 0;
    if (!isVisible) {
      throw new AppError(403, 'Access denied. You can only view your own notifications');
    }

    return notification;
  }

  private buildVisibilityWhere(userId: string): Record<string, unknown> {
    // ponytail: broadcast tanpa baris read tetap terlihat; baris dismissed menyembunyikan per-user
    return {
      OR: [
        { isBroadcast: true, notificationReads: { none: { userId, isDismissed: true } } },
        { notificationReads: { some: { userId, isDismissed: false } } },
      ],
    };
  }

  // ─── 18.1 Get Notifications ──────────────────────────────────────

  public async getMyNotifications(userId: string, query: NotificationQuery) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const where = this.buildVisibilityWhere(userId);
    const [total, notifications] = await prisma.$transaction([
      prisma.notification.count({ where }),
      prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          ...this.notificationInclude,
          notificationReads: {
            where: { userId },
            select: { readAt: true },
          },
        },
      }),
    ]);

    const data = notifications.map((n: (typeof notifications)[number]) =>
      this.serialize(n, n.notificationReads[0]?.readAt ?? null),
    );

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ─── 18.2 Get Notification Detail ────────────────────────────────

  public async getById(userId: string, notificationId: string) {
    const notification = await this.findForUser(notificationId, userId);

    // BR-NOTIF-005: status Read dicatat ketika pengguna membuka notifikasi.
    await prisma.notificationRead.upsert({
      where: {
        notificationId_userId: { notificationId, userId },
      },
      create: { notificationId, userId, readAt: new Date() },
      update: { readAt: new Date() },
    });

    return this.serialize(notification, new Date());
  }

  // ─── 18.3 Mark As Read ───────────────────────────────────────────

  public async markAsRead(userId: string, notificationId: string) {
    await this.findForUser(notificationId, userId);

    await prisma.notificationRead.upsert({
      where: {
        notificationId_userId: { notificationId, userId },
      },
      create: { notificationId, userId, readAt: new Date() },
      update: { readAt: new Date() },
    });

    return this.getById(userId, notificationId);
  }

  // ─── 18.4 Mark All As Read ───────────────────────────────────────

  public async markAllAsRead(userId: string) {
    const now = new Date();

    // 1. Update baris read yang sudah ada (readAt null → now).
    const updated = await prisma.notificationRead.updateMany({
      where: { userId, readAt: null },
      data: { readAt: now },
    });

    // 2. Notifikasi broadcast yang belum punya baris read untuk user ini.
    const unreadBroadcast = await prisma.notification.findMany({
      where: {
        isBroadcast: true,
        notificationReads: { none: { userId } },
      },
      select: { id: true },
    });

    let createdCount = 0;
    if (unreadBroadcast.length > 0) {
      const created = await prisma.notificationRead.createMany({
        data: unreadBroadcast.map((n) => ({
          notificationId: n.id,
          userId,
          readAt: now,
        })),
        skipDuplicates: true,
      });
      createdCount = created.count;
    }

    return { count: updated.count + createdCount };
  }

  // ─── 18.5 Delete Notification (soft delete per user) ─────────────

  public async remove(userId: string, notificationId: string) {
    await this.findForUser(notificationId, userId);

    // Notifikasi tidak dihapus dari database (BR-NOTIF-008 — histori).
    // Upsert baris dismissed agar broadcast pun hilang per-user
    // (deleteMany tidak mempan untuk broadcast karena visibility OR isBroadcast).
    await prisma.notificationRead.upsert({
      where: { notificationId_userId: { notificationId, userId } },
      create: { notificationId, userId, isDismissed: true },
      update: { isDismissed: true },
    });

    return { id: notificationId };
  }

  // ─── 18.6 Unread Count ───────────────────────────────────────────

  public async unreadCount(userId: string) {
    const count = await prisma.notification.count({
      where: {
        AND: [
          this.buildVisibilityWhere(userId),
          { notificationReads: { none: { userId, readAt: { not: null } } } },
        ],
      },
    });
    return { count };
  }

  // ─── 18.7 Send Notification (HR_ADMIN) ───────────────────────────

  public async send(userId: string | null, input: SendNotificationBody) {
    // Resolve NotificationType secara atomik (race-safe terhadap concurrent trigger).
    let typeId: string | null = null;
    if (input.typeCode) {
      const type = await prisma.notificationType.upsert({
        where: { code: input.typeCode },
        update: {},
        create: { code: input.typeCode, name: input.typeCode },
      });
      typeId = type.id;
    }

    const notification = await prisma.notification.create({
      data: {
        typeId,
        title: input.title,
        message: input.message,
        isBroadcast: input.isBroadcast ?? false,
        senderId: userId,
      },
      include: this.notificationInclude,
    });

    // Notifikasi personal: buat baris NotificationRead (readAt null = Delivered).
    const uniqueTargetUserIds =
      !notification.isBroadcast && input.userIds && input.userIds.length > 0
        ? Array.from(new Set(input.userIds))
        : [];
    if (uniqueTargetUserIds.length > 0) {
      await prisma.notificationRead.createMany({
        data: uniqueTargetUserIds.map((targetUserId) => ({
          notificationId: notification.id,
          userId: targetUserId,
        })),
        skipDuplicates: true,
      });
    }

    // Trigger Web Push ke perangkat peserta / pengguna (Bulk & Non-blocking)
    void webPushService
      .sendBulkPush(
        {
          title: notification.title || 'SIMAD - Notifikasi Baru',
          message: notification.message || '',
          url: input.typeCode === 'APP_UPDATE' ? '/notifications?pwaUpdate=1' : '/notifications',
          notificationId: notification.id,
          typeCode: input.typeCode,
          tag: `notif-${notification.id}`,
        },
        uniqueTargetUserIds.length > 0 ? uniqueTargetUserIds : input.userIds,
        Boolean(notification.isBroadcast),
      )
      .catch((err) => {
        console.error('[NotificationService] Background bulk web push failed:', err);
      });

    return this.serialize(notification, null);
  }
}

export default new NotificationService();
