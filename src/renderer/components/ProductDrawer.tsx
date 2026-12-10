import React, { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Minus, Plus, X } from 'lucide-react';
import { validateProductFields } from '@core/validation';
import type { CreateProductInput, ProductView, UpdateProductInput } from '@shared/types';
import { GroupCombobox } from './GroupCombobox';

interface ProductDrawerProps {
  open: boolean;
  editingProduct: ProductView | null;
  productGroups: string[];
  globalThreshold: number;
  onClose: () => void;
  onSaveNew: (input: CreateProductInput) => Promise<void>;
  onSaveEdit: (input: UpdateProductInput) => Promise<void>;
}

export const ProductDrawer: React.FC<ProductDrawerProps> = ({
  open,
  editingProduct,
  productGroups,
  globalThreshold,
  onClose,
  onSaveNew,
  onSaveEdit
}) => {
  const titleId = useId();
  const nameInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Active');
  const [productGroup, setProductGroup] = useState('');
  const [qtyText, setQtyText] = useState('0');
  const [thresholdText, setThresholdText] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      setName(editingProduct.name);
      setCategory(editingProduct.category);
      setProductGroup(editingProduct.productGroup);
      setQtyText(String(editingProduct.qty));
      setThresholdText(
        editingProduct.lowStockThreshold === null ? '' : String(editingProduct.lowStockThreshold)
      );
    } else {
      setName('');
      setCategory('Active');
      setProductGroup('');
      setQtyText('0');
      setThresholdText('');
    }
    setFieldErrors({});
    setSubmitError(null);
    setSaving(false);
    setCopiedId(false);

    const timer = setTimeout(() => {
      nameInputRef.current?.focus();
    }, 30);
    return () => clearTimeout(timer);
  }, [open, editingProduct]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, saving, onClose]);

  if (!open) return null;

  const adjustDraftQty = (delta: number) => {
    const trimmed = qtyText.trim();
    const current = /^\d+$/.test(trimmed) ? Number(trimmed) : 0;
    const next = Math.max(0, current + delta);
    setQtyText(String(next));
    setFieldErrors((prev) => {
      const copy = { ...prev };
      delete copy.qty;
      return copy;
    });
  };

  const handleCopyId = async () => {
    if (!editingProduct) return;
    await navigator.clipboard.writeText(editingProduct.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateProductFields({
      name,
      category,
      productGroup,
      qty: qtyText,
      lowStockThreshold: thresholdText
    });

    if (!validation.ok) {
      const nextErrors: Record<string, string> = {};
      for (const issue of validation.issues) {
        nextErrors[issue.field] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      if (editingProduct) {
        await onSaveEdit({
          id: editingProduct.id,
          ...validation.value
        });
      } else {
        await onSaveNew(validation.value);
      }
      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  const parsedQty = /^\d+$/.test(qtyText.trim()) ? Number(qtyText.trim()) : null;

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
            {editingProduct ? 'Edit Product' : 'Add Product'}
          </h2>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Close dialog"
            disabled={saving}
            onClick={onClose}
          >
            <X size={16} strokeWidth={1.75} />
          </button>
        </div>

        <form className="modal-body" id="product-drawer-form" onSubmit={handleSubmit} noValidate>
          {submitError && (
            <div className="alert-banner" role="alert">
              <span>{submitError}</span>
            </div>
          )}

          {editingProduct && (
            <div className="info-box" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Product ID (Read-Only)</div>
                <span className="mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                  {editingProduct.id}
                </span>
              </div>
              <button type="button" className="btn btn-sm" onClick={handleCopyId}>
                {copiedId ? <Check size={14} strokeWidth={1.75} /> : <Copy size={14} strokeWidth={1.75} />}
                <span>{copiedId ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="prod-name">
              Product Name
            </label>
            <input
              ref={nameInputRef}
              id="prod-name"
              type="text"
              className="input"
              placeholder="e.g. 10k Ohm 0805 Resistor"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              required
            />
            {fieldErrors.name && <div className="field-error">{fieldErrors.name}</div>}
          </div>

          <div className="field">
            <span className="field-label">Category</span>
            <div className="preset-row" role="radiogroup" aria-label="Category">
              {['Active', 'Passive'].map((preset) => {
                const selected = category.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`preset-btn ${selected ? 'is-active' : ''}`}
                    onClick={() => setCategory(preset)}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            {fieldErrors.category && <div className="field-error">{fieldErrors.category}</div>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="prod-group">
              Product Group
            </label>
            <GroupCombobox
              id="prod-group"
              value={productGroup}
              groups={productGroups}
              placeholder="Select or type a product group"
              onChange={setProductGroup}
            />
            {fieldErrors.productGroup && <div className="field-error">{fieldErrors.productGroup}</div>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="prod-qty">
              Quantity (Integer)
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="qty-stepper">
                <button
                  type="button"
                  className="qty-step-btn"
                  aria-label="Decrease quantity"
                  disabled={parsedQty !== null && parsedQty <= 0}
                  onClick={() => adjustDraftQty(-1)}
                >
                  <Minus size={14} strokeWidth={1.75} />
                </button>
                <input
                  id="prod-qty"
                  type="text"
                  inputMode="numeric"
                  className="qty-inline-input"
                  style={{ width: 84 }}
                  value={qtyText}
                  onChange={(e) => setQtyText(e.target.value)}
                />
                <button
                  type="button"
                  className="qty-step-btn"
                  aria-label="Increase quantity"
                  onClick={() => adjustDraftQty(1)}
                >
                  <Plus size={14} strokeWidth={1.75} />
                </button>
              </div>
              {parsedQty === 0 && (
                <span className="status-badge out">Out of Stock</span>
              )}
            </div>
            <div className="field-hint">Whole integer ≥ 0. Quantity 0 marks the item Out of Stock.</div>
            {fieldErrors.qty && <div className="field-error">{fieldErrors.qty}</div>}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="prod-threshold">
              Low-Stock Threshold Override (Optional)
            </label>
            <input
              id="prod-threshold"
              type="text"
              inputMode="numeric"
              className="input"
              placeholder={`Leave blank to use global default (${globalThreshold})`}
              value={thresholdText}
              onChange={(e) => setThresholdText(e.target.value)}
            />
            <div className="field-hint">
              Items at or below this count are highlighted as Low Stock (0 disables warning above 0).
            </div>
            {fieldErrors.lowStockThreshold && <div className="field-error">{fieldErrors.lowStockThreshold}</div>}
          </div>
        </form>

        <div className="drawer-footer">
          <button type="button" className="btn" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="product-drawer-form" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
          </button>
        </div>
      </div>
    </div>
  );
};
