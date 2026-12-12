export type CurrencyCode =
  | 'INR'
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'AED'
  | 'JPY'
  | 'SGD'
  | 'AUD'
  | 'CAD';

export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'Cash'
  | 'Card'
  | 'Bank Transfer'
  | 'UPI'
  | 'Digital Wallet'
  | 'Other';

export type ThemePreference = 'light' | 'dark' | 'system';
export type DateFormatPreference = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export type NumberFormatPreference = 'en-US' | 'en-IN' | 'de-DE';

export interface CurrencyMeta {
  code: CurrencyCode;
  name: string;
  symbol: string;
  decimals: number;
  defaultLocale: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  _id: string;
  userId: string;
  baseCurrency: CurrencyCode;
  theme: ThemePreference;
  dateFormat: DateFormatPreference;
  numberFormat: NumberFormatPreference;
  language: 'en';
  budgetWarningThreshold: number;
  budgetCriticalThreshold: number;
  notifications: {
    budgetAlerts: boolean;
    weeklySummary: boolean;
    currencyUpdates: boolean;
  };
}

export interface Category {
  _id: string;
  name: string;
  type: TransactionType;
  icon: string;
  color: string;
  isDefault: boolean;
  isArchived: boolean;
  transactionCount?: number;
  monthlyTotal?: string;
  baseCurrency?: CurrencyCode;
}

export interface Transaction {
  _id: string;
  title: string;
  type: TransactionType;
  categoryId: Category | string;
  originalAmount: string;
  originalCurrency: CurrencyCode;
  baseCurrencyAtEntry: CurrencyCode;
  exchangeRate: string;
  convertedAmount: string;
  reportingAmount: string;
  reportingCurrency: CurrencyCode;
  isHistoricalSnapshot: boolean;
  rateDate: string;
  rateSource: string;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
  tags: string[];
  createdAt: string;
}

export interface Budget {
  _id: string;
  categoryId: Category | null;
  month: string;
  amount: string;
  currency: CurrencyCode;
  baseCurrency: CurrencyCode;
  limitInBase: string;
  spent: string;
  remaining: string;
  utilization: number;
  status: 'ok' | 'warning' | 'critical' | 'exceeded';
  warningThreshold: number;
  criticalThreshold: number;
}

export interface BudgetAlert {
  budgetId: string;
  name: string;
  status: 'warning' | 'critical' | 'exceeded';
  utilization: number;
  spent: string;
  limit: string;
}

export interface AnalyticsOverview {
  baseCurrency: CurrencyCode;
  range: { start: string; end: string };
  summary: {
    totalIncome: string;
    totalExpenses: string;
    availableBalance: string;
    savings: string;
    savingsRate: number;
    monthlySpending: string;
    monthlyIncome: string;
    avgDailyExpense: string;
    transactionCount: number;
    expenseDeltaPct: number | null;
    incomeDeltaPct: number | null;
  };
  budgetUtilization: {
    totalLimit: string;
    totalSpent: string;
    overallPercentage: number;
    items: Array<{
      id: string;
      month: string;
      categoryId: string | null;
      categoryName: string;
      categoryColor: string;
      limit: string;
      spent: string;
      remaining: string;
      utilization: number;
      status: 'ok' | 'warning' | 'critical' | 'exceeded';
      warningThreshold: number;
      criticalThreshold: number;
    }>;
  };
  spendingByCategory: Array<{
    categoryId: string;
    name: string;
    icon: string;
    color: string;
    amount: string;
    percentage: number;
    count: number;
  }>;
  recentTransactions: Transaction[];
}

export interface MonthlyTrendPoint {
  month: string;
  label: string;
  income: number;
  expenses: number;
  savings: number;
}

export interface YearlyTrendPoint {
  year: string;
  income: number;
  expenses: number;
  savings: number;
  count: number;
}
