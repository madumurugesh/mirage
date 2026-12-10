import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  Minus,
  Pencil,
  Plus,
  Search,
  Settings,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { filterAndSortProducts, UNGROUPED_FILTER_VALUE } from '@core/filter';
import { computeInventoryCounts, STOCK_STATUS_LABELS, toProductView } from '@core/stock';
import { parseStrictNonNegativeInt } from '@core/validation';
import type {
  AppSettings,
  CreateProductInput,
  FilterCriteria,
  ImportCommitOptions,
  ImportPreviewResult,
  InventorySnapshot,
  ProductRecord,
  ProductView,
  StockStatus,
  UpdateProductInput
} from '@shared/types';
import { CustomSelect, type SelectOption } from './components/CustomSelect';
import { ImportModal } from './components/ImportModal';
import { MirageLogo } from './components/MirageLogo';
import { ProductDrawer } from './components/ProductDrawer';
import { SettingsDrawer } from './components/SettingsDrawer';

interface ToastState {
  id: number;
  message: string;
  undoRecords?: ProductRecord[];
}

const DEFAULT_FILTERS: FilterCriteria = {
  search: '',
  category: 'ALL',
  productGroup: 'ALL',
  status: 'ALL',
  sortBy: 'updatedAt',
  sortDir: 'desc'
};

const PAGE_SIZE_OPTIONS: readonly SelectOption[] = [
  { value: '15', label: '15 / page' },
  { value: '25', label: '25 / page' },
  { value: '50', label: '50 / page' },
  { value: '100', label: '100 / page' }
];

function getPaginationTokens(currentPage: number, totalPages: number): (number | 'ellipsis')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, currentPage - 1, currentPage, currentPage + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const tokens: (number | 'ellipsis')[] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      tokens.push('ellipsis');
    }
    tokens.push(sorted[i]);
  }
  return tokens;
}

function createBrowserPreviewSnapshot(): InventorySnapshot {
  const settings: AppSettings = { globalLowStockThreshold: 5 };
  const sampleRecords: ProductRecord[] = [
    {
      id: 'PRD-4K9M2',
      name: '10k Ohm 0805 Thick Film Resistor',
      category: 'Passive',
      productGroup: 'Resistors',
      qty: 240,
      lowStockThreshold: 50,
      createdAt: '2026-12-01T09:00:00.000Z',
      updatedAt: '2026-12-10T10:15:00.000Z'
    },
    {
      id: 'PRD-7R3W8',
      name: '+5V LDO Voltage Regulator (LM7805)',
      category: 'Active',
      productGroup: 'Power ICs',
      qty: 4,
      lowStockThreshold: null,
      createdAt: '2026-12-02T11:20:00.000Z',
      updatedAt: '2026-12-10T10:12:00.000Z'
    },
    {
      id: 'PRD-9C2P4',
      name: 'ESP32-S3-WROOM-1 Dual-Core Module',
      category: 'Active',
      productGroup: 'Microcontrollers',
      qty: 0,
      lowStockThreshold: 10,
      createdAt: '2026-12-03T14:00:00.000Z',
      updatedAt: '2026-12-10T09:40:00.000Z'
    },
    {
      id: 'PRD-2H8N5',
      name: '100nF 50V X7R Ceramic Capacitor',
      category: 'Passive',
      productGroup: 'Capacitors',
      qty: 85,
      lowStockThreshold: null,
      createdAt: '2026-12-04T08:30:00.000Z',
      updatedAt: '2026-12-09T17:05:00.000Z'
    },
    {
      id: 'PRD-6T5B1',
      name: '2-Pin JST-XH Header Connector',
      category: 'Passive',
      productGroup: 'Connectors',
      qty: 3,
      lowStockThreshold: null,
      createdAt: '2026-12-05T13:10:00.000Z',
      updatedAt: '2026-12-09T12:00:00.000Z'
    }
  ];
  const products = sampleRecords.map((r) => toProductView(r, settings));
  return {
    products,
    settings,
    categories: ['Active', 'Passive'],
    productGroups: ['Capacitors', 'Connectors', 'Microcontrollers', 'Power ICs', 'Resistors'],
    counts: computeInventoryCounts(products),
    dataDir: '%APPDATA%\\mirage',
    dbPath: '%APPDATA%\\mirage\\mirage-inventory.db'
  };
}

export const App: React.FC = () => {
  const isElectronBridge = typeof window !== 'undefined' && Boolean(window.mirage);

  const [snapshot, setSnapshot] = useState<InventorySnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterCriteria>(DEFAULT_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [editingQtyId, setEditingQtyId] = useState<string | null>(null);
  const [editingQtyValue, setEditingQtyValue] = useState('');

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductView | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importPreview, setImportPreview] = useState<ImportPreviewResult | null>(null);
  const [importLoadingFile, setImportLoadingFile] = useState(false);
  const [importParseError, setImportParseError] = useState<string | null>(null);

  const [exportMenuPos, setExportMenuPos] = useState<{ top: number; right: number } | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const exportBtnRef = useRef<HTMLButtonElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, undoRecords?: ProductRecord[]) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, message, undoRecords });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, undoRecords ? 8000 : 4000);
  }, []);

  const refreshSnapshot = useCallback(async () => {
    try {
      setLoadError(null);
      if (!isElectronBridge) {
        setSnapshot((prev) => prev ?? createBrowserPreviewSnapshot());
        return;
      }
      const next = await window.mirage.getSnapshot();
      setSnapshot(next);
      setSelectedIds((prev) => {
        if (prev.size === 0) return prev;
        const valid = new Set(next.products.map((p) => p.id));
        return new Set([...prev].filter((id) => valid.has(id)));
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load local inventory database.');
    } finally {
      setLoading(false);
    }
  }, [isElectronBridge]);

  useEffect(() => {
    void refreshSnapshot();
  }, [refreshSnapshot]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingProduct(null);
        setDrawerOpen(true);
      } else if (!inInput && e.key === '/' && !drawerOpen && !settingsOpen && !importOpen) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, settingsOpen, importOpen]);

  // Close Export popover on outside click / Escape
  useEffect(() => {
    if (!exportMenuPos) return;
    const onPointerDown = (e: MouseEvent) => {
      if (exportBtnRef.current?.contains(e.target as Node)) return;
      const menuEl = document.getElementById('export-popover-menu');
      if (menuEl && menuEl.contains(e.target as Node)) return;
      setExportMenuPos(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExportMenuPos(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [exportMenuPos]);

  const visibleProducts = useMemo(() => {
    if (!snapshot) return [];
    return filterAndSortProducts(snapshot.products, filters);
  }, [snapshot, filters]);

  const totalPages = Math.max(1, Math.ceil(visibleProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage !== safePage) {
      setCurrentPage(safePage);
    }
  }, [currentPage, safePage]);

  const pagedProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return visibleProducts.slice(start, start + pageSize);
  }, [visibleProducts, safePage, pageSize]);

  const pageRangeStart = visibleProducts.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const pageRangeEnd = Math.min(visibleProducts.length, safePage * pageSize);
  const paginationTokens = useMemo(() => getPaginationTokens(safePage, totalPages), [safePage, totalPages]);

  const hasUngrouped = useMemo(() => {
    return Boolean(snapshot?.products.some((p) => p.productGroup === ''));
  }, [snapshot]);

  const categoryOptions = useMemo<SelectOption[]>(() => {
    const base: SelectOption[] = [{ value: 'ALL', label: 'All Categories' }];
    for (const cat of snapshot?.categories ?? []) {
      base.push({ value: cat, label: cat });
    }
    return base;
  }, [snapshot?.categories]);

  const groupOptions = useMemo<SelectOption[]>(() => {
    const base: SelectOption[] = [{ value: 'ALL', label: 'All Product Groups' }];
    for (const grp of snapshot?.productGroups ?? []) {
      base.push({ value: grp, label: grp });
    }
    if (hasUngrouped) {
      base.push({ value: UNGROUPED_FILTER_VALUE, label: '(Ungrouped)' });
    }
    return base;
  }, [snapshot?.productGroups, hasUngrouped]);

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.category !== 'ALL' ||
    filters.productGroup !== 'ALL' ||
    filters.status !== 'ALL';

  const updateFilters = (updater: (prev: FilterCriteria) => FilterCriteria) => {
    setFilters(updater);
    setCurrentPage(1);
  };

  const handleSort = (column: FilterCriteria['sortBy']) => {
    updateFilters((prev) => {
      if (prev.sortBy === column) {
        return { ...prev, sortDir: prev.sortDir === 'asc' ? 'desc' : 'asc' };
      }
      return { ...prev, sortBy: column, sortDir: 'asc' };
    });
  };

  const renderSortIcon = (column: FilterCriteria['sortBy']) => {
    if (filters.sortBy !== column) {
      return <ArrowUpDown size={13} strokeWidth={1.75} style={{ opacity: 0.45 }} />;
    }
    return filters.sortDir === 'asc' ? (
      <ArrowUp size={13} strokeWidth={2} />
    ) : (
      <ArrowDown size={13} strokeWidth={2} />
    );
  };

  const handleAdjustQty = async (id: string, delta: number) => {
    setActionError(null);
    if (!isElectronBridge) {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const products = prev.products.map((item) => {
          if (item.id !== id) return item;
          const nextQty = Math.max(0, item.qty + delta);
          return toProductView({ ...item, qty: nextQty, updatedAt: new Date().toISOString() }, prev.settings);
        });
        return { ...prev, products, counts: computeInventoryCounts(products) };
      });
      return;
    }

    try {
      await window.mirage.adjustQty(id, delta);
      await refreshSnapshot();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to adjust quantity.');
    }
  };

  const commitInlineQty = async (id: string) => {
    const parsed = parseStrictNonNegativeInt(editingQtyValue, 'Qty');
    if (!parsed.ok) {
      setActionError(parsed.message);
      setEditingQtyId(null);
      return;
    }
    setActionError(null);
    setEditingQtyId(null);

    if (!isElectronBridge) {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const products = prev.products.map((item) =>
          item.id === id
            ? toProductView({ ...item, qty: parsed.value, updatedAt: new Date().toISOString() }, prev.settings)
            : item
        );
        return { ...prev, products, counts: computeInventoryCounts(products) };
      });
      return;
    }

    try {
      await window.mirage.setQty(id, parsed.value);
      await refreshSnapshot();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update quantity.');
    }
  };

  const handleSaveNew = async (input: CreateProductInput) => {
    if (!isElectronBridge) {
      showToast('Preview mode: changes persist in the desktop app.');
      return;
    }
    const created = await window.mirage.createProduct(input);
    await refreshSnapshot();
    showToast(`Added ${created.id} (${created.name}).`);
  };

  const handleSaveEdit = async (input: UpdateProductInput) => {
    if (!isElectronBridge) {
      showToast('Preview mode: changes persist in the desktop app.');
      return;
    }
    const updated = await window.mirage.updateProduct(input);
    await refreshSnapshot();
    showToast(`Updated ${updated.id}.`);
  };

  const handleDeleteIds = async (ids: string[]) => {
    if (ids.length === 0) return;
    setActionError(null);
    if (!isElectronBridge) return;
    try {
      const { deleted } = await window.mirage.deleteProducts(ids);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
      await refreshSnapshot();
      if (deleted.length === 1) {
        showToast(`Deleted ${deleted[0].id} (${deleted[0].name}).`, deleted);
      } else if (deleted.length > 1) {
        showToast(`Deleted ${deleted.length} products.`, deleted);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete selected item(s).');
    }
  };

  const handleUndoDelete = async (records: ProductRecord[]) => {
    if (!isElectronBridge) return;
    try {
      const count = await window.mirage.restoreProducts(records);
      setToast(null);
      await refreshSnapshot();
      showToast(`Restored ${count} product${count === 1 ? '' : 's'}.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to restore deleted items.');
    }
  };

  const handleOpenImport = () => {
    setActionError(null);
    setImportParseError(null);
    setImportPreview(null);
    setImportOpen(true);
  };

  const handleSelectImportFile = async (filePath?: string) => {
    setImportParseError(null);
    if (!isElectronBridge) {
      setImportParseError('Bulk CSV/XLSX file import runs inside the Mirage desktop app.');
      return;
    }
    setImportLoadingFile(true);
    try {
      const preview = await window.mirage.previewImport(filePath);
      if (preview) {
        setImportPreview(preview);
      }
    } catch (err) {
      setImportParseError(err instanceof Error ? err.message : 'Failed to read spreadsheet for import.');
    } finally {
      setImportLoadingFile(false);
    }
  };

  const handleCommitImport = async (options: ImportCommitOptions) => {
    const result = await window.mirage.commitImport(options);
    setImportPreview(null);
    setImportOpen(false);
    setCurrentPage(1);
    await refreshSnapshot();
    showToast(
      `Imported ${result.insertedCount} product(s).` +
        (result.skippedDuplicatesCount > 0 ? ` Skipped ${result.skippedDuplicatesCount} duplicate(s).` : '')
    );
  };

  const handleDownloadImportErrors = async (preview: ImportPreviewResult) => {
    try {
      const res = await window.mirage.exportErrorCsv(preview.errors, preview.fileName);
      if (!res.canceled && res.filePath) {
        showToast(`Saved error report to ${res.filePath}`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to save error report.');
    }
  };

  const handleBatchAdjustQty = async (delta: number) => {
    const ids = [...selectedIds];
    if (ids.length === 0) return;
    setActionError(null);
    if (!isElectronBridge) {
      setSnapshot((prev) => {
        if (!prev) return prev;
        const selectedSet = new Set(ids);
        const products = prev.products.map((item) => {
          if (!selectedSet.has(item.id)) return item;
          const nextQty = Math.max(0, item.qty + delta);
          return toProductView({ ...item, qty: nextQty, updatedAt: new Date().toISOString() }, prev.settings);
        });
        return { ...prev, products, counts: computeInventoryCounts(products) };
      });
      showToast(`Adjusted Qty (${delta > 0 ? `+${delta}` : delta}) for ${ids.length} item(s).`);
      return;
    }

    try {
      const updatedCount = await window.mirage.batchAdjustQty(ids, delta);
      await refreshSnapshot();
      showToast(`Adjusted Qty (${delta > 0 ? `+${delta}` : delta}) for ${updatedCount} product(s).`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to adjust selected quantities.');
    }
  };

  const handleExport = async (format: 'csv' | 'xlsx', scope: 'all' | 'filtered' | 'selected') => {
    setExportMenuPos(null);
    setActionError(null);
    if (!isElectronBridge) {
      showToast('CSV/XLSX export runs inside the Electron desktop app.');
      return;
    }
    try {
      const res = await window.mirage.exportInventory({
        format,
        scope,
        filters: scope === 'filtered' ? filters : undefined,
        selectedIds: scope === 'selected' ? [...selectedIds] : undefined
      });
      if (!res.canceled && res.filePath) {
        showToast(`Exported ${res.exportedCount} item(s) to ${format.toUpperCase()}.`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Failed to export ${format.toUpperCase()}.`);
    }
  };

  const handleSaveThreshold = async (threshold: number) => {
    if (!isElectronBridge) return;
    await window.mirage.updateSettings({ globalLowStockThreshold: threshold });
    await refreshSnapshot();
    showToast(`Low-stock threshold updated to ${threshold}.`);
  };

  const handleExportBackup = async () => {
    if (!isElectronBridge) return;
    try {
      const res = await window.mirage.exportBackup();
      if (!res.canceled) showToast('Backup exported.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Backup export failed.');
    }
  };

  const handleRestoreBackup = async () => {
    if (!isElectronBridge) return;
    try {
      const res = await window.mirage.restoreBackup();
      if (!res.canceled) {
        setSettingsOpen(false);
        setCurrentPage(1);
        await refreshSnapshot();
        showToast(`Restored ${res.restoredCount} item(s) from backup.`);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Backup restore failed.');
    }
  };

  const toggleSelectAllOnPage = () => {
    if (pagedProducts.length === 0) return;
    const allPageSelected = pagedProducts.every((p) => selectedIds.has(p.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const p of pagedProducts) next.delete(p.id);
      } else {
        for (const p of pagedProducts) next.add(p.id);
      }
      return next;
    });
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExportPopover = () => {
    if (exportMenuPos) {
      setExportMenuPos(null);
      return;
    }
    const rect = exportBtnRef.current?.getBoundingClientRect();
    if (!rect) return;
    setExportMenuPos({
      top: rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right)
    });
  };

  const counts = snapshot?.counts ?? { total: 0, inStock: 0, lowStock: 0, outOfStock: 0, totalUnits: 0 };
  const allPageChecked = pagedProducts.length > 0 && pagedProducts.every((p) => selectedIds.has(p.id));

  const statusBadgeClass = (status: StockStatus) =>
    status === 'OUT_OF_STOCK' ? 'out' : status === 'LOW_STOCK' ? 'low' : 'in';

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-cluster">
          <div className="brand-title-wrap">
            <MirageLogo size={30} />
            <h1 className="brand-title">Mirage</h1>
          </div>

          <nav className="status-tabs" aria-label="Stock status filters">
            <button
              type="button"
              className={`status-chip ${filters.status === 'ALL' ? 'is-active' : ''}`}
              onClick={() => updateFilters((p) => ({ ...p, status: 'ALL' }))}
            >
              <span>All</span>
              <span className="count-num">{counts.total}</span>
            </button>
            <button
              type="button"
              className={`status-chip ${filters.status === 'IN_STOCK' ? 'is-active' : ''}`}
              onClick={() => updateFilters((p) => ({ ...p, status: 'IN_STOCK' }))}
            >
              <span className="status-dot in" aria-hidden="true" />
              <span>In Stock</span>
              <span className="count-num">{counts.inStock}</span>
            </button>
            <button
              type="button"
              className={`status-chip ${filters.status === 'LOW_STOCK' ? 'is-active' : ''}`}
              onClick={() => updateFilters((p) => ({ ...p, status: 'LOW_STOCK' }))}
            >
              <span className="status-dot low" aria-hidden="true" />
              <span>Low Stock</span>
              <span className="count-num">{counts.lowStock}</span>
            </button>
            <button
              type="button"
              className={`status-chip ${filters.status === 'OUT_OF_STOCK' ? 'is-active' : ''}`}
              onClick={() => updateFilters((p) => ({ ...p, status: 'OUT_OF_STOCK' }))}
            >
              <span className="status-dot out" aria-hidden="true" />
              <span>Out of Stock</span>
              <span className="count-num">{counts.outOfStock}</span>
            </button>
          </nav>
        </div>

        <div className="header-actions">
          <button type="button" className="btn" onClick={handleOpenImport}>
            <Upload size={15} strokeWidth={1.75} />
            <span>Import</span>
          </button>

          <button
            ref={exportBtnRef}
            type="button"
            className="btn"
            aria-expanded={Boolean(exportMenuPos)}
            aria-haspopup="menu"
            disabled={counts.total === 0}
            onClick={toggleExportPopover}
          >
            <Download size={15} strokeWidth={1.75} />
            <span>Export</span>
            <ChevronDown size={14} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            className="btn btn-icon"
            aria-label="Settings"
            title="Settings & Backup"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditingProduct(null);
              setDrawerOpen(true);
            }}
          >
            <Plus size={15} strokeWidth={2} />
            <span>Add Product</span>
          </button>
        </div>
      </header>

      <div className="filter-bar">
        <div className="filter-controls">
          <div className="search-box">
            <Search size={15} strokeWidth={1.75} className="search-icon" />
            <input
              ref={searchInputRef}
              type="text"
              className="input search-input"
              aria-label="Search inventory"
              placeholder="Search code, name, category, group (/)"
              value={filters.search}
              onChange={(e) => updateFilters((p) => ({ ...p, search: e.target.value }))}
            />
            {filters.search && (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                onClick={() => updateFilters((p) => ({ ...p, search: '' }))}
              >
                <X size={14} strokeWidth={1.75} />
              </button>
            )}
          </div>

          <CustomSelect
            ariaLabel="Filter by category"
            value={filters.category}
            options={categoryOptions}
            minWidth={154}
            onChange={(val) => updateFilters((p) => ({ ...p, category: val }))}
          />

          <CustomSelect
            ariaLabel="Filter by product group"
            value={filters.productGroup}
            options={groupOptions}
            minWidth={176}
            onChange={(val) => updateFilters((p) => ({ ...p, productGroup: val }))}
          />

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => updateFilters((p) => ({ ...DEFAULT_FILTERS, sortBy: p.sortBy, sortDir: p.sortDir }))}
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="filter-meta">
          <span>
            <strong className="mono">{counts.total}</strong> items ·{' '}
            <strong className="mono">{counts.totalUnits.toLocaleString()}</strong> total units
          </span>
        </div>
      </div>

      {actionError && (
        <div style={{ padding: '10px 20px 0' }}>
          <div className="alert-banner" role="alert">
            <span>{actionError}</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-label="Dismiss error"
              onClick={() => setActionError(null)}
            >
              <X size={14} strokeWidth={1.75} />
            </button>
          </div>
        </div>
      )}

      <main className="workspace-main">
        <div className="table-card">
          {loading ? (
            <div className="empty-state" aria-busy="true">
              <div className="empty-title">Loading local inventory...</div>
              <div className="empty-copy">Opening SQLite ledger in %APPDATA%.</div>
            </div>
          ) : loadError ? (
            <div className="empty-state" role="alert">
              <div className="empty-title">Unable to open local database</div>
              <p className="empty-copy">{loadError}</p>
              <div className="empty-actions">
                <button type="button" className="btn btn-primary" onClick={() => void refreshSnapshot()}>
                  Retry
                </button>
              </div>
            </div>
          ) : counts.total === 0 ? (
            <div className="empty-state">
              <div className="empty-icon" aria-hidden="true">
                <MirageLogo size={26} />
              </div>
              <h2 className="empty-title">Your inventory ledger is empty</h2>
              <div className="empty-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setEditingProduct(null);
                    setDrawerOpen(true);
                  }}
                >
                  <Plus size={15} strokeWidth={2} />
                  <span>Add First Product</span>
                </button>
                <button type="button" className="btn" onClick={handleOpenImport}>
                  <Upload size={15} strokeWidth={1.75} />
                  <span>Import CSV / XLSX</span>
                </button>
              </div>
            </div>
          ) : visibleProducts.length === 0 ? (
            <div className="empty-state">
              <h2 className="empty-title">No products match these filters</h2>
              <p className="empty-copy">
                Adjust your search term, category, product group, or stock status filter to view matching rows.
              </p>
              <div className="empty-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() =>
                    updateFilters((p) => ({ ...DEFAULT_FILTERS, sortBy: p.sortBy, sortDir: p.sortDir }))
                  }
                >
                  Reset All Filters
                </button>
              </div>
            </div>
          ) : (
            <>
              {selectedIds.size > 0 && (
                <div className="selection-bar" role="region" aria-label="Selected products actions">
                  <div className="selection-bar-info">
                    <span className="selection-count-badge">
                      <CheckSquare size={14} strokeWidth={2} />
                      <span>
                        <span className="mono">{selectedIds.size}</span> selected
                      </span>
                    </span>
                    {visibleProducts.length > selectedIds.size && (
                      <button
                        type="button"
                        className="selection-link-btn"
                        onClick={() => setSelectedIds(new Set(visibleProducts.map((p) => p.id)))}
                      >
                        Select all {visibleProducts.length} matching
                      </button>
                    )}
                    <button
                      type="button"
                      className="selection-link-btn"
                      onClick={() => setSelectedIds(new Set())}
                    >
                      Clear
                    </button>
                  </div>

                  <div className="selection-bar-actions">
                    <button
                      type="button"
                      className="selection-btn"
                      title="Decrease Qty by 1 for all selected"
                      onClick={() => void handleBatchAdjustQty(-1)}
                    >
                      <Minus size={13} strokeWidth={2} />
                      <span>1 Qty</span>
                    </button>
                    <button
                      type="button"
                      className="selection-btn"
                      title="Increase Qty by 1 for all selected"
                      onClick={() => void handleBatchAdjustQty(1)}
                    >
                      <Plus size={13} strokeWidth={2} />
                      <span>1 Qty</span>
                    </button>

                    <span className="selection-divider" aria-hidden="true" />

                    <button
                      type="button"
                      className="selection-btn"
                      onClick={() => void handleExport('csv', 'selected')}
                    >
                      <Download size={13} strokeWidth={1.75} />
                      <span>CSV</span>
                    </button>
                    <button
                      type="button"
                      className="selection-btn"
                      onClick={() => void handleExport('xlsx', 'selected')}
                    >
                      <Download size={13} strokeWidth={1.75} />
                      <span>XLSX</span>
                    </button>

                    <span className="selection-divider" aria-hidden="true" />

                    <button
                      type="button"
                      className="selection-btn is-danger"
                      onClick={() => void handleDeleteIds([...selectedIds])}
                    >
                      <Trash2 size={13} strokeWidth={1.75} />
                      <span>Delete</span>
                    </button>
                    <button
                      type="button"
                      className="selection-btn is-icon"
                      aria-label="Clear selection"
                      title="Clear selection"
                      onClick={() => setSelectedIds(new Set())}
                    >
                      <X size={13} strokeWidth={2} />
                    </button>
                  </div>
                </div>
              )}

              <div className="table-scroll">
                <table className="inv-table">
                  <thead>
                    <tr>
                      <th className="col-check">
                        <input
                          type="checkbox"
                          aria-label="Select all rows on page"
                          checked={allPageChecked}
                          onChange={toggleSelectAllOnPage}
                        />
                      </th>
                      <th className="col-id">
                        <button type="button" className="th-sort-btn" onClick={() => handleSort('id')}>
                          <span>Product ID</span>
                          {renderSortIcon('id')}
                        </button>
                      </th>
                      <th className="col-name">
                        <button type="button" className="th-sort-btn" onClick={() => handleSort('name')}>
                          <span>Name</span>
                          {renderSortIcon('name')}
                        </button>
                      </th>
                      <th className="col-category">
                        <button type="button" className="th-sort-btn" onClick={() => handleSort('category')}>
                          <span>Category</span>
                          {renderSortIcon('category')}
                        </button>
                      </th>
                      <th className="col-group">
                        <button type="button" className="th-sort-btn" onClick={() => handleSort('productGroup')}>
                          <span>Product Group</span>
                          {renderSortIcon('productGroup')}
                        </button>
                      </th>
                      <th className="col-qty">
                        <button type="button" className="th-sort-btn" onClick={() => handleSort('qty')}>
                          <span>Qty</span>
                          {renderSortIcon('qty')}
                        </button>
                      </th>
                      <th className="col-status">Status</th>
                      <th className="col-actions">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedProducts.map((item) => {
                      const isSelected = selectedIds.has(item.id);
                      const rowClass = [
                        isSelected ? 'is-selected' : '',
                        item.status === 'OUT_OF_STOCK'
                          ? 'is-out-stock'
                          : item.status === 'LOW_STOCK'
                            ? 'is-low-stock'
                            : ''
                      ]
                        .filter(Boolean)
                        .join(' ');

                      return (
                        <tr key={item.id} className={rowClass}>
                          <td className="col-check">
                            <input
                              type="checkbox"
                              aria-label={`Select ${item.name}`}
                              checked={isSelected}
                              onChange={() => toggleSelectRow(item.id)}
                            />
                          </td>
                          <td className="col-id">
                            <span className="code-badge">{item.id}</span>
                          </td>
                          <td className="col-name">
                            <div className="cell-ellipsis product-name-text" title={item.name}>
                              {item.name}
                            </div>
                          </td>
                          <td className="col-category">
                            <span className="category-chip" title={item.category}>
                              {item.category}
                            </span>
                          </td>
                          <td className="col-group">
                            {item.productGroup ? (
                              <span className="group-chip" title={item.productGroup}>
                                {item.productGroup}
                              </span>
                            ) : (
                              <span className="group-empty">—</span>
                            )}
                          </td>
                          <td className="col-qty">
                            <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                              <div className="qty-stepper">
                                <button
                                  type="button"
                                  className="qty-step-btn"
                                  aria-label={`Decrease quantity for ${item.name}`}
                                  disabled={item.qty <= 0}
                                  onClick={() => void handleAdjustQty(item.id, -1)}
                                >
                                  <Minus size={13} strokeWidth={1.75} />
                                </button>

                                {editingQtyId === item.id ? (
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    className="qty-inline-input"
                                    aria-label={`Edit quantity for ${item.name}`}
                                    autoFocus
                                    value={editingQtyValue}
                                    onChange={(e) => setEditingQtyValue(e.target.value)}
                                    onBlur={() => void commitInlineQty(item.id)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        void commitInlineQty(item.id);
                                      } else if (e.key === 'Escape') {
                                        setEditingQtyId(null);
                                      }
                                    }}
                                  />
                                ) : (
                                  <button
                                    type="button"
                                    className={`qty-value-btn ${
                                      item.status === 'OUT_OF_STOCK'
                                        ? 'is-out'
                                        : item.status === 'LOW_STOCK'
                                          ? 'is-low'
                                          : ''
                                    }`}
                                    title="Click to enter exact quantity"
                                    onClick={() => {
                                      setEditingQtyId(item.id);
                                      setEditingQtyValue(String(item.qty));
                                    }}
                                  >
                                    {item.qty}
                                  </button>
                                )}

                                <button
                                  type="button"
                                  className="qty-step-btn"
                                  aria-label={`Increase quantity for ${item.name}`}
                                  onClick={() => void handleAdjustQty(item.id, 1)}
                                >
                                  <Plus size={13} strokeWidth={1.75} />
                                </button>
                              </div>
                              {item.lowStockThreshold !== null && (
                                <span
                                  className="qty-threshold-hint"
                                  title={`Custom low-stock threshold: ${item.lowStockThreshold}`}
                                >
                                  ≤{item.lowStockThreshold}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="col-status">
                            <span className={`status-text ${statusBadgeClass(item.status)}`}>
                              {STOCK_STATUS_LABELS[item.status]}
                            </span>
                          </td>
                          <td className="col-actions">
                            <div className="row-actions">
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon-sm"
                                aria-label={`Edit ${item.name}`}
                                title="Edit product"
                                onClick={() => {
                                  setEditingProduct(item);
                                  setDrawerOpen(true);
                                }}
                              >
                                <Pencil size={14} strokeWidth={1.75} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost btn-icon-sm"
                                aria-label={`Delete ${item.name}`}
                                title="Delete product"
                                onClick={() => void handleDeleteIds([item.id])}
                              >
                                <Trash2 size={14} strokeWidth={1.75} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="table-pagination" role="navigation" aria-label="Inventory pagination">
                <div className="pagination-info">
                  <span>
                    Showing <strong className="mono">{pageRangeStart}–{pageRangeEnd}</strong> of{' '}
                    <strong className="mono">{visibleProducts.length}</strong>
                  </span>

                  <div className="pagination-size-wrap">
                    <span>Rows:</span>
                    <CustomSelect
                      ariaLabel="Rows per page"
                      compact
                      minWidth={102}
                      value={String(pageSize)}
                      options={PAGE_SIZE_OPTIONS}
                      onChange={(val) => {
                        setPageSize(Number(val));
                        setCurrentPage(1);
                      }}
                    />
                  </div>
                </div>

                <div className="pagination-controls">
                  <button
                    type="button"
                    className="page-btn"
                    aria-label="Previous page"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={14} strokeWidth={1.75} />
                  </button>

                  {paginationTokens.map((tok, idx) =>
                    tok === 'ellipsis' ? (
                      <span key={`e-${idx}`} className="page-ellipsis">
                        …
                      </span>
                    ) : (
                      <button
                        key={tok}
                        type="button"
                        className={`page-btn ${tok === safePage ? 'is-active' : ''}`}
                        aria-label={`Page ${tok}`}
                        aria-current={tok === safePage ? 'page' : undefined}
                        onClick={() => setCurrentPage(tok)}
                      >
                        {tok}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    className="page-btn"
                    aria-label="Next page"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight size={14} strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {exportMenuPos && (
        <div
          id="export-popover-menu"
          className="popover-menu"
          role="menu"
          style={{ top: exportMenuPos.top, right: exportMenuPos.right }}
        >
          <div className="popover-section-label">All Inventory ({counts.total})</div>
          <button type="button" className="popover-item" role="menuitem" onClick={() => void handleExport('csv', 'all')}>
            <span>Export All as CSV</span>
            <span className="mono">.csv</span>
          </button>
          <button type="button" className="popover-item" role="menuitem" onClick={() => void handleExport('xlsx', 'all')}>
            <span>Export All as Excel</span>
            <span className="mono">.xlsx</span>
          </button>

          <div className="popover-section-label" style={{ borderTop: '1px solid var(--border-default)', marginTop: 4 }}>
            Current View ({visibleProducts.length})
          </div>
          <button
            type="button"
            className="popover-item"
            role="menuitem"
            disabled={visibleProducts.length === 0}
            onClick={() => void handleExport('csv', 'filtered')}
          >
            <span>Export Filtered as CSV</span>
            <span className="mono">.csv</span>
          </button>
          <button
            type="button"
            className="popover-item"
            role="menuitem"
            disabled={visibleProducts.length === 0}
            onClick={() => void handleExport('xlsx', 'filtered')}
          >
            <span>Export Filtered as Excel</span>
            <span className="mono">.xlsx</span>
          </button>
        </div>
      )}

      <ProductDrawer
        open={drawerOpen}
        editingProduct={editingProduct}
        productGroups={snapshot?.productGroups ?? []}
        globalThreshold={snapshot?.settings.globalLowStockThreshold ?? 5}
        onClose={() => setDrawerOpen(false)}
        onSaveNew={handleSaveNew}
        onSaveEdit={handleSaveEdit}
      />

      <ImportModal
        open={importOpen}
        preview={importPreview}
        loadingFile={importLoadingFile}
        parseError={importParseError}
        onClose={() => {
          setImportOpen(false);
          setImportPreview(null);
          setImportParseError(null);
        }}
        onSelectFile={handleSelectImportFile}
        onResetFile={() => {
          setImportPreview(null);
          setImportParseError(null);
        }}
        onCommit={handleCommitImport}
        onDownloadErrors={handleDownloadImportErrors}
      />

      <SettingsDrawer
        open={settingsOpen}
        globalLowStockThreshold={snapshot?.settings.globalLowStockThreshold ?? 5}
        dataDir={snapshot?.dataDir ?? ''}
        dbPath={snapshot?.dbPath ?? ''}
        onClose={() => setSettingsOpen(false)}
        onSaveThreshold={handleSaveThreshold}
        onOpenDataFolder={async () => {
          if (isElectronBridge) await window.mirage.openDataFolder();
        }}
        onExportBackup={handleExportBackup}
        onRestoreBackup={handleRestoreBackup}
      />

      {toast && (
        <div className="toast-container" role="status" aria-live="polite">
          <div className="toast">
            <span>{toast.message}</span>
            {toast.undoRecords && toast.undoRecords.length > 0 && (
              <button
                type="button"
                className="toast-action"
                onClick={() => void handleUndoDelete(toast.undoRecords!)}
              >
                Undo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
