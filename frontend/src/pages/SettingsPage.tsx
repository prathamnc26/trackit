import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileSpreadsheet, FileText, Lock, ShieldAlert, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { categoryService } from '../services/categoryService';
import { exportService, settingsService } from '../services/settingsService';
import { extractErrorMessage } from '../services/api';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { CURRENCY_LIST } from '../utils/money';
import type {
  Category,
  CurrencyCode,
  DateFormatPreference,
  NumberFormatPreference,
  ThemePreference,
} from '../types';

export function SettingsPage() {
  const { user, preferences, setUser, setPreferences, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  // Profile
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences
  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>(
    preferences?.baseCurrency || 'USD'
  );
  const [selectedTheme, setSelectedTheme] = useState<ThemePreference>(
    preferences?.theme || theme
  );
  const [dateFormat, setDateFormat] = useState<DateFormatPreference>(
    preferences?.dateFormat || 'YYYY-MM-DD'
  );
  const [numberFormat, setNumberFormat] = useState<NumberFormatPreference>(
    preferences?.numberFormat || 'en-US'
  );
  const [warnThreshold, setWarnThreshold] = useState(
    preferences?.budgetWarningThreshold ?? 75
  );
  const [critThreshold, setCritThreshold] = useState(
    preferences?.budgetCriticalThreshold ?? 90
  );
  const [budgetAlerts, setBudgetAlerts] = useState(
    preferences?.notifications?.budgetAlerts ?? true
  );
  const [weeklySummary, setWeeklySummary] = useState(
    preferences?.notifications?.weeklySummary ?? true
  );
  const [currencyUpdates, setCurrencyUpdates] = useState(
    preferences?.notifications?.currencyUpdates ?? false
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Exports
  const [categories, setCategories] = useState<Category[]>([]);
  const [exportStart, setExportStart] = useState('');
  const [exportEnd, setExportEnd] = useState('');
  const [exportType, setExportType] = useState('');
  const [exportCategory, setExportCategory] = useState('');
  const [exportCurrency, setExportCurrency] = useState('');
  const [exporting, setExporting] = useState<string | null>(null);

  // Delete account
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);

  useEffect(() => {
    categoryService.list({ includeArchived: true }).then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (preferences?.theme) {
      setSelectedTheme(preferences.theme);
    }
  }, [preferences?.theme]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authService.updateProfile({ name: name.trim(), email: email.trim() });
      setUser(res.user);
      showToast('Profile updated', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const res = await settingsService.update({
        baseCurrency,
        theme: selectedTheme,
        dateFormat,
        numberFormat,
        language: 'en',
        budgetWarningThreshold: warnThreshold,
        budgetCriticalThreshold: critThreshold,
        notifications: {
          budgetAlerts,
          weeklySummary,
          currencyUpdates,
        },
      });
      setPreferences(res.data);
      setTheme(selectedTheme);
      showToast(res.note || 'Preferences saved', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      await authService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleExport = async (format: 'csv' | 'excel-csv' | 'pdf') => {
    setExporting(format);
    try {
      await exportService.download(format, {
        startDate: exportStart,
        endDate: exportEnd,
        type: exportType,
        categoryId: exportCategory,
        currency: exportCurrency,
      });
      showToast(`Exported ${format.toUpperCase()} report`, 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeletingAccount(true);
    try {
      await authService.deleteAccount(deletePassword);
      await logout();
      navigate('/login');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-zinc-100">
          Settings & Data Export
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
          Manage your profile, base currency, localization, alerts, and financial exports
        </p>
      </div>

      {/* Profile */}
      <Card>
        <div className="mb-4 flex items-center gap-2.5">
          <UserIcon className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-semibold">Profile</h2>
        </div>
        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" loading={savingProfile}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Preferences & Currency */}
      <Card>
        <h2 className="mb-4 text-base font-semibold">Currency, Theme & Preferences</h2>
        <form onSubmit={handleSavePreferences} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Preferred Base Currency
              </label>
              <select
                value={baseCurrency}
                onChange={(e) => setBaseCurrency(e.target.value as CurrencyCode)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                {CURRENCY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name} ({c.symbol})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                Changing base currency preserves all historical transaction snapshots untouched.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Theme
              </label>
              <select
                value={selectedTheme}
                onChange={(e) => setSelectedTheme(e.target.value as ThemePreference)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="system">System Default</option>
                <option value="light">Light Mode</option>
                <option value="dark">Dark Mode</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Date Format
              </label>
              <select
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value as DateFormatPreference)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD (2026-12-12)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (12/12/2026)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (12/12/2026)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Number Grouping Format
              </label>
              <select
                value={numberFormat}
                onChange={(e) => setNumberFormat(e.target.value as NumberFormatPreference)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="en-US">International (1,234,567.89)</option>
                <option value="en-IN">Indian (12,34,567.89)</option>
                <option value="de-DE">European (1.234.567,89)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
                Budget Warning Threshold (%)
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
                Budget Critical Threshold (%)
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

          <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-zinc-800">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Notification Preferences
            </p>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={budgetAlerts}
                onChange={(e) => setBudgetAlerts(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Budget spending alerts (75%, 90%, exceeded)
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={weeklySummary}
                onChange={(e) => setWeeklySummary(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Weekly financial summary insights
            </label>
            <label className="flex items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={currencyUpdates}
                onChange={(e) => setCurrencyUpdates(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300"
              />
              Exchange rate movement notifications
            </label>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={savingPrefs}>
              Save Preferences
            </Button>
          </div>
        </form>
      </Card>

      {/* Data Export */}
      <Card>
        <div className="mb-4 flex items-center gap-2.5">
          <Download className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h2 className="text-base font-semibold">Export Financial Data</h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              Filter transactions and download CSV, Excel-compatible CSV, or PDF summary
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="date"
            value={exportStart}
            onChange={(e) => setExportStart(e.target.value)}
            aria-label="Export start date"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
          <input
            type="date"
            value={exportEnd}
            onChange={(e) => setExportEnd(e.target.value)}
            aria-label="Export end date"
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
          <select
            value={exportType}
            onChange={(e) => setExportType(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="">All Types</option>
            <option value="expense">Expenses Only</option>
            <option value="income">Income Only</option>
          </select>
          <select
            value={exportCategory}
            onChange={(e) => setExportCategory(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={exportCurrency}
            onChange={(e) => setExportCurrency(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          >
            <option value="">All Currencies</option>
            {CURRENCY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <Button
            variant="outline"
            loading={exporting === 'csv'}
            onClick={() => handleExport('csv')}
          >
            <Download className="h-4 w-4" />
            Download CSV
          </Button>
          <Button
            variant="outline"
            loading={exporting === 'excel-csv'}
            onClick={() => handleExport('excel-csv')}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Excel-Compatible CSV
          </Button>
          <Button loading={exporting === 'pdf'} onClick={() => handleExport('pdf')}>
            <FileText className="h-4 w-4" />
            PDF Financial Summary
          </Button>
        </div>
      </Card>

      {/* Password & Security */}
      <Card>
        <div className="mb-4 flex items-center gap-2.5">
          <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
          <h2 className="text-base font-semibold">Change Password</h2>
        </div>
        <form onSubmit={handlePasswordChange} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-zinc-400">
              New Password
            </label>
            <input
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, letters & numbers"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" loading={savingPassword}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {/* Danger Zone */}
      <Card className="border-rose-200/80 dark:border-rose-900/40">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h2 className="text-base font-semibold text-rose-700 dark:text-rose-400">
                Delete Account
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Permanently remove your account, transactions, categories, and budgets.
              </p>
            </div>
          </div>
          <Button variant="danger" onClick={() => setDeleteModalOpen(true)}>
            Delete Account
          </Button>
        </div>
      </Card>

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Delete Account Permanently"
        subtitle="Enter your password to confirm irreversible account deletion."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <input
            type="password"
            required
            placeholder="Confirm your password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setDeleteModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={deletingAccount}>
              Confirm Deletion
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
