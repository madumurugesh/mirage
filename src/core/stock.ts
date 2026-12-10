import type { AppSettings, InventoryCounts, ProductRecord, ProductView, StockStatus } from '../shared/types';

export const DEFAULT_GLOBAL_LOW_STOCK_THRESHOLD = 5;

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  IN_STOCK: 'In Stock',
  LOW_STOCK: 'Low Stock',
  OUT_OF_STOCK: 'Out of Stock'
};

export function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeKeyPart(value: string): string {
  return cleanText(value).toLowerCase();
}

export function buildDuplicateKey(name: string, category: string, productGroup: string): string {
  return `${normalizeKeyPart(name)}\u0000${normalizeKeyPart(category)}\u0000${normalizeKeyPart(productGroup)}`;
}

export function computeStockStatus(
  qty: number,
  globalThreshold: number,
  itemThreshold: number | null
): { status: StockStatus; effectiveThreshold: number } {
  const effectiveThreshold =
    itemThreshold !== null && itemThreshold !== undefined ? itemThreshold : globalThreshold;

  if (qty <= 0) {
    return { status: 'OUT_OF_STOCK', effectiveThreshold };
  }
  if (effectiveThreshold > 0 && qty <= effectiveThreshold) {
    return { status: 'LOW_STOCK', effectiveThreshold };
  }
  return { status: 'IN_STOCK', effectiveThreshold };
}

export function toProductView(record: ProductRecord, settings: AppSettings): ProductView {
  const { status, effectiveThreshold } = computeStockStatus(
    record.qty,
    settings.globalLowStockThreshold,
    record.lowStockThreshold
  );
  return {
    ...record,
    status,
    effectiveThreshold
  };
}

export function computeInventoryCounts(products: readonly ProductView[]): InventoryCounts {
  let inStock = 0;
  let lowStock = 0;
  let outOfStock = 0;
  let totalUnits = 0;

  for (const item of products) {
    totalUnits += item.qty;
    if (item.status === 'OUT_OF_STOCK') {
      outOfStock += 1;
    } else if (item.status === 'LOW_STOCK') {
      lowStock += 1;
    } else {
      inStock += 1;
    }
  }

  return {
    total: products.length,
    inStock,
    lowStock,
    outOfStock,
    totalUnits
  };
}
