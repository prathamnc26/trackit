import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PiggyBank,
  Plus,
  Settings,
  Sun,
  Tags,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { settingsService } from '../services/settingsService';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { Button } from '../components/ui/Button';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, preferences, setPreferences, logout } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  const toggleTheme = async () => {
    const next = resolvedTheme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      const res = await settingsService.update({ theme: next });
      setPreferences(res.data);
    } catch {
      // Local theme state still updates even if network sync fails
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const baseCurrency = preferences?.baseCurrency || 'USD';

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 bg-white lg:flex dark:border-zinc-800/80 dark:bg-zinc-900">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200/70 px-5 dark:border-zinc-800/70">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-indigo-600">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight">TrackIt</span>
            <span className="block text-[11px] font-medium text-slate-500 dark:text-zinc-400">
              Personal Finance
            </span>
          </div>
        </div>

        <div className="p-4">
          <Button
            onClick={() => setQuickAddOpen(true)}
            className="w-full justify-center"
            size="md"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800/80 dark:hover:text-zinc-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200/70 p-4 dark:border-zinc-800/70">
          <div className="mb-3 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-zinc-800/60">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
                {user?.name}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                Base: {baseCurrency}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 dark:text-zinc-400 dark:hover:bg-zinc-700"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-zinc-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md lg:hidden dark:border-zinc-800/80 dark:bg-zinc-900/90">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-indigo-600">
            <Wallet className="h-4 w-4" />
          </div>
          <span className="text-base font-bold tracking-tight">TrackIt</span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 dark:bg-zinc-800 dark:text-zinc-300">
            {baseCurrency}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-3.5 py-5 mb-safe-nav sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
          <Outlet context={{ refreshTick, openQuickAdd: () => setQuickAddOpen(true) }} />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 px-2 pt-1.5 pb-safe backdrop-blur-md lg:hidden dark:border-zinc-800/90 dark:bg-zinc-900/95"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-center">
          <NavLink
            to="/dashboard"
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
                isActive
                  ? 'text-slate-900 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-zinc-400'
              }`
            }
          >
            <LayoutDashboard className="h-5 w-5" />
            <span>Home</span>
          </NavLink>

          <NavLink
            to="/transactions"
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
                isActive
                  ? 'text-slate-900 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-zinc-400'
              }`
            }
          >
            <ArrowLeftRight className="h-5 w-5" />
            <span>History</span>
          </NavLink>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              aria-label="Quick add transaction"
              className="flex h-12 w-12 -translate-y-2 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-lg transition-transform active:scale-95 dark:bg-indigo-600"
            >
              <Plus className="h-6 w-6" />
            </button>
          </div>

          <NavLink
            to="/budgets"
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
                isActive
                  ? 'text-slate-900 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-zinc-400'
              }`
            }
          >
            <PiggyBank className="h-5 w-5" />
            <span>Budgets</span>
          </NavLink>

          <NavLink
            to="/analytics"
            className={({ isActive }) =>
              `flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-medium ${
                isActive
                  ? 'text-slate-900 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-zinc-400'
              }`
            }
          >
            <BarChart3 className="h-5 w-5" />
            <span>Insights</span>
          </NavLink>
        </div>
      </nav>

      {/* Mobile Drawer Menu (full feature parity: Categories, Settings, Logout) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="ml-auto flex h-full w-72 max-w-[85vw] flex-col bg-white p-5 shadow-2xl dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900 dark:text-zinc-100">{user?.name}</p>
                <p className="text-xs text-slate-500 dark:text-zinc-400">{user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-indigo-600'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </nav>

            <Button
              variant="outline"
              onClick={handleLogout}
              className="mt-4 w-full justify-center text-rose-600 dark:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </div>
        </div>
      )}

      <TransactionModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onSaved={() => setRefreshTick((n) => n + 1)}
      />
    </div>
  );
}
