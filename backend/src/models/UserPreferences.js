import mongoose from 'mongoose';
import { CURRENCY_CODES } from '../config/currencies.js';

const userPreferencesSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    baseCurrency: {
      type: String,
      enum: CURRENCY_CODES,
      default: 'USD',
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'system',
    },
    dateFormat: {
      type: String,
      enum: ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'],
      default: 'YYYY-MM-DD',
    },
    numberFormat: {
      type: String,
      enum: ['en-US', 'en-IN', 'de-DE'],
      default: 'en-US',
    },
    language: {
      type: String,
      enum: ['en'],
      default: 'en',
    },
    budgetWarningThreshold: {
      type: Number,
      min: 1,
      max: 99,
      default: 75,
    },
    budgetCriticalThreshold: {
      type: Number,
      min: 2,
      max: 100,
      default: 90,
    },
    notifications: {
      budgetAlerts: { type: Boolean, default: true },
      weeklySummary: { type: Boolean, default: true },
      currencyUpdates: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const UserPreferences = mongoose.model('UserPreferences', userPreferencesSchema);
