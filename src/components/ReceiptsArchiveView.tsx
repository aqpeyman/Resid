import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileSpreadsheet,
  FolderOpen,
  Printer,
  Receipt,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { ReceiptRecord, SignedReceiptAttachment } from '../types/warehouse';
import { uploadFileToServer } from '../utils/api';
import { formatNumberFa, normalizeSearchDigits } from '../utils/dateAndFormat';
import { exportReceiptToExcel } from '../utils/exportUtils';
import { A4ReceiptPrintSheet } from './A4ReceiptPrintSheet';
import { PrintPreviewModal } from './PrintPreviewModal';

interface ReceiptsArchiveViewProps {
  receipts: ReceiptRecord[];
  onOpenInForm: (receipt: ReceiptRecord) => void;
  onAttachSignedDoc: (receiptId: string, attachment: SignedReceiptAttachment | null) => Promise<void>;
  onDelete: (receiptId: string) => Promise<void>;
  onPreviewDocument: (doc: { title: string; url: string; mimeType?: string }) => void;
}

export function ReceiptsArchiveView({
  receipts,
  onOpenInForm,
  onAttachSignedDoc,
  onDelete,
  onPreviewDocument,
}: ReceiptsArchiveViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'signed' | 'pending_signature'>('all');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<ReceiptRecord | null>(null);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeSearchDigits(query);
    return receipts.filter((rec) => {
      if (statusFilter !== 'all' && rec.status !== statusFilter) return false;
      if (!q) return true;
      const itemsText = rec.rows
        .map((r) => `${r.partCode} ${r.partName} ${r.tagNumber} ${r.boxNumber} ${r.packingListNumber}`)
        .join(' ');
      const haystack = normalizeSearchDigits(
        [
          rec.receiptNumber,
          rec.issueDate,
          rec.projectName,
          rec.projectCode,
          rec.recipientName,
          rec.driverName,
          rec.plateNumber,
          itemsText,
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [receipts, query, statusFilter]);

  const counts = useMemo(() => {
    const signed = receipts.filter((r) => r.status === 'signed').length;
    return {
      all: receipts.length,
      signed,
      pending: receipts.length - signed,
    };
  }, [receipts]);

  const handleRowSignedUpload = async (receiptId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingId(receiptId);
    setError('');
    try {
      const uploaded = await uploadFileToServer(file);
      await onAttachSignedDoc(receiptId, {
        url: uploaded.url,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        uploadedAt: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در آپلود رسید امضاشده');
    } finally {
      setUploadingId(null);
      e.target.value = '';
    }
  };

  return (
    <>
      {previewReceipt && (
        <div className="hidden print:block">
          <A4ReceiptPrintSheet data={previewReceipt} />
        </div>
      )}
      <div className="print:hidden space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">دیتابیس و بایگانی رسیدهای صادرشده</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            مدیریت سوابق رسید انبار و پیوست تصویر رسید امضاشده در هر ردیف
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              همه ({formatNumberFa(counts.all)})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('signed')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'signed' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              امضاشده ({formatNumberFa(counts.signed)})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('pending_signature')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === 'pending_signature'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              در انتظار امضا ({formatNumberFa(counts.pending)})
            </button>
          </div>

          <div className="relative min-w-[240px] flex-1 sm:w-72">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="جستجو شماره رسید، پروژه، راننده، پارت کد..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-9 pl-3 text-xs text-slate-900 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <th className="px-3 py-3 font-semibold">شماره رسید و تاریخ</th>
                <th className="px-3 py-3 font-semibold">پروژه و تحویل‌گیرنده</th>
                <th className="px-3 py-3 font-semibold">راننده و پلاک</th>
                <th className="px-3 py-3 text-center font-semibold">اقلام</th>
                <th className="px-3 py-3 font-semibold">وضعیت امضا</th>
                <th className="px-3 py-3 font-semibold">پیوست رسید امضاشده</th>
                <th className="px-3 py-3 text-center font-semibold">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <Receipt className="mx-auto mb-2 h-8 w-8 text-slate-300" />
                    <div className="text-sm font-medium text-slate-600">رسیدی در بایگانی یافت نشد</div>
                    <p className="mt-1 text-xs text-slate-400">از تب «صدور رسید انبار» یک رسید جدید ثبت و ذخیره کنید.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => {
                  const isSigned = rec.status === 'signed' && rec.signedAttachment;
                  const isUploading = uploadingId === rec.id;

                  return (
                    <tr key={rec.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-3 py-3">
                        <div className="font-mono-code font-semibold text-slate-900" dir="ltr">
                          {rec.receiptNumber}
                        </div>
                        <div className="mt-0.5 text-[11px] tabular-nums text-slate-500">{rec.issueDate}</div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-900">{rec.projectName || '—'}</div>
                        <div className="text-[11px] text-slate-500">
                          {rec.recipientName || '—'}
                          {rec.projectCode ? ` · ${rec.projectCode}` : ''}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-medium text-slate-800">{rec.driverName || '—'}</div>
                        <div className="text-[11px] text-slate-500">{rec.plateNumber || '—'}</div>
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums font-medium text-slate-700">
                        {formatNumberFa(rec.rows.length)} ردیف
                      </td>
                      <td className="px-3 py-3">
                        {isSigned ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>امضاشده و بایگانی</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <Clock className="h-3.5 w-3.5" />
                            <span>در انتظار امضای راننده</span>
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {rec.signedAttachment ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onPreviewDocument({
                                  title: `رسید امضاشده ${rec.receiptNumber}`,
                                  url: rec.signedAttachment!.url,
                                  mimeType: rec.signedAttachment!.mimeType,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>مشاهده امضاشده</span>
                            </button>
                            <label className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600 hover:bg-slate-50 whitespace-nowrap">
                              <span>{isUploading ? '...' : 'تعویض'}</span>
                              <input
                                type="file"
                                accept="image/*,application/pdf"
                                onChange={(e) => handleRowSignedUpload(rec.id, e)}
                                className="hidden"
                                disabled={isUploading}
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => onAttachSignedDoc(rec.id, null)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="حذف پیوست امضاشده"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 transition-colors hover:bg-blue-100 whitespace-nowrap">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{isUploading ? 'در حال آپلود...' : 'افزودن رسید امضاشده'}</span>
                            <input
                              type="file"
                              accept="image/*,application/pdf"
                              onChange={(e) => handleRowSignedUpload(rec.id, e)}
                              className="hidden"
                              disabled={isUploading}
                            />
                          </label>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewReceipt(rec)}
                            className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-medium text-[#0F3D66] hover:bg-sky-100 whitespace-nowrap"
                            title="پیش‌نمایش چاپ A4"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>پیش‌نمایش</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenInForm(rec)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <FolderOpen className="h-3.5 w-3.5" />
                            <span>باز کردن</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void exportReceiptToExcel(rec)}
                            className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50"
                            title="خروجی اکسل"
                          >
                            <FileSpreadsheet className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(rec.id)}
                            className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="حذف رسید"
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
      </div>
      <PrintPreviewModal
        open={Boolean(previewReceipt)}
        data={previewReceipt}
        onClose={() => setPreviewReceipt(null)}
        onPrint={() => window.print()}
      />
    </>
  );
}
