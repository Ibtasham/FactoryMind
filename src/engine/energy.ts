/**
 * FactoryMind Energy, Peak Demand & Carbon Intelligence Engine.
 * Pure TypeScript, zero DOM dependencies.
 *
 * Scientific & provenance discipline:
 * - Clearly distinguishes user-uploaded meter CSVs from compact illustrative
 *   profiles structured after verified open-license industrial datasets.
 * - Never fabricates plant savings; peak-shaving projections are strictly
 *   deterministic arithmetic over the active meter series and tariff inputs.
 */

import { escapeCsvCell } from './formatters.ts';

export type EnergyDataProvenance = 'illustrative-schema-sample' | 'user-uploaded';

export interface EnergyReading {
  tsLabel: string;
  hourOfDay: number; // 0-23
  kwh: number;
  unitsProduced: number;
  asset: string;
  loadTier: 'light' | 'medium' | 'peak';
  powerFactor?: number;
}

export interface EnergyDatasetPreset {
  id: string;
  name: string;
  shortLabel: string;
  provenance: EnergyDataProvenance;
  sourceTitle: string;
  doiOrUrl: string;
  license: string;
  caveat: string;
  defaultEmissionFactorKgPerKwh: number;
  defaultOffPeakRate: number;
  defaultPeakRate: number;
  defaultDemandChargePerKw: number;
  readings: EnergyReading[];
}

export interface GridEmissionPreset {
  id: string;
  label: string;
  kgCo2PerKwh: number;
  sourceNote: string;
}

export const GRID_EMISSION_PRESETS: GridEmissionPreset[] = [
  { id: 'global', label: 'Global Grid Average', kgCo2PerKwh: 0.475, sourceNote: 'Reference baseline (kg CO₂e/kWh)' },
  { id: 'south-asia', label: 'South Asia / Bangladesh', kgCo2PerKwh: 0.62, sourceNote: 'Gas/fossil-dominant industrial grid' },
  { id: 'us', label: 'US Industrial Average', kgCo2PerKwh: 0.386, sourceNote: 'EPA eGRID reference order' },
  { id: 'eu', label: 'EU-27 Grid Average', kgCo2PerKwh: 0.251, sourceNote: 'Lower-carbon European mix' },
  { id: 'solar-hybrid', label: 'Solar + Grid Hybrid', kgCo2PerKwh: 0.12, sourceNote: 'Rooftop PV offset scenario' },
];

export interface EnergyConfig {
  emissionFactorKgPerKwh: number;
  offPeakRatePerKwh: number;
  peakRatePerKwh: number;
  demandChargePerKw: number;
  peakStartHour: number; // inclusive, 0-23
  peakEndHour: number; // exclusive, 1-24
  shiftablePeakPct: number; // 0-50
  offPeakCarbonMultiplier: number; // e.g. 0.85 if off-peak grid is cleaner
  intervalHours: number; // typically 1.0 for hourly meter readings
}

export interface AssetEnergyBreakdown {
  asset: string;
  kwh: number;
  units: number;
  kwhPerUnit: number | null;
  peakKw: number;
  cost: number;
  co2Kg: number;
  sharePct: number;
}

export interface EnergyAnalysisResult {
  valid: boolean;
  reason?: string;
  readingCount: number;
  totalHours: number;
  totalKwh: number;
  peakKwh: number;
  offPeakKwh: number;
  peakKw: number;
  avgKw: number;
  loadFactor: number; // avgKw / peakKw (0..1)
  totalUnits: number;
  energyIntensityKwhPerUnit: number | null;
  avgPowerFactor: number | null;
  totalCo2Kg: number;
  co2PerUnitKg: number | null;
  energyChargeCost: number;
  demandChargeCost: number;
  totalCost: number;
  projectedShavedKw: number;
  projectedShiftedKwh: number;
  projectedTariffSavings: number;
  projectedDemandSavings: number;
  projectedTotalSavings: number;
  projectedCo2AvoidedKg: number;
  assetBreakdown: AssetEnergyBreakdown[];
  hourlyProfile: Array<{ label: string; hour: number; kwh: number; units: number; isPeak: boolean }>;
  recommendations: string[];
}

export const OPEN_DATASET_CATALOG = [
  {
    id: 'zenodo-4106746',
    name: 'Textile Manufacturing Production & Energy (Zenodo 4106746)',
    doi: '10.5281/zenodo.4106746',
    license: 'MIT License',
    type: 'REAL_MEASURED (External Source)',
    commercialSafe: true,
    fit: 'Task scheduling, line energy load, and shift-level kWh/unit optimization.',
  },
  {
    id: 'nature-korea-mfg',
    name: 'South Korean Factory Electricity & Demand Response (Nature Sci. Data)',
    doi: '10.1038/s41597-022-01357-8',
    license: 'CC BY 4.0',
    type: 'REAL_MEASURED (External Source)',
    commercialSafe: true,
    fit: 'Time-of-use peak tariff analysis, load forecasting, and demand-response shaving.',
  },
  {
    id: 'uci-steel',
    name: 'UCI Steel Industry Energy Consumption',
    doi: '10.24432/C52G8C',
    license: 'CC BY 4.0',
    type: 'REAL_MEASURED (External Source)',
    commercialSafe: true,
    fit: 'Reactive power, power factor correction, and CO₂ intensity tracking.',
  },
  {
    id: 'uci-ai4i',
    name: 'AI4I 2020 Predictive Maintenance (UCI 601)',
    doi: '10.24432/C5HS5C',
    license: 'CC BY 4.0',
    type: 'SYNTHETIC (Labeled)',
    commercialSafe: true,
    fit: 'Reliability demo & failure-mode testing only — always labeled SYNTHETIC.',
  },
] as const;

function build24HourProfile(
  pattern: 'textile' | 'cnc-korea' | 'steel',
  assetNames: string[]
): EnergyReading[] {
  const rows: EnergyReading[] = [];
  for (let h = 0; h < 24; h++) {
    const label = `${String(h).padStart(2, '0')}:00`;
    let kwh = 0;
    let units = 0;
    let pf = 0.91;
    let asset = assetNames[h % assetNames.length];

    if (pattern === 'textile') {
      const shiftFactor = h >= 8 && h < 18 ? 1.0 : h >= 18 && h < 22 ? 0.78 : 0.24;
      const peakSpike = h === 10 || h === 11 || h === 14 || h === 15 ? 1.24 : 1.0;
      kwh = Number((46 * shiftFactor * peakSpike).toFixed(2));
      units = Math.round(shiftFactor * 38 + (h >= 10 && h < 16 ? 8 : 0));
      pf = h >= 8 && h < 20 ? 0.89 : 0.84;
      asset = h >= 8 && h < 14 ? assetNames[0] : h >= 14 && h < 20 ? assetNames[1] : assetNames[2];
    } else if (pattern === 'cnc-korea') {
      const isActive = h >= 7 && h < 19;
      const lunchDip = h === 12;
      const peakSpike = h === 10 || h === 11 || h === 15 || h === 16 ? 1.32 : 1.0;
      kwh = Number(((isActive ? (lunchDip ? 38 : 68) : 14) * peakSpike).toFixed(2));
      units = isActive ? (lunchDip ? 12 : 28) : 0;
      pf = isActive ? 0.92 : 0.82;
      asset = h % 3 === 0 ? assetNames[0] : h % 3 === 1 ? assetNames[1] : assetNames[2];
    } else {
      const heatCycle = h % 6 === 2 || h % 6 === 3 ? 1.38 : 0.92;
      const base = h >= 6 && h < 22 ? 128 : 54;
      kwh = Number((base * heatCycle).toFixed(2));
      units = h >= 6 && h < 22 ? Math.round(14 * heatCycle) : 4;
      pf = heatCycle > 1.2 ? 0.81 : 0.88;
      asset = assetNames[Math.floor(h / 8) % assetNames.length];
    }

    const loadTier: EnergyReading['loadTier'] = kwh > 75 || (pattern === 'textile' && kwh > 50) ? 'peak' : kwh > 30 ? 'medium' : 'light';
    rows.push({
      tsLabel: label,
      hourOfDay: h,
      kwh,
      unitsProduced: units,
      asset,
      loadTier,
      powerFactor: Number(pf.toFixed(2)),
    });
  }
  return rows;
}

export const ENERGY_DATASET_PRESETS: EnergyDatasetPreset[] = [
  {
    id: 'textile-zenodo',
    name: 'Textile Finishing Line (Schema Sample)',
    shortLabel: 'Textile Line (Zenodo Schema)',
    provenance: 'illustrative-schema-sample',
    sourceTitle: 'Compact 24h illustrative profile modeled on Zenodo 4106746 (Mota et al.)',
    doiOrUrl: 'https://doi.org/10.5281/zenodo.4106746',
    license: 'MIT License',
    caveat: 'Illustrative 24-hour excerpt structured to match Zenodo 4106746 columns. Upload the full CSV or plant meter export for live audits.',
    defaultEmissionFactorKgPerKwh: 0.62,
    defaultOffPeakRate: 0.095,
    defaultPeakRate: 0.168,
    defaultDemandChargePerKw: 12.5,
    readings: build24HourProfile('textile', ['Cutting & Loom Cell', 'Dyeing & Finishing', 'Packing & Utilities']),
  },
  {
    id: 'discrete-korea',
    name: 'Discrete CNC & Assembly Plant (Schema Sample)',
    shortLabel: 'Discrete CNC (Nature Schema)',
    provenance: 'illustrative-schema-sample',
    sourceTitle: 'Compact 24h illustrative profile modeled on Nature Sci. Data s41597-022-01357-8',
    doiOrUrl: 'https://doi.org/10.1038/s41597-022-01357-8',
    license: 'CC BY 4.0',
    caveat: 'Illustrative 24-hour excerpt modeled on Korean factory electricity demand-response intervals. Upload real meter CSVs for site decisions.',
    defaultEmissionFactorKgPerKwh: 0.475,
    defaultOffPeakRate: 0.085,
    defaultPeakRate: 0.185,
    defaultDemandChargePerKw: 15.0,
    readings: build24HourProfile('cnc-korea', ['CNC Machining Bay', 'Sub-Assembly Line', 'HVAC & Compressor']),
  },
  {
    id: 'steel-uci',
    name: 'Metal Fabrication & Heat-Treat (Schema Sample)',
    shortLabel: 'Steel Energy (UCI Schema)',
    provenance: 'illustrative-schema-sample',
    sourceTitle: 'Compact 24h illustrative profile modeled on UCI Steel Industry Energy dataset',
    doiOrUrl: 'https://doi.org/10.24432/C52G8C',
    license: 'CC BY 4.0',
    caveat: 'Illustrative 24-hour profile highlighting peak-cycle surges and power-factor drop. Not full multi-year UCI telemetry.',
    defaultEmissionFactorKgPerKwh: 0.475,
    defaultOffPeakRate: 0.078,
    defaultPeakRate: 0.155,
    defaultDemandChargePerKw: 16.5,
    readings: build24HourProfile('steel', ['Induction Furnace', 'Rolling Mill', 'Overhead & Chiller']),
  },
];

function isPeakHour(hour: number, peakStart: number, peakEnd: number): boolean {
  if (peakStart <= peakEnd) {
    return hour >= peakStart && hour < peakEnd;
  }
  return hour >= peakStart || hour < peakEnd;
}

function finiteOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function analyzeEnergyReadings(
  readings: EnergyReading[],
  config: Partial<EnergyConfig> = {}
): EnergyAnalysisResult {
  const validRows = (readings || []).filter(
    (r) => Number.isFinite(r.kwh) && r.kwh >= 0 && Number.isFinite(r.hourOfDay)
  );
  if (!validRows.length) {
    return {
      valid: false,
      reason: 'Add or upload at least one valid energy meter reading (kWh ≥ 0).',
      readingCount: 0,
      totalHours: 0,
      totalKwh: 0,
      peakKwh: 0,
      offPeakKwh: 0,
      peakKw: 0,
      avgKw: 0,
      loadFactor: 0,
      totalUnits: 0,
      energyIntensityKwhPerUnit: null,
      avgPowerFactor: null,
      totalCo2Kg: 0,
      co2PerUnitKg: null,
      energyChargeCost: 0,
      demandChargeCost: 0,
      totalCost: 0,
      projectedShavedKw: 0,
      projectedShiftedKwh: 0,
      projectedTariffSavings: 0,
      projectedDemandSavings: 0,
      projectedTotalSavings: 0,
      projectedCo2AvoidedKg: 0,
      assetBreakdown: [],
      hourlyProfile: [],
      recommendations: [],
    };
  }

  // Runtime callers may pass non-finite values despite the TypeScript interface
  // (for example, an empty or malformed numeric control). Fall back per field so
  // one invalid setting cannot poison every downstream metric with NaN.
  const emissionFactor = Math.max(0, finiteOr(config.emissionFactorKgPerKwh, 0.475));
  const offPeakRate = Math.max(0, finiteOr(config.offPeakRatePerKwh, 0.09));
  const peakRate = Math.max(0, finiteOr(config.peakRatePerKwh, 0.17));
  const demandCharge = Math.max(0, finiteOr(config.demandChargePerKw, 12.5));
  const peakStart = Math.max(0, Math.min(23, Math.floor(finiteOr(config.peakStartHour, 9))));
  const peakEnd = Math.max(1, Math.min(24, Math.floor(finiteOr(config.peakEndHour, 18))));
  const shiftPct = Math.max(0, Math.min(50, finiteOr(config.shiftablePeakPct, 15))) / 100;
  const offPeakCarbonMult = Math.max(0.1, Math.min(1.5, finiteOr(config.offPeakCarbonMultiplier, 0.88)));
  const intervalHours = Math.max(0.05, finiteOr(config.intervalHours, 1.0));

  let totalKwh = 0;
  let peakKwh = 0;
  let offPeakKwh = 0;
  let peakKw = 0;
  let totalUnits = 0;
  let pfSum = 0;
  let pfCount = 0;

  const assetMap = new Map<string, { kwh: number; units: number; peakKw: number; cost: number }>();

  const hourlyProfile = validRows.map((r) => {
    const h = ((Math.floor(r.hourOfDay) % 24) + 24) % 24;
    const peak = isPeakHour(h, peakStart, peakEnd);
    const kw = r.kwh / intervalHours;
    totalKwh += r.kwh;
    if (peak) peakKwh += r.kwh;
    else offPeakKwh += r.kwh;
    if (kw > peakKw) peakKw = kw;
    const units = Math.max(0, Number.isFinite(r.unitsProduced) ? r.unitsProduced : 0);
    totalUnits += units;

    if (typeof r.powerFactor === 'number' && Number.isFinite(r.powerFactor) && r.powerFactor > 0 && r.powerFactor <= 1) {
      pfSum += r.powerFactor;
      pfCount += 1;
    }

    const rowRate = peak ? peakRate : offPeakRate;
    const assetName = (r.asset || 'Unassigned Line').trim() || 'Unassigned Line';
    const cur = assetMap.get(assetName) || { kwh: 0, units: 0, peakKw: 0, cost: 0 };
    cur.kwh += r.kwh;
    cur.units += units;
    cur.peakKw = Math.max(cur.peakKw, kw);
    cur.cost += r.kwh * rowRate;
    assetMap.set(assetName, cur);

    return {
      label: r.tsLabel || `${String(h).padStart(2, '0')}:00`,
      hour: h,
      kwh: Number(r.kwh.toFixed(2)),
      units,
      isPeak: peak,
    };
  });

  const totalHours = validRows.length * intervalHours;
  const avgKw = totalHours > 0 ? totalKwh / totalHours : 0;
  const loadFactor = peakKw > 0 ? Math.min(1, avgKw / peakKw) : 0;
  const energyIntensity = totalUnits > 0 ? totalKwh / totalUnits : null;
  const avgPowerFactor = pfCount > 0 ? pfSum / pfCount : null;

  const energyChargeCost = peakKwh * peakRate + offPeakKwh * offPeakRate;
  const demandChargeCost = peakKw * demandCharge;
  const totalCost = energyChargeCost + demandChargeCost;
  const totalCo2Kg = totalKwh * emissionFactor;
  const co2PerUnitKg = totalUnits > 0 ? totalCo2Kg / totalUnits : null;

  // Peak-shaving counterfactual (strict deterministic arithmetic)
  const projectedShiftedKwh = peakKwh * shiftPct;
  const maxPeakIntervalKw = validRows.reduce((max, r) => {
    const h = ((Math.floor(r.hourOfDay) % 24) + 24) % 24;
    return isPeakHour(h, peakStart, peakEnd) ? Math.max(max, r.kwh / intervalHours) : max;
  }, 0);
  const projectedShavedKw = maxPeakIntervalKw > 0 ? Math.min(peakKw, maxPeakIntervalKw * shiftPct) : 0;
  const projectedTariffSavings = Math.max(0, projectedShiftedKwh * (peakRate - offPeakRate));
  const projectedDemandSavings = Math.max(0, projectedShavedKw * demandCharge);
  const projectedTotalSavings = projectedTariffSavings + projectedDemandSavings;
  const projectedCo2AvoidedKg =
    offPeakCarbonMult < 1 ? projectedShiftedKwh * emissionFactor * (1 - offPeakCarbonMult) : 0;

  const assetBreakdown: AssetEnergyBreakdown[] = Array.from(assetMap.entries())
    .map(([asset, d]) => ({
      asset,
      kwh: Number(d.kwh.toFixed(2)),
      units: d.units,
      kwhPerUnit: d.units > 0 ? Number((d.kwh / d.units).toFixed(3)) : null,
      peakKw: Number(d.peakKw.toFixed(2)),
      cost: Number(d.cost.toFixed(2)),
      co2Kg: Number((d.kwh * emissionFactor).toFixed(2)),
      sharePct: totalKwh > 0 ? Number(((d.kwh / totalKwh) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.kwh - a.kwh);

  const recommendations: string[] = [];
  if (peakRate > offPeakRate && projectedTotalSavings > 0) {
    recommendations.push(
      `Shifting ${(shiftPct * 100).toFixed(0)}% of peak-window load (${projectedShiftedKwh.toFixed(1)} kWh) off-peak lowers demand cost by $${projectedDemandSavings.toFixed(2)} and energy tariff cost by $${projectedTariffSavings.toFixed(2)} per cycle.`
    );
  }
  if (loadFactor < 0.65) {
    recommendations.push(
      `Load factor is ${(loadFactor * 100).toFixed(1)}% (avg ${avgKw.toFixed(1)} kW vs peak ${peakKw.toFixed(1)} kW). Staggering high-draw starts reduces peak demand penalties.`
    );
  }
  if (avgPowerFactor !== null && avgPowerFactor < 0.9) {
    recommendations.push(
      `Average power factor is ${avgPowerFactor.toFixed(2)} (< 0.90). Inspect reactive power compensation / capacitor banks to reduce utility penalties.`
    );
  }
  if (assetBreakdown.length > 0) {
    const top = assetBreakdown[0];
    recommendations.push(
      `Highest energy consumer is "${top.asset}" (${top.sharePct}% of total kWh, ${top.co2Kg.toFixed(1)} kg CO₂e). Prioritize idle-shutdown checks on this cell.`
    );
  }

  return {
    valid: true,
    readingCount: validRows.length,
    totalHours,
    totalKwh: Number(totalKwh.toFixed(2)),
    peakKwh: Number(peakKwh.toFixed(2)),
    offPeakKwh: Number(offPeakKwh.toFixed(2)),
    peakKw: Number(peakKw.toFixed(2)),
    avgKw: Number(avgKw.toFixed(2)),
    loadFactor: Number(loadFactor.toFixed(3)),
    totalUnits,
    energyIntensityKwhPerUnit: energyIntensity != null ? Number(energyIntensity.toFixed(3)) : null,
    avgPowerFactor: avgPowerFactor != null ? Number(avgPowerFactor.toFixed(3)) : null,
    totalCo2Kg: Number(totalCo2Kg.toFixed(2)),
    co2PerUnitKg: co2PerUnitKg != null ? Number(co2PerUnitKg.toFixed(3)) : null,
    energyChargeCost: Number(energyChargeCost.toFixed(2)),
    demandChargeCost: Number(demandChargeCost.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    projectedShavedKw: Number(projectedShavedKw.toFixed(2)),
    projectedShiftedKwh: Number(projectedShiftedKwh.toFixed(2)),
    projectedTariffSavings: Number(projectedTariffSavings.toFixed(2)),
    projectedDemandSavings: Number(projectedDemandSavings.toFixed(2)),
    projectedTotalSavings: Number(projectedTotalSavings.toFixed(2)),
    projectedCo2AvoidedKg: Number(projectedCo2AvoidedKg.toFixed(2)),
    assetBreakdown,
    hourlyProfile,
    recommendations,
  };
}

function splitCsvLine(line: string, delim: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delim && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseEnergyCSV(rawText: string): {
  readings: EnergyReading[];
  skippedRows: number;
  error?: string;
} {
  const cleaned = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) return { readings: [], skippedRows: 0, error: 'CSV content is empty.' };
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { readings: [], skippedRows: 0, error: 'Include a header row and at least one meter reading row.' };
  }
  const delim = lines[0].includes('\t') ? '\t' : lines[0].split(';').length > lines[0].split(',').length ? ';' : ',';
  const headers = splitCsvLine(lines[0], delim).map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ''));

  const findIdx = (patterns: string[]) => headers.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));
  const kwhIdx = findIdx(['kwh', 'energy', 'usagekwh', 'powerkw', 'consumption', 'usage']);
  if (kwhIdx === -1) {
    return {
      readings: [],
      skippedRows: 0,
      error: 'Could not detect an energy column. Include a header such as "kwh", "usage_kwh", or "energy".',
    };
  }
  const tsIdx = findIdx(['timestamp', 'datetime', 'time', 'date', 'hour', 'label']);
  const unitsIdx = findIdx(['units', 'output', 'production', 'qty', 'produced']);
  const assetIdx = findIdx(['asset', 'machine', 'line', 'workcenter', 'zone']);
  const pfIdx = findIdx(['powerfactor', 'pf']);

  const readings: EnergyReading[] = [];
  let skippedRows = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delim);
    const kwhVal = Number((cols[kwhIdx] || '').replace(/,/g, ''));
    if (!Number.isFinite(kwhVal) || kwhVal < 0) {
      skippedRows++;
      continue;
    }
    const rawTs = tsIdx >= 0 ? cols[tsIdx] || `${String((i - 1) % 24).padStart(2, '0')}:00` : `${String((i - 1) % 24).padStart(2, '0')}:00`;
    let hour = (i - 1) % 24;
    const hhMatch = rawTs.match(/(?:T|\s|^)(\d{1,2}):\d{2}/);
    if (hhMatch) {
      const parsedH = Number(hhMatch[1]);
      if (Number.isFinite(parsedH) && parsedH >= 0 && parsedH <= 23) hour = parsedH;
    } else if (/^\d{1,2}$/.test(rawTs.trim())) {
      const parsedH = Number(rawTs.trim());
      if (parsedH >= 0 && parsedH <= 23) hour = parsedH;
    }

    const unitsVal = unitsIdx >= 0 ? Number((cols[unitsIdx] || '0').replace(/,/g, '')) : 0;
    const pfVal = pfIdx >= 0 ? Number((cols[pfIdx] || '').replace(/,/g, '')) : NaN;
    const loadTier: EnergyReading['loadTier'] = kwhVal > 75 ? 'peak' : kwhVal > 30 ? 'medium' : 'light';

    readings.push({
      tsLabel: rawTs.slice(0, 24),
      hourOfDay: hour,
      kwh: Number(kwhVal.toFixed(3)),
      unitsProduced: Number.isFinite(unitsVal) && unitsVal >= 0 ? unitsVal : 0,
      asset: assetIdx >= 0 && cols[assetIdx] ? cols[assetIdx].slice(0, 48) : 'Main Meter',
      loadTier,
      powerFactor: Number.isFinite(pfVal) && pfVal > 0 && pfVal <= 1 ? pfVal : undefined,
    });
  }

  if (!readings.length) {
    return { readings: [], skippedRows, error: 'No valid numeric energy rows were found.' };
  }
  return { readings, skippedRows };
}

export function exportEnergyReportCSV(readings: EnergyReading[], analysis: EnergyAnalysisResult): string {
  const headers = ['Timestamp', 'Hour', 'Asset', 'kWh', 'Units', 'Window', 'LoadTier', 'PowerFactor'];
  const rows = readings.map((r, idx) => [
    r.tsLabel,
    r.hourOfDay,
    r.asset,
    r.kwh,
    r.unitsProduced,
    analysis.hourlyProfile[idx]?.isPeak ? 'Peak' : 'Off-Peak',
    r.loadTier,
    r.powerFactor ?? '',
  ]);
  return [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\r\n');
}
