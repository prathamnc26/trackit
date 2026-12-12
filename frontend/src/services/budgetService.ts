import { api } from './api';
import type { Budget, BudgetAlert, CurrencyCode } from '../types';

export const budgetService = {
  async list(month: string) {
    const { data } = await api.get<{
      data: {
        month: string;
        baseCurrency: CurrencyCode;
        totalMonthlyExpense: string;
        budgets: Budget[];
        alerts: BudgetAlert[];
      };
    }>('/budgets', { params: { month } });
    return data.data;
  },

  async create(payload: {
    categoryId: string | null;
    month: string;
    amount: string;
    warningThreshold?: number;
    criticalThreshold?: number;
  }) {
    const { data } = await api.post<{ data: Budget }>('/budgets', payload);
    return data.data;
  },

  async update(
    id: string,
    payload: {
      amount?: string;
      warningThreshold?: number;
      criticalThreshold?: number;
    }
  ) {
    const { data } = await api.put<{ data: Budget }>(`/budgets/${id}`, payload);
    return data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/budgets/${id}`);
  },
};
