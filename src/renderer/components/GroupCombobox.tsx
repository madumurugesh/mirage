import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus, X } from 'lucide-react';

interface GroupComboboxProps {
  id: string;
  value: string;
  groups: readonly string[];
  placeholder?: string;
  onChange: (value: string) => void;
}

export const GroupCombobox: React.FC<GroupComboboxProps> = ({
  id,
  value,
  groups,
  placeholder = 'Select or type a product group',
  onChange
}) => {
  const listboxId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number; openUp: boolean }>({
    top: 0,
    left: 0,
    width: 320,
    openUp: false
  });

  const query = value.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!query) return [...groups];
    return groups.filter((g) => g.toLowerCase().includes(query));
  }, [groups, query]);

  const exactMatch = useMemo(() => {
    if (!query) return true;
    return groups.some((g) => g.toLowerCase() === query);
  }, [groups, query]);

  const menuItems = useMemo(() => {
    const items: { type: 'group' | 'create'; value: string; label: string }[] = filteredGroups.map((g) => ({
      type: 'group',
      value: g,
      label: g
    }));
    if (!exactMatch && value.trim().length > 0) {
      items.push({
        type: 'create',
        value: value.trim(),
        label: value.trim()
      });
    }
    return items;
  }, [filteredGroups, exactMatch, value]);

  const computePosition = () => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estHeight = Math.min(Math.max(menuItems.length, 1) * 34 + 14, 220);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < estHeight + 12 && rect.top > estHeight + 12;
    setMenuPos({
      top: openUp ? rect.top - 4 : rect.bottom + 4,
      left: rect.left,
      width: rect.width,
      openUp
    });
  };

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
    setHighlightedIdx(0);
  }, [open, menuItems.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (wrapRef.current?.contains(target)) return;
      if (menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onScrollOrResize = (e: Event) => {
      if (menuRef.current && e.target instanceof Node && menuRef.current.contains(e.target)) {
        return;
      }
      setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (menuItems.length > 0) {
        setHighlightedIdx((prev) => (prev + 1) % menuItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (menuItems.length > 0) {
        setHighlightedIdx((prev) => (prev - 1 + menuItems.length) % menuItems.length);
      }
    } else if (e.key === 'Enter' && open && menuItems.length > 0) {
      e.preventDefault();
      const picked = menuItems[highlightedIdx];
      if (picked) handleSelect(picked.value);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  };

  return (
    <div ref={wrapRef} className={`combobox-wrap ${open ? 'is-open' : ''}`}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        className="combobox-input"
        placeholder={placeholder}
        value={value}
        maxLength={100}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          if (!open) setOpen(true);
        }}
        onKeyDown={handleKeyDown}
      />

      <div className="combobox-actions">
        {value.length > 0 && (
          <button
            type="button"
            className="combobox-icon-btn"
            aria-label="Clear product group"
            tabIndex={-1}
            onClick={() => {
              onChange('');
              inputRef.current?.focus();
              setOpen(true);
            }}
          >
            <X size={13} strokeWidth={1.75} />
          </button>
        )}
        <button
          type="button"
          className="combobox-icon-btn"
          aria-label="Toggle product groups list"
          tabIndex={-1}
          onClick={() => {
            setOpen((prev) => !prev);
            inputRef.current?.focus();
          }}
        >
          <ChevronDown
            size={14}
            strokeWidth={1.75}
            className={`custom-select-chevron ${open ? 'is-rotated' : ''}`}
          />
        </button>
      </div>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            className={`custom-select-menu ${menuPos.openUp ? 'opens-up' : ''}`}
            style={{
              top: menuPos.top,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: 220
            }}
          >
            {menuItems.length === 0 ? (
              <div className="combobox-empty">Type a group name to create one</div>
            ) : (
              menuItems.map((item, idx) => {
                const isSelected = item.type === 'group' && item.value.toLowerCase() === query;
                const isHighlighted = idx === highlightedIdx;
                return (
                  <button
                    key={`${item.type}-${item.value}`}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`custom-select-option ${isSelected ? 'is-selected' : ''} ${
                      isHighlighted ? 'is-highlighted' : ''
                    }`}
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onMouseDown={(e) => {
                      // Prevent input blur before click
                      e.preventDefault();
                      handleSelect(item.value);
                    }}
                  >
                    <span className="custom-select-option-text">
                      {item.type === 'create' ? (
                        <>
                          <Plus size={13} strokeWidth={2} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                          <span>
                            Use new group <strong>"{item.label}"</strong>
                          </span>
                        </>
                      ) : (
                        <span>{item.label}</span>
                      )}
                    </span>
                    {isSelected && <Check size={14} strokeWidth={2} className="custom-select-check" />}
                  </button>
                );
              })
            )}
          </div>,
          document.body
        )}
    </div>
  );
};
