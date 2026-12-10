import React, { useEffect, useId, useState } from 'react';
import { Download, FolderOpen, RotateCcw, X } from 'lucide-react';
import { parseStrictNonNegativeInt } from '@core/validation';

interface SettingsDrawerProps {
  open: boolean;
  globalLowStockThreshold: number;
  dataDir: string;
  dbPath: string;
  onClose: () => void;
  onSaveThreshold: (threshold: number) => Promise<void>;
  onOpenDataFolder: () => Promise<void>;
  onExportBackup: () => Promise<void>;
  onRestoreBackup: () => Promise<void>;
}

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  globalLowStockThreshold,
  dataDir,
  dbPath,
  onClose,
  onSaveThreshold,
  onOpenDataFolder,
  onExportBackup,
  onRestoreBackup
}) => {
  const titleId = useId();
  const [thresholdInput, setThresholdInput] = useState(String(globalLowStockThreshold));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setThresholdInput(String(globalLowStockThreshold));
      setError(null);
      setSaving(false);
    }
  }, [open, globalLowStockThreshold]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = parseStrictNonNegativeInt(thresholdInput, 'Global low-stock threshold');
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSaveThreshold(res.value);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="modal-panel modal-dialog-sm" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="drawer-header">
          <h2 id={titleId} className="drawer-title">
            Settings
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Close settings"
            disabled={saving}
            onClick={onClose}
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <div className="modal-body">
          <form id="settings-form" onSubmit={handleSave} className="field">
            <label className="field-label" htmlFor="global-threshold-input">
              Global Low-Stock Threshold
            </label>
            <input
              id="global-threshold-input"
              type="text"
              inputMode="numeric"
              className="input"
              value={thresholdInput}
              onChange={(e) => setThresholdInput(e.target.value)}
            />
            <div className="field-hint">
              Items with Qty &gt; 0 and ≤ this number are flagged Low Stock unless they set a per-item override.
              Qty = 0 is always Out of Stock.
            </div>
            {error && <div className="field-error">{error}</div>}
          </form>

          <div className="field">
            <div className="field-label">Local Storage (%APPDATA%)</div>
            <div className="info-box">
              <div style={{ marginBottom: 6 }}>
                Data stays in your Windows profile folder even when using or moving the portable executable.
              </div>
              <div className="mono" style={{ fontSize: '0.75rem', wordBreak: 'break-all', color: 'var(--text-primary)' }}>
                {dbPath || dataDir}
              </div>
            </div>
            <div>
              <button type="button" className="btn" onClick={onOpenDataFolder}>
                <FolderOpen size={15} strokeWidth={1.75} />
                <span>Open Data Folder</span>
              </button>
            </div>
          </div>

          <div className="field">
            <div className="field-label">Backup & Restore</div>
            <div className="field-hint">
              Export a full JSON snapshot before moving PCs. Restoring automatically saves a pre-restore safety snapshot.
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={onExportBackup}>
                <Download size={15} strokeWidth={1.75} />
                <span>Export Backup (.json)</span>
              </button>
              <button type="button" className="btn" onClick={onRestoreBackup}>
                <RotateCcw size={15} strokeWidth={1.75} />
                <span>Restore Backup</span>
              </button>
            </div>
          </div>
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            Close
          </button>
          <button type="submit" form="settings-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  );
};
