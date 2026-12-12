import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { DEFAULT_BRANDING } from '../../config/branding';
import { foundationService } from '../../services/foundationService';
import type { SchoolBranding } from '../../types/branding';

interface BrandingContextValue {
  branding: SchoolBranding;
  loading: boolean;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_BRANDING,
  loading: false,
});

export function ThemeBrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<SchoolBranding>(DEFAULT_BRANDING);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    foundationService
      .getBranding()
      .then((data) => {
        if (active && data) {
          setBranding({ ...DEFAULT_BRANDING, ...data });
        }
      })
      .catch(() => {
        // Pertahankan fallback branding resmi dari config lokal
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, loading }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding(): BrandingContextValue {
  return useContext(BrandingContext);
}
