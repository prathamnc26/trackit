import { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  PiggyBank,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { analyticsService } from '../services/analyticsService';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { EmptyState, Skeleton } from '../components/ui/EmptyState';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { formatMoney, formatSignedMoney } from '../utils/money';
import { formatDate } from '../utils/formatters';
import type { AnalyticsOverview, Category, MonthlyTrendPoint } from '../types';

type PeriodOption = 'weekly' | 'monthly' | 'yearly' | 'custom';

export function DashboardPage() {
  const { preferences } = useAuth();
  const { refreshTick, openQuickAdd } = useOutletContext<{
    refreshTick: number;
    openQuickAdd: () => void;
  }>();

  const [period, setPeriod] = useState<PeriodOption>('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [trends, setTrends] = useState<MonthlyTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const numberLocale = preferences?.numberFormat || 'en-US';
  const dateFormat = preferences?.dateFormat || 'YYYY-MM-DD';

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params =
        period === 'custom'
          ? { startDate: startDate || undefined, endDate: endDate || undefined }
          : { period };

      const [ov, mo] = await Promise.all([
        analyticsService.getOverview(params),
        analyticsService.getMonthly({ months: 6 }),
      ]);
      setOverview(ov);
      setTrends(mo.series);
    } catch {
      setError('Unable to load dashboard data. Please retry.');
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    if (period === 'custom' && !startDate && !endDate) return;
    loadData();
  }, [loadData, refreshTick, period, startDate, endDate]);

  const baseCurrency = overview?.baseCurrency || preferences?.baseCurrency || 'USD';

  return (
    <div className="space-y-6">
      {/* Page Header & Date Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Financial Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            Real-time balances & cash flow in {baseCurrency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
            {(['weekly', 'monthly', 'yearly', 'custom'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setPeriod(opt)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  period === opt
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <Button onClick={openQuickAdd} size="sm" className="hidden sm:inline-flex">
            <Plus className="h-4 w-4" />
            Quick Add
          </Button>
        </div>
      </div>

      {period === 'custom' && (
        <Card className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-zinc-400">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500 dark:text-zinc-400">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <Button size="sm" onClick={loadData}>
            <Calendar className="h-4 w-4" />
            Apply Range
          </Button>
        </Card>
      )}

      {error && (
        <Card className="border-rose-200 bg-rose-50 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </Card>
      )}

      {/* KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : overview ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-5">
          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Available Balance
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {formatMoney(overview.summary.availableBalance, baseCurrency, numberLocale)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">All-time net balance</p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Total Income
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatMoney(overview.summary.totalIncome, baseCurrency, numberLocale)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              {overview.summary.incomeDeltaPct !== null
                ? `${overview.summary.incomeDeltaPct >= 0 ? '+' : ''}${overview.summary.incomeDeltaPct}% vs prev period`
                : 'Selected period'}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Total Expenses
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                <ArrowDownRight className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-rose-600 dark:text-rose-400">
              {formatMoney(overview.summary.totalExpenses, baseCurrency, numberLocale)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              {overview.summary.expenseDeltaPct !== null
                ? `${overview.summary.expenseDeltaPct >= 0 ? '+' : ''}${overview.summary.expenseDeltaPct}% vs prev period`
                : 'Selected period'}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Period Savings
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                <PiggyBank className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {formatMoney(overview.summary.savings, baseCurrency, numberLocale)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Savings rate: {overview.summary.savingsRate}%
            </p>
          </Card>

          <Card className="sm:col-span-2 xl:col-span-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                This Month Spend
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                {Number(overview.summary.monthlySpending) >
                Number(overview.summary.monthlyIncome) ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
              </div>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums">
              {formatMoney(overview.summary.monthlySpending, baseCurrency, numberLocale)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Avg daily: {formatMoney(overview.summary.avgDailyExpense, baseCurrency, numberLocale)}
            </p>
          </Card>
        </div>
      ) : null}

      {/* Charts Row */}
      {!loading && overview && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Income vs Expense Comparison & Monthly Trend */}
          <Card className="lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Income vs Expenses
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Last 6 months cash flow ({baseCurrency})
                </p>
              </div>
              <Link
                to="/analytics"
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Full analytics →
              </Link>
            </div>
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: number) => formatMoney(val, baseCurrency, numberLocale)}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid rgba(148,163,184,0.2)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Spending by Category */}
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Spending by Category
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">Period breakdown</p>
              </div>
            </div>

            {overview.spendingByCategory.length === 0 ? (
              <div className="flex h-56 items-center justify-center text-center text-sm text-slate-400">
                No expenses recorded for this range.
              </div>
            ) : (
              <>
                <div className="h-44 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={overview.spendingByCategory.map((c) => ({
                          ...c,
                          numericAmount: Number(c.amount),
                        }))}
                        dataKey="numericAmount"
                        nameKey="name"
                        innerRadius={44}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {overview.spendingByCategory.map((entry) => (
                          <Cell key={entry.categoryId} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val: number) => formatMoney(val, baseCurrency, numberLocale)}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-2">
                  {overview.spendingByCategory.slice(0, 4).map((cat) => (
                    <div key={cat.categoryId} className="flex items-center justify-between text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: cat.color }}
                        />
                        <span className="truncate font-medium text-slate-700 dark:text-zinc-300">
                          {cat.name}
                        </span>
                      </div>
                      <span className="ml-2 shrink-0 font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                        {formatMoney(cat.amount, baseCurrency, numberLocale)} ({cat.percentage}%)
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      )}

      {/* Monthly Spending Trend + Budget Utilization */}
      {!loading && overview && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Monthly Spending Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                6-month expenditure trajectory
              </p>
            </div>
            <div className="h-52 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="spendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val: number) => formatMoney(val, baseCurrency, numberLocale)}
                  />
                  <Area
                    type="monotone"
                    dataKey="expenses"
                    name="Expenses"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fill="url(#spendGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                  Budget Utilization
                </h2>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Current month spending limits
                </p>
              </div>
              <Link
                to="/budgets"
                className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Manage budgets →
              </Link>
            </div>

            {overview.budgetUtilization.items.length === 0 ? (
              <EmptyState
                icon={<PiggyBank className="h-5 w-5" />}
                title="No budgets configured"
                description="Set monthly spending limits to receive 75% and 90% alerts."
                action={
                  <Link to="/budgets">
                    <Button size="sm" variant="outline">
                      Create Budget
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3.5">
                {overview.budgetUtilization.items.slice(0, 4).map((b) => {
                  const barColor =
                    b.status === 'exceeded'
                      ? 'bg-rose-500'
                      : b.status === 'critical'
                        ? 'bg-orange-500'
                        : b.status === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';
                  return (
                    <div key={b.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-zinc-200">
                          {b.status !== 'ok' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                          )}
                          {b.categoryName}
                        </span>
                        <span className="tabular-nums text-slate-600 dark:text-zinc-400">
                          {formatMoney(b.spent, baseCurrency, numberLocale)} /{' '}
                          {formatMoney(b.limit, baseCurrency, numberLocale)} ({b.utilization}%)
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${Math.min(100, b.utilization)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Recent Transactions */}
      {!loading && overview && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
                Recent Transactions
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Latest recorded financial activity
              </p>
            </div>
            <Link
              to="/transactions"
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              View all →
            </Link>
          </div>

          {overview.recentTransactions.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title="No transactions yet"
              description="Add your first income or expense to populate your live dashboard."
              action={
                <Button onClick={openQuickAdd} size="sm">
                  <Plus className="h-4 w-4" />
                  Add First Transaction
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-zinc-800/80">
              {overview.recentTransactions.map((tx) => {
                const cat = typeof tx.categoryId === 'object' ? (tx.categoryId as Category) : null;
                const multiCurrency = tx.originalCurrency !== tx.reportingCurrency;
                return (
                  <div
                    key={tx._id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: cat?.color || '#64748b' }}
                      >
                        <CategoryIcon name={cat?.icon} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-zinc-100">
                          {tx.title}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                          {cat?.name || 'Other'} · {formatDate(tx.date, dateFormat)} ·{' '}
                          {tx.paymentMethod}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-zinc-100'
                        }`}
                      >
                        {formatSignedMoney(
                          tx.reportingAmount,
                          tx.type,
                          tx.reportingCurrency,
                          numberLocale
                        )}
                      </p>
                      {multiCurrency && (
                        <p className="text-[11px] tabular-nums text-slate-400">
                          {formatMoney(tx.originalAmount, tx.originalCurrency, numberLocale)}{' '}
                          {tx.originalCurrency}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
