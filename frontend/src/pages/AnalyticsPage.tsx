import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { analyticsService } from '../services/analyticsService';
import { categoryService } from '../services/categoryService';
import { Card } from '../components/ui/Card';
import { Skeleton } from '../components/ui/EmptyState';
import { formatMoney } from '../utils/money';
import type {
  AnalyticsOverview,
  Category,
  MonthlyTrendPoint,
  YearlyTrendPoint,
} from '../types';

export function AnalyticsPage() {
  const { preferences } = useAuth();
  const { refreshTick } = useOutletContext<{ refreshTick: number }>();
  const numberLocale = preferences?.numberFormat || 'en-US';

  const [period, setPeriod] = useState<'monthly' | 'yearly' | 'all'>('yearly');
  const [categoryId, setCategoryId] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [monthlySeries, setMonthlySeries] = useState<MonthlyTrendPoint[]>([]);
  const [yearlySeries, setYearlySeries] = useState<YearlyTrendPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    categoryService.list({ type: 'expense' }).then(setCategories).catch(() => {});
  }, []);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, mo, yr] = await Promise.all([
        analyticsService.getOverview({ period, categoryId: categoryId || undefined }),
        analyticsService.getMonthly({ months: 12, categoryId: categoryId || undefined }),
        analyticsService.getYearly(),
      ]);
      setOverview(ov);
      setMonthlySeries(mo.series);
      setYearlySeries(yr.series);
    } finally {
      setLoading(false);
    }
  }, [period, categoryId]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshTick]);

  const baseCurrency = overview?.baseCurrency || preferences?.baseCurrency || 'USD';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Financial Analytics
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            Deep spending patterns, savings velocity & yearly comparisons in {baseCurrency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filter analytics by category"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-900"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
            {(['monthly', 'yearly', 'all'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                  period === p
                    ? 'bg-slate-900 text-white dark:bg-indigo-600'
                    : 'text-slate-600 dark:text-zinc-400'
                }`}
              >
                {p === 'all' ? 'All Time' : p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading || !overview ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-72 w-full" />
          ))}
        </div>
      ) : (
        <>
          {/* Insight Summary Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Average Daily Spend
              </span>
              <p className="mt-1.5 text-xl font-bold tabular-nums">
                {formatMoney(overview.summary.avgDailyExpense, baseCurrency, numberLocale)}
              </p>
            </Card>
            <Card>
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Top Spending Category
              </span>
              <p className="mt-1.5 truncate text-xl font-bold">
                {overview.spendingByCategory[0]?.name || '—'}
              </p>
              {overview.spendingByCategory[0] && (
                <p className="text-xs tabular-nums text-slate-500">
                  {formatMoney(overview.spendingByCategory[0].amount, baseCurrency, numberLocale)} (
                  {overview.spendingByCategory[0].percentage}%)
                </p>
              )}
            </Card>
            <Card>
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Net Savings Rate
              </span>
              <p className="mt-1.5 text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {overview.summary.savingsRate}%
              </p>
            </Card>
            <Card>
              <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                Budget Performance
              </span>
              <p className="mt-1.5 text-xl font-bold tabular-nums">
                {overview.budgetUtilization.overallPercentage}% used
              </p>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* 12-Month Income vs Expenses */}
            <Card>
              <h2 className="text-base font-semibold">Monthly Income vs Expenses (12M)</h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
                Compare monthly cash inflows and outflows
              </p>
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val: number) => formatMoney(val, baseCurrency, numberLocale)}
                    />
                    <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Savings Trend */}
            <Card>
              <h2 className="text-base font-semibold">Savings & Spending Trend (12M)</h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
                Monthly net savings trajectory
              </p>
              <div className="h-72 w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      formatter={(val: number) => formatMoney(val, baseCurrency, numberLocale)}
                    />
                    <Line
                      type="monotone"
                      dataKey="savings"
                      name="Net Savings"
                      stroke="#6366f1"
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="expenses"
                      name="Expenses"
                      stroke="#f43f5e"
                      strokeWidth={2}
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Highest Spending Categories */}
            <Card>
              <h2 className="text-base font-semibold">Expense Breakdown by Category</h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
                Highest spending categories for selected period
              </p>
              {overview.spendingByCategory.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  No expenses in selected range.
                </div>
              ) : (
                <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                  <div className="h-56 w-full min-w-0">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={overview.spendingByCategory.map((c) => ({
                            ...c,
                            numericAmount: Number(c.amount),
                          }))}
                          dataKey="numericAmount"
                          nameKey="name"
                          innerRadius={45}
                          outerRadius={78}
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
                  <div className="space-y-2.5">
                    {overview.spendingByCategory.slice(0, 6).map((cat) => (
                      <div key={cat.categoryId} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="truncate font-medium">{cat.name}</span>
                          <span className="tabular-nums font-semibold">
                            {formatMoney(cat.amount, baseCurrency, numberLocale)} ({cat.percentage}%)
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, cat.percentage)}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Yearly Trends */}
            <Card>
              <h2 className="text-base font-semibold">Yearly Financial Trends</h2>
              <p className="mb-4 text-xs text-slate-500 dark:text-zinc-400">
                Year-over-year income, spending & savings
              </p>
              {yearlySeries.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-slate-400">
                  Add transactions to see yearly comparisons.
                </div>
              ) : (
                <div className="h-64 w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={yearlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} vertical={false} />
                      <XAxis dataKey="year" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val: number) => formatMoney(val, baseCurrency, numberLocale)}
                      />
                      <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="savings" name="Savings" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
