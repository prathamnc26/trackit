import Decimal from 'decimal.js';
import { getCurrencyMeta } from '../config/currencies.js';

Decimal.set({
  precision: 28,
  rounding: Decimal.ROUND_HALF_UP,
});

export function toDecimal(value) {
  if (value === null || value === undefined || value === '') {
    return new Decimal(0);
  }
  if (value instanceof Decimal) {
    return value;
  }
  if (typeof value === 'object' && typeof value.toString === 'function') {
    return new Decimal(value.toString());
  }
  return new Decimal(value);
}

export function roundForCurrency(value, currencyCode) {
  const { decimals } = getCurrencyMeta(currencyCode);
  return toDecimal(value).toDecimalPlaces(decimals, Decimal.ROUND_HALF_UP);
}

export function formatFixedCurrency(value, currencyCode) {
  const { decimals } = getCurrencyMeta(currencyCode);
  return roundForCurrency(value, currencyCode).toFixed(decimals);
}

export function addMoney(a, b) {
  return toDecimal(a).plus(toDecimal(b));
}

export function subMoney(a, b) {
  return toDecimal(a).minus(toDecimal(b));
}

export function mulMoney(a, b) {
  return toDecimal(a).times(toDecimal(b));
}

export function divMoney(a, b) {
  const divisor = toDecimal(b);
  if (divisor.isZero()) {
    return new Decimal(0);
  }
  return toDecimal(a).dividedBy(divisor);
}

export function sumMoney(values, currencyCode) {
  let total = new Decimal(0);
  for (const val of values) {
    total = total.plus(toDecimal(val));
  }
  return currencyCode ? roundForCurrency(total, currencyCode) : total;
}

export function convertAmount(amount, exchangeRate, targetCurrency) {
  const converted = mulMoney(amount, exchangeRate);
  return roundForCurrency(converted, targetCurrency);
}

export function computePercentage(part, total) {
  const t = toDecimal(total);
  if (t.lte(0)) return 0;
  return Number(toDecimal(part).dividedBy(t).times(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toString());
}

export function decimalToString(val, fixedDecimals = null) {
  const d = toDecimal(val);
  return fixedDecimals !== null ? d.toFixed(fixedDecimals) : d.toString();
}
