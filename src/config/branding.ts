import { ENV } from './env';
import type { SchoolBranding } from '../types/branding';

export const DEFAULT_BRANDING: SchoolBranding = {
  app_name: ENV.appName,
  app_subtitle: ENV.appSubtitle,
  school_name: ENV.schoolName,
  website: ENV.schoolWebsite,
  logo_path: ENV.schoolLogoPath,
  active_academic_year: 'Belum Ditetapkan',
  active_semester: 'Ganjil',
};

export const OFFICIAL_LOGO_PATH = '/assets/branding/logo-smpn1-tanjungsari.png';
