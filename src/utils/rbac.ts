import type { NavGroupItem } from '../config/navigation';

export function hasPermission(
  grantedPermissions: readonly string[],
  requiredPermission?: string
): boolean {
  if (!requiredPermission) {
    return true;
  }
  return grantedPermissions.includes(requiredPermission);
}

export function hasAnyPermission(
  grantedPermissions: readonly string[],
  requiredAny?: readonly string[]
): boolean {
  if (!requiredAny || requiredAny.length === 0) {
    return true;
  }
  return requiredAny.some((code) => grantedPermissions.includes(code));
}

export function filterNavigationByPermissions(
  items: readonly NavGroupItem[],
  grantedPermissions: readonly string[]
): NavGroupItem[] {
  const result: NavGroupItem[] = [];

  for (const item of items) {
    const groupAllowed =
      hasPermission(grantedPermissions, item.permission) &&
      hasAnyPermission(grantedPermissions, item.anyPermissions);

    if (!groupAllowed) {
      continue;
    }

    if (item.children && item.children.length > 0) {
      const visibleChildren = item.children.filter((child) =>
        hasPermission(grantedPermissions, child.permission)
      );
      if (visibleChildren.length === 0) {
        continue;
      }
      result.push({
        ...item,
        children: visibleChildren,
      });
    } else {
      result.push(item);
    }
  }

  return result;
}
