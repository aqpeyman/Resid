import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Columns3,
  Copy,
  Eye,
  FileDown,
  FileImage,
  FileSpreadsheet,
  FolderPlus,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  CompanyProfile,
  DriverDocument,
  InventoryItem,
  ProjectRecipient,
  ReceiptColumn,
  ReceiptRow,
  SignedReceiptAttachment,
  TransportDriver,
} from '../types/warehouse';
import { uploadFileToServer } from '../utils/api';
import { formatNumberFa, normalizeDigitsToLatin, normalizeSearchDigits } from '../utils/dateAndFormat';
import { exportReceiptToExcel, exportReceiptToPdf, fetchImageAsDataUrl } from '../utils/exportUtils';
import { A4ReceiptPrintSheet, PrintableReceiptData } from './A4ReceiptPrintSheet';
import { PrintPreviewModal } from './PrintPreviewModal';

export interface ReceiptDraftState {
  id?: string;
  receiptNumber: string;
  issueDate: string;
  projectId?: string;
  projectCode: string;
  projectName: string;
  clientName: string;
  recipientName: string;
  recipientRole: string;
  recipientPhone: string;
  recipientNationalId: string;
  deliveryAddress: string;
  transportId?: string;
  driverName: string;
  driverPhone: string;
  driverNationalId: string;
  vehicleType: string;
  plateNumber: string;
  transportCompany: string;
  waybillNumber: string;
  driverDocuments: DriverDocument[];
  columns: ReceiptColumn[];
  rows: ReceiptRow[];
  notes: string;
  signedAttachment: SignedReceiptAttachment | null;
  stockDeducted?: boolean;
}

interface ReceiptFormViewProps {
  draft: ReceiptDraftState;
  setDraft: React.Dispatch<React.SetStateAction<ReceiptDraftState>>;
  company: CompanyProfile;
  items: InventoryItem[];
  projects: ProjectRecipient[];
  transports: TransportDriver[];
  onOpenCompanySettings: () => void;
  onNewReceipt: () => void;
  onSaveReceipt: (deductStock: boolean) => Promise<string | undefined>;
  onAttachSignedDocDirect: (receiptId: string, attachment: SignedReceiptAttachment | null) => Promise<void>;
  onSaveNewProjectFromDraft: () => Promise<void>;
  onSaveNewTransportFromDraft: () => Promise<void>;
  onPreviewDocument: (doc: { title: string; url: string; mimeType?: string }) => void;
}

const DRIVER_DOC_PRESETS = ['کارت خودرو', 'گواهینامه راننده', 'کارت ملی راننده', 'بارنامه', 'بیمه‌نامه و معاینه فنی'];

export function ReceiptFormView({
  draft,
  setDraft,
  company,
  items,
  projects,
  transports,
  onOpenCompanySettings,
  onNewReceipt,
  onSaveReceipt,
  onAttachSignedDocDirect,
  onSaveNewProjectFromDraft,
  onSaveNewTransportFromDraft,
  onPreviewDocument,
}: ReceiptFormViewProps) {
  const a4CaptureRef = useRef<HTMLDivElement>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchQuantities, setSearchQuantities] = useState<Record<string, string>>({});
  const [columnPanelOpen, setColumnPanelOpen] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [deductStock, setDeductStock] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [a4PreviewOpen, setA4PreviewOpen] = useState(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);
  const [uploadingDriverDoc, setUploadingDriverDoc] = useState(false);
  const [driverDocTitle, setDriverDocTitle] = useState('کارت خودرو');
  const [uploadingSigned, setUploadingSigned] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showStatus = (type: 'success' | 'error', text: string) => {
    setStatusMsg({ type, text });
    window.setTimeout(() => {
      setStatusMsg((curr) => (curr?.text === text ? null : curr));
    }, 4500);
  };

  const printableData: PrintableReceiptData = useMemo(
    () => ({
      receiptNumber: draft.receiptNumber,
      issueDate: draft.issueDate,
      company,
      projectCode: draft.projectCode,
      projectName: draft.projectName,
      clientName: draft.clientName,
      recipientName: draft.recipientName,
      recipientRole: draft.recipientRole,
      recipientPhone: draft.recipientPhone,
      recipientNationalId: draft.recipientNationalId,
      deliveryAddress: draft.deliveryAddress,
      driverName: draft.driverName,
      driverPhone: draft.driverPhone,
      driverNationalId: draft.driverNationalId,
      vehicleType: draft.vehicleType,
      plateNumber: draft.plateNumber,
      transportCompany: draft.transportCompany,
      waybillNumber: draft.waybillNumber,
      driverDocuments: draft.driverDocuments,
      columns: draft.columns,
      rows: draft.rows,
      notes: draft.notes,
      signedAttachment: draft.signedAttachment,
    }),
    [draft, company]
  );

  // Universal search across ALL fields of Goods DB
  const searchResults = useMemo(() => {
    const q = normalizeSearchDigits(searchQuery);
    if (!q) return [];
    return items
      .filter((item) => {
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
          ].join(' ')
        );
        return haystack.includes(q);
      })
      .slice(0, 12);
  }, [items, searchQuery]);

  const visibleColumns = useMemo(() => draft.columns.filter((c) => c.visible), [draft.columns]);

  const totalQuantity = useMemo(() => {
    return draft.rows.reduce((sum, row) => {
      const n = parseFloat(normalizeDigitsToLatin(String(row.quantity || '0')).replace(/,/g, ''));
      return sum + (Number.isNaN(n) ? 0 : n);
    }, 0);
  }, [draft.rows]);

  const addItemToReceipt = (item: InventoryItem) => {
    const qtyStr = searchQuantities[item.id] || '1';
    setDraft((prev) => {
      const nextIndex = prev.rows.length + 1;
      const newRow: ReceiptRow = {
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: item.id,
        rowNumber: String(nextIndex),
        partCode: item.partCode,
        partName: item.partName,
        tagNumber: item.tagNumber || '',
        description: item.description || '',
        quantity: qtyStr,
        unit: item.unit || 'عدد',
        boxNumber: item.boxNumber || '',
        packingListNumber: item.packingListNumber || '',
      };
      return { ...prev, rows: [...prev.rows, newRow] };
    });
    showStatus('success', `«${item.partName}» به جدول رسید اضافه شد.`);
  };

  const addEmptyRow = () => {
    setDraft((prev) => ({
      ...prev,
      rows: [
        ...prev.rows,
        {
          id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          rowNumber: String(prev.rows.length + 1),
          partCode: '',
          partName: '',
          tagNumber: '',
          description: '',
          quantity: '1',
          unit: 'عدد',
          boxNumber: '',
          packingListNumber: '',
        },
      ],
    }));
  };

  const duplicateRow = (row: ReceiptRow) => {
    setDraft((prev) => {
      const copy: ReceiptRow = {
        ...row,
        id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        rowNumber: String(prev.rows.length + 1),
      };
      return { ...prev, rows: [...prev.rows, copy] };
    });
  };

  const removeRow = (rowId: string) => {
    setDraft((prev) => {
      const nextRows = prev.rows
        .filter((r) => r.id !== rowId)
        .map((r, idx) => ({ ...r, rowNumber: String(idx + 1) }));
      return { ...prev, rows: nextRows };
    });
  };

  const updateCell = (rowId: string, key: string, value: string) => {
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [key]: value } : r)),
    }));
  };

  // Column management
  const toggleColumnVisibility = (colId: string) => {
    setDraft((prev) => ({
      ...prev,
      columns: prev.columns.map((c) => (c.id === colId ? { ...c, visible: !c.visible } : c)),
    }));
  };

  const renameColumn = (colId: string, label: string) => {
    setDraft((prev) => ({
      ...prev,
      columns: prev.columns.map((c) => (c.id === colId ? { ...c, label } : c)),
    }));
  };

  const moveColumn = (colId: string, direction: -1 | 1) => {
    setDraft((prev) => {
      const idx = prev.columns.findIndex((c) => c.id === colId);
      if (idx === -1) return prev;
      const targetIdx = idx + direction;
      if (targetIdx < 0 || targetIdx >= prev.columns.length) return prev;
      const nextCols = [...prev.columns];
      const [moved] = nextCols.splice(idx, 1);
      nextCols.splice(targetIdx, 0, moved);
      return { ...prev, columns: nextCols };
    });
  };

  const addCustomColumn = () => {
    const label = newColName.trim();
    if (!label) return;
    const key = `custom_${Date.now()}`;
    setDraft((prev) => ({
      ...prev,
      columns: [
        ...prev.columns,
        {
          id: `col-${Date.now()}`,
          key,
          label,
          visible: true,
          isSystem: false,
          align: 'center',
        },
      ],
    }));
    setNewColName('');
  };

  const deleteCustomColumn = (colId: string) => {
    setDraft((prev) => ({
      ...prev,
      columns: prev.columns.filter((c) => c.id !== colId),
    }));
  };

  const handleSelectProject = (projectId: string) => {
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) {
      setDraft((prev) => ({ ...prev, projectId: undefined }));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      projectId: proj.id,
      projectCode: proj.projectCode,
      projectName: proj.projectName,
      clientName: proj.clientName,
      recipientName: proj.recipientName,
      recipientRole: proj.recipientRole,
      recipientPhone: proj.recipientPhone,
      recipientNationalId: proj.recipientNationalId,
      deliveryAddress: proj.deliveryAddress,
    }));
  };

  const handleSelectTransport = (transportId: string) => {
    const tr = transports.find((t) => t.id === transportId);
    if (!tr) {
      setDraft((prev) => ({ ...prev, transportId: undefined }));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      transportId: tr.id,
      driverName: tr.driverName,
      driverPhone: tr.driverPhone,
      driverNationalId: tr.driverNationalId,
      vehicleType: tr.vehicleType,
      plateNumber: tr.plateNumber,
      transportCompany: tr.transportCompany,
      waybillNumber: tr.waybillNumber,
      driverDocuments: [...(tr.documents || [])],
    }));
  };

  const handleUploadDriverDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingDriverDoc(true);
    try {
      const added: DriverDocument[] = [];
      for (const file of files) {
        const res = await uploadFileToServer(file);
        added.push({
          id: `ddoc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: driverDocTitle.trim() || file.name,
          url: res.url,
          mimeType: res.mimeType,
          uploadedAt: new Date().toISOString(),
        });
      }
      setDraft((prev) => ({
        ...prev,
        driverDocuments: [...prev.driverDocuments, ...added],
      }));
      showStatus('success', 'مدرک راننده / خودرو با موفقیت پیوست شد.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'خطا در آپلود مدرک');
    } finally {
      setUploadingDriverDoc(false);
      e.target.value = '';
    }
  };

  const handleRemoveDriverDoc = (docId: string) => {
    setDraft((prev) => ({
      ...prev,
      driverDocuments: prev.driverDocuments.filter((d) => d.id !== docId),
    }));
  };

  const handleSave = async () => {
    if (!draft.receiptNumber.trim()) {
      showStatus('error', 'شماره رسید الزامی است.');
      return;
    }
    setSaving(true);
    try {
      await onSaveReceipt(deductStock);
      showStatus('success', `رسید شماره ${draft.receiptNumber} با موفقیت ذخیره شد.`);
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'خطا در ذخیره رسید');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadSignedReceipt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSigned(true);
    try {
      const uploaded = await uploadFileToServer(file);
      const attachment: SignedReceiptAttachment = {
        url: uploaded.url,
        fileName: uploaded.fileName,
        mimeType: uploaded.mimeType,
        uploadedAt: new Date().toISOString(),
      };
      setDraft((prev) => ({ ...prev, signedAttachment: attachment }));

      if (draft.id) {
        await onAttachSignedDocDirect(draft.id, attachment);
        showStatus('success', 'تصویر رسید امضاشده در فرم و دیتابیس بایگانی ثبت شد.');
      } else {
        const savedId = await onSaveReceipt(deductStock);
        if (savedId) {
          await onAttachSignedDocDirect(savedId, attachment);
        }
        showStatus('success', 'رسید به همراه تصویر امضاشده در دیتابیس ذخیره شد.');
      }
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'خطا در آپلود رسید امضاشده');
    } finally {
      setUploadingSigned(false);
      e.target.value = '';
    }
  };

  const handleRemoveSignedReceipt = async () => {
    setDraft((prev) => ({ ...prev, signedAttachment: null }));
    if (draft.id) {
      await onAttachSignedDocDirect(draft.id, null);
      showStatus('success', 'پیوست رسید امضاشده حذف شد.');
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await exportReceiptToExcel({
        ...draft,
        company,
      });
      showStatus('success', 'فایل اکسل چاپ‌پذیر (.xlsx) در ابعاد A4 آماده دانلود شد.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'خطا در تهیه خروجی اکسل');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const logoRes = await fetchImageAsDataUrl(company.logoUrl);
      setLogoDataUrl(logoRes?.dataUrl);
      // Wait for React to mount the dedicated A4 sheet & image to decode
      await new Promise((r) => setTimeout(r, 120));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (!a4CaptureRef.current) {
        throw new Error('فرم A4 برای تبدیل به PDF آماده نیست');
      }
      await exportReceiptToPdf(a4CaptureRef.current, draft.receiptNumber);
      showStatus('success', 'فایل PDF استاندارد A4 با تمام فیلدها دانلود شد.');
    } catch (err) {
      showStatus('error', err instanceof Error ? err.message : 'خطا در تهیه خروجی PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const inputClass =
    'w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-[#0F3D66] focus:outline-none';

  return (
    <>
      {/* ================= DEDICATED A4 PRINT VIEW (Used by window.print) ================= */}
      <div className="hidden print:block">
        <A4ReceiptPrintSheet data={printableData} />
      </div>

      {/* ================= INTERACTIVE WORKSPACE (Hidden during browser print) ================= */}
      <div className="print:hidden mx-auto max-w-[1320px] space-y-4">
        {/* Top Action Toolbar */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm font-bold text-[#0F3D66]">
              {draft.id ? `ویرایش رسید انبار ${draft.receiptNumber}` : 'صدور فرم رسید انبار جدید'}
            </div>
            <span className="text-slate-300">|</span>
            {draft.signedAttachment ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>رسید امضاشده پیوست دارد</span>
              </span>
            ) : (
              <span className="text-xs text-slate-500">
                {draft.id ? 'ثبت‌شده در بایگانی · در انتظار امضای راننده' : 'پیش‌نویس آماده ثبت'}
              </span>
            )}
            {!draft.id && (
              <label className="mr-2 flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 select-none">
                <input
                  type="checkbox"
                  checked={deductStock}
                  onChange={(e) => setDeductStock(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F3D66] focus:ring-[#0F3D66]"
                />
                <span>کسر خودکار اقلام از موجودی کالا</span>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onNewReceipt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>رسید جدید</span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D66] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E4E] disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'در حال ذخیره...' : draft.id ? 'به‌روزرسانی رسید' : 'ذخیره در دیتابیس'}</span>
            </button>
            <button
              type="button"
              onClick={() => setA4PreviewOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>پیش‌نمایش چاپ (A4)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-[#0F3D66] transition-colors hover:bg-sky-100 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>چاپ A4</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exportingExcel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{exportingExcel ? 'در حال ساخت اکسل...' : 'خروجی اکسل'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-60 whitespace-nowrap"
            >
              <FileDown className="h-3.5 w-3.5" />
              <span>{exportingPdf ? 'در حال ساخت PDF...' : 'خروجی PDF'}</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              statusMsg.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            {statusMsg.text}
          </div>
        )}

        {/* ================= INTERACTIVE RECEIPT EDITOR CARD ================= */}
        <div className="overflow-hidden rounded-xl border-2 border-[#0F3D66]/25 bg-white text-slate-900 shadow-sm">
          {/* Rich Corporate Letterhead Accent Strip */}
          <div className="flex items-center justify-between border-b-2 border-amber-500 bg-[#0F3D66] px-5 py-2.5 text-white">
            <div className="text-xs font-bold sm:text-sm">برگه رسید رسمی خروج کالا از انبار</div>
            <div className="font-mono-code text-[11px] text-sky-100" dir="ltr">
              RASTA GROUP INC · WAREHOUSE DISPATCH RECEIPT
            </div>
          </div>

          <div className="p-5 sm:p-7">
            {/* Receipt Header: Company Logo + Company Details + Receipt Number & Date */}
            <div className="flex flex-col gap-4 border-b border-slate-300 pb-5 md:flex-row md:items-stretch md:justify-between">
              <div className="flex flex-1 items-start gap-4">
                <div className="flex h-16 w-44 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-2 sm:w-52">
                  {company.logoUrl ? (
                    <img
                      src={company.logoUrl}
                      alt={company.name}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <Building2 className="h-8 w-8 text-slate-400" />
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-base font-bold text-[#0F3D66] sm:text-lg">{company.name}</h1>
                    <button
                      type="button"
                      onClick={onOpenCompanySettings}
                      className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-[#0F3D66] hover:bg-sky-100"
                    >
                      ویرایش شرکت و آرم
                    </button>
                  </div>
                  <div className="text-xs font-semibold text-slate-700">
                    {company.warehouseName}
                    {company.storekeeperName ? ` · انباردار: ${company.storekeeperName}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                    {company.nationalId && <span>شناسه ملی: {company.nationalId}</span>}
                    {company.economicCode && <span>· کد اقتصادی: {company.economicCode}</span>}
                    {company.phone && <span>· تلفن: {company.phone}</span>}
                  </div>
                  {company.address && (
                    <div className="text-[11px] leading-relaxed text-slate-600">{company.address}</div>
                  )}
                </div>
              </div>

              <div className="shrink-0 rounded-lg border border-[#0F3D66]/30 bg-[#F0F6FC] p-3.5 md:min-w-[235px]">
                <div className="mb-2 border-b border-[#0F3D66]/20 pb-1 text-center text-xs font-bold text-[#0F3D66]">
                  مشخصات سند انبار
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700 whitespace-nowrap">شماره رسید:</span>
                    <input
                      type="text"
                      value={draft.receiptNumber}
                      onChange={(e) => setDraft({ ...draft, receiptNumber: e.target.value })}
                      className="w-32 rounded border border-sky-200 bg-white px-2 py-1 text-left font-mono-code text-xs font-bold text-[#0F3D66] focus:border-[#0F3D66] focus:outline-none"
                      dir="ltr"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-700 whitespace-nowrap">تاریخ صدور:</span>
                    <input
                      type="text"
                      value={draft.issueDate}
                      onChange={(e) => setDraft({ ...draft, issueDate: e.target.value })}
                      className="w-32 rounded border border-sky-200 bg-white px-2 py-1 text-left font-mono-code text-xs font-semibold text-slate-900 focus:border-[#0F3D66] focus:outline-none"
                      dir="ltr"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Stacked Full-Width Parties & Transport Info Rows */}
            <div className="mt-5 space-y-4">
              {/* Row 1: Project & Recipient Box */}
              <div className="overflow-hidden rounded-lg border border-sky-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 bg-[#EBF4FB] px-3.5 py-2">
                  <h3 className="text-xs font-bold text-[#0F3D66]">مشخصات پروژه و تحویل‌گیرنده</h3>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={draft.projectId || ''}
                      onChange={(e) => handleSelectProject(e.target.value)}
                      className="max-w-[220px] rounded border border-sky-300 bg-white px-2 py-1 text-[11px] text-slate-800 focus:border-[#0F3D66] focus:outline-none"
                    >
                      <option value="">انتخاب از دیتابیس پروژه‌ها...</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.projectName}
                        </option>
                      ))}
                    </select>
                    {!draft.projectId && draft.projectName.trim() && draft.recipientName.trim() && (
                      <button
                        type="button"
                        onClick={onSaveNewProjectFromDraft}
                        className="inline-flex items-center gap-1 rounded border border-sky-300 bg-white px-2 py-1 text-[10px] font-medium text-[#0F3D66] hover:bg-sky-50"
                        title="ذخیره اطلاعات تایپ‌شده در دیتابیس پروژه‌ها"
                      >
                        <FolderPlus className="h-3 w-3" />
                        <span>ذخیره</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 p-3.5 text-xs sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-0.5 block text-[11px] text-slate-500">نام پروژه</label>
                    <input
                      type="text"
                      value={draft.projectName}
                      onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                      placeholder="نام پروژه"
                      className={`${inputClass} font-medium`}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">کارفرما</label>
                    <input
                      type="text"
                      value={draft.clientName}
                      onChange={(e) => setDraft({ ...draft, clientName: e.target.value })}
                      placeholder="نام کارفرما"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">نام تحویل‌گیرنده</label>
                    <input
                      type="text"
                      value={draft.recipientName}
                      onChange={(e) => setDraft({ ...draft, recipientName: e.target.value })}
                      placeholder="نام و نام خانوادگی"
                      className={`${inputClass} font-medium`}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">سمت تحویل‌گیرنده</label>
                    <input
                      type="text"
                      value={draft.recipientRole}
                      onChange={(e) => setDraft({ ...draft, recipientRole: e.target.value })}
                      placeholder="سمت / واحد"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">تلفن / کد ملی تحویل‌گیرنده</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={draft.recipientPhone}
                        onChange={(e) => setDraft({ ...draft, recipientPhone: e.target.value })}
                        placeholder="شماره تماس"
                        className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 font-mono-code text-xs focus:border-[#0F3D66] focus:outline-none"
                        dir="ltr"
                      />
                      <input
                        type="text"
                        value={draft.recipientNationalId}
                        onChange={(e) => setDraft({ ...draft, recipientNationalId: e.target.value })}
                        placeholder="کد ملی"
                        className="w-28 rounded border border-slate-200 px-2 py-1 font-mono-code text-xs focus:border-[#0F3D66] focus:outline-none"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-0.5 block text-[11px] text-slate-500">آدرس محل تحویل</label>
                    <input
                      type="text"
                      value={draft.deliveryAddress}
                      onChange={(e) => setDraft({ ...draft, deliveryAddress: e.target.value })}
                      placeholder="نشانی کامل سایت یا انبار مقصد"
                      className={inputClass}
                    />
                  </div>
                </div>
              </div>

              {/* Row 2: Transport, Driver, Vehicle & Driver Documents Box */}
              <div className="overflow-hidden rounded-lg border border-teal-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-200 bg-teal-50/75 px-3.5 py-2">
                  <h3 className="text-xs font-bold text-teal-950">مشخصات حمل، راننده و خودرو</h3>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={draft.transportId || ''}
                      onChange={(e) => handleSelectTransport(e.target.value)}
                      className="max-w-[220px] rounded border border-teal-300 bg-white px-2 py-1 text-[11px] text-slate-800 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="">انتخاب از دیتابیس حمل...</option>
                      {transports.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.driverName} · {t.plateNumber}
                        </option>
                      ))}
                    </select>
                    {!draft.transportId && draft.driverName.trim() && draft.plateNumber.trim() && (
                      <button
                        type="button"
                        onClick={onSaveNewTransportFromDraft}
                        className="inline-flex items-center gap-1 rounded border border-teal-300 bg-white px-2 py-1 text-[10px] font-medium text-teal-800 hover:bg-teal-50"
                        title="ذخیره راننده و مدارک در دیتابیس حمل"
                      >
                        <FolderPlus className="h-3 w-3" />
                        <span>ذخیره</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">نام راننده</label>
                    <input
                      type="text"
                      value={draft.driverName}
                      onChange={(e) => setDraft({ ...draft, driverName: e.target.value })}
                      placeholder="نام راننده"
                      className={`${inputClass} font-medium`}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">کد ملی راننده</label>
                    <input
                      type="text"
                      value={draft.driverNationalId}
                      onChange={(e) => setDraft({ ...draft, driverNationalId: e.target.value })}
                      placeholder="کد ملی"
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono-code text-xs focus:border-teal-700 focus:outline-none"
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">شماره تماس راننده</label>
                    <input
                      type="text"
                      value={draft.driverPhone}
                      onChange={(e) => setDraft({ ...draft, driverPhone: e.target.value })}
                      placeholder="شماره همراه"
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono-code text-xs focus:border-teal-700 focus:outline-none"
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">نوع خودرو</label>
                    <input
                      type="text"
                      value={draft.vehicleType}
                      onChange={(e) => setDraft({ ...draft, vehicleType: e.target.value })}
                      placeholder="کامیونت، تریلی، نیسان..."
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">شماره پلاک خودرو</label>
                    <input
                      type="text"
                      value={draft.plateNumber}
                      onChange={(e) => setDraft({ ...draft, plateNumber: e.target.value })}
                      placeholder="ایران ۱۱ - ۴۵۲ ع ۸۸"
                      className={`${inputClass} font-medium`}
                    />
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] text-slate-500">شماره بارنامه</label>
                    <input
                      type="text"
                      value={draft.waybillNumber}
                      onChange={(e) => setDraft({ ...draft, waybillNumber: e.target.value })}
                      placeholder="شماره بارنامه"
                      className="w-full rounded border border-slate-200 px-2 py-1 font-mono-code text-xs focus:border-teal-700 focus:outline-none"
                      dir="ltr"
                    />
                  </div>

                  {/* Driver & Vehicle Document Photos Uploader right inside Driver Section */}
                  <div className="sm:col-span-3 mt-1 border-t border-teal-100 pt-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-teal-900">
                        تصاویر مدارک راننده و خودرو ({formatNumberFa(draft.driverDocuments.length)} مدرک):
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          value={driverDocTitle}
                          onChange={(e) => setDriverDocTitle(e.target.value)}
                          className="rounded border border-teal-200 bg-white px-2 py-1 text-[11px] text-slate-700 focus:border-teal-700 focus:outline-none"
                        >
                          {DRIVER_DOC_PRESETS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-teal-300 bg-teal-50 px-2.5 py-1 text-[11px] font-medium text-teal-800 hover:bg-teal-100">
                          <Upload className="h-3 w-3" />
                          <span>{uploadingDriverDoc ? 'در حال آپلود...' : 'افزودن عکس مدرک'}</span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            multiple
                            onChange={handleUploadDriverDoc}
                            className="hidden"
                            disabled={uploadingDriverDoc}
                          />
                        </label>
                      </div>
                    </div>

                    {draft.driverDocuments.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {draft.driverDocuments.map((doc) => {
                          const isPdf = doc.mimeType === 'application/pdf';
                          return (
                            <div
                              key={doc.id}
                              className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewDocument({ title: doc.title, url: doc.url, mimeType: doc.mimeType })
                                }
                                className="flex h-7 w-7 items-center justify-center overflow-hidden rounded border border-slate-200 bg-white"
                              >
                                {isPdf ? (
                                  <FileImage className="h-4 w-4 text-red-600" />
                                ) : (
                                  <img
                                    src={doc.url}
                                    alt={doc.title}
                                    referrerPolicy="no-referrer"
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onPreviewDocument({ title: doc.title, url: doc.url, mimeType: doc.mimeType })
                                }
                                className="text-[11px] font-medium text-slate-700 hover:text-[#0F3D66]"
                              >
                                {doc.title}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemoveDriverDoc(doc.id)}
                                className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                title="حذف"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ================= UNIVERSAL SEARCH BAR RIGHT ABOVE RECEIPT ITEMS TABLE ================= */}
            <div className="mt-5 rounded-lg border border-sky-200 bg-[#F0F6FC] p-3.5">
              <label className="mb-1.5 block text-xs font-bold text-[#0F3D66]">
                جستجوی سریع کالا از دیتابیس (بر اساس پارت کد، پارت نیم، تگ نامبر، جعبه، پکینگ لیست و توضیحات)
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0F3D66]/60" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="نام کالا، پارت کد، تگ نامبر یا شماره جعبه را تایپ کنید (مثلاً: GV-DN100 یا TAG-VAL-1042)..."
                  className="w-full rounded-lg border border-sky-300 bg-white py-2 pr-10 pl-10 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F3D66] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {searchQuery.trim() !== '' && (
                <div className="mt-2.5 overflow-hidden rounded-lg border border-sky-200 bg-white">
                  {searchResults.length === 0 ? (
                    <div className="flex items-center justify-between px-4 py-2.5 text-xs text-slate-500">
                      <span>هیچ کالایی در دیتابیس با عبارت «{searchQuery}» یافت نشد.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({
                            ...prev,
                            rows: [
                              ...prev.rows,
                              {
                                id: `row-${Date.now()}`,
                                rowNumber: String(prev.rows.length + 1),
                                partCode: searchQuery,
                                partName: '',
                                tagNumber: '',
                                description: '',
                                quantity: '1',
                                unit: 'عدد',
                                boxNumber: '',
                                packingListNumber: '',
                              },
                            ],
                          }));
                          setSearchQuery('');
                        }}
                        className="font-semibold text-[#0F3D66] hover:underline"
                      >
                        + درج دستی در جدول
                      </button>
                    </div>
                  ) : (
                    <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
                      {searchResults.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-2 px-3.5 py-2 text-xs transition-colors hover:bg-sky-50/60 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono-code font-semibold text-[#0F3D66]" dir="ltr">
                                {item.partCode}
                              </span>
                              <span className="text-slate-300">·</span>
                              <span className="font-semibold text-slate-900">{item.partName}</span>
                              {item.tagNumber && (
                                <>
                                  <span className="text-slate-300">·</span>
                                  <span className="font-mono-code text-slate-600" dir="ltr">
                                    {item.tagNumber}
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                              <span>
                                موجودی:{' '}
                                <strong className={item.quantity > 0 ? 'text-emerald-700' : 'text-red-600'}>
                                  {formatNumberFa(item.quantity)} {item.unit}
                                </strong>
                              </span>
                              {item.boxNumber && <span>· جعبه: {item.boxNumber}</span>}
                              {item.packingListNumber && <span>· پکینگ لیست: {item.packingListNumber}</span>}
                              {item.description && <span className="max-w-md truncate">· {item.description}</span>}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <input
                              type="text"
                              value={searchQuantities[item.id] ?? '1'}
                              onChange={(e) =>
                                setSearchQuantities((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              className="w-16 rounded border border-slate-300 px-2 py-1 text-center text-xs tabular-nums focus:border-[#0F3D66] focus:outline-none"
                              title="تعداد برای افزودن"
                            />
                            <button
                              type="button"
                              onClick={() => addItemToReceipt(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D66] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#0B2E4E] whitespace-nowrap"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>افزودن به جدول</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Column Manager Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-[#0F3D66]">جدول اقلام رسید</h3>
                <span className="text-[11px] text-slate-500">
                  · برای تغییر نام هر ستون روی عنوان آن کلیک کنید
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setColumnPanelOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    columnPanelOpen
                      ? 'border-[#0F3D66] bg-sky-50 text-[#0F3D66]'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Columns3 className="h-3.5 w-3.5" />
                  <span>مدیریت ستون‌ها (کم / زیاد / اصلاح نام)</span>
                </button>
                <button
                  type="button"
                  onClick={addEmptyRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>افزودن ردیف خالی</span>
                </button>
              </div>
            </div>

            {columnPanelOpen && (
              <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50/50 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#0F3D66]">تنظیم ستون‌های جدول رسید</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomColumn();
                        }
                      }}
                      placeholder="نام ستون جدید (مثلاً: وزن، سریال نامبر)..."
                      className="w-56 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs focus:border-[#0F3D66] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={addCustomColumn}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D66] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0B2E4E]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>افزودن ستون</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {draft.columns.map((col, idx) => (
                    <div
                      key={col.id}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                        col.visible ? 'border-slate-300 bg-white' : 'border-slate-200 bg-slate-100/70 opacity-75'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={col.visible}
                        onChange={() => toggleColumnVisibility(col.id)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-[#0F3D66]"
                        title="نمایش یا مخفی کردن ستون"
                      />
                      <input
                        type="text"
                        value={col.label}
                        onChange={(e) => renameColumn(col.id, e.target.value)}
                        className="min-w-0 flex-1 rounded border border-transparent px-1.5 py-0.5 text-xs font-medium text-slate-900 hover:border-slate-200 focus:border-[#0F3D66] focus:bg-white focus:outline-none"
                        title="اصلاح نام ستون"
                      />
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => moveColumn(col.id, -1)}
                          disabled={idx === 0}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="انتقال به راست"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveColumn(col.id, 1)}
                          disabled={idx === draft.columns.length - 1}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="انتقال به چپ"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        {!col.isSystem && (
                          <button
                            type="button"
                            onClick={() => deleteCustomColumn(col.id)}
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="حذف ستون"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Main Receipt Items Table */}
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#0F3D66]/40">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#0F3D66] bg-[#0F3D66] text-white">
                    {visibleColumns.map((col) => (
                      <th
                        key={col.id}
                        className={`border-l border-sky-800/60 px-2.5 py-2.5 font-bold last:border-l-0 ${
                          col.align === 'center'
                            ? 'text-center'
                            : col.align === 'left'
                            ? 'text-left'
                            : 'text-right'
                        } ${col.key === 'rowNumber' ? 'w-12' : ''}`}
                      >
                        {editingColId === col.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={col.label}
                              autoFocus
                              onChange={(e) => renameColumn(col.id, e.target.value)}
                              onBlur={() => setEditingColId(null)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Escape') setEditingColId(null);
                              }}
                              className="w-full min-w-[70px] rounded border border-amber-300 bg-white px-1.5 py-0.5 text-xs font-bold text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setEditingColId(null);
                              }}
                              className="text-emerald-300"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingColId(col.id)}
                            className="w-full cursor-pointer text-inherit hover:text-amber-200"
                            title="برای تغییر نام ستون کلیک کنید"
                          >
                            {col.label}
                          </button>
                        )}
                      </th>
                    ))}
                    <th className="w-16 px-2 py-2.5 text-center font-semibold text-sky-100">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {draft.rows.length === 0 ? (
                    <tr>
                      <td colSpan={visibleColumns.length + 1} className="px-4 py-10 text-center text-xs text-slate-500">
                        هنوز کالایی به رسید اضافه نشده است. از باکس جستجوی بالا کالا انتخاب کنید یا دکمه «افزودن ردیف خالی» را بزنید.
                      </td>
                    </tr>
                  ) : (
                    draft.rows.map((row) => (
                      <tr key={row.id} className="even:bg-slate-50/75 hover:bg-sky-50/40">
                        {visibleColumns.map((col) => {
                          const val = row[col.key] ?? '';
                          const isLtr =
                            col.key === 'partCode' ||
                            col.key === 'tagNumber' ||
                            col.key === 'boxNumber' ||
                            col.key === 'packingListNumber';
                          const isNumeric = col.key === 'rowNumber' || col.key === 'quantity';

                          return (
                            <td
                              key={col.id}
                              className={`border-l border-slate-200 px-2 py-2 align-top last:border-l-0 ${
                                col.align === 'center'
                                  ? 'text-center'
                                  : col.align === 'left'
                                  ? 'text-left'
                                  : 'text-right'
                              }`}
                            >
                              {col.key === 'description' ? (
                                <textarea
                                  rows={1}
                                  value={val}
                                  onChange={(e) => updateCell(row.id, col.key, e.target.value)}
                                  className="w-full min-w-[140px] rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-slate-800 hover:border-slate-200 focus:border-[#0F3D66] focus:bg-white focus:outline-none"
                                />
                              ) : (
                                <input
                                  type="text"
                                  value={val}
                                  onChange={(e) => updateCell(row.id, col.key, e.target.value)}
                                  dir={isLtr ? 'ltr' : undefined}
                                  className={`w-full rounded border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-slate-900 hover:border-slate-200 focus:border-[#0F3D66] focus:bg-white focus:outline-none ${
                                    isLtr ? 'font-mono-code' : ''
                                  } ${isNumeric ? 'text-center tabular-nums font-semibold' : ''} ${
                                    col.key === 'rowNumber' ? 'w-10' : col.key === 'quantity' ? 'w-16' : 'min-w-[85px]'
                                  }`}
                                />
                              )}
                            </td>
                          );
                        })}
                        <td className="px-1.5 py-2 text-center align-middle">
                          <div className="flex items-center justify-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => duplicateRow(row)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                              title="تکرار ردیف"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(row.id)}
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                              title="حذف ردیف"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#0F3D66] bg-[#EBF4FB] font-bold text-[#0F3D66]">
                    {visibleColumns.map((col, idx) => (
                      <td
                        key={col.id}
                        className={`border-l border-sky-200 px-2.5 py-2 text-xs last:border-l-0 ${
                          col.align === 'center' ? 'text-center' : 'text-right'
                        }`}
                      >
                        {idx === 0 && 'جمع کل'}
                        {col.key === 'partName' && `تعداد اقلام: ${formatNumberFa(draft.rows.length)} ردیف`}
                        {col.key === 'quantity' && (
                          <span className="tabular-nums text-[#0F3D66]">{formatNumberFa(totalQuantity)}</span>
                        )}
                      </td>
                    ))}
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Receipt General Notes */}
            <div className="mt-4">
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">توضیحات و شرایط تحویل:</label>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                placeholder="هرگونه توضیح تکمیلی درباره بسته‌بندی، پلمپ، سلامت کالا یا شرایط تحویل..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-[#0F3D66] focus:outline-none"
              />
            </div>

            {/* Signature Blocks */}
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-300 pt-4 text-center text-xs sm:grid-cols-3">
              <div className="overflow-hidden rounded-lg border border-sky-200">
                <div className="border-b border-sky-200 bg-[#F0F6FC] px-2 py-1.5 font-bold text-[#0F3D66]">
                  امضاء و مهر تحویل‌دهنده (انبار)
                </div>
                <div className="flex h-20 flex-col justify-between p-2.5">
                  <div className="text-[11px] text-slate-600">{company.storekeeperName || 'مسئول انبار'}</div>
                  <div className="border-t border-dashed border-slate-300 pt-1 text-[10px] text-slate-400">
                    تاریخ، مهر و امضاء
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-teal-200">
                <div className="border-b border-teal-200 bg-teal-50/75 px-2 py-1.5 font-bold text-teal-950">
                  امضاء راننده / متصدی حمل
                </div>
                <div className="flex h-20 flex-col justify-between p-2.5">
                  <div className="text-[11px] text-slate-600">{draft.driverName || 'راننده'}</div>
                  <div className="border-t border-dashed border-slate-300 pt-1 text-[10px] text-slate-400">
                    تایید دریافت صحیح محموله
                  </div>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-sky-200">
                <div className="border-b border-sky-200 bg-[#F0F6FC] px-2 py-1.5 font-bold text-[#0F3D66]">
                  امضاء تحویل‌گیرنده نهایی
                </div>
                <div className="flex h-20 flex-col justify-between p-2.5">
                  <div className="text-[11px] text-slate-600">{draft.recipientName || 'نماینده پروژه'}</div>
                  <div className="border-t border-dashed border-slate-300 pt-1 text-[10px] text-slate-400">
                    تاریخ، مهر و امضاء
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Signed Receipt Attachment Section */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                پیوست تصویر یا اسکن رسید امضاشده (پس از چاپ و امضای راننده)
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                پس از چاپ فرم و دریافت امضای راننده یا تحویل‌گیرنده، فایل تصویر یا PDF رسید امضاشده را اینجا بارگذاری کنید تا هم در این فرم و هم در ردیف مربوطه در دیتابیس رسیدها ذخیره شود.
              </p>
            </div>

            <div className="shrink-0">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0F3D66] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B2E4E] whitespace-nowrap">
                <Upload className="h-4 w-4" />
                <span>
                  {uploadingSigned
                    ? 'در حال بارگذاری...'
                    : draft.signedAttachment
                    ? 'تعویض فایل رسید امضاشده'
                    : 'آپلود رسید امضاشده'}
                </span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleUploadSignedReceipt}
                  className="hidden"
                  disabled={uploadingSigned}
                />
              </label>
            </div>
          </div>

          {draft.signedAttachment && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onPreviewDocument({
                      title: `رسید امضاشده ${draft.receiptNumber}`,
                      url: draft.signedAttachment!.url,
                      mimeType: draft.signedAttachment!.mimeType,
                    })
                  }
                  className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-emerald-200 bg-white"
                >
                  {draft.signedAttachment.mimeType === 'application/pdf' ? (
                    <FileImage className="h-6 w-6 text-red-600" />
                  ) : (
                    <img
                      src={draft.signedAttachment.url}
                      alt="رسید امضاشده"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  )}
                </button>
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    <span>رسید امضاشده پیوست شده است</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-600">{draft.signedAttachment.fileName}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onPreviewDocument({
                      title: `رسید امضاشده ${draft.receiptNumber}`,
                      url: draft.signedAttachment!.url,
                      mimeType: draft.signedAttachment!.mimeType,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>مشاهده کامل</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemoveSignedReceipt}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>حذف</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= A4 PRINT PREVIEW MODAL ================= */}
      <PrintPreviewModal
        open={a4PreviewOpen}
        data={printableData}
        onClose={() => setA4PreviewOpen(false)}
        onPrint={handlePrint}
      />

      {/* ================= PDF CAPTURE OVERLAY (Mounted briefly during PDF export) ================= */}
      {exportingPdf && (
        <div className="print:hidden fixed inset-0 z-[60] flex items-start justify-center overflow-auto bg-slate-900/50 p-6 backdrop-blur-xs">
          <div className="space-y-3">
            <div className="rounded-lg bg-white px-4 py-2 text-center text-xs font-bold text-[#0F3D66] shadow-lg">
              در حال تولید فایل PDF استاندارد A4 با تمام فیلدها...
            </div>
            <div ref={a4CaptureRef} className="w-[794px] bg-white shadow-2xl">
              <A4ReceiptPrintSheet data={printableData} logoSrcOverride={logoDataUrl} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
