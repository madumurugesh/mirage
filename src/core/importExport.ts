import type {
  ImportDuplicateRow,
  ImportPreviewResult,
  ImportRowError,
  ImportValidRow,
  ProductView
} from '../shared/types';
import { stripFormulaGuard } from './csv';
import { buildDuplicateKey, cleanText, STOCK_STATUS_LABELS } from './stock';
import { validateProductFields } from './validation';

export const MAX_IMPORT_ROWS = 50_000;
export const MAX_IMPORT_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

export const EXPORT_HEADERS = [
  'Product ID',
  'Name',
  'Category',
  'Product Group',
  'Qty',
  'Low Stock Threshold',
  'Status'
] as const;

type TargetField = 'name' | 'category' | 'productGroup' | 'qty' | 'lowStockThreshold';

const HEADER_ALIASES: Record<string, TargetField | 'IGNORE'> = {
  // Target fields
  name: 'name',
  'product name': 'name',
  productname: 'name',
  'item name': 'name',
  item: 'name',
  title: 'name',

  category: 'category',
  cat: 'category',
  variant: 'category',
  type: 'category',

  'product group': 'productGroup',
  productgroup: 'productGroup',
  group: 'productGroup',

  qty: 'qty',
  quantity: 'qty',
  stock: 'qty',
  count: 'qty',
  'on hand': 'qty',
  onhand: 'qty',

  'low stock threshold': 'lowStockThreshold',
  lowstockthreshold: 'lowStockThreshold',
  'min qty': 'lowStockThreshold',
  minqty: 'lowStockThreshold',
  threshold: 'lowStockThreshold',
  'reorder level': 'lowStockThreshold',

  // Explicitly ignored columns (bulk import must auto-generate Product ID)
  'product id': 'IGNORE',
  productid: 'IGNORE',
  'product code': 'IGNORE',
  productcode: 'IGNORE',
  code: 'IGNORE',
  id: 'IGNORE',
  sku: 'IGNORE',
  status: 'IGNORE',
  'stock status': 'IGNORE',
  stockstatus: 'IGNORE'
};

export function normalizeHeaderName(raw: string): string {
  return raw
    .trim()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export interface HeaderResolution {
  columnMap: Map<number, TargetField>;
  ignoredColumns: string[];
  rawHeaderNames: string[];
}

export function resolveImportHeaders(headers: readonly string[]): HeaderResolution {
  const columnMap = new Map<number, TargetField>();
  const seenFields = new Set<TargetField>();
  const ignoredColumns: string[] = [];
  const rawHeaderNames = headers.map((h) => cleanText(String(h ?? '')));

  for (let i = 0; i < rawHeaderNames.length; i += 1) {
    const rawName = rawHeaderNames[i];
    if (!rawName) continue;

    const normalized = normalizeHeaderName(rawName);
    const mapped = HEADER_ALIASES[normalized];

    if (!mapped) {
      ignoredColumns.push(rawName);
      continue;
    }

    if (mapped === 'IGNORE') {
      ignoredColumns.push(rawName);
      continue;
    }

    if (seenFields.has(mapped)) {
      throw new Error(`Duplicate column mapped to "${mapped}": "${rawName}". Remove duplicate columns and retry.`);
    }

    seenFields.add(mapped);
    columnMap.set(i, mapped);
  }

  const missing: string[] = [];
  if (!seenFields.has('name')) missing.push('Name');
  if (!seenFields.has('category')) missing.push('Category');
  if (!seenFields.has('qty')) missing.push('Qty');

  if (missing.length > 0) {
    const found = rawHeaderNames.filter(Boolean).join(', ') || '(none)';
    throw new Error(
      `Missing required column(s): ${missing.join(', ')}. Found headers: [${found}]. Required: Name, Category, Qty (optional: Product Group, Low Stock Threshold).`
    );
  }

  return { columnMap, ignoredColumns, rawHeaderNames };
}

export interface RawTableRow {
  rowNumber: number;
  cells: readonly unknown[];
}

function cellToString(value: unknown, stripCsvGuard: boolean): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  return stripCsvGuard ? stripFormulaGuard(str) : str;
}

export function buildImportPreview(params: {
  filePath: string;
  fileName: string;
  fileType: 'csv' | 'xlsx';
  headers: readonly string[];
  rows: readonly RawTableRow[];
  existingDuplicateKeys: ReadonlyMap<string, string>;
}): ImportPreviewResult {
  const { filePath, fileName, fileType, headers, rows, existingDuplicateKeys } = params;

  if (rows.length > MAX_IMPORT_ROWS) {
    throw new Error(`File has ${rows.length} rows, exceeding the ${MAX_IMPORT_ROWS.toLocaleString()} row safety limit.`);
  }

  const { columnMap, ignoredColumns, rawHeaderNames } = resolveImportHeaders(headers);
  const stripGuard = fileType === 'csv';

  const validRows: ImportValidRow[] = [];
  const errors: ImportRowError[] = [];
  const duplicates: ImportDuplicateRow[] = [];
  const seenInFile = new Set<string>();
  let nonEmptyRowCount = 0;

  for (const row of rows) {
    // Skip completely empty rows (common trailing rows in Excel)
    const isRowEmpty = row.cells.every((c) => c === null || c === undefined || String(c).trim() === '');
    if (isRowEmpty) continue;

    nonEmptyRowCount += 1;

    const rawRecord: Record<string, string> = {};
    for (let colIdx = 0; colIdx < rawHeaderNames.length; colIdx += 1) {
      const headerLabel = rawHeaderNames[colIdx] || `Column ${colIdx + 1}`;
      const val = row.cells[colIdx];
      rawRecord[headerLabel] = val === null || val === undefined ? '' : String(val);
    }

    let name = '';
    let category = '';
    let productGroup = '';
    let qtyRaw: unknown = '';
    let thresholdRaw: unknown = '';

    for (const [colIdx, target] of columnMap.entries()) {
      const cell = row.cells[colIdx];
      if (target === 'name') {
        name = cellToString(cell, stripGuard);
      } else if (target === 'category') {
        category = cellToString(cell, stripGuard);
      } else if (target === 'productGroup') {
        productGroup = cellToString(cell, stripGuard);
      } else if (target === 'qty') {
        qtyRaw = typeof cell === 'number' ? cell : cellToString(cell, stripGuard);
      } else if (target === 'lowStockThreshold') {
        thresholdRaw = typeof cell === 'number' ? cell : cellToString(cell, stripGuard);
      }
    }

    const validation = validateProductFields({
      name,
      category,
      productGroup,
      qty: qtyRaw,
      lowStockThreshold: thresholdRaw
    });

    if (!validation.ok) {
      const firstIssue = validation.issues[0];
      const combinedMessage = validation.issues.map((i) => i.message).join(' ');
      errors.push({
        rowNumber: row.rowNumber,
        field: firstIssue.field,
        message: combinedMessage,
        raw: rawRecord
      });
      continue;
    }

    const { value } = validation;
    const dupKey = buildDuplicateKey(value.name, value.category, value.productGroup);
    const existingId = existingDuplicateKeys.get(dupKey);
    let isDuplicate = false;
    let duplicateReason: 'EXISTING' | 'IN_FILE' | undefined;

    if (existingId) {
      isDuplicate = true;
      duplicateReason = 'EXISTING';
    } else if (seenInFile.has(dupKey)) {
      isDuplicate = true;
      duplicateReason = 'IN_FILE';
    } else {
      seenInFile.add(dupKey);
    }

    if (isDuplicate && duplicateReason) {
      duplicates.push({
        rowNumber: row.rowNumber,
        name: value.name,
        category: value.category,
        productGroup: value.productGroup,
        qty: value.qty,
        reason: duplicateReason,
        existingId
      });
    }

    validRows.push({
      rowNumber: row.rowNumber,
      name: value.name,
      category: value.category,
      productGroup: value.productGroup,
      qty: value.qty,
      lowStockThreshold: value.lowStockThreshold ?? null,
      isDuplicate,
      duplicateReason,
      existingId
    });
  }

  return {
    filePath,
    fileName,
    fileType,
    totalRows: nonEmptyRowCount,
    ignoredColumns,
    validRows,
    errors,
    duplicates
  };
}

export function buildExportRows(products: readonly ProductView[]): (string | number)[][] {
  return products.map((item) => [
    item.id,
    item.name,
    item.category,
    item.productGroup,
    item.qty,
    item.lowStockThreshold ?? '',
    STOCK_STATUS_LABELS[item.status]
  ]);
}
