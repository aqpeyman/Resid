import { ReceiptColumn, ReceiptRow } from '../types/warehouse';

function estimateRowHeightPx(row: ReceiptRow, visibleColumns: ReceiptColumn[]): number {
  let maxLines = 1;
  for (const col of visibleColumns) {
    const val = String(row[col.key] ?? '');
    if (!val) continue;
    let charsPerLine = 18;
    if (col.key === 'rowNumber') charsPerLine = 5;
    else if (col.key === 'quantity' || col.key === 'unit') charsPerLine = 8;
    else if (col.key === 'partCode' || col.key === 'tagNumber') charsPerLine = 15;
    else if (col.key === 'boxNumber' || col.key === 'packingListNumber') charsPerLine = 14;
    else if (col.key === 'partName') charsPerLine = 22;
    else if (col.key === 'description') charsPerLine = 26;

    const lines = val
      .split('\n')
      .reduce((acc, p) => acc + Math.max(1, Math.ceil(p.length / charsPerLine)), 0);
    if (lines > maxLines) maxLines = lines;
  }
  return 14 + maxLines * 16;
}

export function paginateReceiptRows(
  rows: ReceiptRow[],
  visibleColumns: ReceiptColumn[],
  notes: string
): ReceiptRow[][] {
  if (rows.length === 0) {
    return [[]];
  }

  const notesExtra = notes ? Math.min(90, Math.ceil(notes.length / 80) * 18 + 24) : 28;
  // First page has full company header + full-width project row + full-width driver row + signatures at bottom
  const firstPageMaxBodyPx = 415;
  // Continuation pages have compact header + signatures at bottom
  const contPageMaxBodyPx = 685;

  const pages: ReceiptRow[][] = [];
  let currentRows: ReceiptRow[] = [];
  let currentHeight = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowH = estimateRowHeightPx(row, visibleColumns);
    const isFirstPage = pages.length === 0;
    const isLastItem = i === rows.length - 1;
    const limit = (isFirstPage ? firstPageMaxBodyPx : contPageMaxBodyPx) - (isLastItem ? notesExtra : 0);

    if (currentRows.length > 0 && currentHeight + rowH > limit) {
      pages.push(currentRows);
      currentRows = [row];
      currentHeight = rowH;
    } else {
      currentRows.push(row);
      currentHeight += rowH;
    }
  }

  if (currentRows.length > 0) {
    // Check if totals + notes on the final page still fit with signatures
    const lastPageLimit = pages.length === 0 ? firstPageMaxBodyPx : contPageMaxBodyPx;
    if (currentRows.length > 1 && currentHeight + notesExtra + 32 > lastPageLimit) {
      const overflowRow = currentRows.pop()!;
      pages.push(currentRows);
      pages.push([overflowRow]);
    } else {
      pages.push(currentRows);
    }
  }

  return pages;
}
