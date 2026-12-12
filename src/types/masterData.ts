export type EducationLevel = 'SD' | 'SMP' | 'SMA' | 'SMK';
export type SemesterName = 'Ganjil' | 'Genap';
export type StudentStatus = 'aktif' | 'lulus' | 'pindah' | 'keluar' | 'cuti';
export type ParentRelationship = 'Ayah' | 'Ibu' | 'Wali';

export const GRADES_BY_LEVEL: Record<EducationLevel, string[]> = {
  SD: ['1', '2', '3', '4', '5', '6'],
  SMP: ['VII', 'VIII', 'IX'],
  SMA: ['X', 'XI', 'XII'],
  SMK: ['X', 'XI', 'XII'],
};

export interface SchoolProfile {
  id: number;
  school_name: string;
  education_level: EducationLevel;
  npsn: string | null;
  nss: string | null;
  address: string | null;
  village: string | null;
  district: string | null;
  regency: string | null;
  province: string | null;
  postal_code: string | null;
  phone: string | null;
  email: string | null;
  website: string;
  principal_name: string | null;
  principal_nip: string | null;
  logo_path: string;
  updated_at?: string;
}

export interface SemesterItem {
  id: number;
  academic_year_id: number;
  name: SemesterName;
  is_active: boolean;
  start_date: string | null;
  end_date: string | null;
}

export interface AcademicYearItem {
  id: number;
  name: string;
  start_year: number;
  end_year: number;
  is_active: boolean;
  semesters: SemesterItem[];
  created_at?: string;
  updated_at?: string;
}

export interface MajorItem {
  id: number;
  code: string;
  name: string;
  education_level: EducationLevel;
  description: string | null;
  is_active: boolean;
}

export interface ClassItem {
  id: number;
  education_level: EducationLevel;
  grade_level: string;
  rombel: string;
  name: string;
  major_id: number | null;
  major_code: string | null;
  major_name: string | null;
  capacity: number | null;
  is_active: boolean;
  homeroom_teacher_id: number | null;
  homeroom_teacher_name: string | null;
  active_academic_year_id: number | null;
  active_academic_year_name: string | null;
  student_count: number;
}

export interface TeacherItem {
  id: number;
  user_id: number | null;
  linked_username?: string | null;
  nip: string | null;
  nuptk: string | null;
  full_name: string;
  front_title: string | null;
  back_title: string | null;
  gender: 'L' | 'P';
  birth_place: string | null;
  birth_date: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  employment_status: string;
  subject: string | null;
  school_role: string;
  is_active: boolean;
}

export interface StudentListItem {
  id: number;
  nis: string;
  nisn: string | null;
  full_name: string;
  nickname: string | null;
  gender: 'L' | 'P';
  status: StudentStatus;
  phone: string | null;
  entry_year: number;
  current_class_id: number | null;
  class_name: string | null;
  grade_level: string | null;
  rombel: string | null;
}

export interface StudentParentDetail {
  id: number;
  full_name: string;
  nik: string | null;
  gender: 'L' | 'P';
  occupation: string | null;
  education: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  relationship: ParentRelationship;
  is_primary_contact: boolean;
  is_primary_guardian: boolean;
}

export interface StudentClassHistoryItem {
  id: number;
  academic_year_id: number;
  academic_year_name: string;
  class_id: number;
  class_name: string;
  homeroom_teacher_id: number | null;
  homeroom_teacher_name: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  notes: string | null;
}

export interface StudentDetail extends StudentListItem {
  user_id: number | null;
  nik: string | null;
  birth_place: string | null;
  birth_date: string | null;
  religion: string | null;
  email: string | null;
  address: string | null;
  rt: string | null;
  rw: string | null;
  village: string | null;
  district: string | null;
  regency: string | null;
  province: string | null;
  postal_code: string | null;
  exam_number: string | null;
  photo_path: string | null;
  admin_notes: string | null;
  education_level: EducationLevel | null;
  parents: StudentParentDetail[];
  class_histories: StudentClassHistoryItem[];
  bk_summary?: {
    total_cases: number;
    active_cases: number;
    counseling_count: number | null;
    service_count: number;
  };
}

export interface ParentStudentLink {
  student_id: number;
  student_name?: string;
  nis?: string;
  relationship: ParentRelationship;
  is_primary_contact: boolean;
  is_primary_guardian: boolean;
}

export interface ParentItem {
  id: number;
  user_id: number | null;
  full_name: string;
  nik: string | null;
  gender: 'L' | 'P';
  birth_place: string | null;
  birth_date: string | null;
  occupation: string | null;
  education: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_active: boolean;
  students: ParentStudentLink[];
}
