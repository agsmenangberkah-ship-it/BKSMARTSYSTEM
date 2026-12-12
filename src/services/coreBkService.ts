import { apiRequest } from './apiClient';
import type { PaginatedData } from '../types/api';
import type {
  BkCaseDetail,
  BkCaseItem,
  BkServiceItem,
  CaseCategoryItem,
  CaseNoteItem,
  CounselingParticipantItem,
  CounselingSessionItem,
  FollowUpItem,
  MonitoringItem,
  ProblemReportItem,
} from '../types/coreBk';

function toQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v) !== '') {
      sp.set(k, String(v));
    }
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const coreBkService = {
  // 1. Kategori Masalah
  async listCategories(includeInactive = false): Promise<CaseCategoryItem[]> {
    const res = await apiRequest<{ items: CaseCategoryItem[] }>(
      `/bk/categories${toQuery({ include_inactive: includeInactive ? 1 : 0 })}`
    );
    return res.data.items;
  },

  async createCategory(payload: Partial<CaseCategoryItem>): Promise<{ id: number; code: string; name: string }> {
    const res = await apiRequest<{ id: number; code: string; name: string }>('/bk/categories', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateCategory(id: number, payload: Partial<CaseCategoryItem>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/bk/categories/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },

  async deleteCategory(id: number): Promise<void> {
    await apiRequest(`/bk/categories/${id}`, { method: 'DELETE' });
  },

  // 2. Laporan Masalah
  async listProblemReports(params: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    urgency?: string;
    category_id?: number | string;
    student_id?: number;
  } = {}): Promise<PaginatedData<ProblemReportItem>> {
    const res = await apiRequest<PaginatedData<ProblemReportItem>>(
      `/bk/problem-reports${toQuery(params)}`
    );
    return res.data;
  },

  async createProblemReport(payload: {
    student_id: number;
    category_id: number;
    report_date: string;
    reporter_type: string;
    reporter_name?: string;
    title: string;
    description: string;
    urgency: string;
  }): Promise<{ id: number; report_number: string; status: string }> {
    const res = await apiRequest<{ id: number; report_number: string; status: string }>(
      '/bk/problem-reports',
      { method: 'POST', body: payload }
    );
    return res.data;
  },

  async updateProblemReport(
    id: number,
    payload: { status?: string; urgency?: string; review_notes?: string; convert_to_case?: boolean }
  ): Promise<{ id: number; status: string; converted_case_id: number | null }> {
    const res = await apiRequest<{ id: number; status: string; converted_case_id: number | null }>(
      `/bk/problem-reports/${id}`,
      { method: 'PUT', body: payload }
    );
    return res.data;
  },

  // 3. Kasus BK
  async listCases(params: {
    page?: number;
    limit?: number;
    search?: string;
    category_id?: number | string;
    priority?: string;
    status?: string;
    active_only?: number;
    grade_level?: string;
    class_id?: number | string;
    student_id?: number;
    date_from?: string;
    date_to?: string;
  } = {}): Promise<PaginatedData<BkCaseItem>> {
    const res = await apiRequest<PaginatedData<BkCaseItem>>(`/bk/cases${toQuery(params)}`);
    return res.data;
  },

  async getCaseDetail(id: number): Promise<BkCaseDetail> {
    const res = await apiRequest<BkCaseDetail>(`/bk/cases/${id}`);
    return res.data;
  },

  async createCase(payload: {
    student_id: number;
    category_id: number;
    problem_report_id?: number | null;
    title: string;
    initial_description: string;
    identification?: string;
    initial_assessment?: string;
    priority: string;
  }): Promise<{ id: number; case_number: string; status: string }> {
    const res = await apiRequest<{ id: number; case_number: string; status: string }>('/bk/cases', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateCase(id: number, payload: Record<string, unknown>): Promise<{ id: number; status: string }> {
    const res = await apiRequest<{ id: number; status: string }>(`/bk/cases/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },

  // 4. Catatan Kasus (Sensitif)
  async listCaseNotes(caseId: number): Promise<CaseNoteItem[]> {
    const res = await apiRequest<{ items: CaseNoteItem[] }>(`/bk/cases/${caseId}/notes`);
    return res.data.items;
  },

  async createCaseNote(
    caseId: number,
    payload: { note_type: string; note_content: string; is_confidential: boolean }
  ): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/bk/cases/${caseId}/notes`, {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async deleteCaseNote(caseId: number, noteId: number): Promise<void> {
    await apiRequest(`/bk/cases/${caseId}/notes/${noteId}`, { method: 'DELETE' });
  },

  // 5. Konseling Individu & Kelompok (Sensitif)
  async listCounseling(params: {
    page?: number;
    limit?: number;
    session_type?: string;
    student_id?: number;
    case_id?: number;
    search?: string;
  } = {}): Promise<PaginatedData<CounselingSessionItem>> {
    const res = await apiRequest<PaginatedData<CounselingSessionItem>>(
      `/bk/counseling${toQuery(params)}`
    );
    return res.data;
  },

  async createCounseling(payload: Record<string, unknown>): Promise<{ id: number; session_number: string }> {
    const res = await apiRequest<{ id: number; session_number: string }>('/bk/counseling', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateCounseling(id: number, payload: Record<string, unknown>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/bk/counseling/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },

  async deleteCounseling(id: number): Promise<void> {
    await apiRequest(`/bk/counseling/${id}`, { method: 'DELETE' });
  },

  async addCounselingParticipant(
    sessionId: number,
    payload: { student_id: number; attendance_status?: string; participant_note?: string }
  ): Promise<CounselingParticipantItem[]> {
    const res = await apiRequest<{ participants: CounselingParticipantItem[] }>(
      `/bk/counseling/${sessionId}/participants`,
      { method: 'POST', body: payload }
    );
    return res.data.participants;
  },

  async removeCounselingParticipant(sessionId: number, studentId: number): Promise<CounselingParticipantItem[]> {
    const res = await apiRequest<{ participants: CounselingParticipantItem[] }>(
      `/bk/counseling/${sessionId}/participants/${studentId}`,
      { method: 'DELETE' }
    );
    return res.data.participants;
  },

  // 6. Layanan BK
  async listServices(params: {
    page?: number;
    limit?: number;
    service_type?: string;
    case_id?: number;
    class_id?: number;
    search?: string;
  } = {}): Promise<PaginatedData<BkServiceItem>> {
    const res = await apiRequest<PaginatedData<BkServiceItem>>(`/bk/services${toQuery(params)}`);
    return res.data;
  },

  async createService(payload: Record<string, unknown>): Promise<{ id: number; service_number: string }> {
    const res = await apiRequest<{ id: number; service_number: string }>('/bk/services', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateService(id: number, payload: Record<string, unknown>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/bk/services/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },

  // 7. Tindak Lanjut
  async listFollowUps(params: {
    page?: number;
    limit?: number;
    status?: string;
    case_id?: number;
    due_before?: string;
  } = {}): Promise<PaginatedData<FollowUpItem>> {
    const res = await apiRequest<PaginatedData<FollowUpItem>>(`/bk/follow-ups${toQuery(params)}`);
    return res.data;
  },

  async createFollowUp(payload: Record<string, unknown>): Promise<{ id: number; status: string }> {
    const res = await apiRequest<{ id: number; status: string }>('/bk/follow-ups', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateFollowUp(id: number, payload: Record<string, unknown>): Promise<{ id: number; status: string }> {
    const res = await apiRequest<{ id: number; status: string }>(`/bk/follow-ups/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },

  // 8. Monitoring
  async listMonitoring(params: {
    page?: number;
    limit?: number;
    case_id?: number;
    status_progress?: string;
  } = {}): Promise<PaginatedData<MonitoringItem>> {
    const res = await apiRequest<PaginatedData<MonitoringItem>>(`/bk/monitoring${toQuery(params)}`);
    return res.data;
  },

  async createMonitoring(payload: Record<string, unknown>): Promise<{ id: number; status_progress: string }> {
    const res = await apiRequest<{ id: number; status_progress: string }>('/bk/monitoring', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateMonitoring(id: number, payload: Record<string, unknown>): Promise<{ id: number; status_progress: string }> {
    const res = await apiRequest<{ id: number; status_progress: string }>(`/bk/monitoring/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },
};
