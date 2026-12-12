import type { PaginatedData } from '../types/api';
import type {
  AcademicYearItem,
  ClassItem,
  MajorItem,
  ParentItem,
  ParentStudentLink,
  SchoolProfile,
  SemesterName,
  StudentDetail,
  StudentListItem,
  TeacherItem,
} from '../types/masterData';
import { apiRequest } from './apiClient';

function toQuery(params: Record<string, string | number | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      qs.set(key, String(value));
    }
  }
  const built = qs.toString();
  return built ? `?${built}` : '';
}

export const masterDataService = {
  // ── 1. Profil Sekolah ──
  async getSchoolProfile(): Promise<SchoolProfile> {
    const res = await apiRequest<SchoolProfile>('/school');
    return res.data;
  },

  async updateSchoolProfile(payload: Partial<SchoolProfile>): Promise<SchoolProfile> {
    const res = await apiRequest<SchoolProfile>('/school', { method: 'PUT', body: payload });
    return res.data;
  },

  // ── 2. Tahun Pelajaran & Semester ──
  async listAcademicYears(): Promise<AcademicYearItem[]> {
    const res = await apiRequest<{ items: AcademicYearItem[] }>('/academic-years');
    return res.data.items;
  },

  async createAcademicYear(payload: {
    start_year: number;
    end_year: number;
    name?: string;
    is_active?: boolean;
    active_semester?: SemesterName;
  }): Promise<{ id: number; name: string; is_active: boolean }> {
    const res = await apiRequest<{ id: number; name: string; is_active: boolean }>('/academic-years', {
      method: 'POST',
      body: payload,
    });
    return res.data;
  },

  async updateAcademicYear(
    id: number,
    payload: {
      start_year?: number;
      end_year?: number;
      name?: string;
      is_active?: boolean;
      active_semester?: SemesterName;
    }
  ): Promise<{ id: number; name: string; is_active: boolean }> {
    const res = await apiRequest<{ id: number; name: string; is_active: boolean }>(`/academic-years/${id}`, {
      method: 'PUT',
      body: payload,
    });
    return res.data;
  },

  async deactivateAcademicYear(id: number): Promise<void> {
    await apiRequest(`/academic-years/${id}`, { method: 'DELETE' });
  },

  // ── 3. Jurusan / Kompetensi ──
  async listMajors(search?: string): Promise<MajorItem[]> {
    const res = await apiRequest<{ items: MajorItem[] }>(`/majors${toQuery({ search })}`);
    return res.data.items;
  },

  async createMajor(payload: Partial<MajorItem>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>('/majors', { method: 'POST', body: payload });
    return res.data;
  },

  async updateMajor(id: number, payload: Partial<MajorItem>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/majors/${id}`, { method: 'PUT', body: payload });
    return res.data;
  },

  async deleteMajor(id: number): Promise<void> {
    await apiRequest(`/majors/${id}`, { method: 'DELETE' });
  },

  // ── 4. Kelas / Rombel ──
  async listClasses(filters?: {
    education_level?: string;
    grade_level?: string;
    search?: string;
  }): Promise<ClassItem[]> {
    const res = await apiRequest<{ items: ClassItem[] }>(`/classes${toQuery(filters ?? {})}`);
    return res.data.items;
  },

  async createClass(payload: {
    education_level: string;
    grade_level: string;
    rombel: string;
    name?: string;
    major_id?: number | null;
    capacity?: number | null;
    homeroom_teacher_id?: number | null;
  }): Promise<{ id: number; name: string }> {
    const res = await apiRequest<{ id: number; name: string }>('/classes', { method: 'POST', body: payload });
    return res.data;
  },

  async updateClass(
    id: number,
    payload: {
      education_level?: string;
      grade_level?: string;
      rombel?: string;
      name?: string;
      major_id?: number | null;
      capacity?: number | null;
      homeroom_teacher_id?: number | null;
      is_active?: boolean;
    }
  ): Promise<{ id: number; name: string }> {
    const res = await apiRequest<{ id: number; name: string }>(`/classes/${id}`, { method: 'PUT', body: payload });
    return res.data;
  },

  async deleteClass(id: number): Promise<void> {
    await apiRequest(`/classes/${id}`, { method: 'DELETE' });
  },

  // ── 5. Data Guru ──
  async listTeachers(filters?: {
    page?: number;
    limit?: number;
    search?: string;
    subject?: string;
    status?: string;
  }): Promise<PaginatedData<TeacherItem>> {
    const res = await apiRequest<PaginatedData<TeacherItem>>(`/teachers${toQuery(filters ?? {})}`);
    return res.data;
  },

  async createTeacher(payload: Partial<TeacherItem>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>('/teachers', { method: 'POST', body: payload });
    return res.data;
  },

  async updateTeacher(id: number, payload: Partial<TeacherItem>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/teachers/${id}`, { method: 'PUT', body: payload });
    return res.data;
  },

  async deleteTeacher(id: number): Promise<void> {
    await apiRequest(`/teachers/${id}`, { method: 'DELETE' });
  },

  // ── 6. Data Siswa ──
  async listStudents(filters?: {
    page?: number;
    limit?: number;
    search?: string;
    grade_level?: string;
    class_id?: number | string;
    rombel?: string;
    gender?: string;
    status?: string;
  }): Promise<PaginatedData<StudentListItem>> {
    const res = await apiRequest<PaginatedData<StudentListItem>>(`/students${toQuery(filters ?? {})}`);
    return res.data;
  },

  async getStudentDetail(id: number): Promise<StudentDetail> {
    const res = await apiRequest<StudentDetail>(`/students/${id}`);
    return res.data;
  },

  async createStudent(payload: Record<string, unknown>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>('/students', { method: 'POST', body: payload });
    return res.data;
  },

  async updateStudent(id: number, payload: Record<string, unknown>): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/students/${id}`, { method: 'PUT', body: payload });
    return res.data;
  },

  async deleteStudent(id: number): Promise<void> {
    await apiRequest(`/students/${id}`, { method: 'DELETE' });
  },

  // ── 7. Data Orang Tua / Wali ──
  async listParents(filters?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<PaginatedData<ParentItem>> {
    const res = await apiRequest<PaginatedData<ParentItem>>(`/parents${toQuery(filters ?? {})}`);
    return res.data;
  },

  async createParent(payload: Partial<ParentItem> & { student_links?: ParentStudentLink[] }): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>('/parents', { method: 'POST', body: payload });
    return res.data;
  },

  async updateParent(
    id: number,
    payload: Partial<ParentItem> & { student_links?: ParentStudentLink[] }
  ): Promise<{ id: number }> {
    const res = await apiRequest<{ id: number }>(`/parents/${id}`, { method: 'PUT', body: payload });
    return res.data;
  },

  async deleteParent(id: number): Promise<void> {
    await apiRequest(`/parents/${id}`, { method: 'DELETE' });
  },
};
