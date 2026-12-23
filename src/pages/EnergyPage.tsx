import React, { useMemo, useRef, useState } from 'react';
import { Download, Leaf, Upload } from 'lucide-react';
import { BarChart, LineChart } from '../components/charts/Charts';
import {
  Button,
  downloadFile,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Panel,
  ProvenanceTag,
  SegmentedControl,
  Select,
  StatCard,
} from '../components/ui/Primitives';
import {
  analyzeEnergyReadings,
  ENERGY_DATASET_PRESETS,
  EnergyReading,
  exportEnergyReportCSV,
  GRID_EMISSION_PRESETS,
  OPEN_DATASET_CATALOG,
  parseEnergyCSV,
} from '../engine/energy';
import { fmtInt, fmtMoney, fmtNum } from '../engine/formatters';
import { useStore } from '../store/StoreContext';

type EnergyTab = 'overview' | 'assets' | 'import';

const SAMPLE_METER_CSV = `timestamp,kwh,units,asset,power_factor
08:00,48.5,32,CNC Bay,0.91
09:00,62.0,40,CNC Bay,0.90
10:00,79.4,44,Induction Cell,0.86
11:00,84.2,46,Induction Cell,0.85
12:00,42.0,18,Packaging Line,0.89
13:00,65.5,38,CNC Bay,0.91
14:00,76.8,42,Induction Cell,0.87
15:00,81.0,43,Induction Cell,0.86
16:00,59.2,35,Assembly Line,0.92
17:00,34.0,22,Packaging Line,0.90`;

export const EnergyPage: React.FC = () => {
  const { pushToast, recordAction } = useStore();
  const [tab, setTab] = useState<EnergyTab>('overview');
  const [presetId, setPresetId] = useState<string>(ENERGY_DATASET_PRESETS[0].id);
  const [customReadings, setCustomReadings] = useState<EnergyReading[] | null>(null);
  const [customSourceLabel, setCustomSourceLabel] = useState<string>('');
  const [csvText, setCsvText] = useState<string>('');
  const [csvError, setCsvError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activePreset = useMemo(
    () => ENERGY_DATASET_PRESETS.find((p) => p.id === presetId) || ENERGY_DATASET_PRESETS[0],
    [presetId]
  );

  const [emissionFactor, setEmissionFactor] = useState<number>(activePreset.defaultEmissionFactorKgPerKwh);
  const [offPeakRate, setOffPeakRate] = useState<number>(activePreset.defaultOffPeakRate);
  const [peakRate, setPeakRate] = useState<number>(activePreset.defaultPeakRate);
  const [demandCharge, setDemandCharge] = useState<number>(activePreset.defaultDemandChargePerKw);
  const [peakStartHour, setPeakStartHour] = useState<number>(9);
  const [peakEndHour, setPeakEndHour] = useState<number>(18);
  const [shiftablePeakPct, setShiftablePeakPct] = useState<number>(15);

  const handleSelectPreset = (id: string) => {
    const next = ENERGY_DATASET_PRESETS.find((p) => p.id === id) || ENERGY_DATASET_PRESETS[0];
    setPresetId(next.id);
    setCustomReadings(null);
    setCustomSourceLabel('');
    setEmissionFactor(next.defaultEmissionFactorKgPerKwh);
    setOffPeakRate(next.defaultOffPeakRate);
    setPeakRate(next.defaultPeakRate);
    setDemandCharge(next.defaultDemandChargePerKw);
  };

  const activeReadings = customReadings ?? activePreset.readings;
  const isUploaded = customReadings !== null;

  const analysis = useMemo(
    () =>
      analyzeEnergyReadings(activeReadings, {
        emissionFactorKgPerKwh: emissionFactor,
        offPeakRatePerKwh: offPeakRate,
        peakRatePerKwh: peakRate,
        demandChargePerKw: demandCharge,
        peakStartHour,
        peakEndHour,
        shiftablePeakPct,
        intervalHours: 1,
      }),
    [activeReadings, emissionFactor, offPeakRate, peakRate, demandCharge, peakStartHour, peakEndHour, shiftablePeakPct]
  );

  const handleParseCsv = (raw: string, sourceLabel: string) => {
    const res = parseEnergyCSV(raw);
    if (res.error) {
      setCsvError(res.error);
      pushToast({ type: 'error', message: res.error });
      return;
    }
    setCsvError(null);
    setCustomReadings(res.readings);
    setCustomSourceLabel(sourceLabel);
    setTab('overview');
    recordAction('settings', 'Imported energy meter CSV', `${res.readings.length} interval rows from ${sourceLabel}`, 'energy');
    pushToast({
      type: res.skippedRows > 0 ? 'warn' : 'success',
      message: `Loaded ${res.readings.length} energy intervals${res.skippedRows ? ` (${res.skippedRows} skipped)` : ''}.`,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      setCsvText(content);
      handleParseCsv(content, file.name);
    };
    reader.onerror = () => {
      pushToast({ type: 'error', message: `Could not read "${file.name}".` });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCSV = () => {
    if (!analysis.valid) return;
    downloadFile('factorymind-energy-report.csv', exportEnergyReportCSV(activeReadings, analysis), 'text/csv;charset=utf-8');
    pushToast({ type: 'success', message: 'Downloaded Energy & Carbon CSV report.' });
  };

  const handleExportJSON = () => {
    if (!analysis.valid) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      provenance: isUploaded ? 'user-uploaded' : activePreset.provenance,
      source: isUploaded ? customSourceLabel : activePreset.sourceTitle,
      license: isUploaded ? 'User Data' : activePreset.license,
      config: {
        emissionFactorKgPerKwh: emissionFactor,
        offPeakRatePerKwh: offPeakRate,
        peakRatePerKwh: peakRate,
        demandChargePerKw: demandCharge,
        peakWindow: `${peakStartHour}:00-${peakEndHour}:00`,
        shiftablePeakPct,
      },
      metrics: analysis,
    };
    downloadFile('factorymind-energy-analysis.json', JSON.stringify(payload, null, 2), 'application/json');
    pushToast({ type: 'success', message: 'Downloaded Energy & Carbon JSON artifact.' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operations · Energy & Carbon Intelligence"
        title={isUploaded ? `Uploaded Meter Log: ${customSourceLabel}` : activePreset.name}
        description="Tariff-aware load curves, kWh/unit energy intensity, peak-shaving counterfactuals, and CO₂e estimates aligned with UN SDG 9 (Targets 9.3 & 9.4)."
        provenance={
          <ProvenanceTag
            kind={isUploaded ? 'imported' : 'demo'}
            label={isUploaded ? 'User-Uploaded Meter CSV' : `Illustrative 24h Schema Sample · ${activePreset.license}`}
          />
        }
        actions={
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <div className="w-full sm:w-64">
              <Select
                aria-label="Choose energy dataset profile"
                value={isUploaded ? '__custom__' : presetId}
                onChange={(e) => {
                  if (e.target.value !== '__custom__') handleSelectPreset(e.target.value);
                }}
              >
                {ENERGY_DATASET_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.shortLabel}
                  </option>
                ))}
                {isUploaded && <option value="__custom__">Uploaded: {customSourceLabel}</option>}
              </Select>
            </div>
            <Button size="sm" variant="secondary" onClick={handleExportCSV} disabled={!analysis.valid} className="whitespace-nowrap">
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={handleExportJSON} disabled={!analysis.valid} className="whitespace-nowrap">
              <Download className="h-3.5 w-3.5" /> JSON
            </Button>
          </div>
        }
      />

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Energy"
          value={`${fmtNum(analysis.totalKwh, 1)} kWh`}
          sub={`${analysis.readingCount} intervals · Load factor ${fmtNum(analysis.loadFactor * 100, 1)}%`}
        />
        <StatCard
          label="Energy Intensity"
          value={
            analysis.energyIntensityKwhPerUnit != null
              ? `${fmtNum(analysis.energyIntensityKwhPerUnit, 2)} kWh/u`
              : 'No output data'
          }
          sub={`${fmtInt(analysis.totalUnits)} units produced`}
          tone={analysis.energyIntensityKwhPerUnit != null ? 'good' : 'neutral'}
        />
        <StatCard
          label="Estimated Emissions"
          value={`${fmtNum(analysis.totalCo2Kg, 1)} kg`}
          sub={
            analysis.co2PerUnitKg != null
              ? `${fmtNum(analysis.co2PerUnitKg, 2)} kg CO₂e / unit`
              : `Factor ${fmtNum(emissionFactor, 3)} kg/kWh`
          }
          tone="warn"
        />
        <StatCard
          label="Tariff & Peak Cost"
          value={fmtMoney(analysis.totalCost)}
          sub={`Peak ${fmtNum(analysis.peakKw, 1)} kW · Shave est. ${fmtMoney(analysis.projectedTotalSavings)}`}
          tone={analysis.projectedTotalSavings > 0 ? 'good' : 'neutral'}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl
          ariaLabel="Energy module views"
          value={tab}
          onChange={(v) => setTab(v as EnergyTab)}
          options={[
            { value: 'overview', label: 'Load & Peak Shaving' },
            { value: 'assets', label: 'Asset & Line Breakdown' },
            { value: 'import', label: 'Import Meter CSV & Sources' },
          ]}
        />
      </div>

      {!analysis.valid ? (
        <EmptyState
          title="No energy intervals loaded"
          message={analysis.reason || 'Select a preset profile or upload a meter CSV to begin analysis.'}
          action={
            <Button variant="primary" size="sm" onClick={() => setTab('import')}>
              Import Meter CSV
            </Button>
          }
        />
      ) : tab === 'overview' ? (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <div className="xl:col-span-2 space-y-4">
            <Panel
              title="Hourly Load Curve & Production Output"
              subtitle={
                isUploaded
                  ? `Showing ${analysis.readingCount} imported intervals`
                  : activePreset.caveat
              }
            >
              <LineChart
                labels={analysis.hourlyProfile.map((p) => p.label)}
                series={[
                  {
                    name: 'Consumption (kWh)',
                    data: analysis.hourlyProfile.map((p) => p.kwh),
                    color: '#10b981',
                    area: true,
                  },
                ]}
                referenceLines={[
                  {
                    value: analysis.avgKw,
                    label: `Avg ${fmtNum(analysis.avgKw, 1)} kW`,
                    color: '#64748b',
                  },
                  {
                    value: analysis.peakKw,
                    label: `Peak ${fmtNum(analysis.peakKw, 1)} kW`,
                    color: '#ef4444',
                  },
                ]}
                yMinZero
                height={250}
                formatValue={(v) => `${fmtNum(v, 0)}`}
                caption="Hourly electricity consumption (kWh) with average and peak demand reference lines."
              />
            </Panel>

            <Panel
              title="Deterministic Recommendations"
              subtitle="Calculated strictly from the active meter readings, tariff, and power-factor inputs."
            >
              <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {analysis.recommendations.map((rec, i) => (
                  <li key={i} className="pb-2 border-b border-slate-100 dark:border-slate-700/55 last:border-b-0 last:pb-0">
                    {rec}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel
              title="Tariff & Carbon Assumptions"
              subtitle="Adjust to match your utility bill and regional grid mix."
            >
              <div className="space-y-3">
                <Field label="Grid Emission Factor Preset">
                  <Select
                    aria-label="Grid emission factor preset"
                    value={
                      GRID_EMISSION_PRESETS.find((g) => Math.abs(g.kgCo2PerKwh - emissionFactor) < 0.001)?.id || 'custom'
                    }
                    onChange={(e) => {
                      const found = GRID_EMISSION_PRESETS.find((g) => g.id === e.target.value);
                      if (found) setEmissionFactor(found.kgCo2PerKwh);
                    }}
                  >
                    {GRID_EMISSION_PRESETS.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label} ({g.kgCo2PerKwh} kg/kWh)
                      </option>
                    ))}
                    <option value="custom">Custom factor</option>
                  </Select>
                </Field>

                <div className="grid grid-cols-2 gap-2.5">
                  <Field label="kg CO₂e / kWh">
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={emissionFactor}
                      onChange={(e) => setEmissionFactor(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </Field>
                  <Field label="Demand ($/kW)">
                    <Input
                      type="number"
                      step="0.5"
                      min="0"
                      value={demandCharge}
                      onChange={(e) => setDemandCharge(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </Field>
                  <Field label="Off-Peak ($/kWh)">
                    <Input
                      type="number"
                      step="0.005"
                      min="0"
                      value={offPeakRate}
                      onChange={(e) => setOffPeakRate(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </Field>
                  <Field label="Peak ($/kWh)">
                    <Input
                      type="number"
                      step="0.005"
                      min="0"
                      value={peakRate}
                      onChange={(e) => setPeakRate(Math.max(0, Number(e.target.value) || 0))}
                    />
                  </Field>
                  <Field label="Peak Start (hr)">
                    <Input
                      type="number"
                      min="0"
                      max="23"
                      value={peakStartHour}
                      onChange={(e) => setPeakStartHour(Math.max(0, Math.min(23, Number(e.target.value) || 0)))}
                    />
                  </Field>
                  <Field label="Peak End (hr)">
                    <Input
                      type="number"
                      min="1"
                      max="24"
                      value={peakEndHour}
                      onChange={(e) => setPeakEndHour(Math.max(1, Math.min(24, Number(e.target.value) || 18)))}
                    />
                  </Field>
                </div>
              </div>
            </Panel>

            <Panel
              title="Peak-Shaving Counterfactual"
              subtitle="Estimate cost & demand impact by rescheduling flexible loads off-peak."
            >
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="shift-peak-slider" className="font-medium text-slate-700 dark:text-slate-200">
                      Peak load shifted off-peak
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-[var(--accent)]">
                      {shiftablePeakPct}%
                    </span>
                  </div>
                  <input
                    id="shift-peak-slider"
                    type="range"
                    min="0"
                    max="40"
                    step="5"
                    value={shiftablePeakPct}
                    onChange={(e) => setShiftablePeakPct(Number(e.target.value))}
                    className="w-full accent-[var(--accent)]"
                  />
                </div>

                <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-600 dark:text-slate-300">Shifted energy</dt>
                    <dd className="font-mono tabular-nums font-medium">{fmtNum(analysis.projectedShiftedKwh, 1)} kWh</dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-600 dark:text-slate-300">Shaved peak demand</dt>
                    <dd className="font-mono tabular-nums font-medium">{fmtNum(analysis.projectedShavedKw, 1)} kW</dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-600 dark:text-slate-300">Energy tariff savings</dt>
                    <dd className="font-mono tabular-nums font-medium">{fmtMoney(analysis.projectedTariffSavings)}</dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-600 dark:text-slate-300">Demand charge savings</dt>
                    <dd className="font-mono tabular-nums font-medium">{fmtMoney(analysis.projectedDemandSavings)}</dd>
                  </div>
                  <div className="flex justify-between py-1.5 font-semibold text-[var(--fm-success)]">
                    <dt>Total cycle savings</dt>
                    <dd className="font-mono tabular-nums">{fmtMoney(analysis.projectedTotalSavings)}</dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-slate-600 dark:text-slate-300">Est. CO₂e avoided (cleaner off-peak)</dt>
                    <dd className="font-mono tabular-nums">{fmtNum(analysis.projectedCo2AvoidedKg, 2)} kg</dd>
                  </div>
                </dl>
              </div>
            </Panel>
          </div>
        </div>
      ) : tab === 'assets' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Panel title="Energy Share by Asset / Line" subtitle="Total electricity consumed per assigned production zone.">
            <BarChart
              labels={analysis.assetBreakdown.map((a) => a.asset)}
              series={[
                {
                  name: 'kWh',
                  data: analysis.assetBreakdown.map((a) => a.kwh),
                  color: '#10b981',
                },
              ]}
              horizontal
              height={240}
              formatValue={(v) => `${fmtNum(v, 0)} kWh`}
              caption="Electricity consumption grouped by production asset or line."
            />
          </Panel>

          <Panel title="Asset Efficiency Table" subtitle="Compare kWh/unit, peak kW, cost, and CO₂e attribution.">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/55 text-left text-[11px] text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Asset</th>
                    <th className="py-2 px-2 text-right font-medium">kWh</th>
                    <th className="py-2 px-2 text-right font-medium">Share</th>
                    <th className="py-2 px-2 text-right font-medium">kWh/u</th>
                    <th className="py-2 px-2 text-right font-medium">CO₂e (kg)</th>
                    <th className="py-2 pl-2 text-right font-medium">Energy $</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {analysis.assetBreakdown.map((a) => (
                    <tr key={a.asset} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100">{a.asset}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(a.kwh, 1)}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(a.sharePct, 1)}%</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">
                        {a.kwhPerUnit != null ? fmtNum(a.kwhPerUnit, 2) : '—'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums">{fmtNum(a.co2Kg, 1)}</td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums">{fmtMoney(a.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel
              title="Upload or Paste Meter CSV"
              subtitle="Accepts timestamp, kwh/energy/usage_kwh, units/output, asset/machine, and power_factor columns."
              actions={
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setCsvText(SAMPLE_METER_CSV);
                      setCsvError(null);
                    }}
                  >
                    Load Sample CSV
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => fileRef.current?.click()}>
                    <Upload className="h-3.5 w-3.5" /> Upload File
                  </Button>
                  <input ref={fileRef} type="file" accept=".csv,text/csv,.tsv,.txt" className="hidden" onChange={handleFileUpload} />
                </div>
              }
            >
              <div className="space-y-3">
                <textarea
                  aria-label="Paste meter CSV rows"
                  rows={8}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={SAMPLE_METER_CSV}
                  className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101827] p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100"
                />
                {csvError && <p className="text-xs text-[var(--fm-critical)]">{csvError}</p>}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Processed locally in your browser — nothing leaves your device.
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={!csvText.trim()}
                    onClick={() => handleParseCsv(csvText, 'Pasted meter CSV')}
                  >
                    Analyze Meter CSV
                  </Button>
                </div>
              </div>
            </Panel>

            <Panel
              title="SDG 9 Alignment & Hult Prize Positioning"
              subtitle="Primary focus: UN SDG 9 (Industry, Innovation & Infrastructure) · Targets 9.3 & 9.4."
            >
              <div className="space-y-3 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                <div className="flex items-start gap-2.5">
                  <Leaf className="h-4 w-4 text-[var(--fm-success)] shrink-0 mt-0.5" aria-hidden="true" />
                  <p>
                    <strong className="text-slate-900 dark:text-slate-100">Primary Impact — SDG 9:</strong> Equips
                    small and medium manufacturers (20–200 employees) with zero-hardware operational analytics
                    using existing CSV exports and utility bills.
                  </p>
                </div>
                <p>
                  <strong className="text-slate-900 dark:text-slate-100">Supporting Alignment — SDG 12 &amp; SDG 7:</strong>{' '}
                  Reduces excess inventory waste through EOQ/MRP sizing and lowers peak grid intensity through
                  deterministic peak-shaving schedules.
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Honesty note: FactoryMind reports simulated and spreadsheet-calculated metrics from the active
                  dataset. Real-world plant savings must be validated via shadow calibration and pilot utility bills.
                </p>
              </div>
            </Panel>
          </div>

          <Panel
            title="Verified Open-Source Industrial Dataset Catalog"
            subtitle="DOIs, licenses, and data-type labels for transparent research and commercial bundling."
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/55 text-left text-[11px] text-slate-500 dark:text-slate-400">
                    <th className="py-2 pr-3 font-medium">Dataset</th>
                    <th className="py-2 px-2 font-medium">Type</th>
                    <th className="py-2 px-2 font-medium">License</th>
                    <th className="py-2 px-2 font-medium">DOI</th>
                    <th className="py-2 pl-2 font-medium">Role in FactoryMind</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {OPEN_DATASET_CATALOG.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100">{d.name}</td>
                      <td className="py-2 px-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.type}</td>
                      <td className="py-2 px-2 font-mono text-[var(--fm-success)] whitespace-nowrap">{d.license}</td>
                      <td className="py-2 px-2 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">{d.doi}</td>
                      <td className="py-2 pl-2 text-slate-600 dark:text-slate-300">{d.fit}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
};
