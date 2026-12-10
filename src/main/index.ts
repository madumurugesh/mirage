import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, session, shell } from 'electron';
import { z } from 'zod';
import { filterAndSortProducts } from '../core/filter';
import { MAX_QTY } from '../core/validation';
import { IPC_CHANNELS } from '../shared/ipc';
import type { FilterCriteria } from '../shared/types';
import { InventoryDatabase } from './db';
import { parseSpreadsheetPreview, writeImportErrorsCsv, writeInventoryExportFile } from './spreadsheets';

const createProductSchema = z.object({
  name: z.string(),
  category: z.string(),
  productGroup: z.string(),
  qty: z.union([z.number(), z.string()]),
  lowStockThreshold: z.union([z.number(), z.string(), z.null()]).optional()
});

const updateProductSchema = createProductSchema.extend({
  id: z.string().min(1)
});

const adjustQtySchema = z.object({
  id: z.string().min(1),
  delta: z.number().int()
});

const batchAdjustQtySchema = z.object({
  ids: z.array(z.string().min(1)),
  delta: z.number().int()
});

const setQtySchema = z.object({
  id: z.string().min(1),
  qty: z.union([z.number(), z.string()])
});

const settingsSchema = z.object({
  globalLowStockThreshold: z.number().int().min(0).max(MAX_QTY)
});

const filterCriteriaSchema = z.object({
  search: z.string(),
  category: z.string(),
  productGroup: z.string(),
  status: z.enum(['ALL', 'IN_STOCK', 'LOW_STOCK', 'OUT_OF_STOCK']),
  sortBy: z.enum(['updatedAt', 'id', 'name', 'category', 'productGroup', 'qty']),
  sortDir: z.enum(['asc', 'desc'])
});

const exportRequestSchema = z.object({
  format: z.enum(['csv', 'xlsx']),
  scope: z.enum(['all', 'filtered', 'selected']),
  filters: filterCriteriaSchema.optional(),
  selectedIds: z.array(z.string().min(1)).optional()
});

const commitImportSchema = z.object({
  filePath: z.string().min(1),
  includeDuplicates: z.boolean(),
  errorPolicy: z.enum(['skip-invalid', 'all-or-nothing'])
});

const restoreRecordSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.string().min(1),
  productGroup: z.string(),
  qty: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0).nullable(),
  createdAt: z.string(),
  updatedAt: z.string()
});

const importErrorSchema = z.object({
  rowNumber: z.number().int(),
  field: z.string(),
  message: z.string(),
  raw: z.record(z.string())
});

let mainWindow: BrowserWindow | null = null;
let db: InventoryDatabase | null = null;

function requireDb(): InventoryDatabase {
  if (!db) {
    throw new Error('Inventory database is not initialized.');
  }
  return db;
}

function createWindow(): void {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  const isDev = Boolean(devUrl) && !app.isPackaged;

  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null);
  }

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 960,
    minHeight: 620,
    title: 'Mirage',
    icon: path.join(__dirname, '../../build/icon.png'),
    backgroundColor: '#F8FAFC',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (isDev && devUrl && targetUrl.startsWith(devUrl)) return;
    if (!isDev && targetUrl.startsWith('file://')) return;
    event.preventDefault();
  });

  if (isDev && devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpcHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.GET_SNAPSHOT, () => {
    return requireDb().getSnapshot();
  });

  ipcMain.handle(IPC_CHANNELS.CREATE_PRODUCT, (_event, raw) => {
    const parsed = createProductSchema.parse(raw);
    return requireDb().createProduct({
      name: parsed.name,
      category: parsed.category,
      productGroup: parsed.productGroup,
      qty: Number(parsed.qty),
      lowStockThreshold:
        parsed.lowStockThreshold === null || parsed.lowStockThreshold === undefined || parsed.lowStockThreshold === ''
          ? null
          : Number(parsed.lowStockThreshold)
    });
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_PRODUCT, (_event, raw) => {
    const parsed = updateProductSchema.parse(raw);
    return requireDb().updateProduct({
      id: parsed.id,
      name: parsed.name,
      category: parsed.category,
      productGroup: parsed.productGroup,
      qty: Number(parsed.qty),
      lowStockThreshold:
        parsed.lowStockThreshold === null || parsed.lowStockThreshold === undefined || parsed.lowStockThreshold === ''
          ? null
          : Number(parsed.lowStockThreshold)
    });
  });

  ipcMain.handle(IPC_CHANNELS.ADJUST_QTY, (_event, raw) => {
    const parsed = adjustQtySchema.parse(raw);
    return requireDb().adjustQty(parsed.id, parsed.delta);
  });

  ipcMain.handle(IPC_CHANNELS.BATCH_ADJUST_QTY, (_event, raw) => {
    const parsed = batchAdjustQtySchema.parse(raw);
    return requireDb().batchAdjustQty(parsed.ids, parsed.delta);
  });

  ipcMain.handle(IPC_CHANNELS.SET_QTY, (_event, raw) => {
    const parsed = setQtySchema.parse(raw);
    return requireDb().setQty(parsed.id, parsed.qty);
  });

  ipcMain.handle(IPC_CHANNELS.DELETE_PRODUCTS, (_event, rawIds) => {
    const ids = z.array(z.string().min(1)).parse(rawIds);
    const deleted = requireDb().deleteProducts(ids);
    return { deleted };
  });

  ipcMain.handle(IPC_CHANNELS.RESTORE_PRODUCTS, (_event, rawRecords) => {
    const records = z.array(restoreRecordSchema).parse(rawRecords);
    return requireDb().restoreProducts(records);
  });

  ipcMain.handle(IPC_CHANNELS.UPDATE_SETTINGS, (_event, raw) => {
    const parsed = settingsSchema.parse(raw);
    return requireDb().updateSettings(parsed);
  });

  ipcMain.handle(IPC_CHANNELS.PREVIEW_IMPORT, async (_event, rawFilePath) => {
    const database = requireDb();
    let targetPath: string | undefined;

    if (typeof rawFilePath === 'string' && rawFilePath.trim().length > 0) {
      targetPath = rawFilePath;
    } else {
      const win = mainWindow ?? BrowserWindow.getFocusedWindow();
      const result = await dialog.showOpenDialog(win ?? undefined!, {
        title: 'Import Inventory (CSV or XLSX)',
        properties: ['openFile'],
        filters: [
          { name: 'Spreadsheets (CSV, XLSX)', extensions: ['csv', 'xlsx'] },
          { name: 'CSV Files', extensions: ['csv'] },
          { name: 'Excel Workbooks', extensions: ['xlsx'] }
        ]
      });
      if (result.canceled || result.filePaths.length === 0) {
        return null;
      }
      targetPath = result.filePaths[0];
    }

    const existingKeys = database.getExistingDuplicateKeys();
    return parseSpreadsheetPreview(targetPath, existingKeys);
  });

  ipcMain.handle(IPC_CHANNELS.COMMIT_IMPORT, async (_event, raw) => {
    const database = requireDb();
    const options = commitImportSchema.parse(raw);
    const existingKeys = database.getExistingDuplicateKeys();
    const preview = await parseSpreadsheetPreview(options.filePath, existingKeys);

    if (options.errorPolicy === 'all-or-nothing' && preview.errors.length > 0) {
      throw new Error(
        `All-or-Nothing policy blocked import because ${preview.errors.length} row(s) contain validation errors.`
      );
    }

    return database.commitImportRows(preview.validRows, options.includeDuplicates, preview.errors.length);
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_ERROR_CSV, async (_event, raw) => {
    const payload = z
      .object({
        errors: z.array(importErrorSchema),
        sourceFileName: z.string()
      })
      .parse(raw);

    const baseName = path.basename(payload.sourceFileName, path.extname(payload.sourceFileName)) || 'import';
    const win = mainWindow ?? BrowserWindow.getFocusedWindow();
    const result = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Save Import Error Report',
      defaultPath: `${baseName}-errors.csv`,
      filters: [{ name: 'CSV File', extensions: ['csv'] }]
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    await writeImportErrorsCsv(result.filePath, payload.errors);
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_INVENTORY, async (_event, raw) => {
    const database = requireDb();
    const req = exportRequestSchema.parse(raw);
    const snapshot = database.getSnapshot();
    const selectedSet = req.selectedIds ? new Set(req.selectedIds) : null;
    const rows =
      req.scope === 'selected' && selectedSet
        ? snapshot.products.filter((p) => selectedSet.has(p.id))
        : req.scope === 'filtered' && req.filters
          ? filterAndSortProducts(snapshot.products, req.filters as FilterCriteria)
          : snapshot.products;

    const stamp = new Date().toISOString().slice(0, 10);
    const ext = req.format;
    const win = mainWindow ?? BrowserWindow.getFocusedWindow();
    const result = await dialog.showSaveDialog(win ?? undefined!, {
      title: `Export Inventory (${ext.toUpperCase()})`,
      defaultPath: `mirage-inventory-${stamp}.${ext}`,
      filters: [
        ext === 'csv'
          ? { name: 'CSV (Comma-Separated)', extensions: ['csv'] }
          : { name: 'Excel Workbook (XLSX)', extensions: ['xlsx'] }
      ]
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true, exportedCount: 0 };
    }

    await writeInventoryExportFile(result.filePath, ext, rows);
    return { canceled: false, filePath: result.filePath, exportedCount: rows.length };
  });

  ipcMain.handle(IPC_CHANNELS.EXPORT_BACKUP, async () => {
    const database = requireDb();
    const stamp = new Date().toISOString().slice(0, 10);
    const win = mainWindow ?? BrowserWindow.getFocusedWindow();
    const result = await dialog.showSaveDialog(win ?? undefined!, {
      title: 'Export Mirage Backup',
      defaultPath: `mirage-backup-${stamp}.json`,
      filters: [{ name: 'Mirage Backup (JSON)', extensions: ['json'] }]
    });

    if (result.canceled || !result.filePath) {
      return { canceled: true };
    }

    await database.exportBackup(result.filePath);
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle(IPC_CHANNELS.RESTORE_BACKUP, async () => {
    const database = requireDb();
    const win = mainWindow ?? BrowserWindow.getFocusedWindow();
    const result = await dialog.showOpenDialog(win ?? undefined!, {
      title: 'Restore Mirage Backup',
      properties: ['openFile'],
      filters: [{ name: 'Mirage Backup (JSON)', extensions: ['json'] }]
    });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true, restoredCount: 0 };
    }

    const restoredCount = await database.restoreBackup(result.filePaths[0]);
    return { canceled: false, restoredCount };
  });

  ipcMain.handle(IPC_CHANNELS.OPEN_DATA_FOLDER, async () => {
    const database = requireDb();
    await shell.openPath(database.dataDir);
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady()
    .then(() => {
      const dataDir = path.join(app.getPath('appData'), 'mirage');
      fs.mkdirSync(dataDir, { recursive: true });
      db = new InventoryDatabase(dataDir);

      const isDev = Boolean(process.env.VITE_DEV_SERVER_URL) && !app.isPackaged;
      session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
        const connectSrc = isDev ? "'self' http://localhost:5173 ws://localhost:5173" : "'none'";
        const csp = [
          "default-src 'self'",
          isDev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data:",
          "font-src 'self'",
          `connect-src ${connectSrc}`,
          "object-src 'none'",
          "base-uri 'self'"
        ].join('; ');

        callback({
          responseHeaders: {
            ...details.responseHeaders,
            'Content-Security-Policy': [csp]
          }
        });
      });

      registerIpcHandlers();
      createWindow();

      app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          createWindow();
        }
      });
    })
    .catch((err) => {
      const message = err instanceof Error ? err.stack || err.message : String(err);
      try {
        fs.writeFileSync(path.join(app.getPath('temp'), 'mirage-startup-error.log'), message);
      } catch {
        // Ignore temp write errors
      }
      dialog.showErrorBox('Mirage Startup Error', message);
      app.quit();
    });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('will-quit', () => {
    try {
      db?.close();
    } catch {
      // Ignore close errors on exit
    }
    db = null;
  });
}
