import { Building2 } from 'lucide-react';
import { CompanyProfile, DriverDocument, ReceiptColumn, ReceiptRow, SignedReceiptAttachment } from '../types/warehouse';
import { formatNumberFa, normalizeDigitsToLatin } from '../utils/dateAndFormat';
import { paginateReceiptRows } from '../utils/receiptPagination';

export interface PrintableReceiptData {
  receiptNumber: string;
  issueDate: string;
  company: CompanyProfile;
  projectCode: string;
  projectName: string;
  clientName: string;
  recipientName: string;
  recipientRole: string;
  recipientPhone: string;
  recipientNationalId: string;
  deliveryAddress: string;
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
  signedAttachment?: SignedReceiptAttachment | null;
}

interface A4ReceiptPrintSheetProps {
  data: PrintableReceiptData;
  logoSrcOverride?: string;
  paperCardMode?: boolean;
}

function getColumnWidthPercent(key: string, visibleCount: number): string {
  const baseWeights: Record<string, number> = {
    rowNumber: 5.5,
    partCode: 15,
    partName: 22,
    tagNumber: 13,
    description: 23,
    quantity: 8.5,
    unit: 7,
    boxNumber: 12,
    packingListNumber: 14,
  };

  if (baseWeights[key]) {
    return `${baseWeights[key]}%`;
  }
  return `${Math.max(9, Math.round(100 / Math.max(visibleCount, 1)))}%`;
}

export function A4ReceiptPrintSheet({
  data,
  logoSrcOverride,
  paperCardMode = false,
}: A4ReceiptPrintSheetProps) {
  const visibleColumns = data.columns.filter((c) => c.visible);
  const logoSrc = logoSrcOverride || data.company.logoUrl;
  const pages = paginateReceiptRows(data.rows, visibleColumns, data.notes);
  const totalPages = pages.length;

  const totalQuantity = data.rows.reduce((sum, row) => {
    const n = parseFloat(normalizeDigitsToLatin(String(row.quantity || '0')).replace(/,/g, ''));
    return sum + (Number.isNaN(n) ? 0 : n);
  }, 0);

  return (
    <div className={paperCardMode ? 'space-y-8' : 'space-y-0'}>
      {pages.map((pageRows, pageIndex) => {
        const isFirstPage = pageIndex === 0;
        const isLastPage = pageIndex === totalPages - 1;

        const pageFrame = (
          <div
            data-a4-page="true"
            dir="rtl"
            className={`mx-auto flex w-[794px] min-h-[1123px] max-w-full flex-col justify-between bg-white text-slate-900 border-[1.5px] border-[#0F3D66] print:w-full print:min-h-[282mm] print:max-w-full ${
              !isLastPage ? 'print:break-after-page' : ''
            }`}
            style={{ fontFamily: "'Vazirmatn', Tahoma, sans-serif" }}
          >
            <div>
              {/* Top Corporate Letterhead Banner */}
              <div className="flex items-center justify-between border-b-2 border-amber-500 bg-[#0F3D66] px-4 py-2 text-white">
                <div className="text-xs font-bold">
                  برگه رسید رسمی خروج کالا از انبار
                  {!isFirstPage ? ' (ادامه اقلام)' : ''}
                </div>
                <div className="font-mono-code text-[10px] text-sky-100" dir="ltr">
                  RASTA GROUP INC · WAREHOUSE DISPATCH RECEIPT
                </div>
              </div>

              <div className="p-4 space-y-3">
                {/* Header: Company Logo + Company Details + Receipt Meta */}
                <div className="flex items-stretch justify-between gap-3 border-b border-slate-300 pb-3">
                  <div className="flex flex-1 items-start gap-3">
                    <div className="flex h-14 w-36 shrink-0 items-center justify-center rounded border border-slate-200 bg-white p-1.5">
                      {logoSrc ? (
                        <img
                          src={logoSrc}
                          alt={data.company.name}
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      ) : (
                        <Building2 className="h-6 w-6 text-slate-400" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-bold text-[#0F3D66]">{data.company.name}</div>
                      <div className="text-[11px] font-semibold text-slate-700">
                        {data.company.warehouseName || 'انبار مرکزی'}
                        {data.company.storekeeperName ? ` · انباردار: ${data.company.storekeeperName}` : ''}
                      </div>
                      {isFirstPage && (
                        <>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-slate-600">
                            {data.company.nationalId && <span>شناسه ملی: {data.company.nationalId}</span>}
                            {data.company.economicCode && <span>· کد اقتصادی: {data.company.economicCode}</span>}
                            {data.company.phone && <span>· تلفن: {data.company.phone}</span>}
                          </div>
                          {data.company.address && (
                            <div className="text-[10px] leading-snug text-slate-600 break-words">
                              نشانی: {data.company.address}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Receipt Metadata Box: Receipt Number, Issue Date, Page Count */}
                  <div className="w-[200px] shrink-0 rounded border border-[#0F3D66]/40 bg-[#F0F6FC] p-2.5 text-[10.5px]">
                    <div className="mb-1.5 border-b border-[#0F3D66]/20 pb-1 text-center font-bold text-[#0F3D66]">
                      مشخصات سند انبار
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">شماره رسید:</span>
                        <span className="font-mono-code font-bold text-[#0F3D66]" dir="ltr">
                          {data.receiptNumber || '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">تاریخ صدور:</span>
                        <span className="font-mono-code font-semibold text-slate-900" dir="ltr">
                          {data.issueDate || '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-600">تعداد صفحه:</span>
                        <span className="tabular-nums font-semibold text-slate-900">
                          صفحه {formatNumberFa(pageIndex + 1)} از {formatNumberFa(totalPages)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* First Page Full-Width Stacked Sections (Project Row + Driver Row) */}
                {isFirstPage && (
                  <div className="space-y-2.5 text-[10.5px]">
                    {/* Row 1: Full-width Project & Recipient (NO projectCode) */}
                    <div className="overflow-hidden rounded border border-sky-200">
                      <div className="border-b border-sky-200 bg-[#EBF4FB] px-3 py-1.5 font-bold text-[#0F3D66]">
                        مشخصات پروژه و تحویل‌گیرنده
                      </div>
                      <div className="grid grid-cols-3 gap-x-3 gap-y-1.5 p-2.5">
                        <div className="col-span-2">
                          <span className="text-slate-500">نام پروژه: </span>
                          <span className="font-semibold text-slate-900 break-words">{data.projectName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">کارفرما: </span>
                          <span className="text-slate-800 break-words">{data.clientName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">تحویل‌گیرنده: </span>
                          <span className="font-semibold text-slate-900 break-words">{data.recipientName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">سمت: </span>
                          <span className="text-slate-800 break-words">{data.recipientRole || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">شماره تماس / کد ملی: </span>
                          <span className="font-mono-code text-slate-800" dir="ltr">
                            {data.recipientPhone || '—'}
                            {data.recipientNationalId ? ` (${data.recipientNationalId})` : ''}
                          </span>
                        </div>
                        <div className="col-span-3">
                          <span className="text-slate-500">آدرس محل تحویل: </span>
                          <span className="text-slate-700 leading-snug break-words">{data.deliveryAddress || '—'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Full-width Driver & Vehicle (NO transportCompany, NO driverDocuments) */}
                    <div className="overflow-hidden rounded border border-teal-200">
                      <div className="border-b border-teal-200 bg-teal-50/80 px-3 py-1.5 font-bold text-teal-950">
                        مشخصات حمل، راننده و خودرو
                      </div>
                      <div className="grid grid-cols-3 gap-x-3 gap-y-1.5 p-2.5">
                        <div>
                          <span className="text-slate-500">نام راننده: </span>
                          <span className="font-semibold text-slate-900 break-words">{data.driverName || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">کد ملی راننده: </span>
                          <span className="font-mono-code text-slate-800" dir="ltr">
                            {data.driverNationalId || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">شماره تماس راننده: </span>
                          <span className="font-mono-code text-slate-800" dir="ltr">
                            {data.driverPhone || '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500">نوع خودرو: </span>
                          <span className="text-slate-800 break-words">{data.vehicleType || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">شماره پلاک: </span>
                          <span className="font-semibold text-slate-900">{data.plateNumber || '—'}</span>
                        </div>
                        <div>
                          <span className="text-slate-500">شماره بارنامه: </span>
                          <span className="font-mono-code text-slate-800" dir="ltr">
                            {data.waybillNumber || '—'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Items Table for This Page */}
                <div className="overflow-hidden rounded border border-[#0F3D66]/50">
                  <table className="w-full table-fixed border-collapse text-[10px]">
                    <thead>
                      <tr className="bg-[#0F3D66] text-white">
                        {visibleColumns.map((col) => (
                          <th
                            key={col.id}
                            style={{ width: getColumnWidthPercent(col.key, visibleColumns.length) }}
                            className={`border-l border-sky-800/70 px-1.5 py-2 font-bold last:border-l-0 ${
                              col.align === 'center'
                                ? 'text-center'
                                : col.align === 'left'
                                ? 'text-left'
                                : 'text-right'
                            }`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {pageRows.length === 0 ? (
                        <tr>
                          <td colSpan={visibleColumns.length} className="px-3 py-6 text-center text-slate-500">
                            هیچ قلمی در این رسید ثبت نشده است.
                          </td>
                        </tr>
                      ) : (
                        pageRows.map((row) => (
                          <tr key={row.id} className="even:bg-slate-50">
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
                                  className={`border-l border-slate-200 px-1.5 py-1.5 align-top last:border-l-0 break-words ${
                                    col.align === 'center'
                                      ? 'text-center'
                                      : col.align === 'left'
                                      ? 'text-left'
                                      : 'text-right'
                                  } ${isLtr ? 'font-mono-code text-[9.5px]' : ''} ${
                                    isNumeric ? 'tabular-nums font-semibold' : ''
                                  }`}
                                  dir={isLtr ? 'ltr' : 'rtl'}
                                  style={{ overflowWrap: 'anywhere' }}
                                >
                                  {val || '—'}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                    {isLastPage && (
                      <tfoot>
                        <tr className="border-t-2 border-[#0F3D66] bg-[#EBF4FB] font-bold text-[#0F3D66]">
                          {visibleColumns.map((col, idx) => (
                            <td
                              key={col.id}
                              className={`border-l border-sky-200 px-1.5 py-1.5 last:border-l-0 ${
                                col.align === 'center' ? 'text-center' : 'text-right'
                              }`}
                            >
                              {idx === 0 && 'جمع کل'}
                              {col.key === 'partName' && `${formatNumberFa(data.rows.length)} ردیف`}
                              {col.key === 'quantity' && (
                                <span className="tabular-nums">{formatNumberFa(totalQuantity)}</span>
                              )}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>

                {/* General Notes on Last Page */}
                {isLastPage && (
                  <div className="rounded border border-slate-300 bg-slate-50/70 px-3 py-2 text-[10px]">
                    <span className="font-bold text-slate-700">توضیحات و شرایط تحویل: </span>
                    <span className="text-slate-700 leading-relaxed break-words">{data.notes || '—'}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Signature Blocks — Pinned on EVERY Page */}
            <div className="mt-auto px-4 pb-4 pt-2">
              <div className="grid grid-cols-3 gap-2.5 border-t border-slate-200 pt-2.5 text-center text-[10px]">
                <div className="overflow-hidden rounded border border-sky-200">
                  <div className="border-b border-sky-200 bg-[#F0F6FC] px-2 py-1 font-bold text-[#0F3D66]">
                    امضاء و مهر تحویل‌دهنده (انبار)
                  </div>
                  <div className="flex h-16 flex-col justify-between p-2">
                    <div className="text-slate-700">{data.company.storekeeperName || 'مسئول انبار'}</div>
                    <div className="border-t border-dashed border-slate-300 pt-1 text-[9px] text-slate-400">
                      تاریخ، مهر و امضاء
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded border border-teal-200">
                  <div className="border-b border-teal-200 bg-teal-50/80 px-2 py-1 font-bold text-teal-950">
                    امضاء راننده / متصدی حمل
                  </div>
                  <div className="flex h-16 flex-col justify-between p-2">
                    <div className="text-slate-700">{data.driverName || 'راننده'}</div>
                    <div className="border-t border-dashed border-slate-300 pt-1 text-[9px] text-slate-400">
                      تایید دریافت صحیح محموله
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded border border-sky-200">
                  <div className="border-b border-sky-200 bg-[#F0F6FC] px-2 py-1 font-bold text-[#0F3D66]">
                    امضاء تحویل‌گیرنده نهایی
                  </div>
                  <div className="flex h-16 flex-col justify-between p-2">
                    <div className="text-slate-700">{data.recipientName || 'نماینده پروژه'}</div>
                    <div className="border-t border-dashed border-slate-300 pt-1 text-[9px] text-slate-400">
                      تاریخ، مهر و امضاء
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

        if (paperCardMode) {
          return (
            <div
              key={pageIndex}
              className="mx-auto min-h-[1175px] w-[846px] bg-white p-[26px] shadow-[0_20px_60px_rgba(0,0,0,0.45)] ring-1 ring-slate-900/10"
            >
              {pageFrame}
            </div>
          );
        }

        return <div key={pageIndex}>{pageFrame}</div>;
      })}
    </div>
  );
}
