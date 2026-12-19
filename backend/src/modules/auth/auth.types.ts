export interface AuthUser {
  id: string;
  deviceId: string;
  deviceMongoId: string;
  sessionId: string;
}

export interface RequestMeta {
  ip: string;
  userAgent: string;
  platform: string;
}
