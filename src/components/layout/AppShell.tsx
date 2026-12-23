import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  Box,
  Calculator,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Compass,
  Cpu,
  Database,
  Factory,
  FileText,
  FlaskConical,
  GitBranch,
  HelpCircle,
  History,
  Home,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Menu,
  MessageSquareText,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  Sliders,
  Sun,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react';
import { fmtInt, fmtMoney } from '../../engine/formatters';
import { Product } from '../../store/store';
import { useStore } from '../../store/StoreContext';
import { publicAsset } from '../../utils/assetUrl';
import { Breadcrumbs, StatusDot } from '../ui/DataDisplay';
import { RelatedModulesBar, StatusLabel, ToastContainer } from '../ui/Primitives';

export type RouteId =
  | 'home'
  | 'dashboard'
  | 'one-for-all'
  | 'factory-sim'
  | 'production'
  | 'line-balance'
  | 'models-3d'
  | 'energy'
  | 'inventory'
  | 'eoq'
  | 'abc'
  | 'forecast'
  | 'ledger'
  | 'advisor'
  | 'decision-assistant'
  | 'scenario-studio'
  | 'decision-lab'
  | 'research'
  | 'spc'
  | 'brief'
  | 'reports'
  | 'data-management'
  | 'settings';

export type NavGroupId =
  | 'Overview'
  | 'Operations'
  | 'Supply Chain'
  | 'Intelligence'
  | 'Reports & Quality'
  | 'Settings';

export interface NavItem {
  id: RouteId;
  label: string;
  subtitle: string;
  group: NavGroupId;
  icon: React.FC<{ className?: string }>;
}

export const NAV_GROUPS: Array<{ id: NavGroupId; label: string; defaultOpen: boolean }> = [
  { id: 'Overview', label: 'Overview', defaultOpen: true },
  { id: 'Operations', label: 'Operations', defaultOpen: true },
  { id: 'Supply Chain', label: 'Supply Chain', defaultOpen: true },
  { id: 'Intelligence', label: 'Intelligence', defaultOpen: true },
  { id: 'Reports & Quality', label: 'Reports & Quality', defaultOpen: false },
  { id: 'Settings', label: 'Settings', defaultOpen: false },
];

export const NAV_ITEMS: NavItem[] = [
  // OVERVIEW
  { id: 'dashboard', label: 'Overview Dashboard', subtitle: 'Operational command center across inventory, flow, energy & risk', group: 'Overview', icon: LayoutDashboard },
  { id: 'one-for-all', label: 'One-for-All Hub', subtitle: 'All FactoryMind engines, KPIs, 3D views & exports in one screen', group: 'Overview', icon: LayoutGrid },

  // OPERATIONS
  { id: 'factory-sim', label: 'Factory Simulation', subtitle: 'Discrete-event simulation, bottlenecks, OEE & material flow', group: 'Operations', icon: Factory },
  { id: 'production', label: 'Production & MRP', subtitle: 'Multi-level BOM explosion and time-phased MRP schedule', group: 'Operations', icon: Layers },
  { id: 'line-balance', label: 'Line Balancing', subtitle: 'Helgeson-Birnie RPW, LCR, K&W, COMSOAL & Branch-and-Bound', group: 'Operations', icon: GitBranch },
  { id: 'models-3d', label: '3D Digital Twin', subtitle: 'Interactive BOM assemblies & live warehouse floor twin', group: 'Operations', icon: Box },
  { id: 'energy', label: 'Energy & Carbon', subtitle: 'kWh intensity, peak-shaving counterfactuals, CO₂e & open datasets', group: 'Operations', icon: Zap },

  // SUPPLY CHAIN
  { id: 'inventory', label: 'Inventory', subtitle: 'SKU catalogue, reorder points, ERP CSV mapper & stock actions', group: 'Supply Chain', icon: Package },
  { id: 'eoq', label: 'EOQ & ROP', subtitle: 'Wilson EOQ, finite-rate EPQ, and quantity discount curves', group: 'Supply Chain', icon: Calculator },
  { id: 'abc', label: 'ABC Analysis', subtitle: 'Pareto annual usage classification and cycle-count thresholds', group: 'Supply Chain', icon: Layers },
  { id: 'forecast', label: 'Forecasting', subtitle: '12-model demand comparison, rolling backtests & intervals', group: 'Supply Chain', icon: TrendingUp },
  { id: 'ledger', label: 'Stock Ledger', subtitle: '30-day stock flow and movement audit log', group: 'Supply Chain', icon: History },
  { id: 'advisor', label: 'Inventory Advisor', subtitle: 'Priced inventory policy findings and target simulator', group: 'Supply Chain', icon: Compass },

  // INTELLIGENCE
  { id: 'decision-assistant', label: 'Decision Assistant', subtitle: 'Deterministic operational Q&A & optional consented AI synthesis', group: 'Intelligence', icon: MessageSquareText },
  { id: 'scenario-studio', label: 'Scenario Studio', subtitle: 'Guided baseline vs. scenario comparison, sensitivity & approval', group: 'Intelligence', icon: Sliders },
  { id: 'decision-lab', label: 'Decision Lab', subtitle: 'Monte Carlo (Q,R), Newsvendor & Erlang-C Queueing', group: 'Intelligence', icon: Cpu },
  { id: 'research', label: 'Research Lab', subtitle: 'Reproducible benchmarks, leakage checks & provenance exports', group: 'Intelligence', icon: FlaskConical },

  // REPORTS & QUALITY
  { id: 'spc', label: 'SPC & Quality', subtitle: 'Shewhart X̄/R charts, Cp/Cpk/Pp/Ppk, EWMA & CUSUM', group: 'Reports & Quality', icon: Activity },
  { id: 'brief', label: 'Executive Brief', subtitle: 'Board-ready single-page operational & SDG 9 brief', group: 'Reports & Quality', icon: FileText },
  { id: 'reports', label: 'Reports', subtitle: 'Exportable PDF, CSV & Markdown dossiers with provenance', group: 'Reports & Quality', icon: ClipboardList },

  // SETTINGS
  { id: 'data-management', label: 'Data Management', subtitle: 'Ingestion, column mapping, data quality & dataset provenance', group: 'Settings', icon: Database },
  { id: 'settings', label: 'Workspace Settings', subtitle: 'Appearance, backups, storage recovery & shortcuts', group: 'Settings', icon: Settings },
];

const SIDEBAR_STORAGE_KEY = 'factorymind.sidebar.collapsed';

export const AppShell: React.FC<{
  route: RouteId;
  onNavigate: (r: RouteId) => void;
  onOpenProduct: (p: Product) => void;
  onOpenShortcuts: () => void;
  onOpenHelp: (topicId?: string) => void;
  onOpenHistory: () => void;
  onOpenCommandPalette: () => void;
  children: React.ReactNode;
}> = ({
  route,
  onNavigate,
  onOpenProduct,
  onOpenShortcuts,
  onOpenHelp,
  onOpenHistory,
  onOpenCommandPalette,
  children,
}) => {
  const {
    products,
    summary,
    settings,
    setSetting,
    metricsOf,
    visibleSmartAlerts,
    toasts,
    dismissToast,
    actionLog,
    datasetProvenance,
  } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const alertsWrapRef = useRef<HTMLDivElement | null>(null);

  const [expandedGroups, setExpandedGroups] = useState<Record<NavGroupId, boolean>>({
    Overview: true,
    Operations: true,
    'Supply Chain': true,
    Intelligence: true,
    'Reports & Quality': false,
    Settings: false,
  });

  const currentNav = NAV_ITEMS.find((n) => n.id === route) || NAV_ITEMS[0];

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    setExpandedGroups((prev) => (prev[currentNav.group] ? prev : { ...prev, [currentNav.group]: true }));
  }, [currentNav.group]);

  useEffect(() => {
    if (!alertsOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (alertsWrapRef.current && !alertsWrapRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAlertsOpen(false);
    };
    window.addEventListener('mousedown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [alertsOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const toggleGroup = (id: NavGroupId) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const alertProducts = useMemo(
    () =>
      products
        .map((p) => ({ p, m: metricsOf(p) }))
        .filter(({ m }) => m.status !== 'ok')
        .sort((a, b) => {
          const order = { out: 0, critical: 1, reorder: 2, ok: 3 };
          return order[a.m.status] - order[b.m.status];
        }),
    [products, metricsOf]
  );

  const totalAlertBadge = Math.max(visibleSmartAlerts.length, alertProducts.length);
  const workspaceLabel =
    datasetProvenance.kind === 'demo'
      ? 'Demo Workspace'
      : datasetProvenance.kind === 'modified-demo'
        ? 'Demo (Modified)'
        : datasetProvenance.kind === 'custom'
          ? 'Factory Data'
          : 'Empty Workspace';
  const workspaceTone =
    datasetProvenance.kind === 'custom'
      ? 'success'
      : datasetProvenance.kind === 'modified-demo'
        ? 'warning'
        : datasetProvenance.kind === 'demo'
          ? 'primary'
          : 'neutral';

  const renderNavContent = (isCompact: boolean, isMobile = false) => (
    <div className="flex flex-col h-full select-none">
      {/* Brand header */}
      <div className={`h-14 flex items-center border-b border-[var(--fm-border)] shrink-0 ${isCompact ? 'justify-center px-2' : 'justify-between px-3.5'}`}>
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            if (isMobile) setMobileOpen(false);
          }}
          title="FactoryMind Overview"
          className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-90 transition-opacity cursor-pointer"
        >
          <img
            src={publicAsset('assets/aistudio/factorymind-mark.png')}
            alt="FactoryMind"
            className="h-8 w-8 rounded-[8px] object-cover border border-[var(--fm-border-strong)] shrink-0"
          />
          {!isCompact && (
            <div className="min-w-0">
              <div className="text-[14px] font-bold tracking-tight text-[var(--fm-text)] leading-none">
                FactoryMind
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--fm-text-muted)] mt-1 leading-none">
                Industrial Intel
              </div>
            </div>
          )}
        </button>

        {!isCompact && (
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label="Go to Landing Home"
              title="Landing Home"
              onClick={() => {
                onNavigate('home');
                if (isMobile) setMobileOpen(false);
              }}
              className="p-1.5 rounded-[6px] text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
            {isMobile && (
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-[6px] text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Navigation */}
      <nav aria-label="Main modules" className={`flex-1 overflow-y-auto py-3 ${isCompact ? 'px-2 space-y-2' : 'px-2.5 space-y-3'}`}>
        {NAV_GROUPS.map((grp) => {
          const items = NAV_ITEMS.filter((n) => n.group === grp.id);
          const isOpen = isCompact || Boolean(expandedGroups[grp.id]);
          const hasActive = items.some((n) => n.id === route);
          return (
            <div key={grp.id} className={isCompact ? 'space-y-1 pb-2 border-b border-[var(--fm-border)] last:border-b-0' : 'space-y-0.5'}>
              {!isCompact && (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  data-submenu={grp.id}
                  onClick={() => toggleGroup(grp.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded-[6px] text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                    hasActive
                      ? 'text-[var(--accent)]'
                      : 'text-[var(--fm-text-muted)] hover:text-[var(--fm-text-secondary)]'
                  }`}
                >
                  <span className="truncate">{grp.label}</span>
                  {isOpen ? (
                    <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
                  ) : (
                    <ChevronRight className="h-3 w-3 shrink-0 opacity-70" />
                  )}
                </button>
              )}

              {isOpen && (
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = route === item.id;
                    const badge =
                      item.id === 'inventory' && summary.alertCount > 0 ? summary.alertCount : null;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-route={item.id}
                        title={isCompact ? item.label : undefined}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          onNavigate(item.id);
                          if (isMobile) setMobileOpen(false);
                        }}
                        className={`relative w-full flex items-center rounded-[7px] text-xs font-medium transition-colors cursor-pointer ${
                          isCompact ? 'justify-center h-9 w-9 mx-auto px-0' : 'justify-between gap-2 px-2.5 py-1.5'
                        } ${
                          active
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                            : 'text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)]'
                        }`}
                      >
                        {active && !isCompact && (
                          <span aria-hidden="true" className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-[var(--accent)]" />
                        )}
                        <span className={`flex items-center min-w-0 ${isCompact ? '' : 'gap-2.5'}`}>
                          <Icon className="h-4 w-4 shrink-0" />
                          {!isCompact && <span className="truncate">{item.label}</span>}
                        </span>
                        {!isCompact && badge !== null && (
                          <span className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded bg-[var(--fm-warning-soft)] text-[var(--fm-warning)]">
                            {badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Footer / Collapse */}
      <div className={`border-t border-[var(--fm-border)] shrink-0 ${isCompact ? 'p-2 flex flex-col items-center gap-2' : 'px-3 py-2.5 space-y-2'}`}>
        {!isCompact && (
          <div className="flex items-center justify-between text-[11px] text-[var(--fm-text-muted)]">
            <span className="truncate">{summary.skuCount} SKUs</span>
            <span className="font-mono tabular-nums font-medium text-[var(--fm-text-secondary)]">
              {fmtMoney(summary.stockValue, 0)}
            </span>
          </div>
        )}
        {!isMobile && (
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`w-full flex items-center gap-2 rounded-[6px] py-1.5 text-[11px] font-medium text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer ${
              isCompact ? 'justify-center px-0' : 'px-2'
            }`}
          >
            {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5 shrink-0" /> : <PanelLeftClose className="h-3.5 w-3.5 shrink-0" />}
            {!isCompact && <span>Collapse sidebar</span>}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--fm-bg)] text-[var(--fm-text)]">
      <a
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          const target = document.getElementById('main-content');
          target?.focus();
          target?.scrollIntoView({ behavior: 'auto', block: 'start' });
        }}
        className="fm-skip-link"
      >
        Skip to main content
      </a>

      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Primary Sidebar"
        className={`hidden lg:block shrink-0 border-r border-[var(--fm-border)] bg-[var(--fm-surface)] sticky top-0 h-screen transition-[width] duration-200 no-print ${
          collapsed ? 'w-[68px]' : 'w-[252px]'
        }`}
      >
        {renderNavContent(collapsed, false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/55 backdrop-blur-[2px] no-print"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation drawer"
            className="w-[268px] h-full bg-[var(--fm-surface)] border-r border-[var(--fm-border-strong)] shadow-[var(--fm-shadow-elevated)]"
          >
            {renderNavContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 shrink-0 border-b border-[var(--fm-border)] bg-[var(--fm-surface)]/92 backdrop-blur-md px-3 sm:px-4 lg:px-6 flex items-center justify-between gap-2 sm:gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              className="lg:hidden h-9 w-9 inline-flex items-center justify-center rounded-[7px] border border-[var(--fm-border-strong)] text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              <Breadcrumbs
                className="hidden sm:flex"
                items={[
                  { label: 'FactoryMind', onClick: () => onNavigate('dashboard') },
                  { label: currentNav.group },
                  { label: currentNav.label },
                ]}
              />
              <h1 className="text-sm font-semibold text-[var(--fm-text)] truncate sm:leading-tight">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Workspace / Data Provenance Selector */}
            <button
              type="button"
              onClick={() => onNavigate('data-management')}
              title="Open Data Management & Provenance"
              className="hidden md:inline-flex items-center gap-2 px-2.5 py-1.5 rounded-[7px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] hover:border-[var(--accent)]/50 text-xs cursor-pointer"
            >
              <StatusDot tone={workspaceTone} />
              <span className="font-medium text-[var(--fm-text-secondary)] whitespace-nowrap">{workspaceLabel}</span>
            </button>

            {/* Command Palette */}
            <button
              type="button"
              data-testid="cmd-palette-trigger"
              onClick={onOpenCommandPalette}
              aria-label="Search modules, SKUs, scenarios and help"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] sm:min-h-[32px] rounded-[7px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] text-xs text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:border-[var(--fm-border-strong)] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden xl:inline font-mono text-[10px] px-1 py-0.5 rounded bg-[var(--fm-surface)] border border-[var(--fm-border)]">
                ⌘K
              </kbd>
            </button>

            {/* Action History */}
            <button
              type="button"
              data-testid="action-history-trigger"
              aria-label={`Action history (${actionLog.length} events)`}
              title={`Action history (${actionLog.length})`}
              onClick={onOpenHistory}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--fm-border)] text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
            >
              <History className="h-3.5 w-3.5" />
            </button>

            {/* Help */}
            <button
              type="button"
              data-testid="interactive-help-trigger"
              aria-label="Interactive Help & Engineering Reference"
              title="Interactive Help & Reference"
              onClick={() => onOpenHelp()}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--fm-border)] text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </button>

            {/* Notifications */}
            <div className="relative" ref={alertsWrapRef}>
              <button
                type="button"
                aria-label="Stock alerts"
                aria-expanded={alertsOpen}
                aria-controls="header-alerts-popover"
                onClick={() => setAlertsOpen((v) => !v)}
                className="relative h-8 w-8 inline-flex items-center justify-center rounded-[7px] border border-[var(--fm-border)] text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                {totalAlertBadge > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[var(--fm-warning)] text-[#101827] font-mono font-semibold text-[10px] leading-4 text-center">
                    {totalAlertBadge}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div
                  id="header-alerts-popover"
                  role="region"
                  aria-label="Stock alerts summary"
                  className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm rounded-[12px] border border-[var(--fm-border-strong)] bg-[var(--fm-surface)] shadow-[var(--fm-shadow-elevated)] z-50 overflow-hidden"
                >
                  <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-[var(--fm-border)] text-xs font-semibold text-[var(--fm-text)]">
                    <span>Alerts &amp; Exceptions ({totalAlertBadge})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        onNavigate('dashboard');
                      }}
                      className="text-[var(--accent)] font-medium hover:underline cursor-pointer"
                    >
                      Overview
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[var(--fm-border)]">
                    {visibleSmartAlerts.length > 0 && (
                      <div className="bg-[var(--fm-surface-sunken)]/60 divide-y divide-[var(--fm-border)]">
                        {visibleSmartAlerts.slice(0, 4).map((sa) => (
                          <button
                            key={sa.id}
                            type="button"
                            onClick={() => {
                              setAlertsOpen(false);
                              onOpenProduct(sa.product);
                            }}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--fm-surface-elevated)] flex items-center justify-between gap-2 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate text-[var(--fm-text)]">
                                {sa.product.sku} · {sa.product.name}
                              </div>
                              <div className="text-[11px] font-mono text-[var(--fm-text-muted)] mt-0.5">
                                {sa.daysUntilStockout <= 0.5 ? '<1d' : `${sa.daysUntilStockout.toFixed(1)}d`} left vs {sa.leadTimeDays}d LT · {sa.forecastModel}
                              </div>
                            </div>
                            <span
                              className={`text-[11px] font-mono font-semibold shrink-0 ${
                                sa.runsOutBeforeLeadTime ? 'text-[var(--fm-critical)]' : 'text-[var(--fm-warning)]'
                              }`}
                            >
                              {sa.runsOutBeforeLeadTime ? 'LT risk' : 'Forecast'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold text-[var(--fm-text-muted)]">
                      <span>ROP Exceptions ({alertProducts.length})</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAlertsOpen(false);
                          onNavigate('advisor');
                        }}
                        className="text-[var(--accent)] font-medium hover:underline cursor-pointer"
                      >
                        Advisor
                      </button>
                    </div>

                    {alertProducts.length ? (
                      alertProducts.map(({ p, m }) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setAlertsOpen(false);
                            onOpenProduct(p);
                          }}
                          className="w-full text-left px-3.5 py-2 hover:bg-[var(--fm-surface-elevated)] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate text-[var(--fm-text)]">
                              {p.sku} · {p.name}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--fm-text-muted)] mt-0.5">
                              {fmtInt(p.stock)} / ROP {fmtInt(m.rop)} {p.unit}
                            </div>
                          </div>
                          <StatusLabel status={m.status} />
                        </button>
                      ))
                    ) : (
                      <div className="p-4 text-xs text-[var(--fm-text-muted)] text-center">
                        All items are above reorder points.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Theme toggle */}
            <button
              type="button"
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} theme`}
              onClick={() => setSetting('theme', settings.theme === 'dark' ? 'light' : 'dark')}
              className="h-8 w-8 inline-flex items-center justify-center rounded-[7px] border border-[var(--fm-border)] text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {/* Shortcuts */}
            <button
              type="button"
              aria-label="Keyboard shortcuts"
              onClick={onOpenShortcuts}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-[7px] border border-[var(--fm-border)] text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] font-mono text-xs cursor-pointer"
            >
              ?
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-3.5 sm:p-5 lg:p-6 max-w-[1600px] w-full mx-auto focus:outline-none"
        >
          <div key={route} className="fm-route-enter">
            {children}
          </div>
          {route !== 'one-for-all' && (
            <RelatedModulesBar routeId={route} onNavigate={(r) => onNavigate(r as RouteId)} />
          )}
        </main>

        <footer className="max-w-[1600px] w-full mx-auto px-4 lg:px-6 py-3.5 border-t border-[var(--fm-border)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--fm-text-muted)] no-print">
          <span>FactoryMind · Industrial Intelligence. Better Decisions. Measurable Impact.</span>
          <span>
            Engineered by <span className="font-medium text-[var(--fm-text-secondary)]">Md Ibtashamur Rahman</span>
          </span>
        </footer>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
};
