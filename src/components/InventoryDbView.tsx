import React, { useMemo, useState } from 'react';
import { Edit2, Minus, Package, Plus, Search, Trash2, X } from 'lucide-react';
import { InventoryItem } from '../types/warehouse';
import { formatNumberFa, normalizeSearchDigits } from '../utils/dateAndFormat';

interface InventoryDbViewProps {
  items: InventoryItem[];
  onCreate: (item: Omit<InventoryItem, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdate: (id: string, item: Partial<InventoryItem>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onAddToReceipt: (item: InventoryItem) => void;
}

const EMPTY_FORM: Omit<InventoryItem, 'id' | 'updatedAt'> = {
  partCode: '',
  partName: '',
  tagNumber: '',
  description: '',
  quantity: 0,
  unit: 'عدد',
  boxNumber: '',
  packingListNumber: '',
  location: '',
  category: '',
};

export function InventoryDbView({
  items,
  onCreate,
  onUpdate,
  onDelete,
  onAddToReceipt,
}: InventoryDbViewProps) {
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredItems = useMemo(() => {
    const q = normalizeSearchDigits(query);
    if (!q) return items;
    return items.filter((item) => {
      const haystack = normalizeSearchDigits(
        [
          item.partCode,
          item.partName,
          item.tagNumber,
          item.description,
          item.boxNumber,
          item.packingListNumber,
          item.location,
          item.category,
          item.unit,
          String(item.quantity),
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [items, query]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditingId(item.id);
    setForm({
      partCode: item.partCode,
      partName: item.partName,
      tagNumber: item.tagNumber,
      description: item.description,
      quantity: item.quantity,
      unit: item.unit,
      boxNumber: item.boxNumber,
      packingListNumber: item.packingListNumber,
      location: item.location,
      category: item.category,
    });
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.partCode.trim() || !form.partName.trim()) {
      setError('پارت کد و پارت نیم الزامی هستند');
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
      setError(err instanceof Error ? err.message : 'خطا در ذخیره کالا');
    } finally {
      setSaving(false);
    }
  };

  const adjustStock = async (item: InventoryItem, delta: number) => {
    const nextQty = Math.max(0, Number(item.quantity) + delta);
    await onUpdate(item.id, { quantity: nextQty });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">دیتابیس کالاها و موجودی انبار</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            مجموع {formatNumberFa(items.length)} قلم کالا در انبار · جستجو بر اساس تمام فیلدها
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[260px] flex-1 sm:w-80">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو در پارت کد، پارت نیم، تگ نامبر، جعبه..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-9 pl-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>افزودن کالای جدید</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-3 font-semibold">ردیف</th>
                <th className="px-3 py-3 font-semibold">پارت کد</th>
                <th className="px-3 py-3 font-semibold">پارت نیم</th>
                <th className="px-3 py-3 font-semibold">تگ نامبر</th>
                <th className="px-3 py-3 font-semibold">توضیحات</th>
                <th className="px-3 py-3 text-center font-semibold">موجودی</th>
                <th className="px-3 py-3 font-semibold">جعبه / پکینگ لیست</th>
                <th className="px-3 py-3 font-semibold">موقعیت</th>
                <th className="px-3 py-3 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center">
                    <Package className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <div className="text-sm font-medium text-slate-600">کالایی با این مشخصات یافت نشد</div>
                    <p className="mt-1 text-xs text-slate-400">عبارت جستجو را تغییر دهید یا کالای جدید ثبت کنید.</p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((item, idx) => {
                  const isLow = item.quantity <= 5;
                  return (
                    <tr key={item.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 tabular-nums text-slate-500">{formatNumberFa(idx + 1)}</td>
                      <td className="px-3 py-2.5 font-mono-code font-medium text-slate-900" dir="ltr">
                        {item.partCode}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900">{item.partName}</div>
                        {item.category && <div className="text-[11px] text-slate-500">{item.category}</div>}
                      </td>
                      <td className="px-3 py-2.5 font-mono-code text-slate-700" dir="ltr">
                        {item.tagNumber || '—'}
                      </td>
                      <td className="max-w-[220px] truncate px-3 py-2.5 text-slate-600" title={item.description}>
                        {item.description || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustStock(item, -1)}
                            className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="کاهش ۱ عدد"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span
                            className={`min-w-[54px] text-center font-semibold tabular-nums ${
                              item.quantity === 0
                                ? 'text-red-700'
                                : isLow
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {formatNumberFa(item.quantity)} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustStock(item, 1)}
                            className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="افزایش ۱ عدد"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono-code text-[11px] text-slate-600">
                        <div>{item.boxNumber || '—'}</div>
                        <div className="text-slate-400">{item.packingListNumber || '—'}</div>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{item.location || '—'}</td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onAddToReceipt(item)}
                            className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap"
                          >
                            + به رسید
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            title="ویرایش"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                            title="حذف"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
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
                {editingId ? 'ویرایش مشخصات کالا' : 'ثبت کالای جدید در دیتابیس انبار'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">پارت کد (Part Code) *</label>
                  <input
                    type="text"
                    value={form.partCode}
                    onChange={(e) => setForm({ ...form, partCode: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">تگ نامبر (Tag Number)</label>
                  <input
                    type="text"
                    value={form.tagNumber}
                    onChange={(e) => setForm({ ...form, tagNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">پارت نیم (نام کالا) *</label>
                  <input
                    type="text"
                    value={form.partName}
                    onChange={(e) => setForm({ ...form, partName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">تعداد موجودی</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">واحد شمارش</label>
                  <input
                    type="text"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    placeholder="عدد، دستگاه، متر، کیلوگرم..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره جعبه پیش‌فرض</label>
                  <input
                    type="text"
                    value={form.boxNumber}
                    onChange={(e) => setForm({ ...form, boxNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره پکینگ لیست</label>
                  <input
                    type="text"
                    value={form.packingListNumber}
                    onChange={(e) => setForm({ ...form, packingListNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">دسته‌بندی</label>
                  <input
                    type="text"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">موقعیت در انبار</label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">توضیحات فنی</label>
                  <textarea
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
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
                  {saving ? 'در حال ذخیره...' : editingId ? 'به‌روزرسانی کالا' : 'ثبت کالا'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
