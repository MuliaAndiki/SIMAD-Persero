/**
 * Kontrak bersama modul Notification & Web Push (Backend & Frontend).
 * Source: docs/07-api-specification.md §18, docs/04-business-rules.md §24.
 */
import type { INotification } from './models';

export interface NotificationQuery {
  page?: number;
  limit?: number;
}

export interface SendNotificationBody {
  typeCode?: string;
  title: string;
  message: string;
  isBroadcast?: boolean;
  userIds?: string[];
}

export interface NotificationParams {
  notificationId: string;
}

export interface UnreadCountResponse {
  count: number;
}

export interface ReadAllResponse {
  count: number;
}

export interface VapidKeyResponse {
  publicKey: string;
}

export interface PushSubscriptionPayload {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface UnsubscribePayload {
  endpoint: string;
}

/** Data satu notifikasi hasil serialisasi JSON HTTP. */
export interface NotificationResponse extends Omit<INotification, 'typeId'> {
  typeId: string;
  typeCode: string | null;
  typeName: string;
  senderName: string | null;
  readAt: string | null;
  isRead: boolean;
}
