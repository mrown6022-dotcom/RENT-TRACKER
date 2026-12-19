import { z } from 'zod';

const envSchema = z.object({
  VITE_API_BASE_URL: z.url().default('http://localhost:5000'),
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success) {
  console.error('Invalid frontend environment variables:', parsed.error.issues);
  throw new Error('Invalid frontend environment configuration');
}

export const env = parsed.data;
