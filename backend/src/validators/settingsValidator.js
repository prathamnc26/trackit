import { z } from 'zod';
import { CURRENCY_CODES } from '../config/currencies.js';

export const updateSettingsSchema = z
  .object({
    baseCurrency: z.enum(CURRENCY_CODES).optional(),
    theme: z.enum(['light', 'dark', 'system']).optional(),
    dateFormat: z.enum(['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']).optional(),
    numberFormat: z.enum(['en-US', 'en-IN', 'de-DE']).optional(),
    language: z.enum(['en']).optional(),
    budgetWarningThreshold: z.coerce.number().int().min(1).max(99).optional(),
    budgetCriticalThreshold: z.coerce.number().int().min(2).max(100).optional(),
    notifications: z
      .object({
        budgetAlerts: z.boolean().optional(),
        weeklySummary: z.boolean().optional(),
        currencyUpdates: z.boolean().optional(),
      })
      .optional(),
  })
  .refine(
    (d) =>
      d.budgetWarningThreshold === undefined ||
      d.budgetCriticalThreshold === undefined ||
      d.budgetWarningThreshold < d.budgetCriticalThreshold,
    { message: 'Warning threshold must be lower than critical threshold' }
  );
