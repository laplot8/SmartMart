export interface RegisterDeviceDto {
  token: string;
}

export interface NotificationResponseDto {
  _id: string;
  title: string;
  body: string;
  type: string;
  target: string;
  targetId: string;
  senderId?: string;
  status: string;
  data?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
