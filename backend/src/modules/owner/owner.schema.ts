import { z } from 'zod';
import { emailSchema, passwordSchema } from '../auth/auth.schema.js';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: emailSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordSchema,
});

export const rotateRecoveryKeySchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type RotateRecoveryKeyInput = z.infer<typeof rotateRecoveryKeySchema>;
