import { api } from './api';
import type { CurrencyCode, PaymentMethod, Transaction, TransactionType } from '../types';

export interface TransactionFilters {
  page?: number;
  limit?: number;
  search?: string;
  type?: TransactionType | '';
  categoryId?: string;
  paymentMethod?: PaymentMethod | '';
  currency?: CurrencyCode | '';
  startDate?: string;
  endDate?: string;
  sortBy?: 'date' | 'amount' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface TransactionPayload {
  title: string;
  amount: string;
  type: TransactionType;
  categoryId: string;
  currency: CurrencyCode;
  date: string;
  paymentMethod: PaymentMethod;
  notes?: string;
  tags?: string[];
  manualExchangeRate?: string;
}

export const transactionService = {
  async list(filters: TransactionFilters = {}) {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    );
    const { data } = await api.get<{
      data: {
        items: Transaction[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
        baseCurrency: CurrencyCode;
      };
    }>('/transactions', { params });
    return data.data;
  },

  async getById(id: string): Promise<Transaction> {
    const { data } = await api.get<{ data: Transaction }>(`/transactions/${id}`);
    return data.data;
  },

  async create(payload: TransactionPayload): Promise<Transaction> {
    const { data } = await api.post<{ data: Transaction }>('/transactions', payload);
    return data.data;
  },

  async update(id: string, payload: Partial<TransactionPayload>): Promise<Transaction> {
    const { data } = await api.put<{ data: Transaction }>(`/transactions/${id}`, payload);
    return data.data;
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/transactions/${id}`);
  },
};
