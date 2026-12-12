export function formatDateTimeId(isoString: string | null | undefined): string {
  if (!isoString) {
    return '—';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return isoString;
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function formatActionLabel(action: string): string {
  const labels: Record<string, string> = {
    'auth.login.success': 'Login Berhasil',
    'auth.login.failed': 'Login Gagal',
    'auth.login.locked': 'Akun Terkunci Sementara',
    'auth.logout': 'Keluar Sistem',
    'auth.password.changed': 'Perubahan Password',
    'auth.refresh.reuse_detected': 'Deteksi Anomali Token',
    'auth.preview.bootstrap': 'Aktivasi Awal Preview',
    'master.school.updated': 'Pembaruan Profil Sekolah',
    'master.academic_year.created': 'Tambah Tahun Pelajaran',
    'master.academic_year.updated': 'Ubah Tahun Pelajaran',
    'master.academic_year.deactivated': 'Nonaktifkan Tahun Pelajaran',
    'master.major.created': 'Tambah Jurusan',
    'master.major.updated': 'Ubah Jurusan',
    'master.major.deleted': 'Hapus Jurusan',
    'master.class.created': 'Tambah Kelas / Rombel',
    'master.class.updated': 'Ubah Kelas / Rombel',
    'master.class.deleted': 'Hapus Kelas / Rombel',
    'master.teacher.created': 'Tambah Data Guru',
    'master.teacher.updated': 'Ubah Data Guru',
    'master.teacher.deleted': 'Hapus Data Guru',
    'master.student.created': 'Tambah Data Siswa',
    'master.student.updated': 'Ubah Data Siswa',
    'master.student.deleted': 'Hapus Data Siswa',
    'master.parent.created': 'Tambah Data Orang Tua / Wali',
    'master.parent.updated': 'Ubah Data Orang Tua / Wali',
    'master.parent.deleted': 'Hapus Data Orang Tua / Wali',
  };
  return labels[action] ?? action;
}
