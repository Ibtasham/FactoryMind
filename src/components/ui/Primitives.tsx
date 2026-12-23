import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, ChevronDown, ChevronUp, Compass, HelpCircle, Info, X } from 'lucide-react';
import { StockStatus } from '../../engine/ipe';
import {
  DatasetProvenance,
  ENGINEERING_GLOSSARY,
  EngineeringTermKey,
  getRelatedModules,
  MODEL_ASSUMPTIONS,
} from '../../engine/uxHelpers';
import { ToastMessage } from '../../store/StoreContext';
export {
  AlertBanner,
  Badge,
  Breadcrumbs,
  DataTable,
  PageHeader,
  ProvenanceTag,
  StatusDot,
  StepIndicator,
} from './DataDisplay';
export type {
  BreadcrumbItem,
  DataTableColumn,
  ProvenanceCategory,
  SemanticTone,
  StepItem,
} from './DataDisplay';

export const TermTooltip: React.FC<{
  termKey?: EngineeringTermKey;
  label?: string;
  formula?: string;
  description?: string;
  align?: 'inline' | 'badge';
}> = ({ termKey, label, formula, description, align = 'inline' }) => {
  const spec = termKey ? ENGINEERING_GLOSSARY[termKey] : null;
  const title = label || spec?.term || '';
  const eq = formula ?? spec?.formula;
  const body = description || spec?.definition || '';
  const [hoverOpen, setHoverOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const open = hoverOpen || pinnedOpen;
  const [coords, setCoords] = useState<{ top: number; left: number; placement: 'top' | 'bottom' }>({
    top: 0,
    left: 12,
    placement: 'bottom',
  });
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const tipId = useId();

  const updatePos = useCallback(() => {
    const el = btnRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(288, window.innerWidth - 24);
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.left + rect.width / 2 - width / 2));
    const spaceBelow = window.innerHeight - rect.bottom;
    const placement: 'top' | 'bottom' = spaceBelow < 150 && rect.top > 150 ? 'top' : 'bottom';
    const top = placement === 'bottom' ? rect.bottom + 8 : rect.top - 8;
    setCoords({ top, left, placement });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onPointer = (e: MouseEvent) => {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setHoverOpen(false);
        setPinnedOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHoverOpen(false);
        setPinnedOpen(false);
      }
    };
    const onScrollOrResize = () => updatePos();
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [open, updatePos]);

  if (!body && !title) return null;

  return (
    <span className="relative inline-flex items-center align-middle">
      <button
        ref={btnRef}
        type="button"
        aria-label={`Explain ${title || 'engineering term'}`}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          updatePos();
          if (pinnedOpen) {
            setPinnedOpen(false);
            setHoverOpen(false);
          } else {
            setPinnedOpen(true);
          }
        }}
        onMouseEnter={() => {
          updatePos();
          setHoverOpen(true);
        }}
        onMouseLeave={() => setHoverOpen(false)}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) {
            updatePos();
            setHoverOpen(true);
          }
        }}
        onBlur={() => {
          setHoverOpen(false);
          setPinnedOpen(false);
        }}
        className={`inline-flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:text-[var(--accent)] focus-visible:text-[var(--accent)] transition-colors cursor-help ${
          align === 'badge' ? 'h-5 w-5' : 'h-5 w-5 -my-1'
        }`}
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            width: 'min(288px, calc(100vw - 24px))',
            transform: coords.placement === 'top' ? 'translateY(-100%)' : 'none',
          }}
          className="z-[90] pointer-events-none rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#19263a] p-2.5 text-left shadow-xl"
        >
          {title && (
            <span className="block text-[11px] font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </span>
          )}
          {eq && (
            <span className="mt-1 block rounded bg-slate-100 dark:bg-[#101827] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent)] break-words">
              {eq}
            </span>
          )}
          <span className="mt-1 block text-[11px] leading-relaxed font-normal text-slate-600 dark:text-slate-300">
            {body}
          </span>
        </span>
      )}
    </span>
  );
};

export const Panel: React.FC<{
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, actions, children, className = '' }) => (
  <section
    className={`rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] shadow-[var(--fm-shadow-card)] transition-colors ${className}`}
  >
    {(title || actions) && (
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[var(--fm-border)]">
        <div className="min-w-0">
          {title && <h2 className="text-sm font-semibold text-[var(--fm-text)]">{title}</h2>}
          {subtitle && <p className="text-xs text-[var(--fm-text-secondary)] mt-0.5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
    )}
    <div className="p-3.5 sm:p-4">{children}</div>
  </section>
);

export const StatCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
  termKey?: EngineeringTermKey;
  tooltip?: string;
}> = ({ label, value, sub, tone = 'neutral', termKey, tooltip }) => {
  const toneCls =
    tone === 'good'
      ? 'text-[var(--fm-success)]'
      : tone === 'warn'
        ? 'text-[var(--fm-warning)]'
        : tone === 'bad'
          ? 'text-[var(--fm-critical)]'
          : 'text-[var(--fm-text-secondary)]';
  const barCls =
    tone === 'good'
      ? 'bg-[var(--fm-success)]'
      : tone === 'warn'
        ? 'bg-[var(--fm-warning)]'
        : tone === 'bad'
          ? 'bg-[var(--fm-critical)]'
          : 'bg-transparent';

  return (
    <div className="relative overflow-hidden rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] px-4 py-3.5 shadow-[var(--fm-shadow-card)] hover:border-[var(--fm-border-strong)] transition-colors">
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-[3px] ${barCls}`} />
      <div className="flex items-center justify-between gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[var(--fm-text-muted)]">
        <span className="truncate">{label}</span>
        {(termKey || tooltip) && (
          <TermTooltip termKey={termKey} label={tooltip ? label : undefined} description={tooltip} />
        )}
      </div>
      <div className="mt-1.5 text-lg sm:text-[22px] font-semibold font-mono tabular-nums text-[var(--fm-text)] leading-tight break-words">
        {value}
      </div>
      {sub && <div className={`mt-1 text-[11px] font-mono tabular-nums leading-snug ${toneCls}`}>{sub}</div>}
    </div>
  );
};

export const StatusLabel: React.FC<{ status: StockStatus }> = ({ status }) => {
  const map: Record<StockStatus, { label: string; cls: string }> = {
    ok: { label: 'Healthy', cls: 'text-[var(--fm-success)]' },
    reorder: { label: 'Reorder', cls: 'text-[var(--fm-warning)]' },
    critical: { label: 'Low stock', cls: 'text-[var(--fm-critical)]' },
    out: { label: 'Stockout', cls: 'text-[var(--fm-critical)] font-semibold' },
  };
  const m = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${m.cls}`}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {m.label}
    </span>
  );
};

export const SegmentedControl: React.FC<{
  options: Array<{ value: string; label: string }>;
  value: string;
  onChange: (v: string) => void;
  ariaLabel?: string;
}> = ({ options, value, onChange, ariaLabel }) => (
  <div
    role="tablist"
    aria-label={ariaLabel}
    className="inline-flex flex-wrap max-w-full rounded-[8px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] p-0.5 gap-0.5"
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={active}
          onClick={() => onChange(opt.value)}
          className={`px-2.5 sm:px-3 py-1.5 min-h-[34px] sm:min-h-0 text-xs font-medium rounded-[6px] transition-colors cursor-pointer ${
            active
              ? 'bg-[var(--fm-surface-elevated)] text-[var(--fm-text)] shadow-xs border border-[var(--fm-border-strong)]/60'
              : 'text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] border border-transparent'
          }`}
        >
          {opt.label}
        </button>
      );
    })}
  </div>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
    size?: 'sm' | 'md';
  }
> = ({ variant = 'secondary', size = 'md', className = '', children, ...props }) => {
  const base =
    'inline-flex items-center justify-center gap-1.5 font-medium rounded-[7px] transition-colors disabled:opacity-45 disabled:pointer-events-none cursor-pointer';
  const sz =
    size === 'sm'
      ? 'px-2.5 py-1.5 min-h-[34px] sm:min-h-0 text-xs'
      : 'px-3.5 py-2 min-h-[38px] sm:min-h-0 text-xs';
  const vr =
    variant === 'primary'
      ? 'text-white bg-[var(--accent)] hover:bg-[var(--accent-hover)] shadow-xs'
      : variant === 'danger'
        ? 'text-white bg-[var(--fm-critical)] hover:opacity-90'
        : variant === 'ghost'
          ? 'text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)]'
          : 'border border-[var(--fm-border-strong)] bg-[var(--fm-surface-elevated)] text-[var(--fm-text)] hover:border-[var(--accent)]/60 hover:bg-[var(--fm-surface)]';
  return (
    <button className={`${base} ${sz} ${vr} ${className}`} {...props}>
      {children}
    </button>
  );
};

export const Field: React.FC<{
  label: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  termKey?: EngineeringTermKey;
  tooltip?: string;
  children: React.ReactNode;
}> = ({ label, hint, error, htmlFor, termKey, tooltip, children }) => {
  const autoId = useId();
  const fieldId = htmlFor || `field-${autoId}`;
  const errorId = `${fieldId}-error`;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs min-h-[18px]">
        <label htmlFor={fieldId} className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-200">
          <span>{label}</span>
          {(termKey || tooltip) && (
            <TermTooltip termKey={termKey} label={tooltip ? label : undefined} description={tooltip} />
          )}
        </label>
        {hint && <span className="text-[11px] text-slate-600 dark:text-slate-300 shrink-0">{hint}</span>}
      </div>
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
            id: (children.props as Record<string, unknown>).id || fieldId,
            'aria-invalid': error ? true : (children.props as Record<string, unknown>)['aria-invalid'],
            'aria-describedby': error
              ? errorId
              : (children.props as Record<string, unknown>)['aria-describedby'],
          })
        : children}
      {error && (
        <p id={errorId} role="alert" className="text-[11px] font-medium text-[var(--fm-critical)]">
          {error}
        </p>
      )}
    </div>
  );
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className = '', ...props }) => {
  const hasErr = Boolean(props['aria-invalid']);
  return (
    <input
      className={`w-full rounded-[6px] border min-h-[38px] sm:min-h-[34px] ${
        hasErr
          ? 'border-[var(--fm-critical)] focus:ring-[var(--fm-critical)]/30'
          : 'border-[var(--fm-border-strong)] focus:ring-[var(--accent)]/40'
      } bg-[var(--fm-surface-sunken)] px-2.5 py-1.5 text-xs text-[var(--fm-text)] font-mono tabular-nums placeholder:text-[var(--fm-text-muted)] focus:outline-none focus:ring-2 ${className}`}
      {...props}
    />
  );
};

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({ className = '', ...props }) => {
  const hasErr = Boolean(props['aria-invalid']);
  return (
    <select
      className={`w-full rounded-[6px] border min-h-[38px] sm:min-h-[34px] ${
        hasErr
          ? 'border-[var(--fm-critical)] focus:ring-[var(--fm-critical)]/30'
          : 'border-[var(--fm-border-strong)] focus:ring-[var(--accent)]/40'
      } bg-[var(--fm-surface-sunken)] px-2.5 py-1.5 text-xs text-[var(--fm-text)] focus:outline-none focus:ring-2 ${className}`}
      {...props}
    />
  );
};

export const EmptyState: React.FC<{ title: string; message: string; action?: React.ReactNode }> = ({
  title,
  message,
  action,
}) => (
  <div className="rounded-[12px] border border-dashed border-[var(--fm-border-strong)] bg-[var(--fm-surface)]/60 p-6 sm:p-8 text-center">
    <div className="text-sm font-semibold text-[var(--fm-text)]">{title}</div>
    <p className="mt-1 text-xs text-[var(--fm-text-secondary)] max-w-md mx-auto leading-relaxed">{message}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{
  title?: string;
  message: string;
  action?: React.ReactNode;
}> = ({ title = 'Unable to compute result', message, action }) => (
  <div
    role="alert"
    className="rounded-[10px] border border-[var(--fm-critical)]/35 bg-[var(--fm-critical-soft)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
  >
    <div className="flex items-start gap-2.5 min-w-0">
      <AlertTriangle className="h-4 w-4 text-[var(--fm-critical)] shrink-0 mt-0.5" />
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[var(--fm-text)]">{title}</div>
        <p className="text-xs text-[var(--fm-text-secondary)] mt-0.5 leading-relaxed">{message}</p>
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const RelatedModulesBar: React.FC<{
  routeId: string;
  onNavigate: (route: string) => void;
}> = ({ routeId, onNavigate }) => {
  const links = getRelatedModules(routeId);
  if (!links.length) return null;
  return (
    <nav
      aria-label="Related engineering workflows"
      data-testid="related-modules-bar"
      className="mt-6 rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] p-3.5 sm:p-4 no-print"
    >
      <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-[var(--fm-text-muted)] mb-2.5">
        <Compass className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
        <span>Connected Engineering Workflows</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {links.map((lnk) => (
          <button
            key={lnk.route}
            type="button"
            onClick={() => onNavigate(lnk.route)}
            className="group text-left rounded-[8px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] hover:border-[var(--accent)]/60 px-3 py-2.5 transition-colors flex items-center justify-between gap-2 cursor-pointer"
          >
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--fm-text)] group-hover:text-[var(--accent)] transition-colors truncate">
                {lnk.label}
              </div>
              <div className="text-[11px] text-[var(--fm-text-secondary)] truncate mt-0.5">
                {lnk.reason}
              </div>
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-[var(--fm-text-muted)] group-hover:text-[var(--accent)] shrink-0 transition-colors" />
          </button>
        ))}
      </div>
    </nav>
  );
};

export const ModuleSkeleton: React.FC<{ label?: string }> = ({ label = 'Loading engineering module…' }) => (
  <div role="status" aria-label={label} className="space-y-4">
    <div className="rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] p-4">
      <div className="h-4 w-48 rounded bg-[var(--fm-surface-elevated)] animate-pulse" />
      <div className="h-3 w-72 max-w-full rounded bg-[var(--fm-surface-sunken)] mt-2 animate-pulse" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {[0, 1, 2, 3].map((k) => (
        <div
          key={k}
          className="rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] p-4 space-y-2"
        >
          <div className="h-3 w-24 rounded bg-[var(--fm-surface-elevated)] animate-pulse" />
          <div className="h-6 w-32 rounded bg-[var(--fm-surface-sunken)] animate-pulse" />
        </div>
      ))}
    </div>
    <div className="rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] p-6">
      <div className="h-44 w-full rounded bg-[var(--fm-surface-sunken)] animate-pulse" />
      <div className="mt-3 text-xs font-mono text-[var(--fm-text-muted)]">{label}</div>
    </div>
  </div>
);

export const DatasetProvenanceIndicator: React.FC<{
  provenance: DatasetProvenance;
  onManage?: () => void;
}> = ({ provenance, onManage }) => {
  const toneCls =
    provenance.kind === 'demo'
      ? 'text-[var(--accent)]'
      : provenance.kind === 'modified-demo'
        ? 'text-[var(--fm-warning)]'
        : provenance.kind === 'custom'
          ? 'text-[var(--fm-success)]'
          : 'text-[var(--fm-text-secondary)]';

  return (
    <div
      data-testid="dataset-provenance-banner"
      className="rounded-[10px] border border-[var(--fm-border)] bg-[var(--fm-surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
        <span className={`font-semibold ${toneCls}`}>{provenance.label}</span>
        <span aria-hidden="true" className="text-[var(--fm-text-muted)]">·</span>
        <span className="text-[var(--fm-text-secondary)]">{provenance.summary}</span>
      </div>
      {onManage && (
        <button
          type="button"
          onClick={onManage}
          className="text-xs font-medium text-[var(--accent)] hover:underline cursor-pointer shrink-0"
        >
          Manage data
        </button>
      )}
    </div>
  );
};

export const AssumptionPanel: React.FC<{
  topicId: keyof typeof MODEL_ASSUMPTIONS | string;
  defaultOpen?: boolean;
}> = ({ topicId, defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  const spec = MODEL_ASSUMPTIONS[topicId];
  if (!spec) return null;

  return (
    <section
      aria-label={`Model assumptions for ${spec.title}`}
      className="rounded-xl border border-slate-200/90 dark:border-slate-700/50 bg-slate-50/75 dark:bg-[#19263a]"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/50 rounded-xl transition-colors"
      >
        <span className="flex items-center gap-2 min-w-0">
          <Info className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
            Model Assumptions &amp; Formula Reference · {spec.title}
          </span>
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 shrink-0">
          {open ? 'Hide' : 'Inspect'}
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </span>
      </button>
      {open && (
        <div className="px-4 pb-3.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/50 space-y-2 text-xs">
          <div className="font-mono text-[11px] text-slate-800 dark:text-slate-200 bg-white dark:bg-[#101827] px-3 py-2 rounded border border-slate-200 dark:border-slate-700/55 overflow-x-auto">
            {spec.formula}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-slate-800 dark:text-slate-200">Units &amp; basis:</span> {spec.units}
          </div>
          <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {spec.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
          <div className="text-[11px] text-[var(--fm-warning)] font-medium">
            Caveat: {spec.caveats}
          </div>
        </div>
      )}
    </section>
  );
};

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-xl', children }) => {
  const titleId = useId();
  const descId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      const dialog = dialogRef.current;
      if (!dialog) return;
      const autoTarget = dialog.querySelector<HTMLElement>(
        '[autofocus]:not(:disabled), [data-autofocus="true"]:not(:disabled)'
      );
      if (autoTarget) {
        autoTarget.focus();
        return;
      }
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length) focusable[0].focus();
      else dialog.focus();
    }, 10);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const focusable = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not(:disabled), [href], input:not([type="hidden"]):not(:disabled), select:not(:disabled), textarea:not([type="hidden"]):not(:disabled), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-2.5 sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? descId : undefined}
        tabIndex={-1}
        className={`w-full ${maxWidth} max-h-[92vh] sm:max-h-[90vh] flex flex-col rounded-[12px] border border-[var(--fm-border-strong)] bg-[var(--fm-surface)] shadow-[var(--fm-shadow-elevated)] focus:outline-none`}
      >
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-[var(--fm-border)] shrink-0">
          <div className="min-w-0">
            <h3 id={titleId} className="text-sm font-semibold text-[var(--fm-text)]">
              {title}
            </h3>
            {subtitle && (
              <p id={descId} className="text-xs text-[var(--fm-text-secondary)] mt-0.5 leading-snug">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 min-h-[34px] min-w-[34px] flex items-center justify-center text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-3.5 sm:p-4">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
}) => (
  <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
    <div className="space-y-4">
      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
      <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/55">
        <Button type="button" variant="ghost" onClick={onClose}>
          {cancelLabel}
        </Button>
        <Button
          type="button"
          variant={danger ? 'danger' : 'primary'}
          data-testid="confirm-dialog-submit"
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  </Modal>
);

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (!toasts.length) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] pointer-events-none no-print"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          className="pointer-events-auto flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#19263a] px-3.5 py-2.5 text-xs shadow-lg"
        >
          <span
            className={
              t.type === 'error'
                ? 'text-[var(--fm-critical)] font-medium'
                : t.type === 'warn'
                  ? 'text-[var(--fm-warning)] font-medium'
                  : t.type === 'success'
                    ? 'text-[var(--fm-success)] font-medium'
                    : 'text-slate-700 dark:text-slate-200'
            }
          >
            {t.message}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {t.actionLabel && t.onAction && (
              <button
                type="button"
                onClick={() => {
                  t.onAction?.();
                  onDismiss(t.id);
                }}
                className="font-semibold text-[var(--accent)] hover:underline cursor-pointer"
              >
                {t.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export function downloadFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
