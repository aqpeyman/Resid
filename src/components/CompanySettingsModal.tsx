import React, { useEffect, useState } from 'react';
import { Building2, ImagePlus, RotateCcw, Save, X } from 'lucide-react';
import { CompanyProfile } from '../types/warehouse';
import { uploadFileToServer } from '../utils/api';

interface CompanySettingsModalProps {
  open: boolean;
  company: CompanyProfile;
  onClose: () => void;
  onSave: (updated: CompanyProfile) => Promise<void>;
}

const DEFAULT_LOGO_URL = '/src/assets/images/rasta_group_logo.png';

export function CompanySettingsModal({ open, company, onClose, onSave }: CompanySettingsModalProps) {
  const [form, setForm] = useState<CompanyProfile>(company);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setForm(company);
      setError('');
    }
  }, [open, company]);

  if (!open) return null;

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setError('');
    try {
      const uploaded = await uploadFileToServer(file);
      setForm((prev) => ({ ...prev, logoUrl: uploaded.url }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در بارگذاری لوگو');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('نام شرکت تحویل‌دهنده الزامی است');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(form);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ذخیره اطلاعات شرکت');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-[#0F3D66]" />
            <h2 className="text-base font-bold text-slate-900">مشخصات شرکت تحویل‌دهنده و آرم</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-200 pb-5">
            <div className="flex h-20 w-44 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5">
              {form.logoUrl ? (
                <img
                  src={form.logoUrl}
                  alt="آرم شرکت"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <Building2 className="h-8 w-8 text-slate-400" />
              )}
            </div>
            <div className="flex-1 space-y-2">
              <div className="text-sm font-semibold text-slate-900">آرم رسمی شرکت (نمایش در بالای فرم رسید)</div>
              <p className="text-xs text-slate-500">فرمت‌های مجاز: PNG، JPG، WEBP با پس‌زمینه روشن</p>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50">
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{uploadingLogo ? 'در حال آپلود...' : 'تغییر آرم شرکت'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                    disabled={uploadingLogo}
                  />
                </label>
                {form.logoUrl !== DEFAULT_LOGO_URL && (
                  <button
                    type="button"
                    onClick={() => setForm((prev) => ({ ...prev, logoUrl: DEFAULT_LOGO_URL }))}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>آرم پیش‌فرض</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">نام شرکت تحویل‌دهنده *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">نام انبار</label>
              <input
                type="text"
                value={form.warehouseName}
                onChange={(e) => setForm({ ...form, warehouseName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">نام مسئول انبار / انباردار</label>
              <input
                type="text"
                value={form.storekeeperName}
                onChange={(e) => setForm({ ...form, storekeeperName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">شناسه ملی</label>
              <input
                type="text"
                value={form.nationalId}
                onChange={(e) => setForm({ ...form, nationalId: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code text-slate-900 focus:border-blue-600 focus:outline-none"
                dir="ltr"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">کد اقتصادی</label>
              <input
                type="text"
                value={form.economicCode}
                onChange={(e) => setForm({ ...form, economicCode: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code text-slate-900 focus:border-blue-600 focus:outline-none"
                dir="ltr"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700">شماره تماس</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono-code text-slate-900 focus:border-blue-600 focus:outline-none"
                dir="ltr"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-slate-700">نشانی کامل شرکت / انبار</label>
              <textarea
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'در حال ذخیره...' : 'ذخیره مشخصات شرکت'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
