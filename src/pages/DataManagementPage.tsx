import React, { useMemo, useRef, useState } from 'react';
import {
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  History,
  RotateCcw,
  ShieldCheck,
  Upload,
  Zap,
} from 'lucide-react';
import { RouteId } from '../components/layout/AppShell';
import { CsvMappingModal } from '../components/modals/CsvMappingModal';
import {
  AlertBanner,
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  PageHeader,
  Panel,
  ProvenanceTag,
  StatCard,
  downloadFile,
} from '../components/ui/Primitives';
import { OPEN_DATASET_CATALOG } from '../engine/energy';
import { fmtInt, relTime } from '../engine/formatters';
import { useStore } from '../store/StoreContext';

export const DataManagementPage: React.FC<{
  onNavigate: (r: RouteId) => void;
}> = ({ onNavigate }) => {
  const {
    products,
    transactions,
    actionLog,
    datasetProvenance,
    exportJSON,
    validateJSONImport,
    importJSON,
    exportProductsCSV,
    exportTransactionsCSV,
    csvTemplate,
    resetDemo,
    pushToast,
  } = useStore();

  const [mapperOpen, setMapperOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'success' | 'critical' | 'warning';
    title: string;
    detail: string;
  } | null>(null);
  const jsonRef = useRef<HTMLInputElement | null>(null);

  const diagnostics = useMemo(() => {
    const skuSet = new Set<string>();
    let duplicateSkus = 0;
    let missingHistory = 0;
    let zeroOrNegCost = 0;
    let missingLeadTime = 0;
    let bomCount = 0;
    let missingTimestamps = 0;

    for (const p of products) {
      const k = p.sku.trim().toUpperCase();
      if (skuSet.has(k)) duplicateSkus++;
      else skuSet.add(k);
      if (!Array.isArray(p.demandHistory) || p.demandHistory.length < 3) missingHistory++;
      if (!(p.unitCost > 0)) zeroOrNegCost++;
      if (!(p.leadTime > 0)) missingLeadTime++;
      if (Array.isArray(p.bom) && p.bom.length > 0) bomCount++;
    }

    for (const tx of transactions) {
      if (!Number.isFinite(tx.ts) || tx.ts <= 0) missingTimestamps++;
    }

    const totalChecks = products.length * 3 + Math.max(1, transactions.length);
    const totalIssues = duplicateSkus + missingHistory + zeroOrNegCost + missingLeadTime + missingTimestamps;
    const score = products.length ? Math.max(0, Math.round(((totalChecks - totalIssues) / totalChecks) * 100)) : 0;

    return {
      duplicateSkus,
      missingHistory,
      zeroOrNegCost,
      missingLeadTime,
      bomCount,
      missingTimestamps,
      totalIssues,
      score,
    };
  }, [products, transactions]);

  const handleJsonRestore = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const raw = String(reader.result || '');
      const validation = validateJSONImport(raw);
      if (!validation.valid) {
        setStatusMessage({
          tone: 'critical',
          title: `JSON backup "${file.name}" rejected`,
          detail: validation.errors.map((err) => `${err.path}: ${err.message}`).slice(0, 3).join(' · '),
        });
        pushToast({ type: 'error', message: validation.errors[0]?.message || 'Invalid JSON backup.' });
        return;
      }
      try {
        const count = importJSON(raw);
        setStatusMessage({
          tone: 'success',
          title: `Workspace restored from ${file.name}`,
          detail: `${count} SKUs and ${validation.transactionCount} ledger movements loaded (schema v${validation.schemaVersion}).`,
        });
        pushToast({ type: 'success', message: `Restored ${count} SKUs from backup.` });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to import JSON backup.';
        setStatusMessage({ tone: 'critical', title: 'Import failed', detail: msg });
        pushToast({ type: 'error', message: msg });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const provKind =
    datasetProvenance.kind === 'custom'
      ? 'imported'
      : datasetProvenance.kind === 'empty'
        ? 'research'
        : 'demo';

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Settings · Data Management"
        title="Data Ingestion, Quality Diagnostics & Provenance"
        description="Import messy ERP/Excel CSV spreadsheets, verify timestamps, missing values, and duplicates, and track exact provenance across demo, research, simulated, and factory datasets."
        provenance={
          <ProvenanceTag
            kind={provKind}
            label={
              datasetProvenance.kind === 'demo'
                ? 'Illustrative Demo Data'
                : datasetProvenance.kind === 'modified-demo'
                  ? 'Modified Demo Data'
                  : datasetProvenance.kind === 'custom'
                    ? 'User-Imported Factory Data'
                    : 'Empty Workspace'
            }
          />
        }
        actions={
          <>
            <Button size="sm" variant="primary" onClick={() => setMapperOpen(true)}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Map ERP / Excel CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onNavigate('energy')}>
              <Zap className="h-3.5 w-3.5" /> Upload Meter CSV
            </Button>
          </>
        }
      />

      {statusMessage && (
        <AlertBanner
          tone={statusMessage.tone}
          title={statusMessage.title}
          message={statusMessage.detail}
          action={
            <Button size="sm" variant="ghost" onClick={() => setStatusMessage(null)}>
              Dismiss
            </Button>
          }
        />
      )}

      {/* Quality KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <StatCard
          label="Data Quality Score"
          value={products.length ? `${diagnostics.score}%` : '—'}
          sub={`${diagnostics.totalIssues} detected issue${diagnostics.totalIssues === 1 ? '' : 's'}`}
          tone={!products.length ? 'neutral' : diagnostics.score >= 95 ? 'good' : diagnostics.score >= 80 ? 'warn' : 'bad'}
        />
        <StatCard
          label="Active SKU Records"
          value={fmtInt(products.length)}
          sub={`${fmtInt(diagnostics.bomCount)} BOM assemblies`}
          tone={products.length > 0 ? 'good' : 'neutral'}
        />
        <StatCard
          label="Ledger Events"
          value={fmtInt(transactions.length)}
          sub={`${diagnostics.missingTimestamps} invalid timestamps`}
          tone={diagnostics.missingTimestamps > 0 ? 'bad' : 'good'}
        />
        <StatCard
          label="Duplicate SKUs"
          value={fmtInt(diagnostics.duplicateSkus)}
          sub={`${diagnostics.missingHistory} short histories · ${diagnostics.zeroOrNegCost} cost flags`}
          tone={diagnostics.duplicateSkus > 0 ? 'bad' : 'good'}
        />
      </div>

      {/* Ingestion & Backup Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel
          title="Spreadsheet & ERP Data Ingestion"
          subtitle="Runs entirely in your browser — no external server uploads required"
        >
          <div className="space-y-3 text-xs text-[var(--fm-text-secondary)]">
            <p className="leading-relaxed">
              Export your inventory table from Excel, Odoo, ERPNext, Tally, or Google Sheets as CSV/TSV and use the interactive column mapper to preview headers, units, duplicate SKU checks, and monthly demand conversions before committing.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={() => setMapperOpen(true)}>
                <FileSpreadsheet className="h-3.5 w-3.5" /> Open Column Mapper
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => downloadFile('factorymind-sku-template.csv', csvTemplate(), 'text/csv;charset=utf-8')}
              >
                <Download className="h-3.5 w-3.5" /> Download CSV Template
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => downloadFile('factorymind-inventory.csv', exportProductsCSV(), 'text/csv;charset=utf-8')}
              >
                <Download className="h-3.5 w-3.5" /> Export SKUs CSV
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => downloadFile('factorymind-ledger.csv', exportTransactionsCSV(), 'text/csv;charset=utf-8')}
              >
                <Download className="h-3.5 w-3.5" /> Export Ledger CSV
              </Button>
            </div>
          </div>
        </Panel>

        <Panel
          title="Full Workspace Backup & Restore"
          subtitle="Schema-validated JSON snapshot including products, BOMs, ledger, scenarios & settings"
        >
          <div className="space-y-3 text-xs text-[var(--fm-text-secondary)]">
            <p className="leading-relaxed">
              Export a complete reproducible workspace snapshot for peer review, competition judging, or cross-device transfer. Restores validate types, duplicate IDs, and bounds before replacing your current state.
            </p>
            <div className="flex flex-wrap gap-2">
              <input ref={jsonRef} type="file" accept=".json,application/json" className="hidden" onChange={handleJsonRestore} />
              <Button
                size="sm"
                variant="primary"
                onClick={() => downloadFile('factorymind-workspace.json', exportJSON(), 'application/json')}
              >
                <Download className="h-3.5 w-3.5" /> Export JSON Snapshot
              </Button>
              <Button size="sm" variant="secondary" onClick={() => jsonRef.current?.click()}>
                <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
              </Button>
              <Button size="sm" variant="danger" onClick={() => setConfirmReset(true)}>
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
              </Button>
            </div>
          </div>
        </Panel>
      </div>

      {/* Diagnostic Checks */}
      <Panel
        title="Data Quality & Readiness Checks"
        subtitle="Automatic validation executed against active workspace records"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[
            { label: 'SKU Uniqueness', count: diagnostics.duplicateSkus, hint: 'Zero duplicate SKU identifiers' },
            { label: 'Demand History Depth', count: diagnostics.missingHistory, hint: 'At least 3 periods recommended for forecasting' },
            { label: 'Positive Unit Cost', count: diagnostics.zeroOrNegCost, hint: 'Required for EOQ/ABC & valuation math' },
            { label: 'Lead Time Defined', count: diagnostics.missingLeadTime, hint: 'Required for ROP & safety stock' },
            { label: 'Ledger Timestamps', count: diagnostics.missingTimestamps, hint: 'Valid epoch timestamps for 30d trajectory' },
            { label: 'BOM Assemblies', count: 0, custom: `${diagnostics.bomCount} defined`, hint: 'Multi-level MRP & 3D assembly links' },
          ].map((chk) => {
            const ok = chk.count === 0;
            return (
              <div
                key={chk.label}
                className="rounded-[10px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] px-3.5 py-3 flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[var(--fm-text)]">{chk.label}</div>
                  <div className="text-[11px] text-[var(--fm-text-muted)] mt-0.5">{chk.hint}</div>
                </div>
                <Badge tone={ok ? 'success' : 'warning'} mono>
                  {chk.custom ?? (ok ? 'Pass' : `${chk.count} flag`)}
                </Badge>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Provenance Classification Policy */}
      <Panel
        title="Provenance Taxonomy & Truthfulness Policy"
        subtitle="FactoryMind separates illustrative, public research, simulated, and verified real-world data"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { tag: <ProvenanceTag kind="demo" />, desc: 'Preloaded 17-SKU catalogue & 24h energy schema profiles for immediate exploration. Never cited as real factory results.' },
            { tag: <ProvenanceTag kind="research" />, desc: 'Open benchmark datasets listed below with explicit DOI/source, license, attribution, and measurement interval.' },
            { tag: <ProvenanceTag kind="imported" />, desc: 'Spreadsheets and utility meter CSVs uploaded by the user and processed locally in the browser.' },
            { tag: <ProvenanceTag kind="simulated" />, desc: 'Discrete-event simulation, Monte Carlo, and Scenario Studio outputs driven by deterministic PRNG seeds.' },
            { tag: <Badge tone="primary">Model Prediction</Badge>, desc: 'Out-of-sample forecasts and rolling-origin error bands generated by the 12 forecasting algorithms.' },
            { tag: <ProvenanceTag kind="verified" />, desc: 'Reserved strictly for measured post-deployment pilot outcomes recorded with plant partners.' },
          ].map((item, idx) => (
            <div key={idx} className="rounded-[10px] border border-[var(--fm-border)] bg-[var(--fm-surface-sunken)] p-3 space-y-2">
              {item.tag}
              <p className="text-[11px] text-[var(--fm-text-secondary)] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </Panel>

      {/* Open Dataset Catalog */}
      <Panel
        title="Verified Public Research Dataset Catalog"
        subtitle="Retains source, license, attribution, and measurement interval for independent review"
      >
        <DataTable
          rows={OPEN_DATASET_CATALOG as unknown as Array<Record<string, unknown>>}
          rowKey={(r) => String(r.id)}
          searchText={(r) => `${r.name} ${r.doi} ${r.license} ${r.fit}`}
          searchPlaceholder="Filter datasets…"
          columns={[
            {
              key: 'name',
              header: 'Dataset & Intended Use',
              sortValue: (r) => String(r.name),
              render: (r) => (
                <div className="max-w-md">
                  <div className="font-medium text-[var(--fm-text)]">{String(r.name)}</div>
                  <div className="text-[11px] text-[var(--fm-text-muted)] mt-0.5">{String(r.fit)}</div>
                </div>
              ),
            },
            {
              key: 'license',
              header: 'License',
              render: (r) => <Badge tone="neutral">{String(r.license)}</Badge>,
            },
            {
              key: 'type',
              header: 'Classification',
              render: (r) => {
                const isSynthetic = String(r.type).toUpperCase().includes('SYNTHETIC');
                return (
                  <Badge tone={isSynthetic ? 'warning' : 'success'}>
                    {isSynthetic ? 'Synthetic Public' : 'Real Public'}
                  </Badge>
                );
              },
            },
            {
              key: 'doi',
              header: 'DOI / Reference',
              align: 'right',
              render: (r) => (
                <a
                  href={`https://doi.org/${String(r.doi)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent)] hover:underline whitespace-nowrap"
                >
                  {String(r.doi)} <ExternalLink className="h-3 w-3" />
                </a>
              ),
            },
          ]}
        />
      </Panel>

      {/* Import & Action History */}
      <Panel
        title="Import & Workspace Audit Log"
        subtitle="Chronological history of imports, applied scenarios, and edits"
        actions={<Database className="h-4 w-4 text-[var(--fm-text-muted)]" />}
      >
        {actionLog.length > 0 ? (
          <div className="divide-y divide-[var(--fm-border)] max-h-64 overflow-y-auto">
            {actionLog.slice(0, 20).map((ev) => (
              <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0 flex items-center gap-2.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--fm-success)] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--fm-text)] truncate">{ev.action}</div>
                    <div className="text-[11px] text-[var(--fm-text-muted)] truncate">{ev.detail}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone="neutral">{ev.category}</Badge>
                  <span className="font-mono text-[10px] text-[var(--fm-text-muted)]">{relTime(ev.ts)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-[var(--fm-text-muted)] flex flex-col items-center gap-2">
            <History className="h-4 w-4" />
            <span>No imports or workspace changes recorded in this session yet.</span>
          </div>
        )}
      </Panel>

      <CsvMappingModal open={mapperOpen} onClose={() => setMapperOpen(false)} />
      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        danger
        title="Reset workspace to 17-SKU demo dataset?"
        message="This replaces your current catalogue and ledger with the illustrative demo dataset. Export a JSON snapshot first if you want to keep your edits."
        confirmLabel="Reset to Demo"
        onConfirm={() => {
          resetDemo();
          pushToast({ type: 'success', message: 'Workspace reset to the illustrative demo dataset.' });
          setStatusMessage({
            tone: 'warning',
            title: 'Demo dataset restored',
            detail: 'Active workspace now contains the 17 illustrative demo SKUs.',
          });
        }}
      />
    </div>
  );
};
