import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Box,
  CheckCircle2,
  Compass,
  Database,
  Factory,
  History,
  PackageCheck,
  Plus,
  Sliders,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { DonutChart, LineChart } from '../components/charts/Charts';
import { DashboardSummaryCard } from '../components/dashboard/DashboardSummaryCard';
import { SmartAlertsPanel } from '../components/dashboard/SmartAlertsPanel';
import { RouteId } from '../components/layout/AppShell';
import { LazyFactory3DViewport } from '../components/three/LazyFactory3DViewport';
import {
  AlertBanner,
  Badge,
  Button,
  DatasetProvenanceIndicator,
  EmptyState,
  PageHeader,
  Panel,
  ProvenanceTag,
  StatCard,
  StatusDot,
  StatusLabel,
  TermTooltip,
} from '../components/ui/Primitives';
import { advisorAnalyse, advisorHealth, advisorPolicyFromSettings } from '../engine/advisor';
import { compactMoney, fmtCover, fmtInt, fmtMoney, fmtNum, relTime, shortDate } from '../engine/formatters';
import { lineBalanceRPW } from '../engine/linebal';
import { ASSEMBLY_3D_SPECS, ASSEMBLY_SKU_LIST, AssemblySku } from '../engine/threeSpecs';
import { computeOnboardingProgress, ONBOARDING_STEPS } from '../engine/uxHelpers';
import type { PlantRackProductInput, PlantStationInput } from '../engine/threeModels';
import { Product } from '../store/store';
import { useStore } from '../store/StoreContext';

const CAT_COLORS = ['#3984f7', '#21b58a', '#e9a23b', '#818cf8', '#38bdf8', '#e35d6a', '#64748b'];
const EMPTY_PLANT_PRODUCTS: PlantRackProductInput[] = [];
const EMPTY_PLANT_STATIONS: PlantStationInput[] = [];

export const DashboardPage: React.FC<{
  onNavigate: (r: RouteId) => void;
  onOpenProduct: (p: Product) => void;
  onAddProduct: () => void;
  onMoveStock: (p: Product, type: 'in' | 'out') => void;
  onInspect3D?: (sku?: string) => void;
  onOpenOnboarding?: () => void;
  onOpenHelp?: (topicId?: string) => void;
}> = ({ onNavigate, onOpenProduct, onAddProduct, onMoveStock, onInspect3D, onOpenOnboarding, onOpenHelp }) => {
  const {
    products,
    transactions,
    settings,
    setSetting,
    summary,
    datasetProvenance,
    lineBalance,
    factorySimConfig,
    actionLog,
    metricsOf,
    valueHistory,
    pushToast,
    smartAlertsResult,
    smartAlertHorizonDays,
    dismissedSmartAlertIds,
    setSmartAlertHorizonDays,
    dismissSmartAlert,
    restoreAllSmartAlerts,
  } = useStore();
  const [previewSku, setPreviewSku] = useState<AssemblySku>('ASM-CM200');
  const [previewExplode, setPreviewExplode] = useState<number>(0);

  const rows = useMemo(() => products.map((p) => ({ p, m: metricsOf(p) })), [products, metricsOf]);

  const handleDismissAlert = (id: string) => {
    dismissSmartAlert(id);
    pushToast({ type: 'info', message: 'Smart alert acknowledged.' });
  };

  const policy = useMemo(() => advisorPolicyFromSettings(settings), [settings]);
  const advisor = useMemo(() => advisorAnalyse(rows, transactions, policy), [rows, transactions, policy]);
  const health = useMemo(() => advisorHealth(rows, advisor.findings, advisor.totals, summary), [rows, advisor, summary]);

  const lineSnap = useMemo(
    () => lineBalanceRPW({ tasks: lineBalance.tasks, cycleTime: lineBalance.cycleTime }),
    [lineBalance]
  );

  const history = useMemo(() => valueHistory(30), [valueHistory]);
  const historyLabels = useMemo(() => history.map((h) => shortDate(h.ts)), [history]);
  const historyValues = useMemo(() => history.map((h) => h.value), [history]);

  const categorySegments = useMemo(() => {
    const entries = Object.entries(summary.byCategory).sort((a, b) => b[1] - a[1]);
    return entries.map(([label, value], i) => ({
      label,
      value,
      color: CAT_COLORS[i % CAT_COLORS.length],
    }));
  }, [summary.byCategory]);

  const actionQueue = useMemo(() => {
    const order = { out: 0, critical: 1, reorder: 2, ok: 3 };
    return rows
      .filter(({ m }) => m.status !== 'ok')
      .sort((a, b) => order[a.m.status] - order[b.m.status] || b.m.usageValue - a.m.usageValue);
  }, [rows]);

  const topUsage = useMemo(
    () => [...rows].sort((a, b) => b.m.usageValue - a.m.usageValue).slice(0, 6),
    [rows]
  );

  const healthyPct = summary.skuCount ? (summary.counts.ok / summary.skuCount) * 100 : 100;
  const onboardingProgress = computeOnboardingProgress(settings.onboardingCompletedSteps);
  const criticalCount = summary.counts.out + summary.counts.critical;
  const ltRiskCount = smartAlertsResult.alerts.filter((a) => a.runsOutBeforeLeadTime).length;
  const provKind =
    datasetProvenance.kind === 'custom'
      ? 'imported'
      : datasetProvenance.kind === 'empty'
        ? 'research'
        : 'demo';

  if (!products.length) {
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="Overview"
          title="Operational Command Center"
          description="Monitor inventory health, production utilization, energy status, alerts, and next recommended actions."
          actions={
            <Button variant="primary" size="sm" onClick={() => onNavigate('data-management')}>
              <Database className="h-3.5 w-3.5" /> Import Data
            </Button>
          }
        />
        <DatasetProvenanceIndicator provenance={datasetProvenance} onManage={() => onNavigate('data-management')} />
        <EmptyState
          title="No SKUs in workspace"
          message="Add your first part, map an ERP/Excel CSV spreadsheet, or restore the 17-SKU illustrative industrial demo dataset."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="primary" onClick={onAddProduct}>
                <Plus className="h-3.5 w-3.5" /> Add first SKU
              </Button>
              <Button variant="secondary" onClick={() => onNavigate('data-management')}>
                Open Data Management
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Command Center Header */}
      <PageHeader
        eyebrow="Overview · Command Center"
        title="Operational Status & Next Decisions"
        description="Real-time view computed strictly from your active workspace records. Simulated, forecast, and sample profiles are explicitly separated from verified factory inputs."
        provenance={
          <ProvenanceTag
            kind={provKind}
            label={
              datasetProvenance.kind === 'demo'
                ? 'Illustrative Demo Data'
                : datasetProvenance.kind === 'modified-demo'
                  ? 'Modified Demo Data'
                  : 'User-Imported Factory Data'
            }
          />
        }
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('data-management')}>
              <Database className="h-3.5 w-3.5" /> Data Hub
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('scenario-studio')}>
              <Sliders className="h-3.5 w-3.5" /> New Scenario
            </Button>
            <Button size="sm" variant="primary" onClick={() => onNavigate('factory-sim')}>
              <Factory className="h-3.5 w-3.5" /> Run Simulation
            </Button>
          </>
        }
      />

      {/* Executive Situation Brief (4 Questions) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <StatCard
          label="What is happening?"
          value={`${health.score}/100`}
          sub={`Portfolio health (${health.label}) · ${fmtNum(healthyPct, 0)}% healthy SKUs`}
          tone={health.score >= 85 ? 'good' : health.score >= 70 ? 'warn' : 'bad'}
          termKey="portfolioHealth"
        />
        <StatCard
          label="What is wrong?"
          value={criticalCount > 0 ? `${criticalCount} urgent SKU${criticalCount === 1 ? '' : 's'}` : '0 stockouts'}
          sub={`${summary.counts.out} out · ${summary.counts.critical} low · ${ltRiskCount} LT risk`}
          tone={criticalCount > 0 || ltRiskCount > 0 ? 'bad' : 'good'}
        />
        <StatCard
          label="What needs attention?"
          value={fmtMoney(advisor.totals.parkedCash)}
          sub={`Excess cash above ${policy.cover}mo cover · ${advisor.findings.length} findings`}
          tone={advisor.totals.parkedCash > 0 ? 'warn' : 'good'}
          termKey="parkedCash"
        />
        <StatCard
          label="Next best action"
          value={actionQueue.length ? actionQueue[0].p.sku : 'Review scenarios'}
          sub={
            actionQueue.length
              ? `Reorder ${fmtInt(actionQueue[0].m.suggestedOrderQty)} ${actionQueue[0].p.unit} (${actionQueue[0].m.status})`
              : 'All SKUs above ROP — test capacity'
          }
          tone={actionQueue.length ? 'warn' : 'good'}
        />
      </div>

      {/* Onboarding Checklist (collapsible / dismissible) */}
      {!settings.onboardingDismissed && (
        <section
          aria-label="Getting started checklist"
          data-testid="onboarding-banner"
          className="rounded-[12px] border border-[var(--fm-border)] bg-[var(--fm-surface)] px-4 py-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--fm-text)] flex flex-wrap items-center gap-2">
                <span>Onboarding Progress ({onboardingProgress.completed}/{onboardingProgress.total})</span>
                <Badge tone="primary" mono>{onboardingProgress.pct}%</Badge>
              </div>
              <p className="text-xs text-[var(--fm-text-secondary)] mt-0.5">
                Core engineering workflows complete automatically as you explore them.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onOpenOnboarding && (
                <Button size="sm" variant="primary" onClick={onOpenOnboarding}>
                  <Compass className="h-3.5 w-3.5" /> Guided Tour
                </Button>
              )}
              {onOpenHelp && (
                <Button size="sm" variant="secondary" onClick={() => onOpenHelp('help-dataset-origin')}>
                  <BookOpen className="h-3.5 w-3.5" /> Methodology
                </Button>
              )}
              <button
                type="button"
                aria-label="Dismiss onboarding banner"
                onClick={() => setSetting('onboardingDismissed', true)}
                className="p-1.5 rounded-[6px] text-[var(--fm-text-muted)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            {ONBOARDING_STEPS.map((step, idx) => {
              const done = (settings.onboardingCompletedSteps || []).includes(step.id);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onNavigate(step.route as RouteId)}
                  className={`text-left rounded-[8px] border px-2.5 py-2 transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    done
                      ? 'border-[var(--fm-success)]/35 bg-[var(--fm-success-soft)] text-[var(--fm-text)]'
                      : 'border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] hover:border-[var(--accent)]/50 text-[var(--fm-text)]'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block font-mono text-[10px] text-[var(--fm-text-muted)]">
                      Step {idx + 1} · {step.ctaLabel}
                    </span>
                    <span className="block text-[11px] font-medium truncate">{step.title}</span>
                  </span>
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--fm-success)] shrink-0" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--fm-text-muted)] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Operations Summary Card */}
      <DashboardSummaryCard onNavigate={onNavigate} onOpenProduct={onOpenProduct} />

      {/* Four Intelligence Domains Strip: Production / Workstation / Energy / Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel
          title="Workstation Utilization & Line Balance"
          subtitle={`Configured assembly line · Cycle time ${lineBalance.cycleTime}s · Assembly ${factorySimConfig.assemblySku}`}
          className="lg:col-span-7"
          actions={
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="ghost" onClick={() => onNavigate('line-balance')}>
                Line Balance <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          }
        >
          {lineSnap.valid && lineSnap.stations.length > 0 ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5 text-xs pb-2 border-b border-[var(--fm-border)]">
                <div>
                  <div className="text-[11px] text-[var(--fm-text-muted)]">Line Efficiency</div>
                  <div className="font-mono text-base font-semibold text-[var(--fm-text)]">
                    {fmtNum(lineSnap.efficiency, 1)}%
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--fm-text-muted)]">Workstations</div>
                  <div className="font-mono text-base font-semibold text-[var(--fm-text)]">
                    {lineSnap.stationCount} <span className="text-[11px] text-[var(--fm-text-muted)]">/ min {lineSnap.theoreticalMin}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[var(--fm-text-muted)]">Balance Delay</div>
                  <div className="font-mono text-base font-semibold text-[var(--fm-warning)]">
                    {fmtNum(lineSnap.balanceDelay, 1)}%
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                {lineSnap.stations.slice(0, 5).map((st) => {
                  const pct = Math.min(100, st.utilization);
                  const barTone =
                    pct >= 92 ? 'bg-[var(--fm-critical)]' : pct >= 78 ? 'bg-[var(--accent)]' : 'bg-[var(--fm-success)]';
                  return (
                    <div key={st.index} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-medium text-[var(--fm-text-secondary)]">
                          Station {st.index} <span className="font-mono text-[var(--fm-text-muted)]">({st.taskIds.join(', ')})</span>
                        </span>
                        <span className="font-mono tabular-nums text-[var(--fm-text)]">
                          {fmtNum(st.time, 1)}s / {lineBalance.cycleTime}s · {fmtNum(pct, 0)}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--fm-surface-sunken)] overflow-hidden">
                        <div className={`h-full rounded-full ${barTone} transition-all`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <AlertBanner
              tone="info"
              title="Line balancing configuration incomplete"
              message="Define valid cycle time and task precedence in Line Balancing to see workstation utilization."
              action={
                <Button size="sm" variant="secondary" onClick={() => onNavigate('line-balance')}>
                  Configure
                </Button>
              }
            />
          )}
        </Panel>

        <div className="lg:col-span-5 flex flex-col gap-4">
          <Panel
            title="Energy & Carbon Status"
            subtitle="Metered utility data status (never fabricated)"
            actions={
              <Button size="sm" variant="ghost" onClick={() => onNavigate('energy')}>
                Energy Lab <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            }
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-[8px] bg-[var(--fm-success-soft)] text-[var(--fm-success)] flex items-center justify-center shrink-0">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-[var(--fm-text)]">No Plant Meter CSV Connected</div>
                    <div className="text-[11px] text-[var(--fm-text-muted)]">Real kWh/unit requires utility interval uploads</div>
                  </div>
                </div>
                <Badge tone="neutral">Sample Ready</Badge>
              </div>
              <p className="text-xs text-[var(--fm-text-secondary)] leading-relaxed">
                Open <strong>Energy &amp; Carbon</strong> to inspect clearly labeled 24h illustrative schema profiles, test tariff-aware peak-shaving counterfactuals, or upload real sub-meter CSV logs aligned to UN SDG 9.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => onNavigate('energy')}>
                  <Zap className="h-3.5 w-3.5" /> Open Energy &amp; Carbon
                </Button>
                <Button size="sm" variant="secondary" onClick={() => onNavigate('data-management')}>
                  Upload Meter CSV
                </Button>
              </div>
            </div>
          </Panel>

          <Panel
            title="Recent Workspace Activity"
            subtitle="Audit trail of user actions and imports"
            actions={<StatusDot tone="success" label={`${actionLog.length} events`} />}
          >
            {actionLog.length > 0 ? (
              <div className="divide-y divide-[var(--fm-border)] max-h-40 overflow-y-auto -my-1">
                {actionLog.slice(0, 5).map((ev) => (
                  <div key={ev.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-[var(--fm-text)] truncate">{ev.action}</div>
                      <div className="text-[11px] text-[var(--fm-text-muted)] truncate">{ev.detail}</div>
                    </div>
                    <span className="font-mono text-[10px] text-[var(--fm-text-muted)] shrink-0">
                      {relTime(ev.ts)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-3 text-xs text-[var(--fm-text-muted)] flex items-center gap-2">
                <History className="h-3.5 w-3.5 shrink-0" />
                <span>Actions, CSV imports, and applied scenarios will appear here.</span>
              </div>
            )}
          </Panel>
        </div>
      </div>

      {/* Smart Alerts — Demand-Forecast Stockout Early Warning */}
      <SmartAlertsPanel
        result={smartAlertsResult}
        horizonDays={smartAlertHorizonDays}
        onHorizonChange={setSmartAlertHorizonDays}
        dismissedIds={dismissedSmartAlertIds}
        onDismiss={handleDismissAlert}
        onRestoreAll={restoreAllSmartAlerts}
        onOpenProduct={onOpenProduct}
        onMoveStock={onMoveStock}
        onNavigate={onNavigate}
      />

      {/* Valuation Trend + Category Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel
          title="30-day stock valuation trajectory"
          subtitle="Daily closing inventory value reconstructed from ledger movements"
          className="lg:col-span-8"
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate('ledger')}>
              Ledger <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        >
          <LineChart
            labels={historyLabels}
            height={230}
            formatValue={(v) => compactMoney(v)}
            series={[
              {
                name: 'Stock valuation',
                data: historyValues,
                area: true,
                color: '#3984f7',
              },
            ]}
          />
        </Panel>

        <Panel
          title="Capital by category"
          subtitle="Current on-hand cost allocation"
          className="lg:col-span-4"
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate('abc')}>
              Pareto <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        >
          <DonutChart
            segments={categorySegments}
            centerLabel="Total"
            centerValue={compactMoney(summary.stockValue)}
            formatValue={(v) => compactMoney(v)}
          />
        </Panel>
      </div>

      {/* Reorder Exception Queue + Top Usage Value */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel
          title="Prioritized replenishment queue"
          subtitle="Items at or below reorder point — ordered by urgency and annual spend"
          className="lg:col-span-7"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => onNavigate('advisor')}>
                <Sparkles className="h-3.5 w-3.5" /> Advisor ({advisor.findings.length})
              </Button>
              <Button size="sm" variant="primary" onClick={onAddProduct}>
                <Plus className="h-3.5 w-3.5" /> Add SKU
              </Button>
            </div>
          }
        >
          {actionQueue.length ? (
            <>
              <div className="md:hidden space-y-2.5">
                {actionQueue.map(({ p, m }) => (
                  <div
                    key={p.id}
                    className="rounded-[8px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(p)}
                        className="text-left min-w-0 hover:text-[var(--accent)] cursor-pointer"
                      >
                        <div className="text-xs font-semibold text-[var(--fm-text)] truncate">{p.name}</div>
                        <div className="font-mono text-[11px] text-[var(--fm-text-muted)]">{p.sku}</div>
                      </button>
                      <StatusLabel status={m.status} />
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono tabular-nums pt-1.5 border-t border-[var(--fm-border)]">
                      <div>
                        <span className="block font-sans text-[var(--fm-text-muted)]">On hand</span>
                        <span className="font-semibold text-[var(--fm-text)]">{fmtInt(p.stock)} {p.unit}</span>
                      </div>
                      <div>
                        <span className="block font-sans text-[var(--fm-text-muted)]">ROP</span>
                        <span className="text-[var(--fm-text-secondary)]">{fmtInt(m.rop)}</span>
                      </div>
                      <div>
                        <span className="block font-sans text-[var(--fm-text-muted)]">EOQ</span>
                        <span className="text-[var(--fm-text)] font-semibold">{fmtInt(m.suggestedOrderQty)}</span>
                      </div>
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button size="sm" variant="secondary" onClick={() => onMoveStock(p, 'in')}>
                        <PackageCheck className="h-3.5 w-3.5" /> Receive EOQ
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto -mx-4 px-4">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--fm-border)] text-left text-[11px] uppercase tracking-wide text-[var(--fm-text-muted)]">
                      <th scope="col" className="pb-2 font-medium">SKU / Item</th>
                      <th scope="col" className="pb-2 font-medium">Status</th>
                      <th scope="col" className="pb-2 font-medium text-right">On hand</th>
                      <th scope="col" className="pb-2 font-medium text-right">
                        <span className="inline-flex items-center justify-end gap-1">ROP <TermTooltip termKey="rop" /></span>
                      </th>
                      <th scope="col" className="pb-2 font-medium text-right">
                        <span className="inline-flex items-center justify-end gap-1">EOQ <TermTooltip termKey="eoq" /></span>
                      </th>
                      <th scope="col" className="pb-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--fm-border)]">
                    {actionQueue.map(({ p, m }) => (
                      <tr key={p.id} className="hover:bg-[var(--fm-surface-elevated)]/60">
                        <td className="py-2.5 pr-3">
                          <button
                            type="button"
                            onClick={() => onOpenProduct(p)}
                            className="text-left hover:text-[var(--accent)] cursor-pointer"
                          >
                            <div className="font-medium text-[var(--fm-text)]">{p.name}</div>
                            <div className="font-mono text-[11px] text-[var(--fm-text-muted)]">{p.sku}</div>
                          </button>
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusLabel status={m.status} />
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[var(--fm-text)]">
                          {fmtInt(p.stock)} {p.unit}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[var(--fm-text-muted)]">
                          {fmtInt(m.rop)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-[var(--fm-text-secondary)]">
                          {fmtInt(m.suggestedOrderQty)}
                        </td>
                        <td className="py-2.5 text-right">
                          <Button size="sm" variant="secondary" onClick={() => onMoveStock(p, 'in')}>
                            <PackageCheck className="h-3.5 w-3.5" /> Receive
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="py-6 text-center text-xs text-[var(--fm-text-muted)]">
              All {fmtInt(summary.skuCount)} SKUs sit above their safety stock and reorder thresholds.
            </div>
          )}
        </Panel>

        <Panel
          title="Top annual usage items"
          subtitle="Highest annual dollar consumption & stock cover"
          className="lg:col-span-5"
          actions={
            <Button size="sm" variant="ghost" onClick={() => onNavigate('inventory')}>
              Catalogue <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          }
        >
          <div className="md:hidden space-y-2">
            {topUsage.map(({ p, m }) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onOpenProduct(p)}
                className="w-full text-left rounded-[8px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] p-2.5 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--fm-text)] truncate">{p.name}</div>
                  <div className="font-mono text-[11px] text-[var(--fm-text-muted)]">{p.sku} · {fmtCover(m.monthsOfCover)} · {fmtNum(p.serviceLevel, 0)}% SL</div>
                </div>
                <div className="font-mono tabular-nums text-xs font-semibold text-[var(--fm-text)] shrink-0">
                  {fmtMoney(m.usageValue)}
                </div>
              </button>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto -mx-4 px-4">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-[var(--fm-border)] text-left text-[11px] uppercase tracking-wide text-[var(--fm-text-muted)]">
                  <th scope="col" className="pb-2 font-medium">SKU</th>
                  <th scope="col" className="pb-2 font-medium text-right">Annual usage</th>
                  <th scope="col" className="pb-2 font-medium text-right">
                    <span className="inline-flex items-center justify-end gap-1">Cover <TermTooltip termKey="cover" /></span>
                  </th>
                  <th scope="col" className="pb-2 font-medium text-right">
                    <span className="inline-flex items-center justify-end gap-1">SL <TermTooltip termKey="serviceLevel" /></span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--fm-border)]">
                {topUsage.map(({ p, m }) => (
                  <tr key={p.id} className="hover:bg-[var(--fm-surface-elevated)]/60">
                    <td className="py-2.5 pr-2">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(p)}
                        className="text-left hover:text-[var(--accent)] cursor-pointer"
                      >
                        <div className="font-medium text-[var(--fm-text)] truncate max-w-[180px]">
                          {p.name}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--fm-text-muted)]">{p.sku}</div>
                      </button>
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono tabular-nums font-medium text-[var(--fm-text)]">
                      {fmtMoney(m.usageValue)}
                    </td>
                    <td className="py-2.5 pr-2 text-right font-mono tabular-nums text-[var(--fm-text-muted)]">
                      {fmtCover(m.monthsOfCover)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-[var(--fm-text-muted)]">
                      {fmtNum(p.serviceLevel, 0)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {transactions.length > 0 && (
            <div className="mt-4 pt-3 border-t border-[var(--fm-border)] flex items-center justify-between gap-2 text-[11px] text-[var(--fm-text-muted)]">
              <span className="truncate flex items-center gap-1.5">
                <Activity className="h-3.5 w-3.5 shrink-0" />
                Latest ledger move: {transactions[0].note}
              </span>
              <span className="font-mono shrink-0">{relTime(transactions[0].ts)}</span>
            </div>
          )}
        </Panel>
      </div>

      {/* Interactive 3D Engineering Showcase */}
      <Panel
        title="3D Digital Twin & BOM Explorer"
        subtitle="Orbit live mechanical BOM assemblies, test exploded disassembly, or launch the full warehouse twin"
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            {ASSEMBLY_SKU_LIST.map((sku) => (
              <button
                key={sku}
                type="button"
                onClick={() => setPreviewSku(sku)}
                className={`px-2.5 py-1.5 min-h-[34px] sm:min-h-0 rounded-[6px] text-[11px] font-mono transition-colors cursor-pointer ${
                  previewSku === sku
                    ? 'bg-[var(--accent)] text-white'
                    : 'border border-[var(--fm-border-strong)] text-[var(--fm-text-secondary)] hover:text-[var(--fm-text)] hover:bg-[var(--fm-surface-elevated)]'
                }`}
              >
                {sku}
              </button>
            ))}
            <Button
              size="sm"
              variant="primary"
              onClick={() => (onInspect3D ? onInspect3D(previewSku) : onNavigate('models-3d'))}
            >
              <Box className="h-3.5 w-3.5" /> Open 3D Studio
            </Button>
          </div>
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-8">
            <LazyFactory3DViewport
              mode="assembly"
              assemblySku={previewSku}
              plantProducts={EMPTY_PLANT_PRODUCTS}
              plantStations={EMPTY_PLANT_STATIONS}
              explodeAmount={previewExplode}
              onExplodeChange={setPreviewExplode}
              finish="steel"
              theme={settings.theme}
              reduceMotion={Boolean(settings.reduceMotion)}
              compact
            />
          </div>
          <div className="lg:col-span-4 space-y-3">
            <div>
              <div className="font-mono text-xs text-[var(--accent)] font-semibold">{previewSku}</div>
              <h3 className="text-base font-semibold text-[var(--fm-text)] mt-0.5">
                {ASSEMBLY_3D_SPECS[previewSku].title}
              </h3>
              <p className="text-xs text-[var(--fm-text-secondary)] mt-1 leading-relaxed">
                {ASSEMBLY_3D_SPECS[previewSku].subtitle}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs border-y border-[var(--fm-border)] py-3">
              <div>
                <div className="text-[11px] text-[var(--fm-text-muted)]">Envelope</div>
                <div className="font-mono font-medium text-[var(--fm-text)] mt-0.5">
                  {ASSEMBLY_3D_SPECS[previewSku].dimensionsLabel}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[var(--fm-text-muted)]">Nominal Mass</div>
                <div className="font-mono font-medium text-[var(--fm-text)] mt-0.5">
                  {ASSEMBLY_3D_SPECS[previewSku].massLabel}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setPreviewExplode((v) => (v > 0.5 ? 0 : 0.85))}
              >
                {previewExplode > 0.5 ? 'Collapse Assembly' : 'Preview Exploded View'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => (onInspect3D ? onInspect3D(previewSku) : onNavigate('models-3d'))}
              >
                Full Plant Twin <ArrowRight className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => onNavigate('factory-sim')}
              >
                Factory Sim Lab <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
};
