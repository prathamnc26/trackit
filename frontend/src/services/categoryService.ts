import { api } from './api';
import type { Category, TransactionType } from '../types';

export const categoryService = {
  async list(params?: { type?: TransactionType; includeArchived?: boolean }): Promise<Category[]> {
    const { data } = await api.get<{ data: Category[] }>('/categories', { params });
    return data.data;
  },

  async create(payload: {
    name: string;
    type: TransactionType;
    icon: string;
    color: string;
  }): Promise<Category> {
    const { data } = await api.post<{ data: Category }>('/categories', payload);
    return data.data;
  },

  async update(
    id: string,
    payload: { name?: string; icon?: string; color?: string; isArchived?: boolean }
  ): Promise<Category> {
    const { data } = await api.put<{ data: Category }>(`/categories/${id}`, payload);
    return data.data;
  },

  async remove(
    id: string,
    options?: { reassignTo?: string; archive?: boolean }
  ): Promise<{ message: string; archived?: boolean }> {
    const params: Record<string, string> = {};
    if (options?.reassignTo) params.reassignTo = options.reassignTo;
    if (options?.archive) params.archive = 'true';
    const { data } = await api.delete(`/categories/${id}`, { params });
    return data;
  },
};
