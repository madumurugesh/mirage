import fs from 'node:fs/promises';
import path from 'node:path';
import type ExcelJS from 'exceljs';
import { parseCsv, serializeCsv } from '../core/csv';
import {
  buildExportRows,
  buildImportPreview,
  EXPORT_HEADERS,
  MAX_IMPORT_FILE_BYTES,
  type RawTableRow
} from '../core/importExport';
import type { ImportPreviewResult, ImportRowError, ProductView } from '../shared/types';
import { writeFileAtomic } from './atomicWrite';

function extractExcelCellValue(rawVal: unknown): string | number | null {
  if (rawVal === null || rawVal === undefined) {
    return null;
  }
  if (typeof rawVal === 'string' || typeof rawVal === 'number') {
    return rawVal;
  }
  if (typeof rawVal === 'boolean') {
    return rawVal ? 'TRUE' : 'FALSE';
  }
  if (rawVal instanceof Date) {
    return rawVal.toISOString();
  }
  if (typeof rawVal === 'object') {
    const obj = rawVal as Record<string, unknown>;
    if ('error' in obj && typeof obj.error === 'string') {
      return obj.error;
    }
    if ('result' in obj) {
      return extractExcelCellValue(obj.result);
    }
    if ('richText' in obj && Array.isArray(obj.richText)) {
      return obj.richText.map((part) => (part && typeof part.text === 'string' ? part.text : '')).join('');
    }
    if ('text' in obj && typeof obj.text === 'string') {
      return obj.text;
    }
  }
  return String(rawVal);
}

export async function parseSpreadsheetPreview(
  filePath: string,
  existingDuplicateKeys: ReadonlyMap<string, string>
): Promise<ImportPreviewResult> {
  const stat = await fs.stat(filePath);
  if (stat.size > MAX_IMPORT_FILE_BYTES) {
    const mb = (stat.size / (1024 * 1024)).toFixed(1);
    throw new Error(`File is ${mb} MB, exceeding the 20 MB import limit.`);
  }
  if (stat.size === 0) {
    throw new Error('The selected file is empty.');
  }

  const ext = path.extname(filePath).toLowerCase();
  const fileName = path.basename(filePath);

  if (ext === '.csv' || ext === '.txt') {
    const text = await fs.readFile(filePath, 'utf8');
    const matrix = parseCsv(text);
    if (matrix.length === 0) {
      throw new Error('The selected CSV file has no rows.');
    }
    const headers = matrix[0] ?? [];
    const rows: RawTableRow[] = matrix.slice(1).map((cells, idx) => ({
      rowNumber: idx + 2,
      cells
    }));
    return buildImportPreview({
      filePath,
      fileName,
      fileType: 'csv',
      headers,
      rows,
      existingDuplicateKeys
    });
  }

  if (ext === '.xlsx') {
    const { default: ExcelJSMod } = (await import('exceljs')) as { default: typeof ExcelJS };
    const workbook = new ExcelJSMod.Workbook();
    await workbook.xlsx.readFile(filePath);
    const worksheet = workbook.worksheets.find((ws) => ws.actualRowCount > 0) ?? workbook.worksheets[0];
    if (!worksheet || worksheet.rowCount === 0) {
      throw new Error('The selected XLSX workbook has no readable worksheet data.');
    }

    const headerRow = worksheet.getRow(1);
    const maxCols = Math.max(headerRow.cellCount, worksheet.columnCount);
    if (maxCols === 0) {
      throw new Error('The first row of the worksheet is empty.');
    }

    const headers: string[] = [];
    for (let col = 1; col <= maxCols; col += 1) {
      const val = extractExcelCellValue(headerRow.getCell(col).value);
      headers.push(val === null ? '' : String(val));
    }

    const rows: RawTableRow[] = [];
    for (let r = 2; r <= worksheet.rowCount; r += 1) {
      const row = worksheet.getRow(r);
      const cells: (string | number | null)[] = [];
      for (let c = 1; c <= maxCols; c += 1) {
        cells.push(extractExcelCellValue(row.getCell(c).value));
      }
      rows.push({ rowNumber: r, cells });
    }

    return buildImportPreview({
      filePath,
      fileName,
      fileType: 'xlsx',
      headers,
      rows,
      existingDuplicateKeys
    });
  }

  throw new Error(`Unsupported file extension "${ext || '(none)'}". Choose a .csv or .xlsx file.`);
}

export async function writeInventoryExportFile(
  targetPath: string,
  format: 'csv' | 'xlsx',
  products: readonly ProductView[]
): Promise<void> {
  const rows = buildExportRows(products);

  if (format === 'csv') {
    const csv = serializeCsv(EXPORT_HEADERS, rows);
    await writeFileAtomic(targetPath, csv);
    return;
  }

  const { default: ExcelJSMod } = (await import('exceljs')) as { default: typeof ExcelJS };
  const workbook = new ExcelJSMod.Workbook();
  workbook.creator = 'Mirage';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Inventory', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  const headerRow = sheet.addRow([...EXPORT_HEADERS]);
  headerRow.font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF1F5F9' }
  };
  headerRow.height = 24;

  for (const row of rows) {
    sheet.addRow(row);
  }

  sheet.columns.forEach((col, index) => {
    const headerLen = EXPORT_HEADERS[index]?.length ?? 12;
    let maxLen = headerLen;
    for (const row of rows) {
      const valLen = String(row[index] ?? '').length;
      if (valLen > maxLen) maxLen = valLen;
    }
    col.width = Math.min(Math.max(maxLen + 4, 14), 48);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  await writeFileAtomic(targetPath, new Uint8Array(buffer));
}

export async function writeImportErrorsCsv(targetPath: string, errors: readonly ImportRowError[]): Promise<void> {
  const rawKeys = new Set<string>();
  for (const err of errors) {
    for (const k of Object.keys(err.raw)) {
      rawKeys.add(k);
    }
  }
  const extraCols = [...rawKeys];
  const headers = ['Row Number', 'Field', 'Error', ...extraCols];
  const rows = errors.map((err) => [
    err.rowNumber,
    err.field,
    err.message,
    ...extraCols.map((k) => err.raw[k] ?? '')
  ]);
  const csv = serializeCsv(headers, rows);
  await writeFileAtomic(targetPath, csv);
}
