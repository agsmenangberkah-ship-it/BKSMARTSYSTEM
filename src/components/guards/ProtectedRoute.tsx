import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/AuthProvider';

export function ProtectedRoute() {
  const { isAuthenticated, wasExplicitLogout } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        state={wasExplicitLogout ? undefined : { from: location }}
        replace
      />
    );
  }

  return <Outlet />;
}
