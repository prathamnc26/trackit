import Decimal from 'decimal.js';
import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';
import { Category } from '../models/Category.js';
import { UserPreferences } from '../models/UserPreferences.js';
import {
  getExchangeRates,
  resolveTransactionReportingAmount,
} from './currencyService.js';
import {
  computePercentage,
  decimalToString,
  divMoney,
  roundForCurrency,
  subMoney,
  toDecimal,
} from '../utils/money.js';
import {
  daysBetweenInclusive,
  getMonthDateRange,
  getMonthKey,
  resolveDateRange,
} from '../utils/dateUtils.js';
import { getCurrencyMeta } from '../config/currencies.js';

export async function getAnalyticsOverview(userId, query = {}) {
  const prefs = (await UserPreferences.findOne({ userId })) || { baseCurrency: 'USD' };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const { decimals } = getCurrencyMeta(baseCurrency);
  const { rates } = await getExchangeRates(baseCurrency);

  const { start, end } = resolveDateRange(query);

  // Previous equivalent period for comparison
  const periodMs = end.getTime() - start.getTime() + 1;
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - periodMs + 1);

  const currentMonthKey = getMonthKey();
  const { start: monthStart, end: monthEnd } = getMonthDateRange(currentMonthKey);

  const [periodTx, prevTx, monthTx, allTimeTx, budgets] = await Promise.all([
    Transaction.find({ userId, date: { $gte: start, $lte: end } })
      .populate('categoryId', 'name icon color type')
      .sort({ date: -1 }),
    Transaction.find({ userId, date: { $gte: prevStart, $lte: prevEnd } }),
    Transaction.find({ userId, date: { $gte: monthStart, $lte: monthEnd } }),
    Transaction.find({ userId }).select(
      'type originalAmount originalCurrency convertedAmount baseCurrencyAtEntry'
    ),
    Budget.find({ userId, month: currentMonthKey }).populate('categoryId', 'name icon color'),
  ]);

  let periodIncome = new Decimal(0);
  let periodExpense = new Decimal(0);
  const categorySpendMap = new Map();

  for (const tx of periodTx) {
    if (query.categoryId && tx.categoryId?._id?.toString() !== query.categoryId) {
      continue;
    }
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    if (tx.type === 'income') {
      periodIncome = periodIncome.plus(reportingAmount);
    } else {
      periodExpense = periodExpense.plus(reportingAmount);
      const catId = tx.categoryId?._id?.toString() || 'uncategorized';
      const existing = categorySpendMap.get(catId) || {
        categoryId: catId,
        name: tx.categoryId?.name || 'Other',
        icon: tx.categoryId?.icon || 'tag',
        color: tx.categoryId?.color || '#64748b',
        amount: new Decimal(0),
        count: 0,
      };
      existing.amount = existing.amount.plus(reportingAmount);
      existing.count += 1;
      categorySpendMap.set(catId, existing);
    }
  }

  let prevIncome = new Decimal(0);
  let prevExpense = new Decimal(0);
  for (const tx of prevTx) {
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    if (tx.type === 'income') prevIncome = prevIncome.plus(reportingAmount);
    else prevExpense = prevExpense.plus(reportingAmount);
  }

  let monthlySpending = new Decimal(0);
  let monthlyIncome = new Decimal(0);
  const monthlyCatMap = new Map();
  for (const tx of monthTx) {
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    if (tx.type === 'income') {
      monthlyIncome = monthlyIncome.plus(reportingAmount);
    } else {
      monthlySpending = monthlySpending.plus(reportingAmount);
      const catId = tx.categoryId?.toString() || 'uncategorized';
      monthlyCatMap.set(catId, (monthlyCatMap.get(catId) || new Decimal(0)).plus(reportingAmount));
    }
  }

  let allTimeIncome = new Decimal(0);
  let allTimeExpense = new Decimal(0);
  for (const tx of allTimeTx) {
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    if (tx.type === 'income') allTimeIncome = allTimeIncome.plus(reportingAmount);
    else allTimeExpense = allTimeExpense.plus(reportingAmount);
  }

  const availableBalance = roundForCurrency(subMoney(allTimeIncome, allTimeExpense), baseCurrency);
  const periodSavings = roundForCurrency(subMoney(periodIncome, periodExpense), baseCurrency);
  const savingsRate = periodIncome.gt(0)
    ? computePercentage(periodSavings, periodIncome)
    : 0;

  const days = daysBetweenInclusive(start, end);
  const avgDailyExpense = roundForCurrency(divMoney(periodExpense, days), baseCurrency);

  const spendingByCategory = Array.from(categorySpendMap.values())
    .sort((a, b) => b.amount.comparedTo(a.amount))
    .map((item) => ({
      categoryId: item.categoryId,
      name: item.name,
      icon: item.icon,
      color: item.color,
      amount: decimalToString(roundForCurrency(item.amount, baseCurrency), decimals),
      percentage: computePercentage(item.amount, periodExpense),
      count: item.count,
    }));

  // Budget utilization for current month
  const budgetSummaries = budgets.map((b) => {
    const budgetAmount = resolveBudgetAmountInBase(b, baseCurrency, rates);
    const spent = b.categoryId
      ? monthlyCatMap.get(b.categoryId._id.toString()) || new Decimal(0)
      : monthlySpending;
    const remaining = roundForCurrency(subMoney(budgetAmount, spent), baseCurrency);
    const utilization = computePercentage(spent, budgetAmount);
    const warn = b.warningThreshold ?? prefs.budgetWarningThreshold ?? 75;
    const crit = b.criticalThreshold ?? prefs.budgetCriticalThreshold ?? 90;

    let status = 'ok';
    if (utilization > 100) status = 'exceeded';
    else if (utilization >= crit) status = 'critical';
    else if (utilization >= warn) status = 'warning';

    return {
      id: b._id,
      month: b.month,
      categoryId: b.categoryId?._id || null,
      categoryName: b.categoryId?.name || 'Monthly Overall Budget',
      categoryColor: b.categoryId?.color || '#6366f1',
      limit: decimalToString(budgetAmount, decimals),
      spent: decimalToString(roundForCurrency(spent, baseCurrency), decimals),
      remaining: decimalToString(remaining, decimals),
      utilization,
      status,
      warningThreshold: warn,
      criticalThreshold: crit,
    };
  });

  const overallBudget = budgetSummaries.find((b) => b.categoryId === null) || null;
  const totalBudgetLimit = overallBudget
    ? toDecimal(overallBudget.limit)
    : budgetSummaries.reduce((acc, b) => acc.plus(toDecimal(b.limit)), new Decimal(0));
  const totalBudgetSpent = overallBudget
    ? toDecimal(overallBudget.spent)
    : monthlySpending;

  const expenseDeltaPct = prevExpense.gt(0)
    ? computePercentage(subMoney(periodExpense, prevExpense), prevExpense)
    : null;
  const incomeDeltaPct = prevIncome.gt(0)
    ? computePercentage(subMoney(periodIncome, prevIncome), prevIncome)
    : null;

  return {
    baseCurrency,
    range: { start: start.toISOString(), end: end.toISOString() },
    summary: {
      totalIncome: decimalToString(roundForCurrency(periodIncome, baseCurrency), decimals),
      totalExpenses: decimalToString(roundForCurrency(periodExpense, baseCurrency), decimals),
      availableBalance: decimalToString(availableBalance, decimals),
      savings: decimalToString(periodSavings, decimals),
      savingsRate,
      monthlySpending: decimalToString(roundForCurrency(monthlySpending, baseCurrency), decimals),
      monthlyIncome: decimalToString(roundForCurrency(monthlyIncome, baseCurrency), decimals),
      avgDailyExpense: decimalToString(avgDailyExpense, decimals),
      transactionCount: periodTx.length,
      expenseDeltaPct,
      incomeDeltaPct,
    },
    budgetUtilization: {
      totalLimit: decimalToString(roundForCurrency(totalBudgetLimit, baseCurrency), decimals),
      totalSpent: decimalToString(roundForCurrency(totalBudgetSpent, baseCurrency), decimals),
      overallPercentage: totalBudgetLimit.gt(0)
        ? computePercentage(totalBudgetSpent, totalBudgetLimit)
        : 0,
      items: budgetSummaries,
    },
    spendingByCategory,
    recentTransactions: periodTx.slice(0, 8).map((tx) => {
      const json = tx.toJSON();
      const { reportingAmount, isHistoricalSnapshot } = resolveTransactionReportingAmount(
        tx,
        baseCurrency,
        rates
      );
      return {
        ...json,
        reportingAmount: decimalToString(reportingAmount, decimals),
        reportingCurrency: baseCurrency,
        isHistoricalSnapshot,
      };
    }),
  };
}

function resolveBudgetAmountInBase(budget, baseCurrency, rates) {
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

export async function getCategoryAnalytics(userId, query = {}) {
  const prefs = (await UserPreferences.findOne({ userId })) || { baseCurrency: 'USD' };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const { decimals } = getCurrencyMeta(baseCurrency);
  const { rates } = await getExchangeRates(baseCurrency);
  const { start, end } = resolveDateRange(query);

  const filter = { userId, date: { $gte: start, $lte: end } };
  if (query.type) filter.type = query.type;
  if (query.categoryId) filter.categoryId = query.categoryId;

  const [transactions, categories] = await Promise.all([
    Transaction.find(filter).populate('categoryId', 'name icon color type'),
    Category.find({ userId, isArchived: false }),
  ]);

  const map = new Map();
  let grandTotal = new Decimal(0);

  for (const tx of transactions) {
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    grandTotal = grandTotal.plus(reportingAmount);
    const catId = tx.categoryId?._id?.toString() || 'other';
    const item = map.get(catId) || {
      categoryId: catId,
      name: tx.categoryId?.name || 'Other',
      icon: tx.categoryId?.icon || 'tag',
      color: tx.categoryId?.color || '#64748b',
      type: tx.type,
      amount: new Decimal(0),
      count: 0,
    };
    item.amount = item.amount.plus(reportingAmount);
    item.count += 1;
    map.set(catId, item);
  }

  const breakdown = Array.from(map.values())
    .sort((a, b) => b.amount.comparedTo(a.amount))
    .map((item) => ({
      ...item,
      amount: decimalToString(roundForCurrency(item.amount, baseCurrency), decimals),
      percentage: computePercentage(item.amount, grandTotal),
    }));

  return {
    baseCurrency,
    total: decimalToString(roundForCurrency(grandTotal, baseCurrency), decimals),
    breakdown,
    categoriesCount: categories.length,
  };
}

export async function getMonthlyTrends(userId, query = {}) {
  const prefs = (await UserPreferences.findOne({ userId })) || { baseCurrency: 'USD' };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const { decimals } = getCurrencyMeta(baseCurrency);
  const { rates } = await getExchangeRates(baseCurrency);

  const monthsCount = Math.min(24, Math.max(3, Number(query.months || 12)));
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (monthsCount - 1), 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));

  const filter = { userId, date: { $gte: start, $lte: end } };
  if (query.categoryId) filter.categoryId = query.categoryId;

  const transactions = await Transaction.find(filter);

  const buckets = new Map();
  for (let i = 0; i < monthsCount; i += 1) {
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
    const key = getMonthKey(d);
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    buckets.set(key, {
      month: key,
      label,
      income: new Decimal(0),
      expenses: new Decimal(0),
    });
  }

  for (const tx of transactions) {
    const key = getMonthKey(tx.date);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    if (tx.type === 'income') bucket.income = bucket.income.plus(reportingAmount);
    else bucket.expenses = bucket.expenses.plus(reportingAmount);
  }

  const series = Array.from(buckets.values()).map((b) => {
    const savings = subMoney(b.income, b.expenses);
    return {
      month: b.month,
      label: b.label,
      income: Number(decimalToString(roundForCurrency(b.income, baseCurrency), decimals)),
      expenses: Number(decimalToString(roundForCurrency(b.expenses, baseCurrency), decimals)),
      savings: Number(decimalToString(roundForCurrency(savings, baseCurrency), decimals)),
    };
  });

  return { baseCurrency, series };
}

export async function getYearlyTrends(userId) {
  const prefs = (await UserPreferences.findOne({ userId })) || { baseCurrency: 'USD' };
  const baseCurrency = prefs.baseCurrency || 'USD';
  const { decimals } = getCurrencyMeta(baseCurrency);
  const { rates } = await getExchangeRates(baseCurrency);

  const transactions = await Transaction.find({ userId });
  const yearMap = new Map();

  for (const tx of transactions) {
    const year = String(new Date(tx.date).getUTCFullYear());
    const bucket = yearMap.get(year) || {
      year,
      income: new Decimal(0),
      expenses: new Decimal(0),
      count: 0,
    };
    const { reportingAmount } = resolveTransactionReportingAmount(tx, baseCurrency, rates);
    if (tx.type === 'income') bucket.income = bucket.income.plus(reportingAmount);
    else bucket.expenses = bucket.expenses.plus(reportingAmount);
    bucket.count += 1;
    yearMap.set(year, bucket);
  }

  const series = Array.from(yearMap.values())
    .sort((a, b) => a.year.localeCompare(b.year))
    .map((b) => {
      const savings = subMoney(b.income, b.expenses);
      return {
        year: b.year,
        income: Number(decimalToString(roundForCurrency(b.income, baseCurrency), decimals)),
        expenses: Number(decimalToString(roundForCurrency(b.expenses, baseCurrency), decimals)),
        savings: Number(decimalToString(roundForCurrency(savings, baseCurrency), decimals)),
        count: b.count,
      };
    });

  return { baseCurrency, series };
}
