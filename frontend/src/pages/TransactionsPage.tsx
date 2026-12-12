import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  ArrowUpDown,
  Eye,
  Filter,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { transactionService } from '../services/transactionService';
import { categoryService } from '../services/categoryService';
import { extractErrorMessage } from '../services/api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { EmptyState, Skeleton } from '../components/ui/EmptyState';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { CURRENCY_LIST, formatMoney, formatSignedMoney } from '../utils/money';
import { formatDate } from '../utils/formatters';
import type {
  Category,
  CurrencyCode,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../types';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'Card',
  'Bank Transfer',
  'UPI',
  'Digital Wallet',
  'Other',
];

export function TransactionsPage() {
  const { preferences } = useAuth();
  const { showToast } = useToast();
  const { refreshTick } = useOutletContext<{ refreshTick: number }>();

  const numberLocale = preferences?.numberFormat || 'en-US';
  const dateFormat = preferences?.dateFormat || 'YYYY-MM-DD';

  const [items, setItems] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | ''>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState<PaymentMethod | ''>('');
  const [currencyFilter, setCurrencyFilter] = useState<CurrencyCode | ''>('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [showFilters, setShowFilters] = useState(false);

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [detailTx, setDetailTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    categoryService
      .list({ includeArchived: true })
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await transactionService.list({
        page,
        limit: 15,
        search: debouncedSearch,
        type: typeFilter,
        categoryId: categoryFilter,
        paymentMethod: paymentFilter,
        currency: currencyFilter,
        startDate,
        endDate,
        sortBy,
        sortOrder,
      });
      setItems(res.items);
      setTotalPages(res.pagination.totalPages);
      setTotalCount(res.pagination.total);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [
    page,
    debouncedSearch,
    typeFilter,
    categoryFilter,
    paymentFilter,
    currencyFilter,
    startDate,
    endDate,
    sortBy,
    sortOrder,
    showToast,
  ]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions, refreshTick]);

  const handleDelete = async () => {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      await transactionService.remove(deletingTx._id);
      showToast('Transaction deleted', 'success');
      setDeletingTx(null);
      loadTransactions();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('');
    setCategoryFilter('');
    setPaymentFilter('');
    setCurrencyFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Transactions
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            {totalCount} transaction{totalCount === 1 ? '' : 's'} matching your filters
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingTx(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Transaction
        </Button>
      </div>

      {/* Search & Controls */}
      <Card className="space-y-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search title, notes, or tags..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowFilters((s) => !s)}
              className="flex-1 sm:flex-none"
            >
              <Filter className="h-4 w-4" />
              Filters
            </Button>

            <select
              aria-label="Sort field"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'date' | 'amount')}
              className="h-11 shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="date">Date</option>
              <option value="amount">Amount</option>
            </select>

            <button
              type="button"
              onClick={() => setSortOrder((o) => (o === 'desc' ? 'asc' : 'desc'))}
              aria-label="Toggle sort order"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
            >
              <ArrowUpDown className="h-4 w-4" />
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-6 dark:border-zinc-800">
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as TransactionType | '');
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All Types</option>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value as PaymentMethod | '');
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All Payment Methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={currencyFilter}
              onChange={(e) => {
                setCurrencyFilter(e.target.value as CurrencyCode | '');
                setPage(1);
              }}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All Currencies</option>
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              aria-label="Filter start date"
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />

            <div className="flex gap-2">
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter end date"
                className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
              />
              <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Reset
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="No transactions found"
          description="Try clearing your filters or record a new transaction."
          action={
            <Button
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Transaction
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden p-0 md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/80 text-xs font-medium text-slate-500 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Transaction</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5 text-right">Amount</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800/80">
                  {items.map((tx) => {
                    const cat =
                      typeof tx.categoryId === 'object' ? (tx.categoryId as Category) : null;
                    const multi = tx.originalCurrency !== tx.reportingCurrency;
                    return (
                      <tr
                        key={tx._id}
                        className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/30"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                              style={{ backgroundColor: cat?.color || '#64748b' }}
                            >
                              <CategoryIcon name={cat?.icon} className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-slate-900 dark:text-zinc-100">
                                {tx.title}
                              </p>
                              {tx.tags.length > 0 && (
                                <p className="truncate text-xs text-slate-400">
                                  {tx.tags.map((t) => `#${t}`).join(' ')}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600 dark:text-zinc-300">
                          {cat?.name || 'Other'}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-slate-500 dark:text-zinc-400">
                          {formatDate(tx.date, dateFormat)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-500 dark:text-zinc-400">
                          {tx.paymentMethod}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <p
                            className={`font-semibold tabular-nums ${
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
                          {multi && (
                            <p className="text-[11px] tabular-nums text-slate-400">
                              {formatMoney(tx.originalAmount, tx.originalCurrency, numberLocale)}{' '}
                              {tx.originalCurrency}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setDetailTx(tx)}
                              aria-label="View transaction details"
                              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTx(tx);
                                setModalOpen(true);
                              }}
                              aria-label="Edit transaction"
                              className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-zinc-800 dark:hover:text-indigo-400"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTx(tx)}
                              aria-label="Delete transaction"
                              className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((tx) => {
              const cat = typeof tx.categoryId === 'object' ? (tx.categoryId as Category) : null;
              const multi = tx.originalCurrency !== tx.reportingCurrency;
              return (
                <Card key={tx._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: cat?.color || '#64748b' }}
                      >
                        <CategoryIcon name={cat?.icon} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-900 dark:text-zinc-100">
                          {tx.title}
                        </p>
                        <p className="truncate text-xs text-slate-500 dark:text-zinc-400">
                          {cat?.name || 'Other'} · {formatDate(tx.date, dateFormat)}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-bold tabular-nums ${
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
                      {multi && (
                        <p className="text-[11px] tabular-nums text-slate-400">
                          {formatMoney(tx.originalAmount, tx.originalCurrency, numberLocale)}{' '}
                          {tx.originalCurrency}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                    <span>{tx.paymentMethod}</span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setDetailTx(tx)}
                        className="min-h-[36px] rounded-lg px-2.5 font-medium text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(tx);
                          setModalOpen(true);
                        }}
                        className="min-h-[36px] rounded-lg px-2.5 font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTx(tx)}
                        className="min-h-[36px] rounded-lg px-2.5 font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-zinc-400">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Create / Edit Modal */}
      <TransactionModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTransactions}
        transaction={editingTx}
      />

      {/* Transaction Details Modal */}
      <Modal
        open={Boolean(detailTx)}
        onClose={() => setDetailTx(null)}
        title={detailTx?.title || 'Transaction Details'}
        subtitle="Audit snapshot & currency metadata"
      >
        {detailTx && (
          <div className="space-y-3 text-sm">
            <div className="flex justify-between rounded-xl bg-slate-50 p-3.5 dark:bg-zinc-800/70">
              <span className="text-slate-500 dark:text-zinc-400">Original Amount</span>
              <span className="font-semibold tabular-nums">
                {formatMoney(detailTx.originalAmount, detailTx.originalCurrency, numberLocale)}{' '}
                {detailTx.originalCurrency}
              </span>
            </div>
            <div className="flex justify-between rounded-xl bg-slate-50 p-3.5 dark:bg-zinc-800/70">
              <span className="text-slate-500 dark:text-zinc-400">
                Historical Snapshot ({detailTx.baseCurrencyAtEntry})
              </span>
              <span className="font-semibold tabular-nums">
                {formatMoney(detailTx.convertedAmount, detailTx.baseCurrencyAtEntry, numberLocale)}{' '}
                {detailTx.baseCurrencyAtEntry}
              </span>
            </div>
            <div className="flex justify-between rounded-xl bg-slate-50 p-3.5 dark:bg-zinc-800/70">
              <span className="text-slate-500 dark:text-zinc-400">Exchange Rate Used</span>
              <span className="tabular-nums">
                1 {detailTx.originalCurrency} = {detailTx.exchangeRate}{' '}
                {detailTx.baseCurrencyAtEntry} ({detailTx.rateSource})
              </span>
            </div>
            <div className="flex justify-between px-1">
              <span className="text-slate-500 dark:text-zinc-400">Date</span>
              <span>{formatDate(detailTx.date, dateFormat)}</span>
            </div>
            <div className="flex justify-between px-1">
              <span className="text-slate-500 dark:text-zinc-400">Payment Method</span>
              <span>{detailTx.paymentMethod}</span>
            </div>
            {detailTx.notes && (
              <div className="rounded-xl border border-slate-200 p-3 dark:border-zinc-800">
                <p className="text-xs font-medium text-slate-400">Notes</p>
                <p className="mt-1 text-slate-700 dark:text-zinc-300">{detailTx.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        title="Delete Transaction?"
        subtitle="This action permanently removes the transaction record."
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600 dark:text-zinc-300">
          Are you sure you want to delete{' '}
          <span className="font-semibold">{deletingTx?.title}</span>?
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setDeletingTx(null)}>
            Cancel
          </Button>
          <Button variant="danger" loading={deleting} onClick={handleDelete}>
            Delete Permanently
          </Button>
        </div>
      </Modal>
    </div>
  );
}
