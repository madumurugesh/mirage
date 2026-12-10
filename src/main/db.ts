import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { generateProductId, PRODUCT_ID_REGEX } from '../core/id';
import {
  buildDuplicateKey,
  cleanText,
  computeInventoryCounts,
  DEFAULT_GLOBAL_LOW_STOCK_THRESHOLD,
  toProductView
} from '../core/stock';
import { MAX_QTY, parseStrictNonNegativeInt, validateProductFields } from '../core/validation';
import type {
  AppSettings,
  CreateProductInput,
  ImportCommitResult,
  ImportValidRow,
  InventorySnapshot,
  ProductRecord,
  ProductView,
  UpdateProductInput
} from '../shared/types';
import { writeFileAtomic } from './atomicWrite';

const BACKUP_SCHEMA = z.object({
  format: z.literal('mirage-backup-v1'),
  exportedAt: z.string(),
  settings: z.object({
    globalLowStockThreshold: z.number().int().min(0).max(MAX_QTY)
  }),
  products: z.array(
    z.object({
      id: z.string().regex(PRODUCT_ID_REGEX),
      name: z.string().min(1),
      category: z.string().min(1),
      productGroup: z.string(),
      qty: z.number().int().min(0).max(MAX_QTY),
      lowStockThreshold: z.number().int().min(0).max(MAX_QTY).nullable(),
      createdAt: z.string(),
      updatedAt: z.string()
    })
  ),
  retiredIds: z.array(z.string().regex(PRODUCT_ID_REGEX)).optional().default([])
});

interface RawProductRow {
  id: string;
  name: string;
  category: string;
  product_group: string;
  qty: number;
  low_stock_threshold: number | null;
  created_at: string;
  updated_at: string;
}

function mapProductRow(row: Record<string, unknown>): ProductRecord {
  const r = row as unknown as RawProductRow;
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    productGroup: r.product_group,
    qty: Number(r.qty),
    lowStockThreshold: r.low_stock_threshold === null ? null : Number(r.low_stock_threshold),
    createdAt: r.created_at,
    updatedAt: r.updated_at
  };
}

export class InventoryDatabase {
  private readonly db: DatabaseSync;
  public readonly dataDir: string;
  public readonly dbPath: string;

  constructor(dataDir: string, dbFileName = 'mirage-inventory.db') {
    this.dataDir = dataDir;
    this.dbPath = path.join(dataDir, dbFileName);
    this.db = new DatabaseSync(this.dbPath);
    this.initialize();
  }

  private initialize(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = FULL;
      PRAGMA busy_timeout = 5000;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        product_group TEXT NOT NULL DEFAULT '',
        qty INTEGER NOT NULL CHECK (qty >= 0),
        low_stock_threshold INTEGER NULL CHECK (low_stock_threshold IS NULL OR low_stock_threshold >= 0),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS retired_ids (
        id TEXT PRIMARY KEY
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_products_updated ON products(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
      CREATE INDEX IF NOT EXISTS idx_products_group ON products(product_group);
    `);

    const existing = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('globalLowStockThreshold');

    if (!existing) {
      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?)')
        .run('globalLowStockThreshold', String(DEFAULT_GLOBAL_LOW_STOCK_THRESHOLD));
    }
  }

  public close(): void {
    this.db.close();
  }

  private runInTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // Ignore rollback errors if transaction was already closed
      }
      throw err;
    }
  }

  private generateUniqueIdInTx(): string {
    const checkStmt = this.db.prepare(
      'SELECT 1 AS found FROM products WHERE id = ? UNION ALL SELECT 1 AS found FROM retired_ids WHERE id = ? LIMIT 1'
    );
    for (let attempt = 0; attempt < 128; attempt += 1) {
      const candidate = generateProductId((min, max) => crypto.randomInt(min, max));
      const hit = checkStmt.get(candidate, candidate);
      if (!hit) {
        return candidate;
      }
    }
    throw new Error('Failed to generate a unique PRD-XXXXX identifier after 128 attempts.');
  }

  public getSettings(): AppSettings {
    const row = this.db
      .prepare('SELECT value FROM settings WHERE key = ?')
      .get('globalLowStockThreshold');
    const parsed = row ? Number(row.value) : DEFAULT_GLOBAL_LOW_STOCK_THRESHOLD;
    return {
      globalLowStockThreshold:
        Number.isInteger(parsed) && parsed >= 0 ? parsed : DEFAULT_GLOBAL_LOW_STOCK_THRESHOLD
    };
  }

  public updateSettings(next: AppSettings): AppSettings {
    const thresholdRes = parseStrictNonNegativeInt(next.globalLowStockThreshold, 'Global low-stock threshold');
    if (!thresholdRes.ok) {
      throw new Error(thresholdRes.message);
    }
    this.runInTransaction(() => {
      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .run('globalLowStockThreshold', String(thresholdRes.value));
    });
    return { globalLowStockThreshold: thresholdRes.value };
  }

  public listRecords(): ProductRecord[] {
    const rows = this.db.prepare('SELECT * FROM products ORDER BY updated_at DESC, id ASC').all();
    return rows.map(mapProductRow);
  }

  public getSnapshot(): InventorySnapshot {
    const settings = this.getSettings();
    const records = this.listRecords();
    const products: ProductView[] = records.map((r) => toProductView(r, settings));

    const categorySet = new Set<string>(['Active', 'Passive']);
    const groupSet = new Set<string>();
    for (const item of records) {
      if (item.category) categorySet.add(item.category);
      if (item.productGroup) groupSet.add(item.productGroup);
    }

    return {
      products,
      settings,
      categories: [...categorySet].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
      productGroups: [...groupSet].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
      counts: computeInventoryCounts(products),
      dataDir: this.dataDir,
      dbPath: this.dbPath
    };
  }

  public getExistingDuplicateKeys(): Map<string, string> {
    const rows = this.db.prepare('SELECT id, name, category, product_group FROM products').all();
    const map = new Map<string, string>();
    for (const row of rows) {
      const id = String(row.id);
      const key = buildDuplicateKey(String(row.name), String(row.category), String(row.product_group));
      if (!map.has(key)) {
        map.set(key, id);
      }
    }
    return map;
  }

  public createProduct(input: CreateProductInput): ProductRecord {
    const validated = validateProductFields(input);
    if (!validated.ok) {
      throw new Error(validated.issues.map((i) => i.message).join(' '));
    }
    const clean = validated.value;
    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      const id = this.generateUniqueIdInTx();
      this.db
        .prepare(
          `INSERT INTO products (id, name, category, product_group, qty, low_stock_threshold, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          clean.name,
          clean.category,
          clean.productGroup,
          clean.qty,
          clean.lowStockThreshold ?? null,
          now,
          now
        );
      this.db.prepare('INSERT OR IGNORE INTO retired_ids (id) VALUES (?)').run(id);
      return {
        id,
        name: clean.name,
        category: clean.category,
        productGroup: clean.productGroup,
        qty: clean.qty,
        lowStockThreshold: clean.lowStockThreshold ?? null,
        createdAt: now,
        updatedAt: now
      };
    });
  }

  public updateProduct(input: UpdateProductInput): ProductRecord {
    const validated = validateProductFields(input);
    if (!validated.ok) {
      throw new Error(validated.issues.map((i) => i.message).join(' '));
    }
    const clean = validated.value;
    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      const existing = this.db.prepare('SELECT * FROM products WHERE id = ?').get(input.id);
      if (!existing) {
        throw new Error(`Product ${input.id} no longer exists.`);
      }

      this.db
        .prepare(
          `UPDATE products
           SET name = ?, category = ?, product_group = ?, qty = ?, low_stock_threshold = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(
          clean.name,
          clean.category,
          clean.productGroup,
          clean.qty,
          clean.lowStockThreshold ?? null,
          now,
          input.id
        );

      const updated = this.db.prepare('SELECT * FROM products WHERE id = ?').get(input.id);
      if (!updated) {
        throw new Error(`Failed to reload updated product ${input.id}.`);
      }
      return mapProductRow(updated);
    });
  }

  public adjustQty(id: string, delta: number): ProductRecord {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000) {
      throw new Error('Quantity delta must be a non-zero integer.');
    }
    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      const res = this.db
        .prepare(
          `UPDATE products
           SET qty = MIN(?, MAX(0, qty + ?)), updated_at = ?
           WHERE id = ?`
        )
        .run(MAX_QTY, delta, now, id);

      if (res.changes === 0) {
        throw new Error(`Product ${id} was not found.`);
      }
      const row = this.db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      if (!row) {
        throw new Error(`Product ${id} was not found.`);
      }
      return mapProductRow(row);
    });
  }

  public batchAdjustQty(ids: readonly string[], delta: number): number {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000) {
      throw new Error('Quantity delta must be a non-zero integer.');
    }
    const uniqueIds = [...new Set(ids)].filter(Boolean);
    if (uniqueIds.length === 0) return 0;

    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      const stmt = this.db.prepare(
        `UPDATE products
         SET qty = MIN(?, MAX(0, qty + ?)), updated_at = ?
         WHERE id = ?`
      );
      let updatedCount = 0;
      for (const id of uniqueIds) {
        const res = stmt.run(MAX_QTY, delta, now, id);
        updatedCount += res.changes;
      }
      return updatedCount;
    });
  }

  public setQty(id: string, rawQty: unknown): ProductRecord {
    const qtyRes = parseStrictNonNegativeInt(rawQty, 'Qty');
    if (!qtyRes.ok) {
      throw new Error(qtyRes.message);
    }
    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      const res = this.db
        .prepare('UPDATE products SET qty = ?, updated_at = ? WHERE id = ?')
        .run(qtyRes.value, now, id);
      if (res.changes === 0) {
        throw new Error(`Product ${id} was not found.`);
      }
      const row = this.db.prepare('SELECT * FROM products WHERE id = ?').get(id);
      if (!row) {
        throw new Error(`Product ${id} was not found.`);
      }
      return mapProductRow(row);
    });
  }

  public deleteProducts(ids: readonly string[]): ProductRecord[] {
    const uniqueIds = [...new Set(ids)].filter(Boolean);
    if (uniqueIds.length === 0) return [];

    return this.runInTransaction(() => {
      const deleted: ProductRecord[] = [];
      const selectStmt = this.db.prepare('SELECT * FROM products WHERE id = ?');
      const deleteStmt = this.db.prepare('DELETE FROM products WHERE id = ?');

      for (const id of uniqueIds) {
        const row = selectStmt.get(id);
        if (row) {
          deleted.push(mapProductRow(row));
          deleteStmt.run(id);
          this.db.prepare('INSERT OR IGNORE INTO retired_ids (id) VALUES (?)').run(id);
        }
      }
      return deleted;
    });
  }

  public restoreProducts(records: readonly ProductRecord[]): number {
    if (records.length === 0) return 0;

    return this.runInTransaction(() => {
      const insertStmt = this.db.prepare(
        `INSERT OR IGNORE INTO products (id, name, category, product_group, qty, low_stock_threshold, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const retireStmt = this.db.prepare('INSERT OR IGNORE INTO retired_ids (id) VALUES (?)');
      let restored = 0;

      for (const rec of records) {
        if (!PRODUCT_ID_REGEX.test(rec.id)) continue;
        const validated = validateProductFields({
          name: rec.name,
          category: rec.category,
          productGroup: rec.productGroup,
          qty: rec.qty,
          lowStockThreshold: rec.lowStockThreshold
        });
        if (!validated.ok) continue;

        const info = insertStmt.run(
          rec.id,
          validated.value.name,
          validated.value.category,
          validated.value.productGroup,
          validated.value.qty,
          validated.value.lowStockThreshold ?? null,
          rec.createdAt,
          new Date().toISOString()
        );
        if (info.changes > 0) {
          restored += 1;
          retireStmt.run(rec.id);
        }
      }

      return restored;
    });
  }

  public commitImportRows(
    rows: readonly ImportValidRow[],
    includeDuplicates: boolean,
    skippedErrorsCount: number
  ): ImportCommitResult {
    const toInsert = includeDuplicates ? rows : rows.filter((r) => !r.isDuplicate);
    const skippedDuplicatesCount = rows.length - toInsert.length;
    const now = new Date().toISOString();

    const insertedIds = this.runInTransaction(() => {
      const insertStmt = this.db.prepare(
        `INSERT INTO products (id, name, category, product_group, qty, low_stock_threshold, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const retireStmt = this.db.prepare('INSERT OR IGNORE INTO retired_ids (id) VALUES (?)');
      const ids: string[] = [];

      for (const row of toInsert) {
        const id = this.generateUniqueIdInTx();
        insertStmt.run(
          id,
          cleanText(row.name),
          cleanText(row.category),
          cleanText(row.productGroup),
          row.qty,
          row.lowStockThreshold ?? null,
          now,
          now
        );
        retireStmt.run(id);
        ids.push(id);
      }
      return ids;
    });

    return {
      insertedCount: insertedIds.length,
      skippedDuplicatesCount,
      skippedErrorsCount,
      insertedIds
    };
  }

  public createBackupPayload(): string {
    const settings = this.getSettings();
    const products = this.listRecords();
    const retiredRows = this.db.prepare('SELECT id FROM retired_ids ORDER BY id ASC').all();
    const retiredIds = retiredRows.map((r) => String(r.id));

    return JSON.stringify(
      {
        format: 'mirage-backup-v1',
        exportedAt: new Date().toISOString(),
        settings,
        products,
        retiredIds
      },
      null,
      2
    );
  }

  public async exportBackup(targetPath: string): Promise<void> {
    const json = this.createBackupPayload();
    await writeFileAtomic(targetPath, json);
  }

  public async restoreBackup(sourcePath: string): Promise<number> {
    const raw = await fs.readFile(sourcePath, 'utf8');
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      throw new Error('The selected backup file is not valid JSON.');
    }

    const parsed = BACKUP_SCHEMA.safeParse(parsedJson);
    if (!parsed.success) {
      throw new Error('The selected file is not a valid Mirage v1 backup.');
    }

    // Save automatic safety backup before overwriting current database
    const safetyDir = path.join(this.dataDir, 'backups');
    const safetyPath = path.join(safetyDir, `pre-restore-${Date.now()}.json`);
    await writeFileAtomic(safetyPath, this.createBackupPayload());

    const data = parsed.data;
    return this.runInTransaction(() => {
      this.db.exec('DELETE FROM products');
      this.db.exec('DELETE FROM retired_ids');

      this.db
        .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
        .run('globalLowStockThreshold', String(data.settings.globalLowStockThreshold));

      const insertStmt = this.db.prepare(
        `INSERT INTO products (id, name, category, product_group, qty, low_stock_threshold, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const retireStmt = this.db.prepare('INSERT OR IGNORE INTO retired_ids (id) VALUES (?)');

      for (const id of data.retiredIds) {
        retireStmt.run(id);
      }
      for (const item of data.products) {
        insertStmt.run(
          item.id,
          cleanText(item.name),
          cleanText(item.category),
          cleanText(item.productGroup),
          item.qty,
          item.lowStockThreshold,
          item.createdAt,
          item.updatedAt
        );
        retireStmt.run(item.id);
      }

      return data.products.length;
    });
  }
}
