import type { ReactNode } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import { ForbiddenPage } from '../../pages/errors/ForbiddenPage';

interface PermissionGateProps {
  permission?: string;
  anyPermissions?: readonly string[];
  children: ReactNode;
}

export function PermissionGate({ permission, anyPermissions, children }: PermissionGateProps) {
  const { can, canAny } = useAuth();

  const allowed = can(permission) && canAny(anyPermissions);
  if (!allowed) {
    return <ForbiddenPage requiredPermission={permission ?? anyPermissions?.join(' / ')} />;
  }

  return <>{children}</>;
}
