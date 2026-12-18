import { describe, it, expect } from 'vitest';
import { evaluateInvoiceRules } from '../src/services/verificationEngine.service.js';

const baseVendorId = '65f1a0000000000000000001';

const basePO = {
  _id: '65f1a0000000000000000010',
  poNumber: 'PO-1001',
  vendorId: baseVendorId,
  status: 'OPEN',
  lineItems: [
    { sku: 'SRV-01', description: 'Server Rack', quantity: 5, unitPriceCents: 50000, billedQuantity: 0 },
    { sku: 'CBL-02', description: 'Cat6 Cable Pack', quantity: 10, unitPriceCents: 2500, billedQuantity: 0 },
  ],
};

const validInvoice = {
  _id: '65f1a0000000000000000020',
  invoiceNumber: 'INV-9001',
  vendorId: baseVendorId,
  purchaseOrderId: basePO._id,
  aiConfidence: 0.96,
  lineItems: [
    { sku: 'SRV-01', description: 'Server Rack', quantity: 5, unitPriceCents: 50000 },
    { sku: 'CBL-02', description: 'Cat6 Cable Pack', quantity: 10, unitPriceCents: 2500 },
  ],
  subtotalCents: 275000,
  taxCents: 27500,
  totalCents: 302500,
};

describe('Deterministic Verification Engine', () => {
  it('marks a clean matching invoice as VERIFIED with zero discrepancies', () => {
    const result = evaluateInvoiceRules({
      invoice: validInvoice,
      purchaseOrder: basePO,
    });
    expect(result.verificationStatus).toBe('VERIFIED');
    expect(result.discrepancies).toHaveLength(0);
  });

  it('flags duplicate invoice numbers and duplicate files as CRITICAL', () => {
    const result = evaluateInvoiceRules({
      invoice: validInvoice,
      purchaseOrder: basePO,
      duplicateByNumber: { invoiceNumber: 'INV-9001' },
      duplicateByFile: { invoiceNumber: 'INV-9000' },
    });
    expect(result.verificationStatus).toBe('FLAGGED');
    expect(result.discrepancies.map((d) => d.type)).toEqual(
      expect.arrayContaining(['DUPLICATE_FILE', 'DUPLICATE_INVOICE'])
    );
  });

  it('flags subtotal and total math mismatches', () => {
    const badMathInvoice = {
      ...validInvoice,
      subtotalCents: 280000, // off by $50
      totalCents: 310000,    // off by $25 from subtotal + tax
    };
    const result = evaluateInvoiceRules({
      invoice: badMathInvoice,
      purchaseOrder: basePO,
    });
    expect(result.verificationStatus).toBe('FLAGGED');
    expect(result.discrepancies.map((d) => d.type)).toEqual(
      expect.arrayContaining(['MATH_SUBTOTAL_MISMATCH', 'MATH_TOTAL_MISMATCH'])
    );
  });

  it('flags unit price overcharge and quantity overbilling against PO', () => {
    const overbilledInvoice = {
      ...validInvoice,
      lineItems: [
        { sku: 'SRV-01', description: 'Server Rack', quantity: 6, unitPriceCents: 55000 },
      ],
      subtotalCents: 330000,
      taxCents: 0,
      totalCents: 330000,
    };
    const result = evaluateInvoiceRules({
      invoice: overbilledInvoice,
      purchaseOrder: basePO,
    });
    expect(result.verificationStatus).toBe('FLAGGED');
    expect(result.discrepancies.map((d) => d.type)).toEqual(
      expect.arrayContaining(['PRICE_MISMATCH', 'QUANTITY_EXCEEDED'])
    );
  });

  it('marks invoice as NEEDS_REVIEW when PO is missing or AI confidence is low', () => {
    const result = evaluateInvoiceRules({
      invoice: { ...validInvoice, purchaseOrderId: null, aiConfidence: 0.6 },
      purchaseOrder: null,
    });
    expect(result.verificationStatus).toBe('NEEDS_REVIEW');
    expect(result.discrepancies.map((d) => d.type)).toEqual(
      expect.arrayContaining(['LOW_AI_CONFIDENCE', 'MISSING_PO'])
    );
  });
});
