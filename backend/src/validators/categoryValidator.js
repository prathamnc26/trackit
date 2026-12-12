import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(50),
  type: z.enum(['income', 'expense']),
  icon: z.string().trim().min(1).max(40).default('tag'),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code')
    .default('#6366f1'),
});

export const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(50).optional(),
  icon: z.string().trim().min(1).max(40).optional(),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a 6-digit hex code')
    .optional(),
  isArchived: z.boolean().optional(),
});

export const deleteCategoryQuerySchema = z.object({
  reassignTo: z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, 'Invalid reassignment category ID')
    .optional(),
  archive: z.enum(['true', 'false']).optional(),
});
