import React, { useMemo, useState } from 'react';
import { Edit2, FolderKanban, Plus, Search, Trash2, X } from 'lucide-react';
import { ProjectRecipient } from '../types/warehouse';
import { formatNumberFa, normalizeSearchDigits } from '../utils/dateAndFormat';

interface ProjectsDbViewProps {
  projects: ProjectRecipient[];
  onCreate: (project: Omit<ProjectRecipient, 'id'>) => Promise<void>;
  onUpdate: (id: string, project: Partial<ProjectRecipient>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSelectForReceipt: (project: ProjectRecipient) => void;
}

const EMPTY_PROJECT: Omit<ProjectRecipient, 'id'> = {
  projectCode: '',
  projectName: '',
  clientName: '',
  recipientName: '',
  recipientRole: '',
  recipientPhone: '',
  recipientNationalId: '',
  deliveryAddress: '',
  notes: '',
};

export function ProjectsDbView({
  projects,
  onCreate,
  onUpdate,
  onDelete,
  onSelectForReceipt,
}: ProjectsDbViewProps) {
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_PROJECT);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeSearchDigits(query);
    if (!q) return projects;
    return projects.filter((p) => {
      const text = normalizeSearchDigits(
        [
          p.projectCode,
          p.projectName,
          p.clientName,
          p.recipientName,
          p.recipientRole,
          p.recipientPhone,
          p.recipientNationalId,
          p.deliveryAddress,
        ].join(' ')
      );
      return text.includes(q);
    });
  }, [projects, query]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_PROJECT);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (p: ProjectRecipient) => {
    setEditingId(p.id);
    setForm({
      projectCode: p.projectCode,
      projectName: p.projectName,
      clientName: p.clientName,
      recipientName: p.recipientName,
      recipientRole: p.recipientRole,
      recipientPhone: p.recipientPhone,
      recipientNationalId: p.recipientNationalId,
      deliveryAddress: p.deliveryAddress,
      notes: p.notes,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectName.trim() || !form.recipientName.trim()) {
      setError('نام پروژه و نام تحویل‌گیرنده الزامی است');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        await onUpdate(editingId, form);
      } else {
        await onCreate(form);
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره پروژه');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">دیتابیس پروژه‌ها و مشخصات تحویل‌گیرندگان</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatNumberFa(projects.length)} پروژه و مخاطب ثبت‌شده · انتخاب سریع در فرم رسید
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1 sm:w-72">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو نام پروژه، کد، تحویل‌گیرنده، موبایل..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-9 pl-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت پروژه / تحویل‌گیرنده</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-3 font-semibold">کد پروژه</th>
                <th className="px-3 py-3 font-semibold">نام پروژه و کارفرما</th>
                <th className="px-3 py-3 font-semibold">نام تحویل‌گیرنده</th>
                <th className="px-3 py-3 font-semibold">شماره تماس / کد ملی</th>
                <th className="px-3 py-3 font-semibold">آدرس محل تحویل</th>
                <th className="px-3 py-3 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <FolderKanban className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <div className="text-sm font-medium text-slate-600">پروژه‌ای یافت نشد</div>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-3 py-3 font-mono-code font-medium text-slate-800" dir="ltr">
                      {p.projectCode || '—'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-900">{p.projectName}</div>
                      {p.clientName && <div className="text-[11px] text-slate-500">{p.clientName}</div>}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-900">{p.recipientName}</div>
                      {p.recipientRole && <div className="text-[11px] text-slate-500">{p.recipientRole}</div>}
                    </td>
                    <td className="px-3 py-3 font-mono-code text-slate-700" dir="ltr">
                      <div>{p.recipientPhone || '—'}</div>
                      <div className="text-[11px] text-slate-400">{p.recipientNationalId || ''}</div>
                    </td>
                    <td className="max-w-[260px] truncate px-3 py-3 text-slate-600" title={p.deliveryAddress}>
                      {p.deliveryAddress || '—'}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectForReceipt(p)}
                          className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap"
                        >
                          انتخاب در رسید
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="ویرایش"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(p.id)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'ویرایش پروژه و تحویل‌گیرنده' : 'ثبت پروژه و تحویل‌گیرنده جدید'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کد پروژه</label>
                  <input
                    type="text"
                    value={form.projectCode}
                    onChange={(e) => setForm({ ...form, projectCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کارفرما / شرکت بهره‌بردار</label>
                  <input
                    type="text"
                    value={form.clientName}
                    onChange={(e) => setForm({ ...form, clientName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">نام پروژه *</label>
                  <input
                    type="text"
                    value={form.projectName}
                    onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">نام تحویل‌گیرنده *</label>
                  <input
                    type="text"
                    value={form.recipientName}
                    onChange={(e) => setForm({ ...form, recipientName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">سمت / واحد تحویل‌گیرنده</label>
                  <input
                    type="text"
                    value={form.recipientRole}
                    onChange={(e) => setForm({ ...form, recipientRole: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره تماس</label>
                  <input
                    type="text"
                    value={form.recipientPhone}
                    onChange={(e) => setForm({ ...form, recipientPhone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کد ملی تحویل‌گیرنده</label>
                  <input
                    type="text"
                    value={form.recipientNationalId}
                    onChange={(e) => setForm({ ...form, recipientNationalId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">آدرس محل تحویل کالا</label>
                  <textarea
                    rows={2}
                    value={form.deliveryAddress}
                    onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">ملاحظات</label>
                  <input
                    type="text"
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {saving ? 'در حال ذخیره...' : editingId ? 'به‌روزرسانی' : 'ثبت پروژه'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
