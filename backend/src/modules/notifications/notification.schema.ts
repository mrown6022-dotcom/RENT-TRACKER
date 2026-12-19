import { z } from 'zod';
import { NOTIFICATION_TYPES } from './notification.model.js';

export const listNotificationsQuerySchema = z.object({
  type: z.enum(NOTIFICATION_TYPES).optional(),
  unreadOnly: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
