import Decimal from 'decimal.js';
import {
  BASELINE_USD_RATES,
  CURRENCY_CODES,
  SUPPORTED_CURRENCIES,
} from '../config/currencies.js';
import { env } from '../config/env.js';
import { ExchangeRateCache } from '../models/ExchangeRateCache.js';
import { convertAmount, toDecimal } from '../utils/money.js';

const memoryCache = new Map();

function computeCrossRatesFromUsd(baseCurrency, usdRates) {
  const basePerUsd = toDecimal(usdRates[baseCurrency] || BASELINE_USD_RATES[baseCurrency] || '1');
  const result = {};
  for (const code of CURRENCY_CODES) {
    const codePerUsd = toDecimal(usdRates[code] || BASELINE_USD_RATES[code] || '1');
    result[code] = code === baseCurrency
      ? '1'
      : codePerUsd.dividedBy(basePerUsd).toDecimalPlaces(8, Decimal.ROUND_HALF_UP).toString();
  }
  return result;
}

async function fetchLiveRates(baseCurrency) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`${env.exchangeRateApiUrl}/${baseCurrency}`, {
      signal: controller.signal,
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.result === 'success' && data.rates) {
        const filtered = {};
        for (const code of CURRENCY_CODES) {
          if (data.rates[code]) {
            filtered[code] = String(data.rates[code]);
          }
        }
        if (Object.keys(filtered).length === CURRENCY_CODES.length) {
          return {
            rates: filtered,
            source: 'open.er-api.com',
            fetchedAt: new Date(),
          };
        }
      }
    }
  } catch {
    // Fall through to secondary provider
  } finally {
    clearTimeout(timeout);
  }

  // Secondary provider: frankfurter.app (ECB rates; supplement any missing currency like AED from USD peg)
  const controller2 = new AbortController();
  const timeout2 = setTimeout(() => controller2.abort(), 5000);
  try {
    const res2 = await fetch(`https://api.frankfurter.app/latest?from=${baseCurrency}`, {
      signal: controller2.signal,
    });
    if (res2.ok) {
      const data2 = await res2.json();
      if (data2 && data2.rates) {
        const merged = { [baseCurrency]: '1' };
        for (const code of CURRENCY_CODES) {
          if (data2.rates[code]) {
            merged[code] = String(data2.rates[code]);
          }
        }
        if (!merged.AED && merged.USD) {
          merged.AED = toDecimal(merged.USD).times(BASELINE_USD_RATES.AED).toDecimalPlaces(8).toString();
        }
        if (Object.keys(merged).length === CURRENCY_CODES.length) {
          return {
            rates: merged,
            source: 'frankfurter.app',
            fetchedAt: new Date(),
          };
        }
      }
    }
  } catch {
    // Fall through to cache / baseline
  } finally {
    clearTimeout(timeout2);
  }

  return null;
}

export async function getExchangeRates(baseCurrency = 'USD', { forceRefresh = false } = {}) {
  if (!SUPPORTED_CURRENCIES[baseCurrency]) {
    baseCurrency = 'USD';
  }

  const now = new Date();
  const memEntry = memoryCache.get(baseCurrency);
  if (!forceRefresh && memEntry && memEntry.expiresAt > now) {
    return { ...memEntry, cached: true };
  }

  if (!forceRefresh) {
    const dbEntry = await ExchangeRateCache.findOne({ baseCurrency });
    if (dbEntry && dbEntry.expiresAt > now) {
      const ratesObj = Object.fromEntries(dbEntry.rates.entries());
      const result = {
        baseCurrency,
        rates: ratesObj,
        source: dbEntry.source,
        fetchedAt: dbEntry.fetchedAt,
        expiresAt: dbEntry.expiresAt,
        isFallback: false,
        cached: true,
      };
      memoryCache.set(baseCurrency, result);
      return result;
    }
  }

  if (!env.isTest) {
    const live = await fetchLiveRates(baseCurrency);
    if (live) {
      const expiresAt = new Date(
        now.getTime() + env.exchangeRateCacheTtlHours * 60 * 60 * 1000
      );
      await ExchangeRateCache.findOneAndUpdate(
        { baseCurrency },
        {
          baseCurrency,
          rates: live.rates,
          source: live.source,
          fetchedAt: live.fetchedAt,
          expiresAt,
        },
        { upsert: true, new: true }
      );

      const result = {
        baseCurrency,
        rates: live.rates,
        source: live.source,
        fetchedAt: live.fetchedAt,
        expiresAt,
        isFallback: false,
        cached: false,
      };
      memoryCache.set(baseCurrency, result);
      return result;
    }
  }

  // Fallback 1: stale DB cache if available
  const staleDb = await ExchangeRateCache.findOne({ baseCurrency });
  if (staleDb) {
    const ratesObj = Object.fromEntries(staleDb.rates.entries());
    return {
      baseCurrency,
      rates: ratesObj,
      source: `${staleDb.source} (cached)`,
      fetchedAt: staleDb.fetchedAt,
      expiresAt: staleDb.expiresAt,
      isFallback: true,
      cached: true,
    };
  }

  // Fallback 2: deterministic baseline cross-rates
  return {
    baseCurrency,
    rates: computeCrossRatesFromUsd(baseCurrency, BASELINE_USD_RATES),
    source: 'fallback-baseline',
    fetchedAt: now,
    expiresAt: new Date(now.getTime() + 60 * 60 * 1000),
    isFallback: true,
    cached: false,
  };
}

export async function getPairRate(fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) {
    return {
      rate: '1',
      rateDate: new Date(),
      rateSource: 'identity',
      isFallback: false,
    };
  }

  const rateBundle = await getExchangeRates(fromCurrency);
  const rate = rateBundle.rates[toCurrency];
  if (!rate) {
    const fallbackRates = computeCrossRatesFromUsd(fromCurrency, BASELINE_USD_RATES);
    return {
      rate: fallbackRates[toCurrency] || '1',
      rateDate: new Date(),
      rateSource: 'fallback-baseline',
      isFallback: true,
    };
  }

  return {
    rate: String(rate),
    rateDate: rateBundle.fetchedAt,
    rateSource: rateBundle.source,
    isFallback: rateBundle.isFallback,
  };
}

/**
 * Resolves the reporting amount in the user's current base currency without ever
 * mutating the stored historical transaction snapshot.
 */
export function resolveTransactionReportingAmount(tx, currentBaseCurrency, ratesFromBase) {
  const baseAtEntry = tx.baseCurrencyAtEntry;
  const historicalConverted = toDecimal(tx.convertedAmount);

  if (baseAtEntry === currentBaseCurrency) {
    return {
      reportingAmount: historicalConverted,
      reportingCurrency: currentBaseCurrency,
      isHistoricalSnapshot: true,
    };
  }

  const originalCurrency = tx.originalCurrency;
  const originalAmount = toDecimal(tx.originalAmount);

  if (originalCurrency === currentBaseCurrency) {
    return {
      reportingAmount: convertAmount(originalAmount, '1', currentBaseCurrency),
      reportingCurrency: currentBaseCurrency,
      isHistoricalSnapshot: false,
    };
  }

  // ratesFromBase maps currentBaseCurrency -> target; so target -> currentBaseCurrency is 1 / rate
  const baseToOrig = ratesFromBase?.[originalCurrency];
  if (baseToOrig) {
    const crossRate = new Decimal(1).dividedBy(toDecimal(baseToOrig));
    return {
      reportingAmount: convertAmount(originalAmount, crossRate, currentBaseCurrency),
      reportingCurrency: currentBaseCurrency,
      isHistoricalSnapshot: false,
    };
  }

  return {
    reportingAmount: historicalConverted,
    reportingCurrency: baseAtEntry,
    isHistoricalSnapshot: true,
  };
}
