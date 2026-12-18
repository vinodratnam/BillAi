import mongoose from 'mongoose';

const vendorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    normalizedName: {
      type: String,
      required: true,
      index: true,
    },
    taxId: {
      type: String,
      trim: true,
      sparse: true,
      unique: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
    },
    paymentTermsDays: {
      type: Number,
      default: 30,
      min: 0,
      max: 365,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

vendorSchema.pre('validate', function normalizeVendorName(next) {
  if (this.name) {
    this.normalizedName = this.name.trim().toLowerCase().replace(/\s+/g, ' ');
  }
  next();
});

export const Vendor = mongoose.model('Vendor', vendorSchema);
