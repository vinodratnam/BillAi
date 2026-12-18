import { z } from 'zod';

export const createVendorSchema = z.object({
  name: z.string().trim().min(2).max(150),
  taxId: z.string().trim().max(50).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  paymentTermsDays: z.coerce.number().int().min(0).max(365).default(30),
});

export const updateVendorSchema = createVendorSchema.partial().extend({
  isActive: z.boolean().optional(),
});
