import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Minus, Search } from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { foundationService } from '../../services/foundationService';
import { ApiRequestError } from '../../types/api';
import type { PermissionDefinition, RoleDefinition } from '../../types/auth';

export function RolePermissionPage() {
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [permissions, setPermissions] = useState<PermissionDefinition[]>([]);
  const [selectedRoleCode, setSelectedRoleCode] = useState<string>('GURU_BK');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRbacData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [rolesList, permsList] = await Promise.all([
        foundationService.getRoles(),
        foundationService.getPermissions(),
      ]);
      setRoles(rolesList);
      setPermissions(permsList);
      if (rolesList.length > 0 && !rolesList.some((r) => r.code === selectedRoleCode)) {
        setSelectedRoleCode(rolesList[0].code);
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError('Gagal memuat data role dan permission.');
      }
    } finally {
      setLoading(false);
    }
  }, [selectedRoleCode]);

  useEffect(() => {
    void loadRbacData();
  }, [loadRbacData]);

  const activeRole = useMemo(
    () => roles.find((r) => r.code === selectedRoleCode) ?? roles[0] ?? null,
    [roles, selectedRoleCode]
  );

  const modules = useMemo(() => {
    const unique = Array.from(new Set(permissions.map((p) => p.module)));
    return ['all', ...unique];
  }, [permissions]);

  const filteredPermissions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return permissions.filter((perm) => {
      if (moduleFilter !== 'all' && perm.module !== moduleFilter) {
        return false;
      }
      if (
        q &&
        !perm.name.toLowerCase().includes(q) &&
        !perm.code.toLowerCase().includes(q) &&
        !perm.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [permissions, moduleFilter, search]);

  if (loading) {
    return (
      <Card title="Role & Permission">
        <LoadingState label="Memuat matriks hak akses dari server..." rows={5} />
      </Card>
    );
  }

  if (error) {
    return <ErrorState message={error} onRetry={() => void loadRbacData()} />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900">
          Matriks Role &amp; Permission
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Seluruh hak akses divalidasi langsung oleh middleware otorisasi pada server API.
        </p>
      </div>

      {/* Role Selector Strip */}
      <div
        className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white p-3"
        role="tablist"
        aria-label="Pilih peran pengguna"
      >
        {roles.map((role) => {
          const isSelected = activeRole?.code === role.code;
          return (
            <button
              key={role.code}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedRoleCode(role.code)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800 ${
                isSelected
                  ? 'bg-navy-800 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
              }`}
            >
              {role.name}{' '}
              <span className={`ml-1 font-mono tabular-nums ${isSelected ? 'text-slate-200' : 'text-slate-500'}`}>
                ({role.permission_count})
              </span>
            </button>
          );
        })}
      </div>

      {activeRole && (
        <Card
          title={`${activeRole.name} (${activeRole.code})`}
          description={activeRole.description}
          noPadding
          action={
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Cari kode atau nama izin"
                  placeholder="Cari izin..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-9 w-48 rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
                />
              </div>

              <select
                aria-label="Filter modul"
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value)}
                className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
              >
                {modules.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod === 'all' ? 'Semua Modul' : `Modul: ${mod}`}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          {filteredPermissions.length === 0 ? (
            <EmptyState
              title="Tidak ada izin yang cocok"
              description="Ubah kata kunci pencarian atau pilih filter modul lain."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-6 py-3">Kode Izin</th>
                    <th className="px-4 py-3">Modul</th>
                    <th className="px-4 py-3">Nama &amp; Keterangan</th>
                    <th className="px-6 py-3 text-right">Status Akses</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredPermissions.map((perm) => {
                    const granted = activeRole.permissions.includes(perm.code);
                    return (
                      <tr key={perm.code} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3 font-mono text-xs text-slate-800">
                          {perm.code}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{perm.module}</td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-900">{perm.name}</p>
                          <p className="text-xs text-slate-500">{perm.description}</p>
                        </td>
                        <td className="px-6 py-3 text-right">
                          {granted ? (
                            <span className="inline-flex items-center justify-end gap-1.5 text-xs font-semibold text-emerald-700">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              Diizinkan
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-end gap-1.5 text-xs text-slate-400">
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                              Dibatasi
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
