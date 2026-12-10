import type { CreateProductInput } from '../shared/types';
import { cleanText } from './stock';

export const MAX_NAME_LENGTH = 200;
export const MAX_CATEGORY_LENGTH = 80;
export const MAX_GROUP_LENGTH = 100;
export const MAX_QTY = 1_000_000_000;

const SPREADSHEET_ERROR_VALUES = new Set([
  '#NULL!',
  '#DIV/0!',
  '#VALUE!',
  '#REF!',
  '#NAME?',
  '#NUM!',
  '#N/A',
  '#GETTING_DATA',
  '#SPILL!',
  '#CALC!'
]);

export type IntParseResult =
  | { ok: true; value: number }
  | { ok: false; message: string };

export function isSpreadsheetErrorText(value: string): boolean {
  return SPREADSHEET_ERROR_VALUES.has(value.trim().toUpperCase());
}

export function parseStrictNonNegativeInt(raw: unknown, fieldLabel = 'Qty'): IntParseResult {
  if (raw === null || raw === undefined) {
    return { ok: false, message: `${fieldLabel} is required.` };
  }

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw)) {
      return { ok: false, message: `${fieldLabel} must be a valid whole number.` };
    }
    if (raw < 0) {
      return { ok: false, message: `${fieldLabel} cannot be negative.` };
    }
    if (!Number.isInteger(raw)) {
      return { ok: false, message: `${fieldLabel} must be a whole integer (decimals are not allowed).` };
    }
    if (raw > MAX_QTY) {
      return { ok: false, message: `${fieldLabel} exceeds maximum limit (${MAX_QTY}).` };
    }
    return { ok: true, value: raw };
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return { ok: false, message: `${fieldLabel} is required.` };
    }
    if (isSpreadsheetErrorText(trimmed)) {
      return { ok: false, message: `${fieldLabel} contains a spreadsheet formula error (${trimmed}).` };
    }
    // Strip harmless thousands commas like "1,250" only if strictly formatted, or reject decimals/signs cleanly
    const normalized = trimmed.replace(/,/g, '');
    if (/^-\d+(\.\d+)?$/.test(normalized)) {
      return { ok: false, message: `${fieldLabel} cannot be negative.` };
    }
    if (/^\d+\.\d+$/.test(normalized)) {
      return { ok: false, message: `${fieldLabel} must be a whole integer (decimals like "${trimmed}" are not allowed).` };
    }
    if (!/^\d+$/.test(normalized)) {
      return { ok: false, message: `${fieldLabel} must be a non-negative integer.` };
    }
    const parsed = Number(normalized);
    if (!Number.isSafeInteger(parsed) || parsed > MAX_QTY) {
      return { ok: false, message: `${fieldLabel} exceeds maximum safe limit (${MAX_QTY}).` };
    }
    return { ok: true, value: parsed };
  }

  return { ok: false, message: `${fieldLabel} must be a non-negative integer.` };
}

export function parseOptionalThreshold(raw: unknown): { ok: true; value: number | null } | { ok: false; message: string } {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return { ok: true, value: null };
  }
  const res = parseStrictNonNegativeInt(raw, 'Low-stock threshold');
  if (!res.ok) return res;
  return { ok: true, value: res.value };
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export function validateProductFields(input: {
  name: string;
  category: string;
  productGroup: string;
  qty: unknown;
  lowStockThreshold?: unknown;
}): { ok: true; value: CreateProductInput } | { ok: false; issues: ValidationIssue[] } {
  const issues: ValidationIssue[] = [];
  const name = cleanText(String(input.name ?? ''));
  const category = cleanText(String(input.category ?? ''));
  const productGroup = cleanText(String(input.productGroup ?? ''));

  if (!name) {
    issues.push({ field: 'name', message: 'Product name is required.' });
  } else if (isSpreadsheetErrorText(name)) {
    issues.push({ field: 'name', message: `Product name contains a spreadsheet error (${name}).` });
  } else if (name.length > MAX_NAME_LENGTH) {
    issues.push({ field: 'name', message: `Product name cannot exceed ${MAX_NAME_LENGTH} characters.` });
  }

  if (!category) {
    issues.push({ field: 'category', message: 'Category is required (e.g. Active, Passive, or custom).' });
  } else if (isSpreadsheetErrorText(category)) {
    issues.push({ field: 'category', message: `Category contains a spreadsheet error (${category}).` });
  } else if (category.length > MAX_CATEGORY_LENGTH) {
    issues.push({ field: 'category', message: `Category cannot exceed ${MAX_CATEGORY_LENGTH} characters.` });
  }

  if (productGroup.length > MAX_GROUP_LENGTH) {
    issues.push({ field: 'productGroup', message: `Product group cannot exceed ${MAX_GROUP_LENGTH} characters.` });
  } else if (productGroup && isSpreadsheetErrorText(productGroup)) {
    issues.push({ field: 'productGroup', message: `Product group contains a spreadsheet error (${productGroup}).` });
  }

  const qtyRes = parseStrictNonNegativeInt(input.qty, 'Qty');
  if (!qtyRes.ok) {
    issues.push({ field: 'qty', message: qtyRes.message });
  }

  const thresholdRes = parseOptionalThreshold(input.lowStockThreshold);
  if (!thresholdRes.ok) {
    issues.push({ field: 'lowStockThreshold', message: thresholdRes.message });
  }

  if (issues.length > 0 || !qtyRes.ok || !thresholdRes.ok) {
    return { ok: false, issues };
  }

  return {
    ok: true,
    value: {
      name,
      category,
      productGroup,
      qty: qtyRes.value,
      lowStockThreshold: thresholdRes.value
    }
  };
}
