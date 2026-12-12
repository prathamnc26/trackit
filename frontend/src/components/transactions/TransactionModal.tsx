import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRightLeft, RefreshCw } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { CURRENCY_LIST, CURRENCIES, convertPreview } from '../../utils/money';
import { toInputDate } from '../../utils/formatters';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { categoryService } from '../../services/categoryService';
import { transactionService } from '../../services/transactionService';
import { currencyService } from '../../services/settingsService';
import { extractErrorMessage } from '../../services/api';
import type {
  Category,
  CurrencyCode,
  PaymentMethod,
  Transaction,
  TransactionType,
} from '../../types';

const PAYMENT_METHODS: PaymentMethod[] = [
  'Card',
  'Cash',
  'Bank Transfer',
  'UPI',
  'Digital Wallet',
  'Other',
];

interface TransactionModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction?: Transaction | null;
}

export function TransactionModal({
  open,
  onClose,
  onSaved,
  transaction,
}: TransactionModalProps) {
  const { preferences } = useAuth();
  const { showToast } = useToast();
  const baseCurrency: CurrencyCode = preferences?.baseCurrency || 'USD';

  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(baseCurrency);
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(toInputDate());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [notes, setNotes] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [manualRate, setManualRate] = useState('');
  const [liveRate, setLiveRate] = useState<string>('1');
  const [rateSource, setRateSource] = useState<string>('');
  const [rateLoading, setRateLoading] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    categoryService
      .list()
      .then((list) => setCategories(list))
      .catch(() => setCategories([]));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setError('');
    if (transaction) {
      setType(transaction.type);
      setTitle(transaction.title);
      setAmount(transaction.originalAmount);
      setCurrency(transaction.originalCurrency);
      const cid =
        typeof transaction.categoryId === 'string'
          ? transaction.categoryId
          : transaction.categoryId?._id || '';
      setCategoryId(cid);
      setDate(toInputDate(transaction.date));
      setPaymentMethod(transaction.paymentMethod);
      setNotes(transaction.notes || '');
      setTagsInput((transaction.tags || []).join(', '));
      setManualRate(
        transaction.rateSource === 'manual' ? transaction.exchangeRate : ''
      );
      setLiveRate(transaction.exchangeRate || '1');
      setRateSource(transaction.rateSource || '');
    } else {
      setType('expense');
      setTitle('');
      setAmount('');
      setCurrency(baseCurrency);
      setCategoryId('');
      setDate(toInputDate());
      setPaymentMethod('Card');
      setNotes('');
      setTagsInput('');
      setManualRate('');
      setLiveRate('1');
      setRateSource('identity');
    }
  }, [open, transaction, baseCurrency]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type && !c.isArchived),
    [categories, type]
  );

  useEffect(() => {
    if (!open) return;
    if (
      filteredCategories.length > 0 &&
      !filteredCategories.some((c) => c._id === categoryId)
    ) {
      setCategoryId(filteredCategories[0]._id);
    }
  }, [filteredCategories, categoryId, open]);

  useEffect(() => {
    if (!open) return;
    if (currency === baseCurrency) {
      setLiveRate('1');
      setRateSource('identity');
      return;
    }
    let cancelled = false;
    setRateLoading(true);
    currencyService
      .getRates(currency)
      .then((bundle) => {
        if (!cancelled) {
          setLiveRate(bundle.rates[baseCurrency] || '1');
          setRateSource(bundle.source);
        }
      })
      .catch(() => {
        if (!cancelled) setLiveRate('1');
      })
      .finally(() => {
        if (!cancelled) setRateLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currency, baseCurrency, open]);

  const effectiveRate = manualRate.trim() || liveRate;
  const convertedPreviewVal = convertPreview(amount, effectiveRate, baseCurrency);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Please enter a transaction title.');
      return;
    }
    if (!amount || Number(amount) <= 0) {
      setError('Please enter a valid positive amount.');
      return;
    }
    if (!categoryId) {
      setError('Please choose a category.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        amount: amount.trim(),
        type,
        categoryId,
        currency,
        date: new Date(`${date}T12:00:00.000Z`).toISOString(),
        paymentMethod,
        notes: notes.trim(),
        tags,
        ...(manualRate.trim() && currency !== baseCurrency
          ? { manualExchangeRate: manualRate.trim() }
          : {}),
      };

      if (transaction) {
        await transactionService.update(transaction._id, payload);
        showToast('Transaction updated', 'success');
      } else {
        await transactionService.create(payload);
        showToast('Transaction added', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? 'Edit Transaction' : 'Add Transaction'}
      subtitle="Original currency & exchange rate are saved as an immutable historical snapshot."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/50 dark:text-rose-300">
            {error}
          </div>
        )}

        {/* Type segmented control */}
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-zinc-800">
          {(['expense', 'income'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`h-10 rounded-lg text-sm font-semibold capitalize transition-all ${
                type === t
                  ? t === 'expense'
                    ? 'bg-white text-rose-600 shadow-xs dark:bg-zinc-900 dark:text-rose-400'
                    : 'bg-white text-emerald-600 shadow-xs dark:bg-zinc-900 dark:text-emerald-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Amount + Currency */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Amount *
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                {CURRENCIES[currency]?.symbol}
              </span>
              <input
                type="number"
                inputMode="decimal"
                step={CURRENCIES[currency]?.decimals === 0 ? '1' : '0.01'}
                min={CURRENCIES[currency]?.decimals === 0 ? '1' : '0.01'}
                required
                placeholder={CURRENCIES[currency]?.decimals === 0 ? '0' : '0.00'}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 text-base font-semibold tabular-nums text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Currency *
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {CURRENCY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Live conversion box */}
        {currency !== baseCurrency && (
          <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/70 p-3 text-xs dark:border-indigo-900/50 dark:bg-indigo-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2 text-indigo-900 dark:text-indigo-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                {rateLoading ? (
                  <span className="inline-flex items-center gap-1">
                    <RefreshCw className="h-3 w-3 animate-spin" /> Fetching rate...
                  </span>
                ) : (
                  <>
                    1 {currency} = {effectiveRate} {baseCurrency}
                    {rateSource ? ` (${manualRate.trim() ? 'manual' : rateSource})` : ''}
                  </>
                )}
              </span>
              <span className="font-semibold tabular-nums">
                ≈ {CURRENCIES[baseCurrency]?.symbol}
                {convertedPreviewVal} {baseCurrency}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2">
              <label className="text-[11px] text-indigo-700 dark:text-indigo-300">
                Custom rate (optional):
              </label>
              <input
                type="number"
                step="0.000001"
                min="0.000001"
                placeholder={liveRate}
                value={manualRate}
                onChange={(e) => setManualRate(e.target.value)}
                className="h-7 w-28 rounded-lg border border-indigo-200 bg-white px-2 text-xs tabular-nums text-slate-900 outline-none dark:border-indigo-800 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>
        )}

        {/* Title */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
            Title *
          </label>
          <input
            type="text"
            required
            maxLength={120}
            placeholder={type === 'expense' ? 'e.g., Grocery shopping' : 'e.g., Monthly salary'}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        {/* Category + Date */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Category *
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {filteredCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Date *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Payment method + Tags */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Tags (comma separated)
            </label>
            <input
              type="text"
              placeholder="work, travel, essential"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
            Notes (optional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            placeholder="Add receipt details or context..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {transaction ? 'Save Changes' : 'Add Transaction'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
