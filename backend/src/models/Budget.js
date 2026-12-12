import mongoose from 'mongoose';
import { CURRENCY_CODES } from '../config/currencies.js';

const budgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    month: {
      type: String,
      required: true,
      match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format'],
    },
    amount: {
      type: mongoose.Schema.Types.Decimal128,
      required: true,
    },
    currency: {
      type: String,
      enum: CURRENCY_CODES,
      required: true,
    },
    warningThreshold: {
      type: Number,
      min: 1,
      max: 99,
      default: 75,
    },
    criticalThreshold: {
      type: Number,
      min: 2,
      max: 100,
      default: 90,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        ret.amount = ret.amount ? ret.amount.toString() : '0';
        delete ret.__v;
        return ret;
      },
    },
  }
);

budgetSchema.index({ userId: 1, month: 1, categoryId: 1 }, { unique: true });

export const Budget = mongoose.model('Budget', budgetSchema);
