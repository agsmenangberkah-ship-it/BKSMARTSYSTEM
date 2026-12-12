import type { PaginationMeta } from '../types/api';
import type {
  AuditLogItem,
  DashboardSummary,
  PermissionDefinition,
  RoleDefinition,
} from '../types/auth';
import type { SchoolBranding } from '../types/branding';
import { apiRequest } from './apiClient';

export const foundationService = {
  async getBranding(): Promise<SchoolBranding> {
    const res = await apiRequest<SchoolBranding>('/branding', {
      skipAuthRefresh: true,
    });
    return res.data;
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    const res = await apiRequest<DashboardSummary>('/dashboard/summary');
    return res.data;
  },

  async getRoles(): Promise<RoleDefinition[]> {
    const res = await apiRequest<{ roles: RoleDefinition[] }>('/roles');
    return res.data.roles;
  },

  async getPermissions(): Promise<PermissionDefinition[]> {
    const res = await apiRequest<{ permissions: PermissionDefinition[] }>('/permissions');
    return res.data.permissions;
  },

  async getAuditLogs(params: {
    page?: number;
    limit?: number;
    action?: string;
  }): Promise<{ items: AuditLogItem[]; pagination: PaginationMeta }> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.action) query.set('action', params.action);
    const qs = query.toString();
    const res = await apiRequest<{ items: AuditLogItem[]; pagination: PaginationMeta }>(
      `/audit-logs${qs ? `?${qs}` : ''}`
    );
    return res.data;
  },
};
