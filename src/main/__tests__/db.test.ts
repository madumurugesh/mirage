import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PRODUCT_ID_REGEX } from '../../core/id';
import { InventoryDatabase } from '../db';
import { parseSpreadsheetPreview, writeInventoryExportFile } from '../spreadsheets';

const tempDirs: string[] = [];

async function makeTempDb(): Promise<{ db: InventoryDatabase; dir: string }> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'mirage-db-test-'));
  tempDirs.push(dir);
  const db = new InventoryDatabase(dir);
  return { db, dir };
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

describe('InventoryDatabase', () => {
  it('generates unique PRD-XXXXX IDs, clamps atomic decrements at 0, and retires deleted IDs', () => {
    // Synchronous setup wrapper
    return makeTempDb().then(({ db }) => {
      try {
        const created = db.createProduct({
          name: 'ESP32-S3 Module',
          category: 'Active',
          productGroup: 'Microcontrollers',
          qty: 2
        });

        expect(created.id).toMatch(PRODUCT_ID_REGEX);
        expect(created.qty).toBe(2);

        // Rapid decrements clamp at 0
        db.adjustQty(created.id, -1);
        db.adjustQty(created.id, -1);
        const clamped = db.adjustQty(created.id, -1);
        expect(clamped.qty).toBe(0);

        const incremented = db.adjustQty(created.id, 3);
        expect(incremented.qty).toBe(3);

        // Batch adjust across multiple items
        const second = db.createProduct({
          name: 'NE555 Timer',
          category: 'Active',
          productGroup: 'Timers',
          qty: 1
        });
        const updatedCount = db.batchAdjustQty([created.id, second.id], -2);
        expect(updatedCount).toBe(2);
        expect(db.listRecords().find((r) => r.id === created.id)?.qty).toBe(1);
        expect(db.listRecords().find((r) => r.id === second.id)?.qty).toBe(0);

        // Delete and restore preserves ID
        const deleted = db.deleteProducts([created.id, second.id]);
        expect(deleted).toHaveLength(2);
        expect(db.listRecords()).toHaveLength(0);

        const restored = db.restoreProducts(deleted);
        expect(restored).toBe(2);
        expect(db.listRecords().some((r) => r.id === created.id)).toBe(true);
      } finally {
        db.close();
      }
    });
  });

  it('supports XLSX and CSV round-trip export and insert-only import preview', async () => {
    const { db, dir } = await makeTempDb();
    try {
      const p1 = db.createProduct({
        name: '+5V Voltage Regulator',
        category: 'Active',
        productGroup: 'Power ICs',
        qty: 12
      });
      db.createProduct({
        name: '100nF Ceramic Cap',
        category: 'Passive',
        productGroup: 'Capacitors',
        qty: 0
      });

      const snapshot = db.getSnapshot();
      expect(snapshot.counts.outOfStock).toBe(1);

      const xlsxPath = path.join(dir, 'export.xlsx');
      const csvPath = path.join(dir, 'export.csv');
      await writeInventoryExportFile(xlsxPath, 'xlsx', snapshot.products);
      await writeInventoryExportFile(csvPath, 'csv', snapshot.products);

      const existingKeys = db.getExistingDuplicateKeys();
      const xlsxPreview = await parseSpreadsheetPreview(xlsxPath, existingKeys);
      expect(xlsxPreview.ignoredColumns).toContain('Product ID');
      expect(xlsxPreview.ignoredColumns).toContain('Status');
      expect(xlsxPreview.validRows).toHaveLength(2);
      expect(xlsxPreview.duplicates).toHaveLength(2);

      const csvPreview = await parseSpreadsheetPreview(csvPath, existingKeys);
      expect(csvPreview.validRows.some((r) => r.name === '+5V Voltage Regulator')).toBe(true);

      // Committing with includeDuplicates = false skips duplicates
      const skipRes = db.commitImportRows(xlsxPreview.validRows, false, xlsxPreview.errors.length);
      expect(skipRes.insertedCount).toBe(0);
      expect(skipRes.skippedDuplicatesCount).toBe(2);

      // Committing with includeDuplicates = true generates brand new PRD-XXXXX IDs
      const allowRes = db.commitImportRows(xlsxPreview.validRows, true, xlsxPreview.errors.length);
      expect(allowRes.insertedCount).toBe(2);
      expect(allowRes.insertedIds.every((id) => id !== p1.id && PRODUCT_ID_REGEX.test(id))).toBe(true);
    } finally {
      db.close();
    }
  });

  it('exports and restores JSON backups cleanly', async () => {
    const { db, dir } = await makeTempDb();
    try {
      const item = db.createProduct({
        name: 'LM358 Op-Amp',
        category: 'Active',
        productGroup: 'Analog',
        qty: 8
      });
      db.updateSettings({ globalLowStockThreshold: 3 });

      const backupPath = path.join(dir, 'backup.json');
      await db.exportBackup(backupPath);

      db.deleteProducts([item.id]);
      db.updateSettings({ globalLowStockThreshold: 10 });
      expect(db.listRecords()).toHaveLength(0);

      const restoredCount = await db.restoreBackup(backupPath);
      expect(restoredCount).toBe(1);
      expect(db.getSettings().globalLowStockThreshold).toBe(3);
      expect(db.listRecords()[0].id).toBe(item.id);
    } finally {
      db.close();
    }
  });
});
