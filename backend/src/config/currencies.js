export const SUPPORTED_CURRENCIES = {
  INR: { code: 'INR', name: 'Indian Rupee', symbol: '₹', decimals: 2, defaultLocale: 'en-IN' },
  USD: { code: 'USD', name: 'US Dollar', symbol: '$', decimals: 2, defaultLocale: 'en-US' },
  EUR: { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, defaultLocale: 'de-DE' },
  GBP: { code: 'GBP', name: 'British Pound', symbol: '£', decimals: 2, defaultLocale: 'en-GB' },
  AED: { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', decimals: 2, defaultLocale: 'en-AE' },
  JPY: { code: 'JPY', name: 'Japanese Yen', symbol: '¥', decimals: 0, defaultLocale: 'ja-JP' },
  SGD: { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', decimals: 2, defaultLocale: 'en-SG' },
  AUD: { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', decimals: 2, defaultLocale: 'en-AU' },
  CAD: { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', decimals: 2, defaultLocale: 'en-CA' },
};

export const CURRENCY_CODES = Object.keys(SUPPORTED_CURRENCIES);

// Baseline static fallback rates relative to 1 USD (used only if live API and DB cache are both unreachable)
export const BASELINE_USD_RATES = {
  USD: '1',
  INR: '84.50',
  EUR: '0.92',
  GBP: '0.79',
  AED: '3.6725',
  JPY: '153.20',
  SGD: '1.34',
  AUD: '1.54',
  CAD: '1.40',
};

export function getCurrencyMeta(code) {
  return SUPPORTED_CURRENCIES[code] || SUPPORTED_CURRENCIES.USD;
}
