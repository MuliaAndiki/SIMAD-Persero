/**
 * Types modul Notification (Backend).
 * Query & DTO pengiriman di-re-export dari `@simad/shared/notification`.
 */
import type { INotification, INotificationRead, INotificationType, IUser } from './models.types';

export type {
  NotificationParams,
  NotificationQuery,
  PushSubscriptionPayload,
  ReadAllResponse,
  SendNotificationBody,
  UnreadCountResponse,
  UnsubscribePayload,
  VapidKeyResponse,
} from '@simad/shared/notification';

/** Serialized notification returned to clients. */
export type NotificationResponse = {
  id: INotification['id'];
  typeId: INotification['typeId'];
  typeCode: INotificationType['code'] | null;
  typeName: INotificationType['name'];
  title: INotification['title'];
  message: INotification['message'];
  isBroadcast: INotification['isBroadcast'];
  senderId: INotification['senderId'];
  senderName: IUser['fullName'] | null;
  createdAt: INotification['createdAt'];
  readAt: INotificationRead['readAt'];
  isRead: boolean;
};
