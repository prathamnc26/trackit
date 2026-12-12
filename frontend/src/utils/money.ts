import Decimal from 'decimal.js';
import type { CurrencyCode, CurrencyMeta } from '../types';

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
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

export const CURRENCY_LIST = Object.values(CURRENCIES);

export function formatMoney(
  amount: string | number | Decimal,
  currencyCode: CurrencyCode = 'USD',
  numberLocale = 'en-US'
): string {
  const meta = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const dec = new Decimal(amount || 0).toDecimalPlaces(meta.decimals, Decimal.ROUND_HALF_UP);
  const isNegative = dec.isNegative();
  const absDec = dec.abs();
  const fixed = absDec.toFixed(meta.decimals);
  const [intPart, fracPart] = fixed.split('.');

  const formattedInt = new Intl.NumberFormat(numberLocale, {
    useGrouping: true,
    maximumFractionDigits: 0,
  }).format(Number(intPart));

  const decimalSeparator = numberLocale === 'de-DE' ? ',' : '.';
  const joined = fracPart !== undefined ? `${formattedInt}${decimalSeparator}${fracPart}` : formattedInt;

  return `${isNegative ? '-' : ''}${meta.symbol}${joined}`;
}

export function formatSignedMoney(
  amount: string | number,
  type: 'income' | 'expense',
  currencyCode: CurrencyCode,
  numberLocale = 'en-US'
): string {
  const base = formatMoney(amount, currencyCode, numberLocale);
  return type === 'income' ? `+${base}` : `-${base}`;
}

export function convertPreview(
  amount: string,
  rate: string,
  targetCurrency: CurrencyCode
): string {
  try {
    if (!amount || !rate) return '0';
    const d = new Decimal(amount).times(new Decimal(rate));
    const meta = CURRENCIES[targetCurrency] || CURRENCIES.USD;
    return d.toDecimalPlaces(meta.decimals, Decimal.ROUND_HALF_UP).toFixed(meta.decimals);
  } catch {
    return '0';
  }
}
