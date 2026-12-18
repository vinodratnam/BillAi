import { PurchaseOrder } from '../../models/PurchaseOrder.js';
import { Vendor } from '../../models/Vendor.js';
import { Invoice } from '../../models/Invoice.js';
import { AppError } from '../../utils/AppError.js';
import { computeLineTotalCents } from '../../utils/money.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

function calculatePOTotals(lineItems, taxCents = 0) {
  const subtotalCents = lineItems.reduce(
    (sum, item) => sum + computeLineTotalCents(item.quantity, item.unitPriceCents),
    0
  );
  return {
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents,
  };
}

export async function listPurchaseOrders({ status, vendorId, search = '', page = 1, limit = 20 }) {
  const query = {};
  if (status) query.status = status;
  if (vendorId) query.vendorId = vendorId;
  if (search.trim()) {
    query.poNumber = { $regex: search.trim().toUpperCase(), $options: 'i' };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    PurchaseOrder.find(query)
      .populate('vendorId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PurchaseOrder.countDocuments(query),
  ]);

  return { items, total, page, limit };
}

export async function createPurchaseOrder(data, userId) {
  const vendor = await Vendor.findById(data.vendorId).lean();
  if (!vendor) throw new AppError('Vendor not found', 404, 'VENDOR_NOT_FOUND');

  const totals = calculatePOTotals(data.lineItems, data.taxCents);
  const po = await PurchaseOrder.create({
    ...data,
    ...totals,
    createdBy: userId,
  });

  await recordAuditLog({
    entityType: 'PURCHASE_ORDER',
    entityId: po._id,
    action: 'PO_CREATED',
    performedBy: userId,
    metadata: { poNumber: po.poNumber, totalCents: po.totalCents },
  });

  return po;
}

export async function getPurchaseOrderById(id) {
  const po = await PurchaseOrder.findById(id).populate('vendorId', 'name email taxId').lean();
  if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

  const linkedInvoices = await Invoice.find({ purchaseOrderId: po._id })
    .select('invoiceNumber verificationStatus totalCents invoiceDate createdAt')
    .sort({ createdAt: -1 })
    .lean();

  return { po, linkedInvoices };
}

export async function updatePurchaseOrder(id, data, userId) {
  const po = await PurchaseOrder.findById(id);
  if (!po) throw new AppError('Purchase order not found', 404, 'PO_NOT_FOUND');

  if (po.status !== 'OPEN' && data.lineItems) {
    throw new AppError('Line items can only be edited while PO is OPEN', 400, 'PO_LOCKED');
  }

  if (data.lineItems) po.lineItems = data.lineItems;
  if (typeof data.taxCents === 'number') po.taxCents = data.taxCents;
  if (data.status) po.status = data.status;

  const totals = calculatePOTotals(po.lineItems, po.taxCents);
  po.subtotalCents = totals.subtotalCents;
  po.totalCents = totals.totalCents;

  await po.save();

  await recordAuditLog({
    entityType: 'PURCHASE_ORDER',
    entityId: po._id,
    action: 'PO_UPDATED',
    performedBy: userId,
    metadata: { status: po.status, totalCents: po.totalCents },
  });

  return po;
}
