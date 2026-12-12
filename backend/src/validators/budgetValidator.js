import { z } from 'zod';
import Decimal from 'decimal.js';

const positiveAmount = z
  .union([z.string(), z.number()])
  .transform((v) => String(v).trim())
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && new Decimal(v).gt(0), {
    message: 'Budget amount must be a positive number',
  });

export const createBudgetSchema = z
  .object({
    categoryId: z
      .string()
      .regex(/^[0-9a-fA-F]{24}$/)
      .nullable()
      .optional()
      .default(null),
    month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM'),
    amount: positiveAmount,
    warningThreshold: z.coerce.number().int().min(1).max(99).optional(),
    criticalThreshold: z.coerce.number().int().min(2).max(100).optional(),
  })
  .refine(
    (d) =>
      d.warningThreshold === undefined ||
      d.criticalThreshold === undefined ||
      d.warningThreshold < d.criticalThreshold,
    { message: 'Warning threshold must be lower than critical threshold' }
  );

export const updateBudgetSchema = z
  .object({
    amount: positiveAmount.optional(),
    warningThreshold: z.coerce.number().int().min(1).max(99).optional(),
    criticalThreshold: z.coerce.number().int().min(2).max(100).optional(),
  })
  .refine(
    (d) =>
      d.warningThreshold === undefined ||
      d.criticalThreshold === undefined ||
      d.warningThreshold < d.criticalThreshold,
    { message: 'Warning threshold must be lower than critical threshold' }
  );
