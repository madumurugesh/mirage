import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, Download, FileSpreadsheet, FolderOpen, Upload, X } from 'lucide-react';
import type { ImportCommitOptions, ImportPreviewResult } from '@shared/types';

interface ImportModalProps {
  open: boolean;
  preview: ImportPreviewResult | null;
  loadingFile: boolean;
  parseError: string | null;
  onClose: () => void;
  onSelectFile: (filePath?: string) => Promise<void>;
  onResetFile: () => void;
  onCommit: (options: ImportCommitOptions) => Promise<void>;
  onDownloadErrors: (preview: ImportPreviewResult) => Promise<void>;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  open,
  preview,
  loadingFile,
  parseError,
  onClose,
  onSelectFile,
  onResetFile,
  onCommit,
  onDownloadErrors
}) => {
  const titleId = useId();
  const [includeDuplicates, setIncludeDuplicates] = useState(false);
  const [errorPolicy, setErrorPolicy] = useState<'skip-invalid' | 'all-or-nothing'>('skip-invalid');
  const [activeTab, setActiveTab] = useState<'ready' | 'duplicates' | 'errors'>('ready');
  const [submitting, setSubmitting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrorBanner(null);
    setActiveTab('ready');
    setSubmitting(false);
  }, [open, preview?.filePath]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting && !loadingFile) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, loadingFile, onClose]);

  if (!open) return null;

  const newRowsCount = preview ? preview.validRows.filter((r) => !r.isDuplicate).length : 0;
  const dupCount = preview ? preview.duplicates.length : 0;
  const errCount = preview ? preview.errors.length : 0;
  const rowsToInsert = preview ? (includeDuplicates ? preview.validRows.length : newRowsCount) : 0;
  const blockedByPolicy = errorPolicy === 'all-or-nothing' && errCount > 0;
  const canCommit = Boolean(preview) && rowsToInsert > 0 && !blockedByPolicy && !submitting;

  const handleConfirm = async () => {
    if (!preview) return;
    setErrorBanner(null);
    setSubmitting(true);
    try {
      await onCommit({
        filePath: preview.filePath,
        includeDuplicates,
        errorPolicy
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const filePath = window.mirage?.getPathForFile?.(file);
    if (filePath) {
      await onSelectFile(filePath);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !submitting && !loadingFile) onClose();
      }}
    >
      <div
        className={`modal-panel ${preview ? '' : 'modal-dialog-md'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <FileSpreadsheet size={18} strokeWidth={1.75} style={{ color: 'var(--accent)' }} />
            <div>
              <h2 id={titleId} className="drawer-title">
                {preview ? 'Pre-Flight Import Preview' : 'Import Inventory'}
              </h2>
              <div className="field-hint">
                {preview
                  ? `${preview.fileName} (${preview.fileType.toUpperCase()}) · ${preview.totalRows} data row(s)`
                  : 'Supported formats: CSV (.csv) and Excel (.xlsx)'}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Close import dialog"
            disabled={submitting || loadingFile}
            onClick={onClose}
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          {(errorBanner || parseError) && (
            <div className="alert-banner" role="alert">
              <span>{errorBanner || parseError}</span>
            </div>
          )}

          {!preview ? (
            <>
              <div
                className={`import-dropzone ${dragActive ? 'is-drag-active' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => void handleDrop(e)}
              >
                <FolderOpen size={24} strokeWidth={1.75} style={{ color: 'var(--accent)' }} />
                <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  Select a CSV or XLSX file to validate before importing
                </div>
                <div className="field-hint">
                  Drop a spreadsheet here or browse from your computer.
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={loadingFile}
                  onClick={() => void onSelectFile()}
                >
                  <Upload size={15} strokeWidth={1.75} />
                  <span>{loadingFile ? 'Reading File...' : 'Choose CSV / XLSX File'}</span>
                </button>
              </div>

              <div className="field">
                <span className="field-label">Expected Columns & Format Rules</span>
                <div className="preview-table-wrap">
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Column</th>
                        <th>Requirement</th>
                        <th>Accepted Values</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="mono">Name</td>
                        <td>Required</td>
                        <td>Product name text (up to 200 characters)</td>
                      </tr>
                      <tr>
                        <td className="mono">Category</td>
                        <td>Required</td>
                        <td>
                          <span className="mono">Active</span> or <span className="mono">Passive</span> (or custom label)
                        </td>
                      </tr>
                      <tr>
                        <td className="mono">Product Group</td>
                        <td>Optional</td>
                        <td>Grouping name (e.g. Resistors, Power ICs)</td>
                      </tr>
                      <tr>
                        <td className="mono">Qty</td>
                        <td>Required</td>
                        <td>Whole integer ≥ 0 (<span className="mono">0</span> = Out of Stock; decimals rejected)</td>
                      </tr>
                      <tr>
                        <td className="mono">Product ID</td>
                        <td>Auto-generated</td>
                        <td>
                          Ignored if present in file; unique <span className="mono">PRD-XXXXX</span> is generated per row
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="info-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  Bulk import generates a unique <span className="mono">PRD-XXXXX</span> code per row.
                  {preview.ignoredColumns.length > 0 && (
                    <>
                      {' '}
                      Ignored column(s): <strong>{preview.ignoredColumns.join(', ')}</strong>.
                    </>
                  )}
                </div>
                <button type="button" className="btn btn-sm" onClick={onResetFile} disabled={submitting}>
                  Change File
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <span className="status-badge in">New Valid: {newRowsCount}</span>
                <span className="status-badge low">Potential Duplicates: {dupCount}</span>
                <span className="status-badge out">Invalid Rows: {errCount}</span>
              </div>

              <div className="import-policy-grid">
                <label className="info-box" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={includeDuplicates}
                    onChange={(e) => setIncludeDuplicates(e.target.checked)}
                    style={{ marginTop: 2 }}
                  />
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      Import duplicate matches as new items
                    </div>
                    <div className="field-hint">
                      Off by default: rows matching an existing (Name, Category, Product Group) are skipped.
                    </div>
                  </div>
                </label>

                <label className="info-box" style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={errorPolicy === 'all-or-nothing'}
                    onChange={(e) => setErrorPolicy(e.target.checked ? 'all-or-nothing' : 'skip-invalid')}
                    style={{ marginTop: 2 }}
                  />
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                      Strict All-or-Nothing mode
                    </div>
                    <div className="field-hint">
                      When checked, any invalid row blocks the entire import until fixed.
                    </div>
                  </div>
                </label>
              </div>

              {errCount > 0 && (
                <div className="alert-banner warn">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertTriangle size={16} strokeWidth={1.75} />
                    <span>
                      {errCount} row(s) failed validation (for example decimal/negative quantities or missing required columns).
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onDownloadErrors(preview)}
                  >
                    <Download size={14} strokeWidth={1.75} />
                    <span>Download Error CSV</span>
                  </button>
                </div>
              )}

              <div className="preview-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'ready'}
                  className={`status-chip ${activeTab === 'ready' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('ready')}
                >
                  Ready ({rowsToInsert})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'duplicates'}
                  className={`status-chip ${activeTab === 'duplicates' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('duplicates')}
                >
                  Duplicates ({dupCount})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'errors'}
                  className={`status-chip ${activeTab === 'errors' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('errors')}
                >
                  Errors ({errCount})
                </button>
              </div>

              <div className="preview-table-wrap">
                {activeTab === 'ready' && (
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Code</th>
                        <th>Name</th>
                        <th>Category</th>
                        <th>Product Group</th>
                        <th>Qty</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.validRows
                        .filter((r) => includeDuplicates || !r.isDuplicate)
                        .slice(0, 200)
                        .map((row) => (
                          <tr key={row.rowNumber}>
                            <td className="mono">{row.rowNumber}</td>
                            <td className="mono" style={{ color: 'var(--text-muted)' }}>
                              PRD-*****
                            </td>
                            <td>{row.name}</td>
                            <td>{row.category}</td>
                            <td>{row.productGroup || '—'}</td>
                            <td className="mono">{row.qty}</td>
                          </tr>
                        ))}
                      {rowsToInsert === 0 && (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                            No rows queued for insertion under the current settings.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {activeTab === 'duplicates' && (
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Name</th>
                        <th>Category</th>
                        <th>Product Group</th>
                        <th>Match</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.duplicates.slice(0, 200).map((dup) => (
                        <tr key={`${dup.rowNumber}-${dup.name}`}>
                          <td className="mono">{dup.rowNumber}</td>
                          <td>{dup.name}</td>
                          <td>{dup.category}</td>
                          <td>{dup.productGroup || '—'}</td>
                          <td>
                            {dup.reason === 'EXISTING'
                              ? `Matches existing ${dup.existingId ?? ''}`
                              : 'Duplicate earlier in this file'}
                          </td>
                        </tr>
                      ))}
                      {dupCount === 0 && (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                            No duplicate (Name, Category, Product Group) rows detected.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}

                {activeTab === 'errors' && (
                  <table className="preview-table">
                    <thead>
                      <tr>
                        <th>Row</th>
                        <th>Field</th>
                        <th>Error</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.errors.slice(0, 200).map((err) => (
                        <tr key={`${err.rowNumber}-${err.field}`}>
                          <td className="mono">{err.rowNumber}</td>
                          <td>{err.field}</td>
                          <td style={{ color: 'var(--status-out-fg)' }}>{err.message}</td>
                        </tr>
                      ))}
                      {errCount === 0 && (
                        <tr>
                          <td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                            Zero validation errors found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn" onClick={onClose} disabled={submitting || loadingFile}>
            Cancel
          </button>
          {preview && (
            <button type="button" className="btn btn-primary" disabled={!canCommit} onClick={handleConfirm}>
              <Upload size={15} strokeWidth={1.75} />
              <span>
                {submitting
                  ? 'Importing...'
                  : `Import ${rowsToInsert} Product${rowsToInsert === 1 ? '' : 's'}`}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
