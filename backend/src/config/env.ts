import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const secretSchema = (name: string) =>
  z
    .string()
    .min(32, `${name} must be at least 32 characters`)
    .refine((value) => !value.includes('replace_with'), `${name} still uses the example placeholder`);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().max(65_535).default(5000),
    MONGODB_URI: z
      .string()
      .min(1)
      .refine(
        (value) => /^mongodb(\+srv)?:\/\//.test(value),
        'Must be a MongoDB connection string (mongodb:// or mongodb+srv://)',
      ),
    CLIENT_URL: z.url().default('http://localhost:5173'),
    CORS_ORIGINS: z.string().default('http://localhost:5173'),

    // Auth (Phase 2)
    JWT_ACCESS_SECRET: secretSchema('JWT_ACCESS_SECRET'),
    JWT_REFRESH_SECRET: secretSchema('JWT_REFRESH_SECRET'),
    SETUP_TOKEN: secretSchema('SETUP_TOKEN'),
    ACCESS_TOKEN_TTL: z
      .string()
      .regex(/^\d+(s|m|h|d)$/, 'Use a duration such as 15m, 1h or 7d')
      .default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(30).default(7),
    COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('strict'),

    // Email (Phase 6)
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().email().optional(),

    // Push Notifications (Phase 6)
    VAPID_PUBLIC_KEY: z.string().optional(),
    VAPID_PRIVATE_KEY: z.string().optional(),
    VAPID_EMAIL: z.string().email().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.JWT_ACCESS_SECRET === value.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: 'custom',
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different values',
      });
    }
    if (value.COOKIE_SAME_SITE === 'none' && value.NODE_ENV !== 'production') {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SAME_SITE'],
        message: 'COOKIE_SAME_SITE=none requires NODE_ENV=production (HTTPS-only cookie)',
      });
    }
    if (value.NODE_ENV === 'production') {
      if (!value.VAPID_PUBLIC_KEY || !value.VAPID_PRIVATE_KEY) {
        ctx.addIssue({
          code: 'custom',
          path: ['VAPID_PUBLIC_KEY'],
          message: 'VAPID keys required in production for push notifications',
        });
      }
      if (!value.SMTP_HOST || !value.SMTP_USER || !value.SMTP_PASS) {
        ctx.addIssue({
          code: 'custom',
          path: ['SMTP_HOST'],
          message: 'SMTP config required in production for email notifications',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  }
  // Crash immediately - never run with a bad configuration.
  process.exit(1);
}

export const env = parsed.data;

export const corsOrigins = env.CORS_ORIGINS.split(',')
  .map((origin) => origin.trim())
  .filter((origin) => origin.length > 0);
