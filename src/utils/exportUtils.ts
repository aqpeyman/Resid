import ExcelJS from 'exceljs';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { ReceiptRecord } from '../types/warehouse';
import { formatNumberFa, normalizeDigitsToLatin } from './dateAndFormat';
import { paginateReceiptRows } from './receiptPagination';

export async function fetchImageAsDataUrl(url: string): Promise<{
  dataUrl: string;
  extension: 'png' | 'jpeg';
  buffer: ArrayBuffer;
} | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const buffer = await blob.arrayBuffer();
    const mime = blob.type || 'image/png';
    const extension: 'png' | 'jpeg' = mime.includes('jpeg') || mime.includes('jpg') ? 'jpeg' : 'png';
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('failed reading image'));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, extension, buffer };
  } catch {
    return null;
  }
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

const NAVY_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: 'FF0F3D66' } },
  left: { style: 'thin', color: { argb: 'FF0F3D66' } },
  bottom: { style: 'medium', color: { argb: 'FF0F3D66' } },
  right: { style: 'thin', color: { argb: 'FF0F3D66' } },
};

function estimateLineCount(text: string, colWidthChars: number): number {
  if (!text) return 1;
  const paragraphs = text.split('\n');
  let lines = 0;
  for (const p of paragraphs) {
    lines += Math.max(1, Math.ceil(p.length / Math.max(8, colWidthChars - 2)));
  }
  return lines;
}

export type ExportableReceipt = Pick<
  ReceiptRecord,
  | 'receiptNumber'
  | 'issueDate'
  | 'company'
  | 'projectCode'
  | 'projectName'
  | 'clientName'
  | 'recipientName'
  | 'recipientRole'
  | 'recipientPhone'
  | 'recipientNationalId'
  | 'deliveryAddress'
  | 'driverName'
  | 'driverPhone'
  | 'driverNationalId'
  | 'vehicleType'
  | 'plateNumber'
  | 'transportCompany'
  | 'waybillNumber'
  | 'driverDocuments'
  | 'columns'
  | 'rows'
  | 'notes'
>;

export async function exportReceiptToExcel(receipt: ExportableReceipt): Promise<void> {
  const visibleCols = receipt.columns.filter((c) => c.visible);
  const colCount = Math.max(visibleCols.length, 6);
  const pages = paginateReceiptRows(receipt.rows, visibleCols, receipt.notes);
  const totalPages = pages.length;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = receipt.company.name || 'Rasta Group';
  workbook.created = new Date();

  const ws = workbook.addWorksheet('رسید انبار', {
    views: [{ rightToLeft: true }],
    pageSetup: {
      paperSize: 9, // A4
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: totalPages === 1 ? 1 : 0,
      horizontalCentered: true,
      margins: {
        left: 0.35,
        right: 0.35,
        top: 0.35,
        bottom: 0.35,
        header: 0.15,
        footer: 0.15,
      },
    },
  });

  const getExcelColWidth = (key: string) => {
    switch (key) {
      case 'rowNumber':
        return 7;
      case 'partCode':
        return 17;
      case 'partName':
        return 26;
      case 'tagNumber':
        return 15;
      case 'description':
        return 28;
      case 'quantity':
        return 10;
      case 'unit':
        return 9;
      case 'boxNumber':
        return 14;
      case 'packingListNumber':
        return 17;
      default:
        return 16;
    }
  };

  const colWidths: number[] = [];
  for (let i = 0; i < colCount; i++) {
    const col = visibleCols[i];
    colWidths.push(col ? getExcelColWidth(col.key) : 16);
  }
  ws.columns = colWidths.map((w) => ({ width: w }));

  const applyRangeStyle = (
    r1: number,
    c1: number,
    r2: number,
    c2: number,
    style: Partial<ExcelJS.Style>
  ) => {
    for (let r = r1; r <= r2; r++) {
      for (let c = c1; c <= c2; c++) {
        const cell = ws.getCell(r, c);
        if (style.fill) cell.fill = style.fill;
        if (style.font) cell.font = style.font;
        if (style.alignment) cell.alignment = style.alignment;
        if (style.border) cell.border = style.border;
      }
    }
  };

  const logoAsset = await fetchImageAsDataUrl(receipt.company.logoUrl);
  const logoImageId = logoAsset
    ? workbook.addImage({
        buffer: logoAsset.buffer,
        extension: logoAsset.extension,
      })
    : null;

  const totalQty = receipt.rows.reduce((sum, row) => {
    const n = parseFloat(normalizeDigitsToLatin(String(row.quantity || '0')).replace(/,/g, ''));
    return sum + (Number.isNaN(n) ? 0 : n);
  }, 0);

  let currentRow = 1;

  pages.forEach((pageRows, pageIdx) => {
    const isFirstPage = pageIdx === 0;
    const isLastPage = pageIdx === totalPages - 1;

    // 1. Corporate Navy Title Banner
    ws.mergeCells(currentRow, 1, currentRow, colCount);
    ws.getCell(currentRow, 1).value = `برگه رسید رسمی خروج کالا از انبار${
      !isFirstPage ? ' (ادامه اقلام)' : ''
    }  ·  RASTA GROUP INC`;
    applyRangeStyle(currentRow, 1, currentRow, colCount, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F3D66' } },
      font: { name: 'Tahoma', size: 11.5, bold: true, color: { argb: 'FFFFFFFF' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: { bottom: { style: 'medium', color: { argb: 'FFF59E0B' } } },
    });
    ws.getRow(currentRow).height = 26;
    currentRow++;

    // 2. Company Logo + Info + Metadata Box (Receipt No, Issue Date, Page Count)
    const headerStartRow = currentRow;
    const metaStartCol = Math.max(colCount - 1, 2);
    const infoEndCol = metaStartCol - 1;

    ws.mergeCells(headerStartRow, 1, headerStartRow + 3, 1);
    applyRangeStyle(headerStartRow, 1, headerStartRow + 3, 1, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } },
      border: THIN_BORDER,
      alignment: { horizontal: 'center', vertical: 'middle' },
    });
    if (logoImageId !== null) {
      ws.addImage(logoImageId, {
        tl: { col: 0.1, row: headerStartRow - 1 + 0.3 },
        ext: { width: 118, height: 40 },
        editAs: 'oneCell',
      });
    }

    if (infoEndCol >= 2) {
      ws.mergeCells(headerStartRow, 2, headerStartRow, infoEndCol);
      ws.mergeCells(headerStartRow + 1, 2, headerStartRow + 1, infoEndCol);
      ws.mergeCells(headerStartRow + 2, 2, headerStartRow + 2, infoEndCol);
      ws.mergeCells(headerStartRow + 3, 2, headerStartRow + 3, infoEndCol);

      ws.getCell(headerStartRow, 2).value = receipt.company.name || '';
      ws.getCell(headerStartRow + 1, 2).value = `${receipt.company.warehouseName || ''}  |  انباردار: ${
        receipt.company.storekeeperName || '—'
      }`;
      ws.getCell(headerStartRow + 2, 2).value = isFirstPage
        ? `شناسه ملی: ${receipt.company.nationalId || '—'}   |   کد اقتصادی: ${
            receipt.company.economicCode || '—'
          }   |   تلفن: ${receipt.company.phone || '—'}`
        : '';
      ws.getCell(headerStartRow + 3, 2).value = isFirstPage
        ? `نشانی: ${receipt.company.address || '—'}`
        : '';

      applyRangeStyle(headerStartRow, 2, headerStartRow, infoEndCol, {
        font: { name: 'Tahoma', size: 10.5, bold: true, color: { argb: 'FF0F3D66' } },
        alignment: { horizontal: 'right', vertical: 'middle', wrapText: true },
        border: THIN_BORDER,
      });
      applyRangeStyle(headerStartRow + 1, 2, headerStartRow + 3, infoEndCol, {
        font: { name: 'Tahoma', size: 9, color: { argb: 'FF334155' } },
        alignment: { horizontal: 'right', vertical: 'middle', wrapText: true },
        border: THIN_BORDER,
      });
    }

    ws.mergeCells(headerStartRow, metaStartCol, headerStartRow, colCount);
    ws.getCell(headerStartRow, metaStartCol).value = 'مشخصات سند انبار';
    applyRangeStyle(headerStartRow, metaStartCol, headerStartRow, colCount, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF4FB' } },
      font: { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FF0F3D66' } },
      alignment: { horizontal: 'center', vertical: 'middle' },
      border: THIN_BORDER,
    });

    ws.mergeCells(headerStartRow + 1, metaStartCol, headerStartRow + 1, colCount);
    ws.getCell(headerStartRow + 1, metaStartCol).value = `شماره رسید: ${receipt.receiptNumber || '—'}`;
    ws.mergeCells(headerStartRow + 2, metaStartCol, headerStartRow + 2, colCount);
    ws.getCell(headerStartRow + 2, metaStartCol).value = `تاریخ صدور: ${receipt.issueDate || '—'}`;
    ws.mergeCells(headerStartRow + 3, metaStartCol, headerStartRow + 3, colCount);
    ws.getCell(headerStartRow + 3, metaStartCol).value = `تعداد صفحه: صفحه ${formatNumberFa(
      pageIdx + 1
    )} از ${formatNumberFa(totalPages)}`;

    applyRangeStyle(headerStartRow + 1, metaStartCol, headerStartRow + 3, colCount, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } },
      font: { name: 'Tahoma', size: 9, bold: true, color: { argb: 'FF0F172A' } },
      alignment: { horizontal: 'right', vertical: 'middle', wrapText: true },
      border: THIN_BORDER,
    });

    ws.getRow(headerStartRow).height = 20;
    ws.getRow(headerStartRow + 1).height = 18;
    ws.getRow(headerStartRow + 2).height = isFirstPage ? 18 : 14;
    ws.getRow(headerStartRow + 3).height = isFirstPage ? 24 : 14;
    currentRow = headerStartRow + 4;

    // 3. On Page 1: Full-width stacked Project Row + Driver Row (NO projectCode, NO transportCompany, NO driverDocuments)
    if (isFirstPage) {
      ws.getRow(currentRow).height = 6;
      currentRow++;

      // Row 1: Full-width Project & Recipient
      ws.mergeCells(currentRow, 1, currentRow, colCount);
      ws.getCell(currentRow, 1).value = 'مشخصات پروژه و تحویل‌گیرنده';
      applyRangeStyle(currentRow, 1, currentRow, colCount, {
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF4FB' } },
        font: { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FF0F3D66' } },
        alignment: { horizontal: 'right', vertical: 'middle' },
        border: THIN_BORDER,
      });
      ws.getRow(currentRow).height = 20;
      currentRow++;

      const projectLines = [
        `نام پروژه: ${receipt.projectName || '—'}   |   کارفرما: ${receipt.clientName || '—'}`,
        `تحویل‌گیرنده: ${receipt.recipientName || '—'}   |   سمت: ${
          receipt.recipientRole || '—'
        }   |   شماره تماس: ${receipt.recipientPhone || '—'}   |   کد ملی: ${receipt.recipientNationalId || '—'}`,
        `آدرس محل تحویل: ${receipt.deliveryAddress || '—'}`,
      ];
      projectLines.forEach((line, idx) => {
        ws.mergeCells(currentRow, 1, currentRow, colCount);
        ws.getCell(currentRow, 1).value = line;
        applyRangeStyle(currentRow, 1, currentRow, colCount, {
          font: { name: 'Tahoma', size: 9, color: { argb: 'FF0F172A' } },
          alignment: { horizontal: 'right', vertical: 'middle', wrapText: true },
          border: THIN_BORDER,
        });
        ws.getRow(currentRow).height = idx === 2 ? 24 : 19;
        currentRow++;
      });

      ws.getRow(currentRow).height = 6;
      currentRow++;

      // Row 2: Full-width Driver & Vehicle
      ws.mergeCells(currentRow, 1, currentRow, colCount);
      ws.getCell(currentRow, 1).value = 'مشخصات حمل، راننده و خودرو';
      applyRangeStyle(currentRow, 1, currentRow, colCount, {
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDFA' } },
        font: { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FF134E4A' } },
        alignment: { horizontal: 'right', vertical: 'middle' },
        border: THIN_BORDER,
      });
      ws.getRow(currentRow).height = 20;
      currentRow++;

      const driverLines = [
        `نام راننده: ${receipt.driverName || '—'}   |   کد ملی راننده: ${
          receipt.driverNationalId || '—'
        }   |   شماره تماس راننده: ${receipt.driverPhone || '—'}`,
        `نوع خودرو: ${receipt.vehicleType || '—'}   |   شماره پلاک: ${
          receipt.plateNumber || '—'
        }   |   شماره بارنامه: ${receipt.waybillNumber || '—'}`,
      ];
      driverLines.forEach((line) => {
        ws.mergeCells(currentRow, 1, currentRow, colCount);
        ws.getCell(currentRow, 1).value = line;
        applyRangeStyle(currentRow, 1, currentRow, colCount, {
          font: { name: 'Tahoma', size: 9, color: { argb: 'FF0F172A' } },
          alignment: { horizontal: 'right', vertical: 'middle', wrapText: true },
          border: THIN_BORDER,
        });
        ws.getRow(currentRow).height = 19;
        currentRow++;
      });
    }

    ws.getRow(currentRow).height = 6;
    currentRow++;

    // 4. Items Table Header
    const headerRowIdx = currentRow;
    visibleCols.forEach((col, idx) => {
      ws.getCell(headerRowIdx, idx + 1).value = col.label;
    });
    if (visibleCols.length < colCount) {
      ws.mergeCells(headerRowIdx, visibleCols.length, headerRowIdx, colCount);
    }
    applyRangeStyle(headerRowIdx, 1, headerRowIdx, colCount, {
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F3D66' } },
      font: { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } },
      alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
      border: NAVY_BORDER,
    });
    ws.getRow(headerRowIdx).height = 23;
    currentRow++;

    // 5. Page Item Rows
    const rowsToRender =
      pageRows.length > 0
        ? pageRows
        : [
            {
              id: 'empty',
              rowNumber: '—',
              partCode: '—',
              partName: 'بدون قلم کالا',
              tagNumber: '—',
              description: '—',
              quantity: '0',
              unit: '—',
              boxNumber: '—',
              packingListNumber: '—',
            },
          ];

    rowsToRender.forEach((row, rIdx) => {
      let maxLines = 1;
      visibleCols.forEach((col, cIdx) => {
        const rawVal = row[col.key] ?? '';
        const cell = ws.getCell(currentRow, cIdx + 1);

        if (col.key === 'quantity' && rawVal !== '') {
          const parsed = Number(normalizeDigitsToLatin(String(rawVal)));
          cell.value = Number.isNaN(parsed) ? String(rawVal) : parsed;
        } else {
          cell.value = String(rawVal || '—');
        }

        const lines = estimateLineCount(String(rawVal), colWidths[cIdx] || 16);
        if (lines > maxLines) maxLines = lines;

        cell.alignment = {
          horizontal: col.align === 'center' ? 'center' : col.align === 'left' ? 'left' : 'right',
          vertical: 'middle',
          wrapText: true,
        };
        cell.font = {
          name: 'Tahoma',
          size: 9,
          bold: col.key === 'quantity',
          color: { argb: 'FF0F172A' },
        };
        cell.border = THIN_BORDER;
        if (rIdx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        }
      });

      if (visibleCols.length < colCount) {
        ws.mergeCells(currentRow, visibleCols.length, currentRow, colCount);
        applyRangeStyle(currentRow, visibleCols.length, currentRow, colCount, {
          border: THIN_BORDER,
          fill:
            rIdx % 2 === 1
              ? { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } }
              : undefined,
        });
      }

      ws.getRow(currentRow).height = Math.max(19, maxLines * 14 + 5);
      currentRow++;
    });

    // 6. Totals & Notes on Last Page
    if (isLastPage) {
      visibleCols.forEach((col, idx) => {
        const cell = ws.getCell(currentRow, idx + 1);
        if (idx === 0) cell.value = 'جمع کل';
        else if (col.key === 'partName') cell.value = `تعداد اقلام: ${receipt.rows.length} ردیف`;
        else if (col.key === 'quantity') cell.value = totalQty;
        else cell.value = '';
      });
      if (visibleCols.length < colCount) {
        ws.mergeCells(currentRow, visibleCols.length, currentRow, colCount);
      }
      applyRangeStyle(currentRow, 1, currentRow, colCount, {
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEBF4FB' } },
        font: { name: 'Tahoma', size: 9.5, bold: true, color: { argb: 'FF0F3D66' } },
        alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
        border: NAVY_BORDER,
      });
      ws.getRow(currentRow).height = 21;
      currentRow++;

      ws.getRow(currentRow).height = 6;
      currentRow++;

      ws.mergeCells(currentRow, 1, currentRow, colCount);
      ws.getCell(currentRow, 1).value = `توضیحات و شرایط تحویل: ${receipt.notes || '—'}`;
      applyRangeStyle(currentRow, 1, currentRow, colCount, {
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } },
        font: { name: 'Tahoma', size: 9, color: { argb: 'FF334155' } },
        alignment: { horizontal: 'right', vertical: 'middle', wrapText: true },
        border: THIN_BORDER,
      });
      ws.getRow(currentRow).height = Math.max(22, estimateLineCount(receipt.notes || '', 90) * 14);
      currentRow++;
    }

    // 7. Signatures Section on EVERY Page
    ws.getRow(currentRow).height = 8;
    currentRow++;

    const sigSpan = Math.max(1, Math.floor(colCount / 3));
    const sig1End = sigSpan;
    const sig2Start = sig1End + 1;
    const sig2End = Math.min(colCount - 1, sig2Start + sigSpan - 1);
    const sig3Start = sig2End + 1;

    const sigHeaders = [
      {
        start: 1,
        end: sig1End,
        title: 'امضاء و مهر تحویل‌دهنده (انبار)',
        name: receipt.company.storekeeperName || 'مسئول انبار',
      },
      {
        start: sig2Start,
        end: sig2End,
        title: 'امضاء راننده / متصدی حمل',
        name: receipt.driverName || 'راننده',
      },
      {
        start: sig3Start,
        end: colCount,
        title: 'امضاء تحویل‌گیرنده نهایی',
        name: receipt.recipientName || 'نماینده پروژه',
      },
    ];

    sigHeaders.forEach((sig) => {
      if (sig.start <= sig.end) {
        ws.mergeCells(currentRow, sig.start, currentRow, sig.end);
        ws.getCell(currentRow, sig.start).value = sig.title;
        applyRangeStyle(currentRow, sig.start, currentRow, sig.end, {
          fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F6FC' } },
          font: { name: 'Tahoma', size: 9, bold: true, color: { argb: 'FF0F3D66' } },
          alignment: { horizontal: 'center', vertical: 'middle' },
          border: THIN_BORDER,
        });

        ws.mergeCells(currentRow + 1, sig.start, currentRow + 1, sig.end);
        ws.getCell(currentRow + 1, sig.start).value = `${sig.name}\n\nتاریخ، مهر و امضاء: ......................`;
        applyRangeStyle(currentRow + 1, sig.start, currentRow + 1, sig.end, {
          font: { name: 'Tahoma', size: 8.5, color: { argb: 'FF475569' } },
          alignment: { horizontal: 'center', vertical: 'middle', wrapText: true },
          border: THIN_BORDER,
        });
      }
    });
    ws.getRow(currentRow).height = 19;
    ws.getRow(currentRow + 1).height = 48;
    currentRow += 2;

    if (!isLastPage) {
      ws.getRow(currentRow - 1).addPageBreak();
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeNum = (receipt.receiptNumber || 'receipt').replace(/[^a-zA-Z0-9-_]/g, '_');
  link.href = url;
  link.download = `warehouse-receipt-${safeNum}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportReceiptToPdf(containerElement: HTMLElement, receiptNumber: string): Promise<void> {
  const pageElements = Array.from(
    containerElement.querySelectorAll<HTMLElement>('[data-a4-page="true"]')
  );
  const targets = pageElements.length > 0 ? pageElements : [containerElement];

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
  const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm
  const margin = 7;
  const maxWidth = pageWidth - margin * 2; // 196mm
  const maxHeight = pageHeight - margin * 2; // 283mm

  for (let i = 0; i < targets.length; i++) {
    const el = targets[i];
    let dataUrl: string;
    try {
      dataUrl = await toPng(el, {
        cacheBust: true,
        pixelRatio: 2.2,
        backgroundColor: '#ffffff',
        width: el.offsetWidth,
        height: el.offsetHeight,
      });
    } catch {
      dataUrl = await toPng(el, {
        cacheBust: true,
        pixelRatio: 2.2,
        backgroundColor: '#ffffff',
        skipFonts: true,
        width: el.offsetWidth,
        height: el.offsetHeight,
      });
    }

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('خطا در تولید تصویر رسید برای PDF'));
      img.src = dataUrl;
    });

    const imgRatio = img.height / img.width;
    let renderWidth = maxWidth;
    let renderHeight = renderWidth * imgRatio;

    if (renderHeight > maxHeight) {
      renderHeight = maxHeight;
      renderWidth = renderHeight / imgRatio;
    }

    const xOffset = (pageWidth - renderWidth) / 2;

    if (i > 0) {
      pdf.addPage();
    }
    pdf.addImage(dataUrl, 'PNG', xOffset, margin, renderWidth, renderHeight, undefined, 'FAST');
  }

  const safeNum = (receiptNumber || 'receipt').replace(/[^a-zA-Z0-9-_]/g, '_');
  pdf.save(`warehouse-receipt-${safeNum}.pdf`);
}
