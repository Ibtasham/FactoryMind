import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  CheckCircle2,
  ChevronRight,
  Info,
  Search,
  XCircle,
} from 'lucide-react';

export type SemanticTone = 'neutral' | 'primary' | 'success' | 'warning' | 'critical';

export const StatusDot: React.FC<{ tone: SemanticTone; label?: string; pulse?: boolean }> = ({
  tone,
  label,
  pulse = false,
}) => {
  const color =
    tone === 'success'
      ? 'bg-[var(--fm-success)]'
      : tone === 'warning'
        ? 'bg-[var(--fm-warning)]'
        : tone === 'critical'
          ? 'bg-[var(--fm-critical)]'
          : tone === 'primary'
            ? 'bg-[var(--accent)]'
            : 'bg-slate-400';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--fm-text-secondary)]">
      <span className="relative inline-flex h-2 w-2 shrink-0" aria-hidden="true">
        {pulse && <span className={`absolute inline-flex h-full w-full rounded-full opacity-55 animate-ping ${color}`} />}
        <span className={`relative inline-flex h-2 w-2 rounded-full ${color}`} />
      </span>
      {label && <span>{label}</span>}
    </span>
  );
};

export const Badge: React.FC<{
  tone?: SemanticTone;
  children: React.ReactNode;
  mono?: boolean;
  className?: string;
}> = ({ tone = 'neutral', children, mono = false, className = '' }) => {
  const cls =
    tone === 'success'
      ? 'bg-[var(--fm-success-soft)] text-[var(--fm-success)] border-[var(--fm-success)]/25'
      : tone === 'warning'
        ? 'bg-[var(--fm-warning-soft)] text-[var(--fm-warning)] border-[var(--fm-warning)]/25'
        : tone === 'critical'
          ? 'bg-[var(--fm-critical-soft)] text-[var(--fm-critical)] border-[var(--fm-critical)]/25'
          : tone === 'primary'
            ? 'bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/25'
            : 'bg-[var(--fm-surface-sunken)] text-[var(--fm-text-secondary)] border-[var(--fm-border)]';
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[5px] border text-[11px] font-medium leading-4 whitespace-nowrap ${
        mono ? 'font-mono tabular-nums' : ''
      } ${cls} ${className}`}
    >
      {children}
    </span>
  );
};

export type ProvenanceCategory = 'demo' | 'research' | 'imported' | 'simulated' | 'verified';

export const ProvenanceTag: React.FC<{ kind: ProvenanceCategory; label?: string }> = ({ kind, label }) => {
  const meta: Record<ProvenanceCategory, { tone: SemanticTone; text: string }> = {
    demo: { tone: 'primary', text: 'Illustrative Demo Data' },
    research: { tone: 'neutral', text: 'Public Research Dataset' },
    imported: { tone: 'success', text: 'User-Imported Factory Data' },
    simulated: { tone: 'warning', text: 'Simulated Outcome' },
    verified: { tone: 'success', text: 'Verified Real-World' },
  };
  const m = meta[kind];
  return <Badge tone={m.tone}>{label || m.text}</Badge>;
};

export const AlertBanner: React.FC<{
  tone?: 'info' | 'success' | 'warning' | 'critical';
  title: string;
  message?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, message, action, className = '' }) => {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? AlertTriangle
        : tone === 'critical'
          ? XCircle
          : Info;
  const styles =
    tone === 'success'
      ? 'bg-[var(--fm-success-soft)] border-[var(--fm-success)]/30 text-[var(--fm-success)]'
      : tone === 'warning'
        ? 'bg-[var(--fm-warning-soft)] border-[var(--fm-warning)]/30 text-[var(--fm-warning)]'
        : tone === 'critical'
          ? 'bg-[var(--fm-critical-soft)] border-[var(--fm-critical)]/30 text-[var(--fm-critical)]'
          : 'bg-[var(--accent-soft)] border-[var(--accent)]/30 text-[var(--accent)]';
  return (
    <div
      role={tone === 'critical' ? 'alert' : 'status'}
      className={`rounded-[10px] border px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-3 ${styles} ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[var(--fm-text)]">{title}</div>
          {message && <div className="text-xs text-[var(--fm-text-secondary)] mt-0.5 leading-relaxed">{message}</div>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};

export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export const Breadcrumbs: React.FC<{ items: BreadcrumbItem[]; className?: string }> = ({ items, className = '' }) => (
  <nav aria-label="Breadcrumb" className={`flex items-center gap-1 text-[11px] text-[var(--fm-text-muted)] min-w-0 ${className}`}>
    {items.map((item, idx) => {
      const last = idx === items.length - 1;
      return (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />}
          {item.onClick && !last ? (
            <button
              type="button"
              onClick={item.onClick}
              className="hover:text-[var(--fm-text)] transition-colors truncate cursor-pointer"
            >
              {item.label}
            </button>
          ) : (
            <span className={`truncate ${last ? 'text-[var(--fm-text)] font-medium' : ''}`}>{item.label}</span>
          )}
        </React.Fragment>
      );
    })}
  </nav>
);

export const PageHeader: React.FC<{
  title: string;
  description?: string;
  eyebrow?: string;
  provenance?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}> = ({ title, description, eyebrow, provenance, actions, className = '' }) => (
  <div className={`flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--fm-border)] ${className}`}>
    <div className="min-w-0 space-y-1">
      {(eyebrow || provenance) && (
        <div className="flex flex-wrap items-center gap-2">
          {eyebrow && (
            <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--fm-text-muted)]">
              {eyebrow}
            </span>
          )}
          {provenance}
        </div>
      )}
      <h2 className="text-lg sm:text-xl font-bold text-[var(--fm-text)] tracking-tight leading-snug">
        {title}
      </h2>
      {description && (
        <p className="text-xs text-[var(--fm-text-secondary)] max-w-3xl leading-relaxed">
          {description}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export interface StepItem {
  id: string;
  label: string;
  hint?: string;
  done?: boolean;
}

export const StepIndicator: React.FC<{
  steps: StepItem[];
  activeId: string;
  onSelect: (id: string) => void;
  ariaLabel?: string;
}> = ({ steps, activeId, onSelect, ariaLabel = 'Workflow steps' }) => {
  const activeIdx = steps.findIndex((s) => s.id === activeId);
  return (
    <nav
      aria-label={ariaLabel}
      className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-thin"
    >
      {steps.map((step, idx) => {
        const active = step.id === activeId;
        const completed = step.done ?? idx < activeIdx;
        return (
          <React.Fragment key={step.id}>
            <button
              type="button"
              onClick={() => onSelect(step.id)}
              aria-current={active ? 'step' : undefined}
              className={`group inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[8px] border text-left whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[var(--accent-soft)] border-[var(--accent)]/40 text-[var(--accent)]'
                  : completed
                    ? 'bg-[var(--fm-surface)] border-[var(--fm-border)] text-[var(--fm-text)] hover:border-[var(--accent)]/40'
                    : 'bg-transparent border-transparent text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)]'
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-semibold shrink-0 ${
                  active
                    ? 'bg-[var(--accent)] text-white'
                    : completed
                      ? 'bg-[var(--fm-success-soft)] text-[var(--fm-success)]'
                      : 'bg-[var(--fm-surface-sunken)] text-[var(--fm-text-muted)]'
                }`}
              >
                {completed && !active ? <Check className="h-3 w-3" /> : idx + 1}
              </span>
              <span className="text-xs font-medium">{step.label}</span>
            </button>
            {idx < steps.length - 1 && (
              <span aria-hidden="true" className="h-px w-3 bg-[var(--fm-border-strong)] shrink-0" />
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  widthClass?: string;
}

export function DataTable<T extends Record<string, unknown>>({
  rows,
  columns,
  rowKey,
  searchPlaceholder = 'Filter table…',
  searchText,
  emptyMessage = 'No matching rows.',
  initialSortKey,
  initialSortDir = 'asc',
  onRowClick,
  maxHeightClass,
}: {
  rows: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T, idx: number) => string;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  emptyMessage?: string;
  initialSortKey?: string;
  initialSortDir?: 'asc' | 'desc';
  onRowClick?: (row: T) => void;
  maxHeightClass?: string;
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(initialSortKey ?? null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(initialSortDir);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const processed = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q && searchText ? rows.filter((r) => searchText(r).toLowerCase().includes(q)) : rows;
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col?.sortValue) {
        list = [...list].sort((a, b) => {
          const av = col.sortValue!(a);
          const bv = col.sortValue!(b);
          const cmp =
            typeof av === 'number' && typeof bv === 'number'
              ? av - bv
              : String(av).localeCompare(String(bv));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, query, searchText, sortKey, sortDir, columns]);

  return (
    <div className="space-y-2.5">
      {searchText && (
        <div className="relative max-w-xs">
          <Search className="h-3.5 w-3.5 text-[var(--fm-text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-[6px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--fm-text)] placeholder:text-[var(--fm-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/40"
          />
        </div>
      )}

      <div className={`overflow-auto rounded-[8px] border border-[var(--fm-border)] ${maxHeightClass || ''}`}>
        <table className="w-full text-xs border-collapse">
          <thead className="bg-[var(--fm-surface-sunken)] sticky top-0 z-10">
            <tr className="border-b border-[var(--fm-border)]">
              {columns.map((col) => {
                const alignCls =
                  col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                const sortable = Boolean(col.sortValue);
                const active = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`px-3 py-2 font-semibold text-[11px] uppercase tracking-wider text-[var(--fm-text-muted)] whitespace-nowrap ${alignCls} ${col.widthClass || ''}`}
                  >
                    {sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className={`inline-flex items-center gap-1 hover:text-[var(--fm-text)] cursor-pointer ${
                          col.align === 'right' ? 'flex-row-reverse' : ''
                        }`}
                      >
                        <span>{col.header}</span>
                        {active ? (
                          sortDir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--fm-border)] bg-[var(--fm-surface)]">
            {processed.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-xs text-[var(--fm-text-muted)]">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              processed.map((row, idx) => (
                <tr
                  key={rowKey(row, idx)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`${
                    onRowClick ? 'cursor-pointer hover:bg-[var(--fm-surface-elevated)]' : 'hover:bg-[var(--fm-surface-elevated)]/60'
                  } transition-colors`}
                >
                  {columns.map((col) => {
                    const alignCls =
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left';
                    return (
                      <td key={col.key} className={`px-3 py-2 text-[var(--fm-text)] ${alignCls}`}>
                        {col.render(row)}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
