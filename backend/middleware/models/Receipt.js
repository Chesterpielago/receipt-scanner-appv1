const mongoose = require('mongoose');

const ReceiptSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    storeName: {
      type: String,
      required: true,
      trim: true,
      default: 'Unknown Store',
    },
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },
    // Amount before VAT
    vatableSales: {
      type: Number,
      required: true,
      default: 0,
    },
    // 12% VAT amount
    vatAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    // Final amount paid (vatableSales + vatAmount + vatExempt, etc.)
    totalAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    vatRate: {
      type: Number,
      default: 0.12,
    },
    category: {
      type: String,
      enum: [
        'Groceries',
        'Restaurant & Dining',
        'Fuel & Transportation',
        'Health & Pharmacy',
        'Retail & Shopping',
        'Utilities',
        'Entertainment',
        'Others',
      ],
      default: 'Others',
    },
    // Raw OCR text kept for debugging / re-parsing
    rawText: {
      type: String,
      default: '',
    },
    // Path (relative to /uploads) of the stored receipt image
    imagePath: {
      type: String,
      default: null,
    },
    // Whether the user manually edited the auto-extracted fields
    manuallyEdited: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// Helpful indexes for dashboard queries, scoped per-user
ReceiptSchema.index({ userId: 1, date: 1 });
ReceiptSchema.index({ userId: 1, category: 1 });

module.exports = mongoose.model('Receipt', ReceiptSchema);
