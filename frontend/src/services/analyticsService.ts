import { api } from './api';
import type {
  AnalyticsOverview,
  CurrencyCode,
  MonthlyTrendPoint,
  TransactionType,
  YearlyTrendPoint,
} from '../types';

export const analyticsService = {
  async getOverview(params?: {
    period?: 'weekly' | 'monthly' | 'yearly' | 'all';
    startDate?: string;
    endDate?: string;
    categoryId?: string;
  }): Promise<AnalyticsOverview> {
    const clean = Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<{ data: AnalyticsOverview }>('/analytics/overview', {
      params: clean,
    });
    return data.data;
  },

  async getCategories(params?: {
    period?: 'weekly' | 'monthly' | 'yearly' | 'all';
    startDate?: string;
    endDate?: string;
    type?: TransactionType;
    categoryId?: string;
  }) {
    const clean = Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<{
      data: {
        baseCurrency: CurrencyCode;
        total: string;
        breakdown: Array<{
          categoryId: string;
          name: string;
          icon: string;
          color: string;
          type: TransactionType;
          amount: string;
          percentage: number;
          count: number;
        }>;
      };
    }>('/analytics/categories', { params: clean });
    return data.data;
  },

  async getMonthly(params?: { months?: number; categoryId?: string }) {
    const clean = Object.fromEntries(
      Object.entries(params || {}).filter(([, v]) => v !== '' && v !== undefined)
    );
    const { data } = await api.get<{
      data: { baseCurrency: CurrencyCode; series: MonthlyTrendPoint[] };
    }>('/analytics/monthly', { params: clean });
    return data.data;
  },

  async getYearly() {
    const { data } = await api.get<{
      data: { baseCurrency: CurrencyCode; series: YearlyTrendPoint[] };
    }>('/analytics/yearly');
    return data.data;
  },
};
