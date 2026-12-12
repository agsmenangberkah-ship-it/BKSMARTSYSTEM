import { AuthProvider } from './app/providers/AuthProvider';
import { ThemeBrandingProvider } from './app/providers/ThemeBrandingProvider';
import { AppRouter } from './app/router';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeBrandingProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ThemeBrandingProvider>
    </ErrorBoundary>
  );
}
