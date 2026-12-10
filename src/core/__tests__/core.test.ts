import { describe, expect, it } from 'vitest';
import { escapeCsvCell, parseCsv, serializeCsv, stripFormulaGuard } from '../csv';
import { CROCKFORD_ALPHABET, generateProductId, generateUniqueProductId, PRODUCT_ID_REGEX } from '../id';
import { buildExportRows, buildImportPreview } from '../importExport';
import { buildDuplicateKey, computeStockStatus } from '../stock';
import { parseStrictNonNegativeInt, validateProductFields } from '../validation';

describe('Product ID generator', () => {
  it('generates PRD-XXXXX using Crockford Base32 without ambiguous I/L/O/U', () => {
    let counter = 0;
    const id = generateProductId((min, max) => {
      counter = (counter + 7) % (max - min);
      return min + counter;
    });
    expect(id).toMatch(PRODUCT_ID_REGEX);
    expect(CROCKFORD_ALPHABET).not.toMatch(/[ILOU]/);
  });

  it('retries on collisions and succeeds when unique ID is found', () => {
    const existing = new Set(['PRD-00000']);
    let call = 0;
    const id = generateUniqueProductId(existing, () => {
      call += 1;
      return call <= 5 ? 0 : 1;
    });
    expect(id).toBe('PRD-11111');
  });

  it('throws after maxAttempts if ID space is exhausted', () => {
    const existing = new Set(['PRD-00000']);
    expect(() => generateUniqueProductId(existing, () => 0, 3)).toThrow(/Failed to generate/);
  });
});

describe('Stock status & validation', () => {
  it('treats qty = 0 as OUT_OF_STOCK even if threshold is 0 or high', () => {
    expect(computeStockStatus(0, 5, null).status).toBe('OUT_OF_STOCK');
    expect(computeStockStatus(0, 0, 0).status).toBe('OUT_OF_STOCK');
  });

  it('uses per-item threshold override when provided', () => {
    expect(computeStockStatus(3, 5, 2).status).toBe('IN_STOCK');
    expect(computeStockStatus(2, 5, 2).status).toBe('LOW_STOCK');
    expect(computeStockStatus(5, 5, null).status).toBe('LOW_STOCK');
    expect(computeStockStatus(6, 5, null).status).toBe('IN_STOCK');
  });

  it('rejects decimal and negative quantities instead of truncating', () => {
    expect(parseStrictNonNegativeInt('4.5').ok).toBe(false);
    expect(parseStrictNonNegativeInt(4.5).ok).toBe(false);
    expect(parseStrictNonNegativeInt('-1').ok).toBe(false);
    expect(parseStrictNonNegativeInt(-3).ok).toBe(false);
    expect(parseStrictNonNegativeInt('#REF!').ok).toBe(false);
    expect(parseStrictNonNegativeInt('0')).toEqual({ ok: true, value: 0 });
    expect(parseStrictNonNegativeInt('1,250')).toEqual({ ok: true, value: 1250 });
  });

  it('validates required product fields cleanly', () => {
    const valid = validateProductFields({
      name: '  10k Ohm   Resistor ',
      category: 'Passive',
      productGroup: 'Resistors',
      qty: '25'
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.value.name).toBe('10k Ohm Resistor');
      expect(valid.value.qty).toBe(25);
    }

    const invalid = validateProductFields({
      name: '',
      category: '',
      productGroup: '',
      qty: '2.5'
    });
    expect(invalid.ok).toBe(false);
  });
});

describe('CSV parsing & formula injection protection', () => {
  it('neutralizes leading =, +, -, @ only at CSV serialization and strips guard cleanly on re-import', () => {
    expect(escapeCsvCell('+5V Regulator')).toBe("'+5V Regulator");
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(stripFormulaGuard("'+5V Regulator")).toBe('+5V Regulator');
    expect(stripFormulaGuard('Normal Name')).toBe('Normal Name');
  });

  it('parses UTF-8 BOM, semicolon delimiter, quoted commas, and CRLF', () => {
    const csv = '\uFEFFName;Category;Product Group;Qty\r\n"Cap, 100uF";Passive;Capacitors;12\r\n';
    const parsed = parseCsv(csv);
    expect(parsed).toEqual([
      ['Name', 'Category', 'Product Group', 'Qty'],
      ['Cap, 100uF', 'Passive', 'Capacitors', '12']
    ]);
  });

  it('throws on unclosed quotation mark', () => {
    expect(() => parseCsv('Name,Category,Qty\n"Broken,Active,5')).toThrow(/unclosed quotation mark/i);
  });

  it('serializes with UTF-8 BOM and exports Status column', () => {
    const rows = buildExportRows([
      {
        id: 'PRD-AB12C',
        name: '+5V LDO',
        category: 'Active',
        productGroup: 'Regulators',
        qty: 0,
        lowStockThreshold: null,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        effectiveThreshold: 5,
        status: 'OUT_OF_STOCK'
      }
    ]);
    const csv = serializeCsv(['Product ID', 'Name', 'Category', 'Product Group', 'Qty', 'Low Stock Threshold', 'Status'], rows);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'+5V LDO");
    expect(csv).toContain('Out of Stock');
  });
});

describe('Bulk import preview', () => {
  it('ignores product code and status columns, flags bad rows and duplicates without aborting preview', () => {
    const existingKeys = new Map<string, string>([
      [buildDuplicateKey('LM7805', 'Active', 'Regulators'), 'PRD-99999']
    ]);

    const preview = buildImportPreview({
      filePath: 'C:\\temp\\import.csv',
      fileName: 'import.csv',
      fileType: 'csv',
      headers: ['Product ID', 'Name', 'Category', 'Product Group', 'Qty', 'Status'],
      rows: [
        { rowNumber: 2, cells: ['PRD-FAKE1', "'+5V LDO", 'Active', 'Regulators', '10', 'In Stock'] },
        { rowNumber: 3, cells: ['PRD-FAKE2', 'LM7805', 'active', 'regulators', '4', 'Low Stock'] },
        { rowNumber: 4, cells: ['', 'Bad Resistor', 'Passive', 'Resistors', '3.5', ''] },
        { rowNumber: 5, cells: ['', '', '', '', '', ''] }
      ],
      existingDuplicateKeys: existingKeys
    });

    expect(preview.ignoredColumns).toEqual(['Product ID', 'Status']);
    expect(preview.totalRows).toBe(3);
    expect(preview.validRows).toHaveLength(2);
    expect(preview.validRows[0].name).toBe('+5V LDO');
    expect(preview.validRows[0].isDuplicate).toBe(false);
    expect(preview.validRows[1].isDuplicate).toBe(true);
    expect(preview.validRows[1].existingId).toBe('PRD-99999');
    expect(preview.duplicates).toHaveLength(1);
    expect(preview.errors).toHaveLength(1);
    expect(preview.errors[0].rowNumber).toBe(4);
  });
});
