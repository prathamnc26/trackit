import mongoose from 'mongoose';
import { CURRENCY_CODES } from '../config/currencies.js';

export const PAYMENT_METHODS = [
  'Cash',
  'Card',
  'Bank Transfer',
  'UPI',
  'Digital Wallet',
  'Other',
];

function serializeDecimal(val) {
  if (val === null || val === undefined) return '0';
  return val.toString();
}

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Transaction title is required'],
      trim: true,
      minlength: [1, 'Title cannot be empty'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    originalAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    originalCurrency: {
      type: String,
      enum: CURRENCY_CODES,
      required: true,
    },
    baseCurrencyAtEntry: {
      type: String,
      enum: CURRENCY_CODES,
      required: true,
    },
    exchangeRate: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    convertedAmount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    rateDate: {
      type: Date,
      required: true,
    },
    rateSource: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: Date,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: PAYMENT_METHODS,
      default: 'Card',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    tags: {
      type: [
        {
          type: String,
          trim: true,
          maxlength: 30,
        },
      ],
      validate: {
        validator: (arr) => arr.length <= 10,
        message: 'A maximum of 10 tags is allowed',
      },
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.originalAmount = serializeDecimal(ret.originalAmount);
        ret.exchangeRate = serializeDecimal(ret.exchangeRate);
        ret.convertedAmount = serializeDecimal(ret.convertedAmount);
        delete ret.__v;
        return ret;
      },
    },
  }
);

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });
transactionSchema.index({ userId: 1, categoryId: 1, date: -1 });
transactionSchema.index({ userId: 1, paymentMethod: 1, date: -1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);
