import React, { useMemo, useState } from 'react';
import { Edit2, Eye, FileImage, Plus, Search, Trash2, Truck, Upload, X } from 'lucide-react';
import { DriverDocument, TransportDriver } from '../types/warehouse';
import { uploadFileToServer } from '../utils/api';
import { formatNumberFa, normalizeSearchDigits } from '../utils/dateAndFormat';

interface TransportDbViewProps {
  transports: TransportDriver[];
  onCreate: (t: Omit<TransportDriver, 'id'>) => Promise<void>;
  onUpdate: (id: string, t: Partial<TransportDriver>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onSelectForReceipt: (t: TransportDriver) => void;
  onPreviewDocument: (doc: { title: string; url: string; mimeType?: string }) => void;
}

const EMPTY_TRANSPORT: Omit<TransportDriver, 'id'> = {
  driverName: '',
  driverPhone: '',
  driverNationalId: '',
  vehicleType: '',
  plateNumber: '',
  transportCompany: '',
  waybillNumber: '',
  documents: [],
};

const DOC_TITLE_PRESETS = ['گواهینامه راننده', 'کارت ملی راننده', 'کارت خودرو', 'بیمه‌نامه و معاینه فنی', 'بارنامه'];

export function TransportDbView({
  transports,
  onCreate,
  onUpdate,
  onDelete,
  onSelectForReceipt,
  onPreviewDocument,
}: TransportDbViewProps) {
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<TransportDriver, 'id'>>(EMPTY_TRANSPORT);
  const [newDocTitle, setNewDocTitle] = useState('کارت خودرو');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeSearchDigits(query);
    if (!q) return transports;
    return transports.filter((t) => {
      const text = normalizeSearchDigits(
        [
          t.driverName,
          t.driverPhone,
          t.driverNationalId,
          t.vehicleType,
          t.plateNumber,
          t.transportCompany,
          t.waybillNumber,
        ].join(' ')
      );
      return text.includes(q);
    });
  }, [transports, query]);

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...EMPTY_TRANSPORT, documents: [] });
    setError('');
    setModalOpen(true);
  };

  const openEdit = (t: TransportDriver) => {
    setEditingId(t.id);
    setForm({
      driverName: t.driverName,
      driverPhone: t.driverPhone,
      driverNationalId: t.driverNationalId,
      vehicleType: t.vehicleType,
      plateNumber: t.plateNumber,
      transportCompany: t.transportCompany,
      waybillNumber: t.waybillNumber,
      documents: [...(t.documents || [])],
    });
    setError('');
    setModalOpen(true);
  };

  const handleUploadDocuments = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const uploadedDocs: DriverDocument[] = [];
      for (const file of files) {
        const res = await uploadFileToServer(file);
        uploadedDocs.push({
          id: `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: newDocTitle.trim() || file.name,
          url: res.url,
          mimeType: res.mimeType,
          uploadedAt: new Date().toISOString(),
        });
      }
      setForm((prev) => ({
        ...prev,
        documents: [...prev.documents, ...uploadedDocs],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری تصویر مدارک');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const removeDocument = (docId: string) => {
    setForm((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.id !== docId),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.driverName.trim() || !form.plateNumber.trim()) {
      setError('نام راننده و شماره پلاک خودرو الزامی است');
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
      setError(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات حمل');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">دیتابیس مشخصات حمل، رانندگان و مدارک خودرو</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {formatNumberFa(transports.length)} راننده و ناوگان ثبت‌شده · ذخیره تصاویر گواهینامه، کارت خودرو و بارنامه
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[240px] flex-1 sm:w-72">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو نام راننده، پلاک، کد ملی، خودرو..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-9 pl-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>ثبت راننده و خودرو جدید</span>
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-3 font-semibold">راننده</th>
                <th className="px-3 py-3 font-semibold">شماره تماس / کد ملی</th>
                <th className="px-3 py-3 font-semibold">نوع خودرو و پلاک</th>
                <th className="px-3 py-3 font-semibold">شرکت باربری / بارنامه</th>
                <th className="px-3 py-3 font-semibold">مدارک پیوست</th>
                <th className="px-3 py-3 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <Truck className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <div className="text-sm font-medium text-slate-600">اطلاعات حملی یافت نشد</div>
                  </td>
                </tr>
              ) : (
                filtered.map((t) => (
                  <tr key={t.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-3 py-3 font-semibold text-slate-900">{t.driverName}</td>
                    <td className="px-3 py-3 font-mono-code text-slate-700" dir="ltr">
                      <div>{t.driverPhone || '—'}</div>
                      <div className="text-[11px] text-slate-400">{t.driverNationalId || ''}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-800">{t.vehicleType || '—'}</div>
                      <div className="text-[11px] text-slate-500">{t.plateNumber}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-slate-700">{t.transportCompany || '—'}</div>
                      <div className="font-mono-code text-[11px] text-slate-400">{t.waybillNumber || ''}</div>
                    </td>
                    <td className="px-3 py-3">
                      {t.documents && t.documents.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {t.documents.map((doc) => (
                            <button
                              key={doc.id}
                              type="button"
                              onClick={() =>
                                onPreviewDocument({
                                  title: `${t.driverName} - ${doc.title}`,
                                  url: doc.url,
                                  mimeType: doc.mimeType,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100"
                            >
                              <Eye className="h-3 w-3 text-blue-700" />
                              <span>{doc.title}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400">بدون مدرک پیوست</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectForReceipt(t)}
                          className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap"
                        >
                          انتخاب در رسید
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="ویرایش و مدارک"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(t.id)}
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
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900">
                {editingId ? 'ویرایش مشخصات راننده، خودرو و مدارک' : 'ثبت مشخصات حمل و مدارک راننده'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">نام و نام خانوادگی راننده *</label>
                  <input
                    type="text"
                    value={form.driverName}
                    onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره همراه راننده</label>
                  <input
                    type="text"
                    value={form.driverPhone}
                    onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">کد ملی راننده</label>
                  <input
                    type="text"
                    value={form.driverNationalId}
                    onChange={(e) => setForm({ ...form, driverNationalId: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">نوع خودرو</label>
                  <input
                    type="text"
                    value={form.vehicleType}
                    onChange={(e) => setForm({ ...form, vehicleType: e.target.value })}
                    placeholder="ایسوزو، نیسان، تریلی..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره پلاک خودرو *</label>
                  <input
                    type="text"
                    value={form.plateNumber}
                    onChange={(e) => setForm({ ...form, plateNumber: e.target.value })}
                    placeholder="ایران ۱۱ - ۴۵۲ ع ۸۸"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">شرکت باربری</label>
                  <input
                    type="text"
                    value={form.transportCompany}
                    onChange={(e) => setForm({ ...form, transportCompany: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">شماره بارنامه پیش‌فرض</label>
                  <input
                    type="text"
                    value={form.waybillNumber}
                    onChange={(e) => setForm({ ...form, waybillNumber: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code focus:border-blue-600 focus:outline-none"
                    dir="ltr"
                  />
                </div>
              </div>

              {/* Driver & Vehicle Document Upload Section */}
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900">تصاویر مدارک راننده و خودرو</div>
                    <div className="text-[11px] text-slate-500">آپلود گواهینامه، کارت ملی، کارت خودرو، بیمه‌نامه یا بارنامه</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                  >
                    {DOC_TITLE_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={newDocTitle}
                    onChange={(e) => setNewDocTitle(e.target.value)}
                    placeholder="عنوان مدرک"
                    className="w-40 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-600 focus:outline-none"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploading ? 'در حال آپلود...' : 'انتخاب و آپلود عکس مدرک'}</span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      multiple
                      onChange={handleUploadDocuments}
                      className="hidden"
                      disabled={uploading}
                    />
                  </label>
                </div>

                {form.documents.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                    {form.documents.map((doc) => {
                      const isPdf = doc.mimeType === 'application/pdf';
                      return (
                        <div
                          key={doc.id}
                          className="group relative flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              onPreviewDocument({
                                title: doc.title,
                                url: doc.url,
                                mimeType: doc.mimeType,
                              })
                            }
                            className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white"
                          >
                            {isPdf ? (
                              <FileImage className="h-5 w-5 text-red-600" />
                            ) : (
                              <img
                                src={doc.url}
                                alt={doc.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-semibold text-slate-800">{doc.title}</div>
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewDocument({
                                  title: doc.title,
                                  url: doc.url,
                                  mimeType: doc.mimeType,
                                })
                              }
                              className="text-[10px] text-blue-700 hover:underline"
                            >
                              مشاهده تصویر
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeDocument(doc.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="حذف مدرک"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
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
                  {saving ? 'در حال ذخیره...' : editingId ? 'به‌روزرسانی' : 'ثبت مشخصات حمل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
