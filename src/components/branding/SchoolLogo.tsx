import { useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { OFFICIAL_LOGO_PATH } from '../../config/branding';
import { useBranding } from '../../app/providers/ThemeBrandingProvider';

interface SchoolLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SchoolLogoProps['size']>, string> = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
  xl: 'h-20 w-20',
};

/**
 * Komponen tunggal untuk merender logo resmi SMPN 1 Tanjungsari Sumedang.
 * Menjaga proporsi asli (object-contain) tanpa crop, distorsi, atau efek yang mengubah identitas logo.
 */
export function SchoolLogo({ size = 'md', className = '' }: SchoolLogoProps) {
  const { branding } = useBranding();
  const [hasError, setHasError] = useState(false);

  const src = branding.logo_path || OFFICIAL_LOGO_PATH;
  const sizeClass = SIZE_CLASSES[size];

  if (hasError) {
    return (
      <div
        className={`${sizeClass} ${className} flex shrink-0 flex-col items-center justify-center rounded-lg border border-red-200 bg-red-50 p-1 text-center text-red-700`}
        role="alert"
        title={`Gagal memuat logo resmi ${branding.school_name}`}
        aria-label={`Gagal memuat logo resmi ${branding.school_name}`}
      >
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} ${className} flex shrink-0 items-center justify-center`}
    >
      <img
        src={src}
        alt={`Logo Resmi ${branding.school_name}`}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
}
