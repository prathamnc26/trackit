import Decimal from 'decimal.js';
import { Transaction } from '../models/Transaction.js';
import { Category } from '../models/Category.js';
import { UserPreferences } from '../models/UserPreferences.js';
import {
  getExchangeRates,
  getPairRate,
  resolveTransactionReportingAmount,
} from '../services/currencyService.js';
import { getCurrencyMeta } from '../config/currencies.js';
import { convertAmount, decimalToString, roundForCurrency } from '../utils/money.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatTransactionResponse(tx, baseCurrency, rates) {
  const { decimals } = getCurrencyMeta(baseCurrency);
  const json = tx.toJSON();
  const { reportingAmount, reportingCurrency, isHistoricalSnapshot } =
    resolveTransactionReportingAmount(tx, baseCurrency, rates);

  return {
    ...json,
    reportingAmount: decimalToString(reportingAmount, decimals),
    reportingCurrency,
    isHistoricalSnapshot,
  };
}

export const listTransactions = asyncHandler(async (req, res) => {
  const {
    page,
    limit,
    search,
    type,
    categoryId,
    paymentMethod,
    currency,
    startDate,
    endDate,
    sortBy,
    sortOrder,
  } = req.query;

  const filter = { userId: req.user._id };
  if (type) filter.type = type;
  if (categoryId) filter.categoryId = categoryId;
  if (paymentMethod) filter.paymentMethod = paymentMethod;
  if (currency) filter.originalCurrency = currency;

  if (startDate || endDate) {
    filter.date = {};
    if (startDate) filter.date.$gte = new Date(`${startDate.slice(0, 10)}T00:00:00.000Z`);
    if (endDate) filter.date.$lte = new Date(`${endDate.slice(0, 10)}T23:59:59.999Z`);
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ title: safeRegex }, { notes: safeRegex }, { tags: safeRegex }];
  }

  const sortField = sortBy === 'amount' ? 'convertedAmount' : sortBy;
  const sortDirection = sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortField]: sortDirection, _id: -1 };

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
  };
  const baseCurrency = prefs.baseCurrency || 'USD';

  const [total, items, rateBundle] = await Promise.all([
    Transaction.countDocuments(filter),
    Transaction.find(filter)
      .populate('categoryId', 'name icon color type')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    getExchangeRates(baseCurrency),
  ]);

  res.json({
    success: true,
    data: {
      items: items.map((tx) => formatTransactionResponse(tx, baseCurrency, rateBundle.rates)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      baseCurrency,
    },
  });
});

export const getTransaction = asyncHandler(async (req, res) => {
  const tx = await Transaction.findOne({
    _id: req.params.id,
    userId: req.user._id,
  }).populate('categoryId', 'name icon color type');

  if (!tx) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
  };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const rateBundle = await getExchangeRates(baseCurrency);

  res.json({
    success: true,
    data: formatTransactionResponse(tx, baseCurrency, rateBundle.rates),
  });
});

export const createTransaction = asyncHandler(async (req, res) => {
  const {
    title,
    amount,
    type,
    categoryId,
    currency,
    date,
    paymentMethod,
    notes,
    tags,
    manualExchangeRate,
  } = req.body;

  const category = await Category.findOne({
    _id: categoryId,
    userId: req.user._id,
    isArchived: false,
  });

  if (!category) {
    throw new AppError('Selected category was not found', 404, 'CATEGORY_NOT_FOUND');
  }
  if (category.type !== type) {
    throw new AppError(
      `Category "${category.name}" is for ${category.type} transactions`,
      400,
      'CATEGORY_TYPE_MISMATCH'
    );
  }

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
  };
  const baseCurrency = prefs.baseCurrency || 'USD';

  const roundedOriginal = roundForCurrency(amount, currency);
  if (roundedOriginal.lte(0)) {
    throw new AppError('Transaction amount must be positive', 400, 'INVALID_AMOUNT');
  }

  let exchangeRateStr = '1';
  let rateDate = new Date();
  let rateSource = 'identity';

  if (manualExchangeRate && currency !== baseCurrency) {
    exchangeRateStr = new Decimal(manualExchangeRate).toDecimalPlaces(8).toString();
    rateSource = 'manual';
  } else {
    const pair = await getPairRate(currency, baseCurrency);
    exchangeRateStr = pair.rate;
    rateDate = pair.rateDate;
    rateSource = pair.rateSource;
  }

  const converted = convertAmount(roundedOriginal, exchangeRateStr, baseCurrency);

  const tx = await Transaction.create({
    userId: req.user._id,
    title,
    type,
    categoryId: category._id,
    originalAmount: decimalToString(roundedOriginal),
    originalCurrency: currency,
    baseCurrencyAtEntry: baseCurrency,
    exchangeRate: exchangeRateStr,
    convertedAmount: decimalToString(converted),
    rateDate,
    rateSource,
    date: new Date(date),
    paymentMethod,
    notes,
    tags: Array.from(new Set(tags.map((t) => t.trim()).filter(Boolean))),
  });

  await tx.populate('categoryId', 'name icon color type');
  const rateBundle = await getExchangeRates(baseCurrency);

  res.status(201).json({
    success: true,
    data: formatTransactionResponse(tx, baseCurrency, rateBundle.rates),
  });
});

export const updateTransaction = asyncHandler(async (req, res) => {
  const tx = await Transaction.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!tx) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  const nextType = req.body.type ?? tx.type;
  const nextCategoryId = req.body.categoryId ?? tx.categoryId.toString();

  const category = await Category.findOne({
    _id: nextCategoryId,
    userId: req.user._id,
  });
  if (!category) {
    throw new AppError('Selected category was not found', 404, 'CATEGORY_NOT_FOUND');
  }
  if (category.type !== nextType) {
    throw new AppError(
      `Category "${category.name}" is for ${category.type} transactions`,
      400,
      'CATEGORY_TYPE_MISMATCH'
    );
  }

  if (req.body.title !== undefined) tx.title = req.body.title;
  tx.type = nextType;
  tx.categoryId = category._id;
  if (req.body.date !== undefined) tx.date = new Date(req.body.date);
  if (req.body.paymentMethod !== undefined) tx.paymentMethod = req.body.paymentMethod;
  if (req.body.notes !== undefined) tx.notes = req.body.notes;
  if (req.body.tags !== undefined) {
    tx.tags = Array.from(new Set(req.body.tags.map((t) => t.trim()).filter(Boolean)));
  }

  const amountChanged = req.body.amount !== undefined;
  const currencyChanged =
    req.body.currency !== undefined && req.body.currency !== tx.originalCurrency;
  const manualRateProvided = req.body.manualExchangeRate !== undefined;

  if (amountChanged || currencyChanged || manualRateProvided) {
    const targetCurrency = req.body.currency ?? tx.originalCurrency;
    const rawAmount = req.body.amount ?? tx.originalAmount.toString();
    const roundedOriginal = roundForCurrency(rawAmount, targetCurrency);
    if (roundedOriginal.lte(0)) {
      throw new AppError('Transaction amount must be positive', 400, 'INVALID_AMOUNT');
    }

    tx.originalAmount = decimalToString(roundedOriginal);
    tx.originalCurrency = targetCurrency;

    let exchangeRateStr = tx.exchangeRate.toString();
    if (manualRateProvided && targetCurrency !== tx.baseCurrencyAtEntry) {
      exchangeRateStr = new Decimal(req.body.manualExchangeRate).toDecimalPlaces(8).toString();
      tx.exchangeRate = exchangeRateStr;
      tx.rateDate = new Date();
      tx.rateSource = 'manual';
    } else if (currencyChanged) {
      const pair = await getPairRate(targetCurrency, tx.baseCurrencyAtEntry);
      exchangeRateStr = pair.rate;
      tx.exchangeRate = exchangeRateStr;
      tx.rateDate = pair.rateDate;
      tx.rateSource = pair.rateSource;
    }

    const converted = convertAmount(roundedOriginal, exchangeRateStr, tx.baseCurrencyAtEntry);
    tx.convertedAmount = decimalToString(converted);
  }

  await tx.save();
  await tx.populate('categoryId', 'name icon color type');

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
  };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const rateBundle = await getExchangeRates(baseCurrency);

  res.json({
    success: true,
    data: formatTransactionResponse(tx, baseCurrency, rateBundle.rates),
  });
});

export const deleteTransaction = asyncHandler(async (req, res) => {
  const deleted = await Transaction.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!deleted) {
    throw new AppError('Transaction not found', 404, 'TRANSACTION_NOT_FOUND');
  }

  res.json({
    success: true,
    message: 'Transaction deleted',
  });
});
