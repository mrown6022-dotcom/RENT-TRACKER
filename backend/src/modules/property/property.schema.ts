import { z } from 'zod';

export const updatePropertySchema = z.object({
  name: z.string().trim().min(2, 'Property name is required').max(120),
  address: z.string().trim().max(300).default(''),
});

export type UpdatePropertyInput = z.infer<typeof updatePropertySchema>;
