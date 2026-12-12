export type AppRuntimeMode = 'preview' | 'production';

const rawMode = (import.meta.env.VITE_APP_MODE ?? 'preview').toLowerCase();

export const ENV = {
  appMode: (rawMode === 'production' ? 'production' : 'preview') as AppRuntimeMode,
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/+$/, ''),
  appName: import.meta.env.VITE_APP_NAME ?? 'BK SMART',
  appSubtitle: import.meta.env.VITE_APP_SUBTITLE ?? 'Sistem Digital Bimbingan & Konseling',
  schoolName: import.meta.env.VITE_SCHOOL_NAME ?? 'SMPN 1 Tanjungsari Sumedang',
  schoolWebsite: import.meta.env.VITE_SCHOOL_WEBSITE ?? 'https://www.smpn1tjssmd.sch.id/',
  schoolLogoPath:
    import.meta.env.VITE_SCHOOL_LOGO_PATH ?? '/assets/branding/logo-smpn1-tanjungsari.png',
} as const;
