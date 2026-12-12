import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertTriangle, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { budgetService } from '../services/budgetService';
import { categoryService } from '../services/categoryService';
import { extractErrorMessage } from '../services/api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState, Skeleton } from '../components/ui/EmptyState';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { formatMoney } from '../utils/money';
import { formatMonthLabel, getCurrentMonthKey } from '../utils/formatters';
import type { Budget, BudgetAlert, Category, CurrencyCode } from '../types';

export function BudgetsPage() {
  const { preferences } = useAuth();
  const { showToast } = useToast();
  const { refreshTick } = useOutletContext<{ refreshTick: number }>();

  const numberLocale = preferences?.numberFormat || 'en-US';
  const defaultWarn = preferences?.budgetWarningThreshold ?? 75;
  const defaultCrit = preferences?.budgetCriticalThreshold ?? 90;

  const [month, setMonth] = useState(getCurrentMonthKey());
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [alerts, setAlerts] = useState<BudgetAlert[]>([]);
  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>(
    preferences?.baseCurrency || 'USD'
  );
  const [totalMonthlyExpense, setTotalMonthlyExpense] = useState('0');
  const [expenseCategories, setExpenseCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [categoryId, setCategoryId] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [warnThreshold, setWarnThreshold] = useState(defaultWarn);
  const [critThreshold, setCritThreshold] = useState(defaultCrit);
  const [saving, setSaving] = useState(false);

  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [budgetData, cats] = await Promise.all([
        budgetService.list(month),
        categoryService.list({ type: 'expense' }),
      ]);
      setBudgets(budgetData.budgets);
      setAlerts(budgetData.alerts);
      setBaseCurrency(budgetData.baseCurrency);
      setTotalMonthlyExpense(budgetData.totalMonthlyExpense);
      setExpenseCategories(cats);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [month, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  const openCreate = () => {
    setEditing(null);
    setCategoryId('');
    setAmount('');
    setWarnThreshold(defaultWarn);
    setCritThreshold(defaultCrit);
    setModalOpen(true);
  };

  const openEdit = (b: Budget) => {
    setEditing(b);
    setCategoryId(b.categoryId?._id || '');
    setAmount(b.amount);
    setWarnThreshold(b.warningThreshold);
    setCritThreshold(b.criticalThreshold);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await budgetService.update(editing._id, {
          amount,
          warningThreshold: warnThreshold,
          criticalThreshold: critThreshold,
        });
        showToast('Budget updated', 'success');
      } else {
        await budgetService.create({
          categoryId: categoryId || null,
          month,
          amount,
          warningThreshold: warnThreshold,
          criticalThreshold: critThreshold,
        });
        showToast('Budget created', 'success');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBudget) return;
    try {
      await budgetService.remove(deletingBudget._id);
      showToast('Budget deleted', 'success');
      setDeletingBudget(null);
      loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Budgets
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            {formatMonthLabel(month)} · Total spent:{' '}
            <span className="font-semibold tabular-nums">
              {formatMoney(totalMonthlyExpense, baseCurrency, numberLocale)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-label="Select budget month"
            className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
          />
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Set Budget
          </Button>
        </div>
      </div>

      {/* Active Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((alert) => {
            const isExceeded = alert.status === 'exceeded';
            const isCritical = alert.status === 'critical';
            return (
              <div
                key={alert.budgetId}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${
                  isExceeded
                    ? 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                    : isCritical
                      ? 'border-orange-200 bg-orange-50 text-orange-800 dark:border-orange-900/60 dark:bg-orange-950/40 dark:text-orange-200'
                      : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                }`}
              >
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  <strong>{alert.name}</strong> has reached{' '}
                  <strong className="tabular-nums">{alert.utilization}%</strong> (
                  {formatMoney(alert.spent, baseCurrency, numberLocale)} of{' '}
                  {formatMoney(alert.limit, baseCurrency, numberLocale)})
                  {isExceeded ? ' — Budget exceeded!' : '.'}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36 w-full" />
          ))}
        </div>
      ) : budgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank className="h-6 w-6" />}
          title={`No budgets set for ${formatMonthLabel(month)}`}
          description="Create a monthly overall budget or per-category limits to track utilization."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Create First Budget
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {budgets.map((b) => {
            const isOverall = !b.categoryId;
            const barColor =
              b.status === 'exceeded'
                ? 'bg-rose-500'
                : b.status === 'critical'
                  ? 'bg-orange-500'
                  : b.status === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';
            const badgeStyle =
              b.status === 'exceeded'
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                : b.status === 'critical'
                  ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                  : b.status === 'warning'
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300';

            return (
              <Card key={b._id} className={isOverall ? 'md:col-span-2' : ''}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: b.categoryId?.color || '#0f172a' }}
                    >
                      {isOverall ? (
                        <PiggyBank className="h-5 w-5" />
                      ) : (
                        <CategoryIcon name={b.categoryId?.icon} className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-slate-900 dark:text-zinc-100">
                          {isOverall ? 'Monthly Overall Budget' : b.categoryId?.name}
                        </h3>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeStyle}`}>
                          {b.status === 'exceeded'
                            ? 'Exceeded'
                            : b.status === 'critical'
                              ? `Critical (${b.criticalThreshold}%+)`
                              : b.status === 'warning'
                                ? `Warning (${b.warningThreshold}%+)`
                                : 'On Track'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-zinc-400">
                        Alerts at {b.warningThreshold}% & {b.criticalThreshold}%
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(b)}
                      aria-label="Edit budget"
                      className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(b)}
                      aria-label="Delete budget"
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                      {formatMoney(b.spent, baseCurrency, numberLocale)}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        of {formatMoney(b.limitInBase, baseCurrency, numberLocale)}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{b.utilization}%</span>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${Math.min(100, b.utilization)}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-xs text-slate-500 dark:text-zinc-400">
                    <span>
                      {Number(b.remaining) >= 0 ? 'Remaining:' : 'Over by:'}{' '}
                      <strong className="tabular-nums text-slate-700 dark:text-zinc-200">
                        {formatMoney(
                          String(Math.abs(Number(b.remaining))),
                          baseCurrency,
                          numberLocale
                        )}
                      </strong>
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Budget Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Budget' : 'Set Monthly Budget'}
        subtitle={`Currency: ${baseCurrency} · Month: ${formatMonthLabel(month)}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Budget Scope
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="">Monthly Overall Budget (All Expenses)</option>
                {expenseCategories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Budget Limit ({baseCurrency}) *
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 1000.00"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Warning Alert (%)
              </label>
              <input
                type="number"
                min={1}
                max={99}
                value={warnThreshold}
                onChange={(e) => setWarnThreshold(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Critical Alert (%)
              </label>
              <input
                type="number"
                min={2}
                max={100}
                value={critThreshold}
                onChange={(e) => setCritThreshold(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Update Budget' : 'Save Budget'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        title="Delete Budget?"
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 dark:text-zinc-300">
          Remove budget for{' '}
          <strong>
            {deletingBudget?.categoryId?.name || 'Monthly Overall Budget'}
          </strong>
          ?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeletingBudget(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDelete}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
