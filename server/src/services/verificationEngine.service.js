import { Invoice } from '../models/Invoice.js';
import { PurchaseOrder } from '../models/PurchaseOrder.js';
import { env } from '../config/env.js';
import { computeLineTotalCents, formatUSD } from '../utils/money.js';

function normalizeText(value = '') {
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

function findMatchingPoItem(invItem, poLineItems) {
  const invSku = normalizeText(invItem.sku);
  if (invSku) {
    const bySku = poLineItems.find((p) => normalizeText(p.sku) === invSku);
    if (bySku) return bySku;
  }
  const invDesc = normalizeText(invItem.description);
  return poLineItems.find((p) => normalizeText(p.description) === invDesc) || null;
}

/**
 * Pure deterministic verification engine.
 * Evaluates duplicate, arithmetic, and PO matching rules without side effects.
 */
export function evaluateInvoiceRules({
  invoice,
  purchaseOrder = null,
  duplicateByNumber = null,
  duplicateByFile = null,
  options = {},
}) {
  const mathToleranceCents = options.mathToleranceCents ?? env.MATH_TOLERANCE_CENTS;
  const priceTolerancePercent = options.priceTolerancePercent ?? env.PRICE_TOLERANCE_PERCENT;
  const discrepancies = [];

  if (duplicateByFile) {
    discrepancies.push({
      type: 'DUPLICATE_FILE',
      severity: 'CRITICAL',
      field: 'fileHash',
      expected: 'Unique document file',
      actual: duplicateByFile.invoiceNumber || duplicateByFile._id?.toString(),
      varianceCents: invoice.totalCents || 0,
      message: `Identical file was already uploaded (Invoice ${duplicateByFile.invoiceNumber || duplicateByFile._id}).`,
    });
  }

  if (duplicateByNumber) {
    discrepancies.push({
      type: 'DUPLICATE_INVOICE',
      severity: 'CRITICAL',
      field: 'invoiceNumber',
      expected: 'Unique invoice number per vendor',
      actual: invoice.invoiceNumber,
      varianceCents: invoice.totalCents || 0,
      message: `Duplicate invoice number ${invoice.invoiceNumber} already exists for this vendor.`,
    });
  }

  if (typeof invoice.aiConfidence === 'number' && invoice.aiConfidence < 0.75) {
    discrepancies.push({
      type: 'LOW_AI_CONFIDENCE',
      severity: 'WARNING',
      field: 'aiConfidence',
      expected: '>= 0.75',
      actual: invoice.aiConfidence,
      varianceCents: 0,
      message: `AI extraction confidence is low (${Math.round(invoice.aiConfidence * 100)}%). Manual review recommended.`,
    });
  }

  // Arithmetic checks
  const calculatedSubtotalCents = (invoice.lineItems || []).reduce(
    (sum, item) => sum + computeLineTotalCents(item.quantity, item.unitPriceCents),
    0
  );
  const subtotalDiff = (invoice.subtotalCents || 0) - calculatedSubtotalCents;
  if (Math.abs(subtotalDiff) > mathToleranceCents) {
    discrepancies.push({
      type: 'MATH_SUBTOTAL_MISMATCH',
      severity: 'CRITICAL',
      field: 'subtotalCents',
      expected: calculatedSubtotalCents,
      actual: invoice.subtotalCents,
      varianceCents: subtotalDiff,
      message: `Invoice subtotal ${formatUSD(invoice.subtotalCents)} does not match sum of line items ${formatUSD(calculatedSubtotalCents)}.`,
    });
  }

  const expectedTotalCents = (invoice.subtotalCents || 0) + (invoice.taxCents || 0);
  const totalDiff = (invoice.totalCents || 0) - expectedTotalCents;
  if (Math.abs(totalDiff) > mathToleranceCents) {
    discrepancies.push({
      type: 'MATH_TOTAL_MISMATCH',
      severity: 'CRITICAL',
      field: 'totalCents',
      expected: expectedTotalCents,
      actual: invoice.totalCents,
      varianceCents: totalDiff,
      message: `Invoice total ${formatUSD(invoice.totalCents)} does not equal subtotal + tax (${formatUSD(expectedTotalCents)}).`,
    });
  }

  // Purchase Order matching
  if (!purchaseOrder) {
    discrepancies.push({
      type: 'MISSING_PO',
      severity: 'WARNING',
      field: 'purchaseOrderId',
      expected: 'Valid Purchase Order',
      actual: null,
      varianceCents: 0,
      message: 'No Purchase Order linked to this invoice.',
    });
  } else {
    const poVendorId = purchaseOrder.vendorId?._id?.toString() || purchaseOrder.vendorId?.toString();
    const invVendorId = invoice.vendorId?._id?.toString() || invoice.vendorId?.toString();

    if (poVendorId && invVendorId && poVendorId !== invVendorId) {
      discrepancies.push({
        type: 'VENDOR_PO_MISMATCH',
        severity: 'CRITICAL',
        field: 'vendorId',
        expected: poVendorId,
        actual: invVendorId,
        varianceCents: 0,
        message: `Invoice vendor does not match the vendor on PO ${purchaseOrder.poNumber}.`,
      });
    }

    if (purchaseOrder.status === 'CLOSED' || purchaseOrder.status === 'CANCELLED') {
      discrepancies.push({
        type: 'PO_CLOSED_OR_CANCELLED',
        severity: 'CRITICAL',
        field: 'purchaseOrderId',
        expected: 'OPEN or PARTIALLY_BILLED',
        actual: purchaseOrder.status,
        varianceCents: invoice.totalCents || 0,
        message: `PO ${purchaseOrder.poNumber} is ${purchaseOrder.status} and cannot accept new invoices.`,
      });
    }

    for (const invItem of invoice.lineItems || []) {
      const poItem = findMatchingPoItem(invItem, purchaseOrder.lineItems || []);
      if (!poItem) {
        discrepancies.push({
          type: 'UNLISTED_ITEM',
          severity: 'WARNING',
          field: 'lineItems',
          expected: 'Item present on PO',
          actual: invItem.description,
          varianceCents: computeLineTotalCents(invItem.quantity, invItem.unitPriceCents),
          message: `Item "${invItem.description}" is not listed on PO ${purchaseOrder.poNumber}.`,
        });
        continue;
      }

      const maxAllowedPrice = poItem.unitPriceCents * (1 + priceTolerancePercent / 100);
      if (invItem.unitPriceCents > maxAllowedPrice) {
        const varianceCents = Math.round((invItem.unitPriceCents - poItem.unitPriceCents) * invItem.quantity);
        discrepancies.push({
          type: 'PRICE_MISMATCH',
          severity: 'CRITICAL',
          field: `lineItems.${invItem.description}.unitPriceCents`,
          expected: poItem.unitPriceCents,
          actual: invItem.unitPriceCents,
          varianceCents,
          message: `Unit price for "${invItem.description}" is ${formatUSD(invItem.unitPriceCents)} vs. PO price ${formatUSD(poItem.unitPriceCents)}.`,
        });
      }

      const remainingQty = Math.max(0, poItem.quantity - (poItem.billedQuantity || 0));
      if (invItem.quantity > remainingQty) {
        const overQty = invItem.quantity - remainingQty;
        const varianceCents = Math.round(overQty * poItem.unitPriceCents);
        discrepancies.push({
          type: 'QUANTITY_EXCEEDED',
          severity: 'CRITICAL',
          field: `lineItems.${invItem.description}.quantity`,
          expected: remainingQty,
          actual: invItem.quantity,
          varianceCents,
          message: `Billed quantity (${invItem.quantity}) for "${invItem.description}" exceeds remaining PO quantity (${remainingQty}).`,
        });
      }
    }
  }

  const hasCritical = discrepancies.some((d) => d.severity === 'CRITICAL');
  const hasWarning = discrepancies.some((d) => d.severity === 'WARNING');

  let verificationStatus = 'VERIFIED';
  if (hasCritical) verificationStatus = 'FLAGGED';
  else if (hasWarning) verificationStatus = 'NEEDS_REVIEW';

  return { verificationStatus, discrepancies };
}

/**
 * Loads duplicates and linked PO from MongoDB, then runs deterministic rule evaluation.
 */
export async function verifyInvoiceAgainstDB(invoice, options = {}) {
  const [duplicateByFile, duplicateByNumber, purchaseOrder] = await Promise.all([
    invoice.fileHash
      ? Invoice.findOne({
          _id: { $ne: invoice._id },
          fileHash: invoice.fileHash,
          verificationStatus: { $ne: 'REJECTED' },
        })
          .select('invoiceNumber')
          .lean()
      : null,
    invoice.vendorId && invoice.invoiceNumber
      ? Invoice.findOne({
          _id: { $ne: invoice._id },
          vendorId: invoice.vendorId,
          invoiceNumber: invoice.invoiceNumber.toUpperCase(),
          verificationStatus: { $ne: 'REJECTED' },
        })
          .select('invoiceNumber')
          .lean()
      : null,
    invoice.purchaseOrderId ? PurchaseOrder.findById(invoice.purchaseOrderId).lean() : null,
  ]);

  return evaluateInvoiceRules({
    invoice,
    purchaseOrder,
    duplicateByFile,
    duplicateByNumber,
    options,
  });
}
