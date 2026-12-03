import { ReceiptColumn } from '../types/warehouse';

export function normalizeSearchDigits(value: string): string {
  if (!value) return '';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return value
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)))
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .toLowerCase()
    .trim();
}

export function getTodayPersianDate(): string {
  try {
    const formatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(new Date());
    const year = parts.find((p) => p.type === 'year')?.value ?? '1405';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    return normalizeDigitsToLatin(`${year}/${month}/${day}`);
  } catch {
    const now = new Date();
    return `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
  }
}

export function normalizeDigitsToLatin(value: string): string {
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  return value
    .replace(/[۰-۹]/g, (d) => String(persianDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabicDigits.indexOf(d)));
}

export function generateNextReceiptNumber(existingNumbers: string[]): string {
  const persianYear = getTodayPersianDate().split('/')[0] || '1405';
  const prefix = `WR-${persianYear}-`;
  let maxSeq = 0;
  for (const num of existingNumbers) {
    const match = normalizeDigitsToLatin(num).match(/(\d+)$/);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function formatNumberFa(val: number | string): string {
  const num = typeof val === 'string' ? Number(normalizeDigitsToLatin(val)) : val;
  if (Number.isNaN(num)) return String(val);
  return new Intl.NumberFormat('fa-IR').format(num);
}

export const DEFAULT_RECEIPT_COLUMNS: ReceiptColumn[] = [
  { id: 'col-row', key: 'rowNumber', label: 'ردیف', visible: true, isSystem: true, align: 'center' },
  { id: 'col-part-code', key: 'partCode', label: 'پارت کد', visible: true, isSystem: true, align: 'left' },
  { id: 'col-part-name', key: 'partName', label: 'پارت نیم', visible: true, isSystem: true, align: 'right' },
  { id: 'col-tag', key: 'tagNumber', label: 'تگ نامبر', visible: false, isSystem: false, align: 'left' },
  { id: 'col-desc', key: 'description', label: 'توضیحات', visible: true, isSystem: false, align: 'right' },
  { id: 'col-qty', key: 'quantity', label: 'تعداد', visible: true, isSystem: false, align: 'center' },
  { id: 'col-unit', key: 'unit', label: 'واحد', visible: false, isSystem: false, align: 'center' },
  { id: 'col-box', key: 'boxNumber', label: 'شماره جعبه', visible: true, isSystem: false, align: 'center' },
  { id: 'col-packing', key: 'packingListNumber', label: 'شماره پکینگ لیست', visible: true, isSystem: false, align: 'center' },
];
