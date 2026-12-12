import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Archive, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { categoryService } from '../services/categoryService';
import { extractErrorMessage } from '../services/api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { AVAILABLE_ICON_KEYS, CategoryIcon } from '../components/ui/CategoryIcon';
import { Skeleton } from '../components/ui/EmptyState';
import { formatMoney } from '../utils/money';
import type { Category, TransactionType } from '../types';

const COLOR_SWATCHES = [
  '#f97316',
  '#3b82f6',
  '#ec4899',
  '#8b5cf6',
  '#eab308',
  '#ef4444',
  '#06b6d4',
  '#14b8a6',
  '#6366f1',
  '#10b981',
  '#64748b',
];

export function CategoriesPage() {
  const { preferences } = useAuth();
  const { showToast } = useToast();
  const { refreshTick } = useOutletContext<{ refreshTick: number }>();
  const numberLocale = preferences?.numberFormat || 'en-US';
  const baseCurrency = preferences?.baseCurrency || 'USD';

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TransactionType>('expense');

  // Create/Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [icon, setIcon] = useState<string>('tag');
  const [color, setColor] = useState<string>('#6366f1');
  const [saving, setSaving] = useState(false);

  // Delete / Reassign Modal
  const [deletingCat, setDeletingCat] = useState<Category | null>(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    try {
      const list = await categoryService.list({ includeArchived: true });
      setCategories(list);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, refreshTick]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setType(activeTab);
    setIcon('tag');
    setColor('#6366f1');
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setType(cat.type);
    setIcon(cat.icon);
    setColor(cat.color);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await categoryService.update(editing._id, { name: name.trim(), icon, color });
        showToast('Category updated', 'success');
      } else {
        await categoryService.create({ name: name.trim(), type, icon, color });
        showToast('Category created', 'success');
      }
      setModalOpen(false);
      loadCategories();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (mode: 'delete' | 'reassign' | 'archive') => {
    if (!deletingCat) return;
    setDeleting(true);
    try {
      if (mode === 'archive') {
        await categoryService.remove(deletingCat._id, { archive: true });
        showToast('Category archived', 'success');
      } else if (mode === 'reassign') {
        await categoryService.remove(deletingCat._id, { reassignTo });
        showToast('Transactions reassigned and category deleted', 'success');
      } else {
        await categoryService.remove(deletingCat._id);
        showToast('Category deleted', 'success');
      }
      setDeletingCat(null);
      loadCategories();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleUnarchive = async (cat: Category) => {
    try {
      await categoryService.update(cat._id, { isArchived: false });
      showToast('Category restored', 'success');
      loadCategories();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const filtered = categories.filter((c) => c.type === activeTab);
  const replacementOptions = categories.filter(
    (c) => c.type === deletingCat?.type && c._id !== deletingCat?._id && !c.isArchived
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
            Categories
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            Organize spending & income with custom icons and colors
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          New Category
        </Button>
      </div>

      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900">
        {(['expense', 'income'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold capitalize transition-colors ${
              activeTab === tab
                ? 'bg-slate-900 text-white dark:bg-indigo-600'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400'
            }`}
          >
            {tab} Categories
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((cat) => (
            <Card key={cat._id} className={cat.isArchived ? 'opacity-60' : ''}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: cat.color }}
                  >
                    <CategoryIcon name={cat.icon} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-semibold text-slate-900 dark:text-zinc-100">
                        {cat.name}
                      </h3>
                      {cat.isArchived && (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                          Archived
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400">
                      {cat.transactionCount || 0} transaction(s)
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(cat)}
                    aria-label={`Edit ${cat.name}`}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  {!cat.isDefault && !cat.isArchived && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeletingCat(cat);
                        const fallback = categories.find(
                          (c) => c.type === cat.type && c._id !== cat._id && !c.isArchived
                        );
                        setReassignTo(fallback?._id || '');
                      }}
                      aria-label={`Delete ${cat.name}`}
                      className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  {cat.isArchived && (
                    <Button size="sm" variant="ghost" onClick={() => handleUnarchive(cat)}>
                      Restore
                    </Button>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">This month</span>
                <span className="font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
                  {formatMoney(cat.monthlyTotal || '0', baseCurrency, numberLocale)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Category Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'Create Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-zinc-800">
              {(['expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setType(t)}
                  className={`h-10 rounded-lg text-sm font-medium capitalize ${
                    type === t
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-900 dark:text-zinc-100'
                      : 'text-slate-500'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Category Name *
            </label>
            <input
              type="text"
              required
              maxLength={50}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Subscriptions"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color === c ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Icon
            </label>
            <div className="grid grid-cols-7 gap-2">
              {AVAILABLE_ICON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setIcon(key)}
                  className={`flex h-10 items-center justify-center rounded-xl border transition-colors ${
                    icon === key
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  <CategoryIcon name={key} className="h-4 w-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? 'Save Category' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Safe Delete / Reassign / Archive Modal */}
      <Modal
        open={Boolean(deletingCat)}
        onClose={() => setDeletingCat(null)}
        title={`Remove "${deletingCat?.name}"`}
        maxWidth="max-w-md"
      >
        {deletingCat && (
          <div className="space-y-4 text-sm">
            {(deletingCat.transactionCount || 0) > 0 ? (
              <>
                <p className="text-slate-600 dark:text-zinc-300">
                  This category is linked to{' '}
                  <span className="font-semibold">{deletingCat.transactionCount}</span>{' '}
                  transaction(s). Choose how to handle existing records:
                </p>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-500">
                    Reassign transactions to:
                  </label>
                  <select
                    value={reassignTo}
                    onChange={(e) => setReassignTo(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    {replacementOptions.map((opt) => (
                      <option key={opt._id} value={opt._id}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <Button
                    variant="outline"
                    loading={deleting}
                    onClick={() => handleDelete('archive')}
                  >
                    <Archive className="h-4 w-4" />
                    Archive Instead
                  </Button>
                  <Button
                    variant="danger"
                    loading={deleting}
                    disabled={!reassignTo}
                    onClick={() => handleDelete('reassign')}
                  >
                    Reassign & Delete
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-slate-600 dark:text-zinc-300">
                  Are you sure you want to delete this custom category?
                </p>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setDeletingCat(null)}>
                    Cancel
                  </Button>
                  <Button variant="danger" loading={deleting} onClick={() => handleDelete('delete')}>
                    Delete Category
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
