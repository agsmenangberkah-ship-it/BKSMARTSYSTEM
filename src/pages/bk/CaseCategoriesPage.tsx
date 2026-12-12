import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../app/providers/AuthProvider';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Input } from '../../components/ui/Input';
import { LoadingState } from '../../components/ui/LoadingState';
import { Modal } from '../../components/ui/Modal';
import { PERMISSIONS } from '../../config/permissions';
import { coreBkService } from '../../services/coreBkService';
import { ApiRequestError } from '../../types/api';
import type { CaseCategoryItem } from '../../types/coreBk';

export function CaseCategoriesPage() {
  const { can } = useAuth();
  const canManage = can(PERMISSIONS.BK_CATEGORIES_MANAGE);

  const [items, setItems] = useState<CaseCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CaseCategoryItem | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [sortOrder, setSortOrder] = useState('100');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await coreBkService.listCategories(true);
      setItems(data);
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal memuat kategori masalah BK.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setDescription('');
    setSortOrder(String((items.length + 1) * 10));
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: CaseCategoryItem) => {
    setEditing(cat);
    setCode(cat.code);
    setName(cat.name);
    setDescription(cat.description ?? '');
    setSortOrder(String(cat.sort_order));
    setIsActive(cat.is_active);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editing) {
        await coreBkService.updateCategory(editing.id, {
          name,
          description: description || null,
          sort_order: Number.parseInt(sortOrder, 10) || 100,
          is_active: isActive,
        });
      } else {
        await coreBkService.createCategory({
          code: code.toUpperCase(),
          name,
          description: description || null,
          sort_order: Number.parseInt(sortOrder, 10) || 100,
          is_active: isActive,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err instanceof ApiRequestError ? err.message : 'Gagal menyimpan kategori masalah.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (cat: CaseCategoryItem) => {
    try {
      await coreBkService.deleteCategory(cat.id);
      await loadData();
    } catch (err) {
      setError(err instanceof ApiRequestError ? err.message : 'Gagal menonaktifkan kategori.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl font-bold text-slate-900">Master Kategori Masalah BK</h1>
          <p className="mt-1 text-sm text-slate-600">
            Klasifikasi fleksibel untuk laporan masalah dan penanganan kasus BK tanpa hardcode di antarmuka.
          </p>
        </div>
        {canManage && (
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Kategori
          </Button>
        )}
      </div>

      {loading ? (
        <Card>
          <LoadingState label="Memuat daftar kategori masalah BK..." />
        </Card>
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : items.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kategori masalah" description="Tambahkan kategori masalah BK terlebih dahulu." />
        </Card>
      ) : (
        <Card noPadding>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Kategori</th>
                  <th className="px-4 py-3">Deskripsi</th>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Status</th>
                  {canManage && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {items.map((cat) => (
                  <tr key={cat.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-mono text-xs font-semibold text-navy-800">{cat.code}</td>
                    <td className="px-4 py-3.5 font-medium text-slate-900">{cat.name}</td>
                    <td className="px-4 py-3.5 text-slate-600">{cat.description || '—'}</td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600 tabular-nums">{cat.sort_order}</td>
                    <td className="px-4 py-3.5 text-xs font-medium">
                      <span className={cat.is_active ? 'text-emerald-700' : 'text-slate-500'}>
                        {cat.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button type="button" variant="ghost" size="sm" onClick={() => openEdit(cat)} aria-label={`Ubah ${cat.name}`}>
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => void handleDeactivate(cat)} aria-label={`Nonaktifkan ${cat.name}`}>
                            <Trash2 className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Ubah Kategori Masalah' : 'Tambah Kategori Masalah BK'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {formError}
            </div>
          )}
          <Input
            label="Kode Kategori"
            required
            disabled={Boolean(editing)}
            placeholder="Contoh: KEDISIPLINAN"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
          <Input
            label="Nama Kategori"
            required
            placeholder="Contoh: Kedisiplinan"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="space-y-1.5">
            <label htmlFor="cat-desc" className="block text-sm font-medium text-slate-800">
              Deskripsi
            </label>
            <textarea
              id="cat-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-800"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Urutan Tampil"
              type="number"
              min={1}
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
            />
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-navy-800"
                />
                Kategori Aktif
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={saving}>
              Simpan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
