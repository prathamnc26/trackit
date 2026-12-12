import { Category } from '../models/Category.js';
import { UserPreferences } from '../models/UserPreferences.js';

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Food & Dining', icon: 'utensils', color: '#f97316' },
  { name: 'Transportation', icon: 'car', color: '#3b82f6' },
  { name: 'Shopping', icon: 'shopping-bag', color: '#ec4899' },
  { name: 'Entertainment', icon: 'film', color: '#8b5cf6' },
  { name: 'Bills & Utilities', icon: 'zap', color: '#eab308' },
  { name: 'Healthcare', icon: 'heart-pulse', color: '#ef4444' },
  { name: 'Education', icon: 'graduation-cap', color: '#06b6d4' },
  { name: 'Travel', icon: 'plane', color: '#14b8a6' },
  { name: 'Rent & Housing', icon: 'home', color: '#6366f1' },
  { name: 'Personal Care', icon: 'sparkles', color: '#d946ef' },
  { name: 'Other', icon: 'circle-ellipsis', color: '#64748b' },
];

export const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', icon: 'briefcase', color: '#10b981' },
  { name: 'Freelancing', icon: 'laptop', color: '#059669' },
  { name: 'Business', icon: 'building-2', color: '#0d9488' },
  { name: 'Investments', icon: 'trending-up', color: '#22c55e' },
  { name: 'Gifts', icon: 'gift', color: '#84cc16' },
  { name: 'Other', icon: 'plus-circle', color: '#64748b' },
];

export async function seedUserDefaults(userId, baseCurrency = 'USD') {
  const existingPrefs = await UserPreferences.findOne({ userId });
  if (!existingPrefs) {
    await UserPreferences.create({
      userId,
      baseCurrency,
    });
  }

  const existingCategoriesCount = await Category.countDocuments({ userId });
  if (existingCategoriesCount === 0) {
    const docs = [
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        userId,
        ...c,
        type: 'expense',
        isDefault: true,
      })),
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({
        userId,
        ...c,
        type: 'income',
        isDefault: true,
      })),
    ];
    await Category.insertMany(docs);
  }
}
