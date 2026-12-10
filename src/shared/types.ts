export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export interface ProductRecord {
  id: string;
  name: string;
  category: string;
  productGroup: string;
  qty: number;
  lowStockThreshold: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductView extends ProductRecord {
  effectiveThreshold: number;
  status: StockStatus;
}

export interface AppSettings {
  globalLowStockThreshold: number;
}

export interface CreateProductInput {
  name: string;
  category: string;
  productGroup: string;
  qty: number;
  lowStockThreshold?: number | null;
}

export interface UpdateProductInput {
  id: string;
  name: string;
  category: string;
  productGroup: string;
  qty: number;
  lowStockThreshold?: number | null;
}

export interface FilterCriteria {
  search: string;
  category: string;
  productGroup: string;
  status: 'ALL' | StockStatus;
  sortBy: 'updatedAt' | 'id' | 'name' | 'category' | 'productGroup' | 'qty';
  sortDir: 'asc' | 'desc';
}

export interface InventoryCounts {
  total: number;
  inStock: number;
  lowStock: number;
  outOfStock: number;
  totalUnits: number;
}

export interface InventorySnapshot {
  products: ProductView[];
  settings: AppSettings;
  categories: string[];
  productGroups: string[];
  counts: InventoryCounts;
  dataDir: string;
  dbPath: string;
}

export interface ImportRowError {
  rowNumber: number;
  field: string;
  message: string;
  raw: Record<string, string>;
}

export interface ImportDuplicateRow {
  rowNumber: number;
  name: string;
  category: string;
  productGroup: string;
  qty: number;
  reason: 'EXISTING' | 'IN_FILE';
  existingId?: string;
}

export interface ImportValidRow {
  rowNumber: number;
  name: string;
  category: string;
  productGroup: string;
  qty: number;
  lowStockThreshold: number | null;
  isDuplicate: boolean;
  duplicateReason?: 'EXISTING' | 'IN_FILE';
  existingId?: string;
}

export interface ImportPreviewResult {
  filePath: string;
  fileName: string;
  fileType: 'csv' | 'xlsx';
  totalRows: number;
  ignoredColumns: string[];
  validRows: ImportValidRow[];
  errors: ImportRowError[];
  duplicates: ImportDuplicateRow[];
}

export interface ImportCommitOptions {
  filePath: string;
  includeDuplicates: boolean;
  errorPolicy: 'skip-invalid' | 'all-or-nothing';
}

export interface ImportCommitResult {
  insertedCount: number;
  skippedDuplicatesCount: number;
  skippedErrorsCount: number;
  insertedIds: string[];
}

export interface ExportRequest {
  format: 'csv' | 'xlsx';
  scope: 'all' | 'filtered' | 'selected';
  filters?: FilterCriteria;
  selectedIds?: string[];
}

export interface ExportResult {
  canceled: boolean;
  filePath?: string;
  exportedCount: number;
}

export interface DeletedUndoPayload {
  deleted: ProductRecord[];
}
