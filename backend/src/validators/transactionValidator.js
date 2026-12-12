import { z } from 'zod';
import Decimal from 'decimal.js';
import { CURRENCY_CODES } from '../config/currencies.js';
import { PAYMENT_METHODS } from '../models/Transaction.js';

const positiveDecimalString = z
  .union([z.string(), z.number()])
  .transform((val) => String(val).trim())
  .refine((val) => /^\d+(\.\d{1,4})?$/.test(val), {
    message: 'Amount must be a valid positive number with up to 4 decimal places',
  })
  .refine((val) => {
    try {
      const d = new Decimal(val);
      return d.gt(0) && d.lte('999999999999');
    } catch {
      return false;
    }
  }, 'Amount must be greater than zero');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createTransactionSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  amount: positiveDecimalString,
  type: z.enum(['income', 'expense']),
  categoryId: z.string().regex(objectIdRegex, 'Valid category is required'),
  currency: z.enum(CURRENCY_CODES),
  date: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid transaction date is required'),
  paymentMethod: z.enum(PAYMENT_METHODS).default('Card'),
  notes: z.string().trim().max(500).optional().default(''),
  tags: z.array(z.string().trim().min(1).max(30)).max(10).optional().default([]),
  manualExchangeRate: z
    .union([z.string(), z.number()])
    .optional()
    .transform((v) => (v !== undefined && v !== '' && v !== null ? String(v).trim() : undefined))
    .refine((v) => v === undefined || (/^\d+(\.\d{1,8})?$/.test(v) && new Decimal(v).gt(0)), {
      message: 'Exchange rate must be a positive number',
    }),
});

export const updateTransactionSchema = createTransactionSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be provided for update' }
);

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  type: z.enum(['income', 'expense']).optional(),
  categoryId: z.string().regex(objectIdRegex).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  currency: z.enum(CURRENCY_CODES).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z.enum(['date', 'amount', 'createdAt']).default('date'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});
