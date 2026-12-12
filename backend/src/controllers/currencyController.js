import { CURRENCY_CODES, SUPPORTED_CURRENCIES } from '../config/currencies.js';
import { getExchangeRates } from '../services/currencyService.js';
import { UserPreferences } from '../models/UserPreferences.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listCurrencies = asyncHandler(async (_req, res) => {
  res.json({
    success: true,
    data: CURRENCY_CODES.map((code) => SUPPORTED_CURRENCIES[code]),
  });
});

export const getRates = asyncHandler(async (req, res) => {
  let base = req.query.base?.toUpperCase();
  if (!base || !SUPPORTED_CURRENCIES[base]) {
    if (req.user) {
      const prefs = await UserPreferences.findOne({ userId: req.user._id });
      base = prefs?.baseCurrency || 'USD';
    } else {
      base = 'USD';
    }
  }

  const forceRefresh = req.query.refresh === 'true';
  const rateBundle = await getExchangeRates(base, { forceRefresh });

  res.json({
    success: true,
    data: rateBundle,
  });
});
