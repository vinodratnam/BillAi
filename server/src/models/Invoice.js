import mongoose from 'mongoose';

export const EXTRACTION_STATUSES = ['PENDING', 'EXTRACTED', 'FAILED'];
export const VERIFICATION_STATUSES = ['PENDING', 'VERIFIED', 'FLAGGED', 'NEEDS_REVIEW', 'APPROVED', 'REJECTED'];

const invoiceLineItemSchema = new mongoose.Schema(
  {
    sku: { type: String, trim: true, default: '' },
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    unitPriceCents: { type: Number, required: true, min: 0 },
    lineTotalCents: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const discrepancySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        'DUPLICATE_INVOICE',
        'DUPLICATE_FILE',
        'MATH_SUBTOTAL_MISMATCH',
        'MATH_TOTAL_MISMATCH',
        'MISSING_PO',
        'VENDOR_PO_MISMATCH',
        'PO_CLOSED_OR_CANCELLED',
        'UNLISTED_ITEM',
        'PRICE_MISMATCH',
        'QUANTITY_EXCEEDED',
        'LOW_AI_CONFIDENCE',
      ],
    },
    severity: {
      type: String,
      enum: ['INFO', 'WARNING', 'CRITICAL'],
      required: true,
    },
    field: { type: String, default: '' },
    expected: { type: mongoose.Schema.Types.Mixed },
    actual: { type: mongoose.Schema.Types.Mixed },
    varianceCents: { type: Number, default: 0 },
    message: { type: String, required: true },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      trim: true,
      uppercase: true,
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      index: true,
    },
    purchaseOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      default: null,
      index: true,
    },
    fileUrl: { type: String, default: '' },
    fileHash: { type: String, index: true },
    invoiceDate: { type: Date },
    dueDate: { type: Date },
    currency: { type: String, default: 'USD', uppercase: true },
    extractionStatus: {
      type: String,
      enum: EXTRACTION_STATUSES,
      default: 'PENDING',
    },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: 'PENDING',
      index: true,
    },
    aiConfidence: { type: Number, min: 0, max: 1, default: 1 },
    rawExtraction: { type: mongoose.Schema.Types.Mixed },
    lineItems: { type: [invoiceLineItemSchema], default: [] },
    subtotalCents: { type: Number, default: 0, min: 0 },
    taxCents: { type: Number, default: 0, min: 0 },
    totalCents: { type: Number, default: 0, min: 0 },
    discrepancies: { type: [discrepancySchema], default: [] },
    aiSummary: { type: String, default: '' },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    reviewedAt: { type: Date, default: null },
    reviewNotes: { type: String, default: '' },
  },
  { timestamps: true }
);

invoiceSchema.index({ vendorId: 1, invoiceNumber: 1 });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
