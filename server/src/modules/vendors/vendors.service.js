import { Vendor } from '../../models/Vendor.js';
import { AppError } from '../../utils/AppError.js';
import { recordAuditLog } from '../../services/auditLog.service.js';

export async function listVendors({ search = '', page = 1, limit = 20 }) {
  const query = {};
  if (search.trim()) {
    query.normalizedName = { $regex: search.trim().toLowerCase(), $options: 'i' };
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Vendor.find(query).sort({ name: 1 }).skip(skip).limit(limit).lean(),
    Vendor.countDocuments(query),
  ]);

  return { items, total, page, limit };
}

export async function createVendor(data, userId) {
  const payload = { ...data };
  if (!payload.taxId) delete payload.taxId;
  if (!payload.email) delete payload.email;

  const vendor = await Vendor.create(payload);
  await recordAuditLog({
    entityType: 'VENDOR',
    entityId: vendor._id,
    action: 'VENDOR_CREATED',
    performedBy: userId,
    metadata: { name: vendor.name },
  });
  return vendor;
}

export async function getVendorById(id) {
  const vendor = await Vendor.findById(id).lean();
  if (!vendor) throw new AppError('Vendor not found', 404, 'VENDOR_NOT_FOUND');
  return vendor;
}

export async function updateVendor(id, data, userId) {
  const vendor = await Vendor.findById(id);
  if (!vendor) throw new AppError('Vendor not found', 404, 'VENDOR_NOT_FOUND');

  Object.assign(vendor, data);
  await vendor.save();

  await recordAuditLog({
    entityType: 'VENDOR',
    entityId: vendor._id,
    action: 'VENDOR_UPDATED',
    performedBy: userId,
    metadata: { updatedFields: Object.keys(data) },
  });
  return vendor;
}
