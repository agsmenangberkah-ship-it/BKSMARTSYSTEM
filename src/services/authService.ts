import { ENV } from '../config/env';
import type {
  AuthUser,
  LoginPayload,
  PreviewBootstrapStatus,
} from '../types/auth';
import { apiRequest } from './apiClient';

export const authService = {
  async login(identifier: string, password: string): Promise<LoginPayload> {
    const res = await apiRequest<LoginPayload>('/auth/login', {
      method: 'POST',
      body: { identifier, password },
      skipAuthRefresh: true,
    });
    return res.data;
  },

  async logout(): Promise<void> {
    await apiRequest<Record<string, never>>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    });
  },

  async me(): Promise<{ user: AuthUser; permissions: string[] }> {
    const res = await apiRequest<{ user: AuthUser; permissions: string[] }>('/auth/me');
    return res.data;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<string> {
    const res = await apiRequest<Record<string, never>>('/auth/change-password', {
      method: 'POST',
      body: {
        current_password: currentPassword,
        new_password: newPassword,
      },
    });
    return res.message;
  },

  async getPreviewBootstrapStatus(): Promise<PreviewBootstrapStatus | null> {
    if (ENV.appMode !== 'preview') {
      return null;
    }
    try {
      const res = await apiRequest<PreviewBootstrapStatus>('/auth/bootstrap-status', {
        skipAuthRefresh: true,
      });
      return res.data;
    } catch {
      return null;
    }
  },

  async bootstrapPreviewPassword(password: string, confirmPassword: string): Promise<string> {
    const res = await apiRequest<{ initialized: boolean }>('/auth/bootstrap', {
      method: 'POST',
      body: {
        password,
        confirm_password: confirmPassword,
      },
      skipAuthRefresh: true,
    });
    return res.message;
  },
};
