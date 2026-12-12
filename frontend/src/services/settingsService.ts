import { api } from './api';
import type { CurrencyCode, UserPreferences } from '../types';

export const settingsService = {
  async get(): Promise<UserPreferences> {
    const { data } = await api.get<{ data: UserPreferences }>('/settings');
    return data.data;
  },

  async update(payload: Partial<UserPreferences>) {
    const { data } = await api.put<{
      data: UserPreferences;
      currencyChanged?: boolean;
      note?: string;
    }>('/settings', payload);
    return data;
  },
};

export const currencyService = {
  async getRates(base: CurrencyCode, refresh = false) {
    const { data } = await api.get<{
      data: {
        baseCurrency: CurrencyCode;
        rates: Record<string, string>;
        source: string;
        fetchedAt: string;
        isFallback: boolean;
      };
    }>('/currencies/rates', { params: { base, refresh: refresh ? 'true' : undefined } });
    return data.data;
  },
};

export const exportService = {
  async download(
    format: 'csv' | 'excel-csv' | 'pdf',
    filters: {
      startDate?: string;
      endDate?: string;
      type?: string;
      categoryId?: string;
      currency?: string;
    }
  ) {
    const params = Object.fromEntries(
      Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined)
    );
    const response = await api.get(`/exports/${format}`, {
      params,
      responseType: 'blob',
    });

    const ext = format === 'pdf' ? 'pdf' : 'csv';
    const filename =
      format === 'excel-csv'
        ? `trackit-transactions-excel.${ext}`
        : format === 'pdf'
          ? `trackit-financial-summary.${ext}`
          : `trackit-transactions.${ext}`;

    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};
