import mongoose, { Schema, Model } from 'mongoose';
import { IBaseDocument } from './baseModel';

export type NotificationType =
  | 'order'
  | 'refund'
  | 'seller'
  | 'system'
  | 'promotion'
  | 'shipping'
  | 'withdrawal'
  | 'suspension'
  | 'report';
export type NotificationTarget = 'user' | 'seller' | 'admin';
export type NotificationStatus = 'unread' | 'read' | 'archived';

export interface INotification extends IBaseDocument {
  title: string;
  body: string;
  type: NotificationType;
  target: NotificationTarget;
  targetId: mongoose.Types.ObjectId;
  senderId?: mongoose.Types.ObjectId;
  status: NotificationStatus;
  data?: Record<string, unknown>;
}

interface INotificationModel extends Model<INotification> {
  findUnread(userId: mongoose.Types.ObjectId): Promise<INotification[]>;
  countUnread(userId: mongoose.Types.ObjectId): Promise<number>;
}

const NotificationSchema = new Schema<INotification, INotificationModel>(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        'order',
        'refund',
        'seller',
        'system',
        'promotion',
        'shipping',
        'withdrawal',
        'suspension',
        'report',
      ],
      required: true,
    },
    target: {
      type: String,
      enum: ['user', 'seller', 'admin'],
      required: true,
    },
    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: ['unread', 'read', 'archived'],
      default: 'unread',
    },
    data: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

NotificationSchema.index({ targetId: 1, status: 1, createdAt: -1 });
NotificationSchema.index({ type: 1, target: 1 });
NotificationSchema.index({ status: 1, createdAt: -1 });

export const Notification =
  (mongoose.models.Notification as INotificationModel) ||
  mongoose.model<INotification, INotificationModel>('Notification', NotificationSchema);
