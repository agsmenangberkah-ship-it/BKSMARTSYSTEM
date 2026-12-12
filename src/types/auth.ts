import type { BkDashboardAnalytics } from './coreBk';

export type RoleCode =
  | 'SUPER_ADMIN'
  | 'ADMIN_SEKOLAH'
  | 'KEPALA_SEKOLAH'
  | 'GURU_BK'
  | 'WALI_KELAS'
  | 'GURU_MAPEL'
  | 'SISWA'
  | 'ORANG_TUA';

export interface AuthUser {
  id: number;
  username: string;
  email: string | null;
  full_name: string;
  role_id: number;
  role_code: RoleCode;
  role_name: string;
}

export interface LoginPayload {
  access_token: string;
  csrf_token: string;
  token_type: 'Bearer';
  expires_in: number;
  user: AuthUser;
  permissions: string[];
}

export interface RoleDefinition {
  id: number;
  code: RoleCode;
  name: string;
  description: string;
  is_system: boolean;
  permission_count: number;
  permissions: string[];
}

export interface PermissionDefinition {
  id: number;
  code: string;
  module: string;
  name: string;
  description: string;
}

export interface AuditLogItem {
  id: number;
  user_id: number | null;
  username: string | null;
  full_name: string | null;
  action: string;
  entity_type: string | null;
  entity_id: number | null;
  ip_address: string | null;
  created_at: string;
}

export interface DashboardMetric {
  key: string;
  label: string;
  value: number;
  note: string;
}

export interface RoadmapMilestone {
  milestone: string;
  title: string;
  status: 'active' | 'planned';
}

export interface DashboardSummary {
  role_code: RoleCode;
  role_name: string;
  milestone: string;
  metrics: DashboardMetric[];
  bk_analytics?: BkDashboardAnalytics | null;
  roadmap: RoadmapMilestone[];
}

export interface PreviewAccountInfo {
  username: string;
  role_code: RoleCode;
  role_name: string;
  full_name: string;
}

export interface PreviewBootstrapStatus {
  mode: 'preview';
  requires_bootstrap: boolean;
  preview_accounts: PreviewAccountInfo[];
}
