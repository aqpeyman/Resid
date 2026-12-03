import { useEffect, useRef, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer, X, ZoomIn, ZoomOut } from 'lucide-react';
import { A4ReceiptPrintSheet, PrintableReceiptData } from './A4ReceiptPrintSheet';
import { exportReceiptToExcel, exportReceiptToPdf, fetchImageAsDataUrl } from '../utils/exportUtils';
import { formatNumberFa } from '../utils/dateAndFormat';

interface PrintPreviewModalProps {
  open: boolean;
  data: PrintableReceiptData | null;
  onClose: () => void;
  onPrint?: () => void;
}

const ZOOM_LEVELS = [0.75, 0.9, 1, 1.15];

export function PrintPreviewModal({ open, data, onClose, onPrint }: PrintPreviewModalProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    let active = true;
    if (open && data?.company.logoUrl) {
      fetchImageAsDataUrl(data.company.logoUrl).then((res) => {
        if (active && res) setLogoDataUrl(res.dataUrl);
      });
    }
    return () => {
      active = false;
    };
  }, [open, data?.company.logoUrl]);

  if (!open || !data) return null;

  const handlePdfDownload = async () => {
    if (!sheetRef.current) return;
    setExportingPdf(true);
    setError('');
    try {
      await exportReceiptToPdf(sheetRef.current, data.receiptNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تولید PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExcelDownload = async () => {
    setExportingExcel(true);
    setError('');
    try {
      await exportReceiptToExcel(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در تولید فایل اکسل');
    } finally {
      setExportingExcel(false);
    }
  };

  const handlePrintNow = () => {
    if (onPrint) {
      onPrint();
    } else {
      window.print();
    }
  };

  return (
    <div
      className="print:hidden fixed inset-0 z-50 flex flex-col bg-slate-900/85 backdrop-blur-xs"
      onClick={onClose}
    >
      {/* Preview Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white sm:px-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-sm font-bold text-white">پیش‌نمایش چاپ (Print Preview)</div>
          <span className="hidden sm:inline text-slate-500">·</span>
          <span className="hidden sm:inline text-xs text-slate-300">
            برگه A4 عمودی (۲۱۰ × ۲۹۷ میلی‌متر) · رسید {data.receiptNumber}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom Controls */}
          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                const idx = ZOOM_LEVELS.indexOf(zoom);
                if (idx > 0) setZoom(ZOOM_LEVELS[idx - 1]);
                else setZoom(0.75);
              }}
              className="rounded p-1 text-slate-300 hover:bg-slate-700 hover:text-white"
              title="کوچک‌نمایی"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center text-[11px] font-medium tabular-nums text-slate-200">
              {formatNumberFa(Math.round(zoom * 100))}٪
            </span>
            <button
              type="button"
              onClick={() => {
                const idx = ZOOM_LEVELS.indexOf(zoom);
                if (idx !== -1 && idx < ZOOM_LEVELS.length - 1) setZoom(ZOOM_LEVELS[idx + 1]);
                else setZoom(1.15);
              }}
              className="rounded p-1 text-slate-300 hover:bg-slate-700 hover:text-white"
              title="بزرگ‌نمایی"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={handlePrintNow}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F3D66] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#17558C] whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>ارسال به چاپگر</span>
          </button>

          <button
            type="button"
            onClick={handlePdfDownload}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{exportingPdf ? 'در حال ساخت PDF...' : 'دانلود PDF'}</span>
          </button>

          <button
            type="button"
            onClick={handleExcelDownload}
            disabled={exportingExcel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>{exportingExcel ? 'در حال ساخت...' : 'دانلود اکسل'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            aria-label="بستن پیش‌نمایش"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-600 px-4 py-2 text-center text-xs font-medium text-white">
          {error}
        </div>
      )}

      {/* A4 Paper Sheet Viewport */}
      <div
        className="flex-1 overflow-auto bg-slate-700/90 p-6 sm:p-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="mx-auto origin-top transition-transform duration-150"
          style={{
            width: '846px',
            transform: `scale(${zoom})`,
            marginBottom: zoom > 1 ? `${(zoom - 1) * 1123}px` : undefined,
          }}
        >
          <div ref={sheetRef} className="mx-auto w-[846px]">
            <A4ReceiptPrintSheet data={data} logoSrcOverride={logoDataUrl} paperCardMode />
          </div>
        </div>
      </div>
    </div>
  );
}
