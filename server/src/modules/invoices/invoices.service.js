import { Invoice } from '../../models/Invoice.js';
import { PurchaseOrder } from '../../models/PurchaseOrder.js';
import { Vendor } from '../../models/Vendor.js';
import { AuditLog } from '../../models/AuditLog.js';
import { AppError } from '../../utils/AppError.js';
import { computeLineTotalCents } from '../../utils/money.js';
import { verifyInvoiceAgainstDB } from '../../services/verificationEngine.service.js';
import { recordAuditLog } from '../../services/auditLog.service.js';
import { persistUploadedFile } from '../../middlewares/upload.js';
import {
  extractInvoiceFromFile,
  generateDiscrepancySummary,
} from '../../services/aiExtraction.service.js';

function normalizeLineItems(lineItems = []) {
  return lineItems.map((item) => ({
    ...item,
    lineTotalCents:
      typeof item.lineTotalCents === 'number'
        ? item.lineTotalCents
        : computeLineTotalCents(item.quantity, item.unitPriceCents),
  }));
}

export async function listInvoices({ verificationStatus, vendorId, page = 1, limit = 20 }) {
  const query = {};
  if (verificationStatus) query.verificationStatus = verificationStatus;
  if (vendorId) query.vendorId = vendorId;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Invoice.find(query)
      .populate('vendorId', 'name')
      .populate('purchaseOrderId', 'poNumber status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Invoice.countDocuments(query),
  ]);

  return { items, total, page, limit };
}

export async function createInvoice(data, userId) {
  const vendor = await Vendor.findById(data.vendorId).lean();
  if (!vendor) throw new AppError('Vendor not found', 404, 'VENDOR_NOT_FOUND');

  if (data.purchaseOrderId) {
    const po = await PurchaseOrder.findById(data.purchaseOrderId).lean();
    if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');
  }

  const invoice = new Invoice({
    ...data,
    lineItems: normalizeLineItems(data.lineItems),
    extractionStatus: 'EXTRACTED',
    uploadedBy: userId,
  });

  const verification = await verifyInvoiceAgainstDB(invoice);
  invoice.verificationStatus = verification.verificationStatus;
  invoice.discrepancies = verification.discrepancies;
  invoice.aiSummary = await generateDiscrepancySummary({
    invoiceNumber: invoice.invoiceNumber,
    discrepancies: verification.discrepancies,
  });
  await invoice.save();

  await recordAuditLog({
    entityType: 'INVOICE',
    entityId: invoice._id,
    action: 'INVOICE_CREATED_AND_VERIFIED',
    performedBy: userId,
    metadata: {
      verificationStatus: invoice.verificationStatus,
      discrepancyCount: invoice.discrepancies.length,
    },
  });

  return invoice;
}

export async function getInvoiceById(id) {
  const invoice = await Invoice.findById(id)
    .populate('vendorId', 'name email taxId paymentTermsDays')
    .populate('purchaseOrderId')
    .populate('uploadedBy', 'name email')
    .populate('reviewedBy', 'name email')
    .lean();

  if (!invoice) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');

  const auditLogs = await AuditLog.find({ entityType: 'INVOICE', entityId: invoice._id })
    .populate('performedBy', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  return { invoice, auditLogs };
}

export async function updateInvoiceAndReverify(id, data, userId) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');

  if (invoice.verificationStatus === 'APPROVED' || invoice.verificationStatus === 'REJECTED') {
    throw new AppError('Finalized invoices cannot be modified', 400, 'INVOICE_FINALIZED');
  }

  if (data.lineItems) {
    invoice.lineItems = normalizeLineItems(data.lineItems);
  }
  const fields = ['invoiceNumber', 'vendorId', 'purchaseOrderId', 'invoiceDate', 'dueDate', 'subtotalCents', 'taxCents', 'totalCents'];
  for (const field of fields) {
    if (data[field] !== undefined) invoice[field] = data[field];
  }

  const verification = await verifyInvoiceAgainstDB(invoice);
  invoice.verificationStatus = verification.verificationStatus;
  invoice.discrepancies = verification.discrepancies;
  invoice.aiSummary = await generateDiscrepancySummary({
    invoiceNumber: invoice.invoiceNumber,
    discrepancies: verification.discrepancies,
  });
  await invoice.save();

  await recordAuditLog({
    entityType: 'INVOICE',
    entityId: invoice._id,
    action: 'INVOICE_UPDATED_AND_REVERIFIED',
    performedBy: userId,
    metadata: {
      verificationStatus: invoice.verificationStatus,
      discrepancyCount: invoice.discrepancies.length,
    },
  });

  return invoice;
}

export async function reverifyInvoice(id, userId) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');

  if (invoice.verificationStatus === 'APPROVED' || invoice.verificationStatus === 'REJECTED') {
    throw new AppError('Finalized invoices cannot be re-verified', 400, 'INVOICE_FINALIZED');
  }

  const verification = await verifyInvoiceAgainstDB(invoice);
  invoice.verificationStatus = verification.verificationStatus;
  invoice.discrepancies = verification.discrepancies;
  invoice.aiSummary = await generateDiscrepancySummary({
    invoiceNumber: invoice.invoiceNumber,
    discrepancies: verification.discrepancies,
  });
  await invoice.save();

  await recordAuditLog({
    entityType: 'INVOICE',
    entityId: invoice._id,
    action: 'INVOICE_REVERIFIED',
    performedBy: userId,
    metadata: { verificationStatus: invoice.verificationStatus },
  });

  return invoice;
}

export async function uploadAndProcessInvoice({ file, vendorId, purchaseOrderId, userId }) {
  if (!file) {
    throw new AppError('Invoice file is required', 400, 'FILE_REQUIRED');
  }

  const { fileHash, fileUrl } = await persistUploadedFile(file);

  const extracted = await extractInvoiceFromFile({
    buffer: file.buffer,
    mimeType: file.mimetype,
    originalName: file.originalname,
  });

  // Resolve Vendor: explicit vendorId -> match by normalizedName -> create new Vendor
  let resolvedVendorId = vendorId || null;
  if (!resolvedVendorId && extracted.vendorName) {
    const normalized = extracted.vendorName.trim().toLowerCase().replace(/\s+/g, ' ');
    let vendor = await Vendor.findOne({ normalizedName: normalized }).lean();
    if (!vendor) {
      vendor = await Vendor.create({ name: extracted.vendorName });
    }
    resolvedVendorId = vendor._id;
  }

  // Resolve PO: explicit purchaseOrderId -> match by extracted poNumber
  let resolvedPoId = purchaseOrderId || null;
  if (!resolvedPoId && extracted.poNumber) {
    const po = await PurchaseOrder.findOne({ poNumber: extracted.poNumber.toUpperCase() }).lean();
    if (po) resolvedPoId = po._id;
  }

  const invoice = new Invoice({
    invoiceNumber: extracted.invoiceNumber,
    vendorId: resolvedVendorId,
    purchaseOrderId: resolvedPoId,
    fileUrl,
    fileHash,
    invoiceDate: extracted.invoiceDate,
    dueDate: extracted.dueDate,
    currency: extracted.currency,
    extractionStatus: 'EXTRACTED',
    aiConfidence: extracted.aiConfidence,
    rawExtraction: extracted.rawExtraction,
    lineItems: extracted.lineItems,
    subtotalCents: extracted.subtotalCents,
    taxCents: extracted.taxCents,
    totalCents: extracted.totalCents,
    uploadedBy: userId,
  });

  const verification = await verifyInvoiceAgainstDB(invoice);
  invoice.verificationStatus = verification.verificationStatus;
  invoice.discrepancies = verification.discrepancies;
  invoice.aiSummary = await generateDiscrepancySummary({
    invoiceNumber: invoice.invoiceNumber,
    discrepancies: verification.discrepancies,
  });

  await invoice.save();

  await recordAuditLog({
    entityType: 'INVOICE',
    entityId: invoice._id,
    action: 'INVOICE_UPLOADED_AND_EXTRACTED',
    performedBy: userId,
    metadata: {
      fileUrl,
      verificationStatus: invoice.verificationStatus,
      aiConfidence: invoice.aiConfidence,
      discrepancyCount: invoice.discrepancies.length,
    },
  });

  return invoice;
}

export async function decideInvoice(id, { decision, notes }, userId) {
  const invoice = await Invoice.findById(id);
  if (!invoice) throw new AppError('Invoice not found', 404, 'INVOICE_NOT_FOUND');

  if (invoice.verificationStatus === 'APPROVED' || invoice.verificationStatus === 'REJECTED') {
    throw new AppError(`Invoice is already ${invoice.verificationStatus}`, 400, 'INVOICE_FINALIZED');
  }

  if (decision === 'REJECTED' && !notes.trim()) {
    throw new AppError('Review notes are required when rejecting an invoice', 400, 'NOTES_REQUIRED');
  }

  if (decision === 'APPROVED' && invoice.purchaseOrderId) {
    const po = await PurchaseOrder.findById(invoice.purchaseOrderId);
    if (po && po.status !== 'CLOSED' && po.status !== 'CANCELLED') {
      for (const invItem of invoice.lineItems) {
        const invSku = (invItem.sku || '').trim().toLowerCase();
        const invDesc = invItem.description.trim().toLowerCase();
        const poItem = po.lineItems.find(
          (p) =>
            (invSku && (p.sku || '').trim().toLowerCase() === invSku) ||
            p.description.trim().toLowerCase() === invDesc
        );
        if (poItem) {
          poItem.billedQuantity = (poItem.billedQuantity || 0) + invItem.quantity;
        }
      }
      const allBilled = po.lineItems.every((p) => (p.billedQuantity || 0) >= p.quantity);
      const anyBilled = po.lineItems.some((p) => (p.billedQuantity || 0) > 0);
      if (allBilled) po.status = 'CLOSED';
      else if (anyBilled) po.status = 'PARTIALLY_BILLED';
      await po.save();
    }
  }

  invoice.verificationStatus = decision;
  invoice.reviewedBy = userId;
  invoice.reviewedAt = new Date();
  invoice.reviewNotes = notes;
  await invoice.save();

  await recordAuditLog({
    entityType: 'INVOICE',
    entityId: invoice._id,
    action: `INVOICE_${decision}`,
    performedBy: userId,
    metadata: { notes },
  });

  return invoice;
}
