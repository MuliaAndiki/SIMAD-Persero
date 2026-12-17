import { describe, expect, it } from 'bun:test';
import {
  getNotificationVisuals,
  getRelatedAction,
  resolveNotificationKind,
} from './notification-visuals';

describe('notification-visuals helpers', () => {
  it('prioritizes APP_UPDATE over broadcast flag', () => {
    const notif = {
      typeCode: 'APP_UPDATE',
      typeName: 'Pembaruan Aplikasi',
      title: 'Pembaruan Aplikasi SIMAD',
      message: 'Versi terbaru aplikasi SIMAD telah dirilis.',
      isBroadcast: true,
    };

    expect(resolveNotificationKind(notif)).toBe('app_update');
    expect(getNotificationVisuals(notif)).toMatchObject({
      kind: 'app_update',
      badgeLabel: 'Pembaruan Aplikasi',
      iconName: 'RefreshCw',
    });

    const related = getRelatedAction(notif);
    expect(related).toMatchObject({
      kind: 'app_update',
      label: 'Perbarui Aplikasi Sekarang',
      href: '/notifications?pwaUpdate=1',
      isPwaUpdateAction: true,
    });
  });

  it('keeps regular submission keywords mapped to /intern/application', () => {
    const related = getRelatedAction({
      typeCode: 'INFO',
      title: 'Berkas Pengajuan Disetujui',
      message: 'Status pengajuan aplikasi magang Anda telah diperbarui.',
      isBroadcast: false,
    });

    expect(related).toMatchObject({
      label: 'Lihat Pengajuan',
      href: '/intern/application',
    });
  });
});
