import mongoose from 'mongoose';

export const PO_STATUSES = ['OPEN', 'PARTIALLY_BILLED', 'CLOSED', 'CANCELLED'];

const poLineItemSchema = new mongoose.Schema(
  {
    sku: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.0001 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    billedQuantity: { type: Number, default: 0, min: 0 },
  },
  { _id: true }
);

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: PO_STATUSES,
      default: 'OPEN',
      index: true,
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true,
      trim: true,
    },
    lineItems: {
      type: [poLineItemSchema],
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'Purchase order must contain at least one line item',
      },
    },
    subtotalCents: { type: Number, required: true, min: 0 },
    taxCents: { type: Number, default: 0, min: 0 },
    totalCents: { type: Number, required: true, min: 0 },
    issuedAt: { type: Date, default: Date.now },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

export const PurchaseOrder = mongoose.model('PurchaseOrder', purchaseOrderSchema);
