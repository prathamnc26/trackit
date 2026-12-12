import { UserPreferences } from '../models/UserPreferences.js';
import { seedUserDefaults } from '../services/seedService.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getSettings = asyncHandler(async (req, res) => {
  await seedUserDefaults(req.user._id);
  const prefs = await UserPreferences.findOne({ userId: req.user._id });
  res.json({
    success: true,
    data: prefs.toJSON(),
  });
});

export const updateSettings = asyncHandler(async (req, res) => {
  await seedUserDefaults(req.user._id);
  const prefs = await UserPreferences.findOne({ userId: req.user._id });

  const nextWarn = req.body.budgetWarningThreshold ?? prefs.budgetWarningThreshold;
  const nextCrit = req.body.budgetCriticalThreshold ?? prefs.budgetCriticalThreshold;
  if (nextWarn >= nextCrit) {
    throw new AppError(
      'Warning threshold must be lower than critical threshold',
      400,
      'INVALID_THRESHOLDS'
    );
  }

  const currencyChanged =
    req.body.baseCurrency !== undefined && req.body.baseCurrency !== prefs.baseCurrency;

  if (req.body.baseCurrency !== undefined) prefs.baseCurrency = req.body.baseCurrency;
  if (req.body.theme !== undefined) prefs.theme = req.body.theme;
  if (req.body.dateFormat !== undefined) prefs.dateFormat = req.body.dateFormat;
  if (req.body.numberFormat !== undefined) prefs.numberFormat = req.body.numberFormat;
  if (req.body.language !== undefined) prefs.language = req.body.language;
  prefs.budgetWarningThreshold = nextWarn;
  prefs.budgetCriticalThreshold = nextCrit;

  if (req.body.notifications) {
    prefs.notifications = {
      ...prefs.notifications.toObject?.() ?? prefs.notifications,
      ...req.body.notifications,
    };
  }

  await prefs.save();

  res.json({
    success: true,
    data: prefs.toJSON(),
    currencyChanged,
    note: currencyChanged
      ? 'Base currency updated. Original transaction records and historical conversion snapshots remain preserved; analytics and totals now report in your new base currency.'
      : undefined,
  });
});
