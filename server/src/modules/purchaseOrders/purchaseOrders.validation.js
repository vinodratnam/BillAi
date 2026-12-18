import { z } from 'zod';
import { PO_STATUSES } from '../../models/PurchaseOrder.js';

const poLineItemInputSchema = z.object({
  sku: z.string().trim().max(64).optional().default(''),
  description: z.string().trim().min(1).max(250),
  quantity: z.coerce.number().positive(),
  unitPriceCents: z.coerce.number().int().min(0),
});

export const createPurchaseOrderSchema = z.object({
  poNumber: z.string().trim().min(2).max(64).toUpperCase(),
  vendorId: z.string().min(1),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  lineItems: z.array(poLineItemInputSchema).min(1),
  taxCents: z.coerce.number().int().min(0).default(0),
  issuedAt: z.coerce.date().optional(),
});

export const updatePurchaseOrderSchema = z.object({
  status: z.enum(PO_STATUSES).optional(),
  lineItems: z.array(poLineItemInputSchema).min(1).optional(),
  taxCents: z.coerce.number().int().min(0).optional(),
});
