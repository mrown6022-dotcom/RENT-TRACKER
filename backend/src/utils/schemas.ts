import { z } from 'zod';

export const paisaSchema = z
  .number()
  .int('Amount must be in integer paisa')
  .min(0, 'Amount cannot be negative')
  .max(100_000_000_000_00);
