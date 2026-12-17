import { afterEach, describe, expect, it, spyOn } from 'bun:test';
import prisma from '../../prisma/client';
import notificationService from '../services/notification.service';
import webPushService from '../services/webPush.service';

describe('NotificationService PWA update broadcast', () => {
  const restorers: Array<() => void> = [];

  afterEach(() => {
    while (restorers.length > 0) {
      restorers.pop()?.();
    }
  });

  it('routes APP_UPDATE notifications to /notifications?pwaUpdate=1 in Web Push payload', async () => {
    const prismaRecord = prisma as unknown as Record<string, unknown>;
    const originalNotificationType = prismaRecord.notificationType;
    const originalNotification = prismaRecord.notification;

    prismaRecord.notificationType = {
      upsert: async ({ where }: { where: { code: string } }) => ({
        id: 'type-app-update',
        code: where.code,
        name: where.code,
      }),
    };
    prismaRecord.notification = {
      create: async ({
        data,
      }: { data: { title: string; message: string; isBroadcast: boolean } }) => ({
        id: 'notif-pwa-1',
        typeId: 'type-app-update',
        title: data.title,
        message: data.message,
        isBroadcast: data.isBroadcast,
        senderId: 'hr-1',
        createdAt: new Date('2026-12-17T03:00:00.000Z'),
        type: { id: 'type-app-update', code: 'APP_UPDATE', name: 'APP_UPDATE' },
        sender: { id: 'hr-1', fullName: 'HR Admin', email: 'hr@pln.co.id' },
      }),
    };
    restorers.push(() => {
      prismaRecord.notificationType = originalNotificationType;
      prismaRecord.notification = originalNotification;
    });

    const pushSpy = spyOn(webPushService, 'sendBulkPush').mockResolvedValue({
      total: 1,
      sent: 1,
      failed: 0,
      pruned: 0,
    });
    restorers.push(() => pushSpy.mockRestore());

    await notificationService.send('hr-1', {
      title: 'Pembaruan Aplikasi SIMAD',
      message: 'Versi baru tersedia.',
      typeCode: 'APP_UPDATE',
      isBroadcast: true,
    });

    expect(pushSpy).toHaveBeenCalledTimes(1);
    const [payload, _userIds, isBroadcast] = pushSpy.mock.calls[0]!;
    expect(payload.url).toBe('/notifications?pwaUpdate=1');
    expect(payload.typeCode).toBe('APP_UPDATE');
    expect(isBroadcast).toBe(true);
  });

  it('keeps standard announcement notifications routed to /notifications', async () => {
    const prismaRecord = prisma as unknown as Record<string, unknown>;
    const originalNotificationType = prismaRecord.notificationType;
    const originalNotification = prismaRecord.notification;

    prismaRecord.notificationType = {
      upsert: async ({ where }: { where: { code: string } }) => ({
        id: 'type-announcement',
        code: where.code,
        name: where.code,
      }),
    };
    prismaRecord.notification = {
      create: async ({
        data,
      }: { data: { title: string; message: string; isBroadcast: boolean } }) => ({
        id: 'notif-ann-1',
        typeId: 'type-announcement',
        title: data.title,
        message: data.message,
        isBroadcast: data.isBroadcast,
        senderId: 'hr-1',
        createdAt: new Date('2026-12-17T03:00:00.000Z'),
        type: { id: 'type-announcement', code: 'ANNOUNCEMENT', name: 'ANNOUNCEMENT' },
        sender: { id: 'hr-1', fullName: 'HR Admin', email: 'hr@pln.co.id' },
      }),
    };
    restorers.push(() => {
      prismaRecord.notificationType = originalNotificationType;
      prismaRecord.notification = originalNotification;
    });

    const pushSpy = spyOn(webPushService, 'sendBulkPush').mockResolvedValue({
      total: 1,
      sent: 1,
      failed: 0,
      pruned: 0,
    });
    restorers.push(() => pushSpy.mockRestore());

    await notificationService.send('hr-1', {
      title: 'Pengumuman Magang',
      message: 'Jadwal briefing pagi.',
      typeCode: 'ANNOUNCEMENT',
      isBroadcast: true,
    });

    expect(pushSpy).toHaveBeenCalledTimes(1);
    const [payload] = pushSpy.mock.calls[0]!;
    expect(payload.url).toBe('/notifications');
    expect(payload.typeCode).toBe('ANNOUNCEMENT');
  });
});
