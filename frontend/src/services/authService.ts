import { api } from './api';
import type { CurrencyCode, User, UserPreferences } from '../types';

export interface AuthResponse {
  user: User;
  preferences: UserPreferences;
  accessToken?: string;
}

export const authService = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    baseCurrency: CurrencyCode;
  }): Promise<AuthResponse> {
    const { data } = await api.post<{ data: AuthResponse }>('/auth/register', payload);
    return data.data;
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    const { data } = await api.post<{ data: AuthResponse }>('/auth/login', payload);
    return data.data;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async getMe(): Promise<AuthResponse> {
    const { data } = await api.get<{ data: AuthResponse }>('/auth/me');
    return data.data;
  },

  async forgotPassword(email: string): Promise<{
    message: string;
    devPreview?: { resetUrl: string; token: string };
  }> {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  },

  async resetPassword(payload: { token: string; password: string }): Promise<{ message: string }> {
    const { data } = await api.post('/auth/reset-password', payload);
    return data;
  },

  async updateProfile(payload: { name: string; email: string }): Promise<{ user: User }> {
    const { data } = await api.put<{ data: { user: User } }>('/auth/profile', payload);
    return data.data;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const { data } = await api.put('/auth/password', payload);
    return data;
  },

  async deleteAccount(password: string): Promise<{ message: string }> {
    const { data } = await api.delete('/auth/account', { data: { password } });
    return data;
  },
};
