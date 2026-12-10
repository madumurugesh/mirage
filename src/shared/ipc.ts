import type {
  AppSettings,
  CreateProductInput,
  DeletedUndoPayload,
  ExportRequest,
  ExportResult,
  ImportCommitOptions,
  ImportCommitResult,
  ImportPreviewResult,
  ImportRowError,
  InventorySnapshot,
  ProductRecord,
  UpdateProductInput
} from './types';

export const IPC_CHANNELS = {
  GET_SNAPSHOT: 'inventory:get-snapshot',
  CREATE_PRODUCT: 'inventory:create-product',
  UPDATE_PRODUCT: 'inventory:update-product',
  ADJUST_QTY: 'inventory:adjust-qty',
  BATCH_ADJUST_QTY: 'inventory:batch-adjust-qty',
  SET_QTY: 'inventory:set-qty',
  DELETE_PRODUCTS: 'inventory:delete-products',
  RESTORE_PRODUCTS: 'inventory:restore-products',
  UPDATE_SETTINGS: 'inventory:update-settings',
  PREVIEW_IMPORT: 'inventory:preview-import',
  COMMIT_IMPORT: 'inventory:commit-import',
  EXPORT_ERROR_CSV: 'inventory:export-error-csv',
  EXPORT_INVENTORY: 'inventory:export-inventory',
  EXPORT_BACKUP: 'inventory:export-backup',
  RESTORE_BACKUP: 'inventory:restore-backup',
  OPEN_DATA_FOLDER: 'inventory:open-data-folder'
} as const;

export interface MirageApi {
  getSnapshot: () => Promise<InventorySnapshot>;
  createProduct: (input: CreateProductInput) => Promise<ProductRecord>;
  updateProduct: (input: UpdateProductInput) => Promise<ProductRecord>;
  adjustQty: (id: string, delta: number) => Promise<ProductRecord>;
  batchAdjustQty: (ids: string[], delta: number) => Promise<number>;
  setQty: (id: string, qty: number) => Promise<ProductRecord>;
  deleteProducts: (ids: string[]) => Promise<DeletedUndoPayload>;
  restoreProducts: (records: ProductRecord[]) => Promise<number>;
  updateSettings: (settings: AppSettings) => Promise<AppSettings>;
  previewImport: (filePath?: string) => Promise<ImportPreviewResult | null>;
  commitImport: (options: ImportCommitOptions) => Promise<ImportCommitResult>;
  exportErrorCsv: (errors: ImportRowError[], sourceFileName: string) => Promise<{ canceled: boolean; filePath?: string }>;
  exportInventory: (req: ExportRequest) => Promise<ExportResult>;
  exportBackup: () => Promise<{ canceled: boolean; filePath?: string }>;
  restoreBackup: () => Promise<{ canceled: boolean; restoredCount: number }>;
  openDataFolder: () => Promise<void>;
  getPathForFile?: (file: File) => string;
}

declare global {
  interface Window {
    mirage: MirageApi;
  }
}
