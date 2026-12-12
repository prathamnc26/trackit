import Decimal from 'decimal.js';
import { Budget } from '../models/Budget.js';
import { Category } from '../models/Category.js';
import { Transaction } from '../models/Transaction.js';
import { UserPreferences } from '../models/UserPreferences.js';
import {
  getExchangeRates,
  resolveTransactionReportingAmount,
} from '../services/currencyService.js';
import { getCurrencyMeta } from '../config/currencies.js';
import {
  computePercentage,
  decimalToString,
  roundForCurrency,
  subMoney,
  toDecimal,
} from '../utils/money.js';
import { getMonthDateRange, getMonthKey } from '../utils/dateUtils.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function convertBudgetLimit(budget, baseCurrency, rates) {
  const amt = toDecimal(budget.amount);
  if (budget.currency === baseCurrency) {
    return roundForCurrency(amt, baseCurrency);
  }
  const rate = rates?.[budget.currency];
  if (rate) {
    const cross = new Decimal(1).dividedBy(toDecimal(rate));
    return roundForCurrency(amt.times(cross), baseCurrency);
  }
  return roundForCurrency(amt, baseCurrency);
}

export const listBudgets = asyncHandler(async (req, res) => {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.month || '')
    ? req.query.month
    : getMonthKey();

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
    budgetWarningThreshold: 75,
    budgetCriticalThreshold: 90,
  };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const { decimals } = getCurrencyMeta(baseCurrency);
  const { start, end } = getMonthDateRange(month);

  const [budgets, monthExpenses, rateBundle] = await Promise.all([
    Budget.find({ userId: req.user._id, month })
      .populate('categoryId', 'name icon color type')
      .sort({ categoryId: 1 }),
    Transaction.find({
      userId: req.user._id,
      type: 'expense',
      date: { $gte: start, $lte: end },
    }),
    getExchangeRates(baseCurrency),
  ]);

  let totalSpent = new Decimal(0);
  const catSpendMap = new Map();

  for (const tx of monthExpenses) {
    const { reportingAmount } = resolveTransactionReportingAmount(
      tx,
      baseCurrency,
      rateBundle.rates
    );
    totalSpent = totalSpent.plus(reportingAmount);
    const cid = tx.categoryId.toString();
    catSpendMap.set(cid, (catSpendMap.get(cid) || new Decimal(0)).plus(reportingAmount));
  }

  const enriched = budgets.map((b) => {
    const limit = convertBudgetLimit(b, baseCurrency, rateBundle.rates);
    const spent = b.categoryId
      ? catSpendMap.get(b.categoryId._id.toString()) || new Decimal(0)
      : totalSpent;
    const roundedSpent = roundForCurrency(spent, baseCurrency);
    const remaining = roundForCurrency(subMoney(limit, roundedSpent), baseCurrency);
    const utilization = computePercentage(roundedSpent, limit);

    const warn = b.warningThreshold ?? prefs.budgetWarningThreshold ?? 75;
    const crit = b.criticalThreshold ?? prefs.budgetCriticalThreshold ?? 90;

    let status = 'ok';
    if (utilization > 100) status = 'exceeded';
    else if (utilization >= crit) status = 'critical';
    else if (utilization >= warn) status = 'warning';

    return {
      ...b.toJSON(),
      baseCurrency,
      limitInBase: decimalToString(limit, decimals),
      spent: decimalToString(roundedSpent, decimals),
      remaining: decimalToString(remaining, decimals),
      utilization,
      status,
    };
  });

  const alerts = enriched
    .filter((b) => b.status !== 'ok')
    .map((b) => ({
      budgetId: b._id,
      name: b.categoryId?.name || 'Monthly Overall Budget',
      status: b.status,
      utilization: b.utilization,
      spent: b.spent,
      limit: b.limitInBase,
    }));

  res.json({
    success: true,
    data: {
      month,
      baseCurrency,
      totalMonthlyExpense: decimalToString(roundForCurrency(totalSpent, baseCurrency), decimals),
      budgets: enriched,
      alerts,
    },
  });
});

export const createBudget = asyncHandler(async (req, res) => {
  const { categoryId, month, amount, warningThreshold, criticalThreshold } = req.body;

  if (categoryId) {
    const cat = await Category.findOne({
      _id: categoryId,
      userId: req.user._id,
      isArchived: false,
    });
    if (!cat) {
      throw new AppError('Category not found', 404, 'CATEGORY_NOT_FOUND');
    }
    if (cat.type !== 'expense') {
      throw new AppError('Budgets can only be set for expense categories', 400, 'INVALID_CATEGORY');
    }
  }

  const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
    baseCurrency: 'USD',
    budgetWarningThreshold: 75,
    budgetCriticalThreshold: 90,
  };
  const baseCurrency = prefs.baseCurrency || 'USD';

  const existing = await Budget.findOne({
    userId: req.user._id,
    month,
    categoryId: categoryId || null,
  });
  if (existing) {
    throw new AppError(
      'A budget for this scope and month already exists',
      409,
      'BUDGET_EXISTS'
    );
  }

  const roundedAmount = roundForCurrency(amount, baseCurrency);

  const budget = await Budget.create({
    userId: req.user._id,
    categoryId: categoryId || null,
    month,
    amount: decimalToString(roundedAmount),
    currency: baseCurrency,
    warningThreshold: warningThreshold ?? prefs.budgetWarningThreshold ?? 75,
    criticalThreshold: criticalThreshold ?? prefs.budgetCriticalThreshold ?? 90,
  });

  await budget.populate('categoryId', 'name icon color type');

  res.status(201).json({
    success: true,
    data: budget.toJSON(),
  });
});

export const updateBudget = asyncHandler(async (req, res) => {
  const budget = await Budget.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!budget) {
    throw new AppError('Budget not found', 404, 'BUDGET_NOT_FOUND');
  }

  const nextWarn = req.body.warningThreshold ?? budget.warningThreshold;
  const nextCrit = req.body.criticalThreshold ?? budget.criticalThreshold;
  if (nextWarn >= nextCrit) {
    throw new AppError(
      'Warning threshold must be lower than critical threshold',
      400,
      'INVALID_THRESHOLDS'
    );
  }

  if (req.body.amount !== undefined) {
    const prefs = (await UserPreferences.findOne({ userId: req.user._id })) || {
      baseCurrency: 'USD',
    };
    const baseCurrency = prefs.baseCurrency || 'USD';
    budget.amount = decimalToString(roundForCurrency(req.body.amount, baseCurrency));
    budget.currency = baseCurrency;
  }

  budget.warningThreshold = nextWarn;
  budget.criticalThreshold = nextCrit;
  await budget.save();
  await budget.populate('categoryId', 'name icon color type');

  res.json({
    success: true,
    data: budget.toJSON(),
  });
});

export const deleteBudget = asyncHandler(async (req, res) => {
  const deleted = await Budget.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!deleted) {
    throw new AppError('Budget not found', 404, 'BUDGET_NOT_FOUND');
  }

  res.json({
    success: true,
    message: 'Budget deleted successfully',
  });
});
