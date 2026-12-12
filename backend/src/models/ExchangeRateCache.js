import mongoose from 'mongoose';
import { CURRENCY_CODES } from '../config/currencies.js';

const exchangeRateCacheSchema = new mongoose.Schema(
  {
    baseCurrency: {
      type: String,
      enum: CURRENCY_CODES,
      required: true,
      unique: true,
    },
    rates: {
      type: Map,
      of: String,
      required: true,
    },
    source: {
      type: String,
      required: true,
    },
    fetchedAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  { timestamps: true }
);

export const ExchangeRateCache = mongoose.model('ExchangeRateCache', exchangeRateCacheSchema);
