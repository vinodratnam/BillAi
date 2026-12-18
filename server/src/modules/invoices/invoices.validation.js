import { z } from 'zod';
import { VERIFICATION_STATUSES } from '../../models/Invoice.js';

const invoiceLineItemInputSchema = z.object({
  sku: z.string().trim().max(64).optional().default(''),
  description: z.string().trim().min(1).max(250),
  quantity: z.coerce.number().min(0),
  unitPriceCents: z.coerce.number().int().min(0),
  lineTotalCents: z.coerce.number().int().min(0).optional(),
});

export const createInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(64).toUpperCase(),
  vendorId: z.string().min(1),
  purchaseOrderId: z.string().min(1).nullable().optional(),
  invoiceDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().optional(),
  currency: z.string().trim().length(3).toUpperCase().default('USD'),
  lineItems: z.array(invoiceLineItemInputSchema).min(1),
  subtotalCents: z.coerce.number().int().min(0),
  taxCents: z.coerce.number().int().min(0).default(0),
  totalCents: z.coerce.number().int().min(0),
  aiConfidence: z.coerce.number().min(0).max(1).optional().default(1),
});

export const updateInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(1).max(64).toUpperCase().optional(),
  vendorId: z.string().min(1).optional(),
  purchaseOrderId: z.string().min(1).nullable().optional(),
  invoiceDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().optional(),
  lineItems: z.array(invoiceLineItemInputSchema).min(1).optional(),
  subtotalCents: z.coerce.number().int().min(0).optional(),
  taxCents: z.coerce.number().int().min(0).optional(),
  totalCents: z.coerce.number().int().min(0).optional(),
});

export const invoiceDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const listInvoicesQuerySchema = z.object({
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  vendorId: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
