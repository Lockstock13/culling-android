import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface FilterOption {
  value: string | number;
  label: string;
  icon?: React.ReactNode;
  dot?: string;
}

interface FilterMenuProps {
  label: string;
  icon: React.ReactNode;
  value: string | number;
  options: FilterOption[];
  onChange: (value: string | number) => void;
  align?: 'left' | 'right';
  active?: boolean;
  ariaLabel?: string;
}

/**
 * Compact toolbar dropdown used instead of native <select> so the filter
 * controls look the same on every browser and can render stars / colour dots.
 */
export const FilterMenu: React.FC<FilterMenuProps> = ({
  label,
  icon,
  value,
  options,
  onChange,
  align = 'left',
  active,
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find(o => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel ?? label}
        title={label}
        className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
          active
            ? 'border-primary/50 bg-primary/10 text-text'
            : 'border-border/80 bg-surface/50 text-text-muted hover:bg-surface-2 hover:text-text'
        }`}
      >
        <span className="text-text-muted [&>svg]:h-3.5 [&>svg]:w-3.5">{icon}</span>
        <span className="flex items-center gap-1 text-text">
          {selected?.dot && <span className={`h-2 w-2 rounded-full ${selected.dot}`} />}
          <span className="max-w-[9rem] truncate">{selected?.label}</span>
        </span>
        <ChevronDown
          size={13}
          className={`text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          className={`absolute top-full z-50 mt-1.5 w-56 origin-top overflow-hidden rounded-xl border border-border bg-surface p-1.5 shadow-2xl shadow-black/60 animate-pop ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {options.map(option => {
            const isActive = option.value === value;
            return (
              <button
                key={String(option.value)}
                type="button"
                role="option"
                aria-selected={isActive}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                  isActive
                    ? 'bg-white/[0.07] text-text'
                    : 'text-text-muted hover:bg-white/[0.05] hover:text-text'
                }`}
              >
                {option.dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${option.dot}`} />}
                {option.icon && (
                  <span className="flex shrink-0 text-text-muted [&>svg]:h-3.5 [&>svg]:w-3.5">
                    {option.icon}
                  </span>
                )}
                <span className="flex-1 truncate">{option.label}</span>
                {isActive && <Check size={13} className="text-primary" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
