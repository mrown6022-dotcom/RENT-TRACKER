import { z } from 'zod';

export const deviceInfoSchema = z.object({
  id: z
    .string()
    .trim()
    .min(8)
    .max(128)
    .regex(/^[A-Za-z0-9_-]+$/, 'Invalid device identifier'),
  name: z.string().trim().min(1).max(80).optional(),
});

export const emailSchema = z
  .email('Invalid email address')
  .max(254)
  .transform((value) => value.toLowerCase());

export const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: emailSchema,
  password: passwordSchema,
  setupToken: z.string().min(1, 'Setup token is required').max(256),
  device: deviceInfoSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required').max(128),
  device: deviceInfoSchema,
});

export const recoverSchema = z.object({
  email: emailSchema,
  recoveryKey: z.string().trim().min(32, 'Recovery key is invalid').max(256),
  newPassword: passwordSchema,
  device: deviceInfoSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RecoverInput = z.infer<typeof recoverSchema>;
