import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeEnergyReadings,
  ENERGY_DATASET_PRESETS,
  exportEnergyReportCSV,
  OPEN_DATASET_CATALOG,
  parseEnergyCSV,
} from './energy.ts';
import { lotSize } from './mrp.ts';
import { quantityDiscount, queueing, spcDrift } from './ipe.ts';
import { generateDemandDataset } from './forecast.ts';
import { lineBalanceRPW } from './linebal.ts';

test('Energy engine analyzes presets deterministically with peak-shaving arithmetic', () => {
  const preset = ENERGY_DATASET_PRESETS[0];
  const res = analyzeEnergyReadings(preset.readings, {
    emissionFactorKgPerKwh: 0.62,
    offPeakRatePerKwh: 0.09,
    peakRatePerKwh: 0.17,
    demandChargePerKw: 12.5,
    peakStartHour: 9,
    peakEndHour: 18,
    shiftablePeakPct: 20,
  });

  assert.equal(res.valid, true);
  assert.equal(res.readingCount, 24);
  assert.ok(res.totalKwh > 0);
  assert.ok(res.peakKw >= res.avgKw);
  assert.ok(res.loadFactor > 0 && res.loadFactor <= 1);
  assert.equal(Number((res.peakKwh + res.offPeakKwh).toFixed(1)), Number(res.totalKwh.toFixed(1)));
  assert.equal(Number((res.totalKwh * 0.62).toFixed(1)), Number(res.totalCo2Kg.toFixed(1)));
  assert.ok(res.projectedTotalSavings > 0);
  assert.ok(res.assetBreakdown.length >= 2);
  assert.ok(OPEN_DATASET_CATALOG.length >= 4);
});

test('Energy CSV parser handles custom headers and protects CSV exports against formulas', () => {
  const raw = `timestamp,usage_kwh,units,machine,power_factor
08:00,40,20,=CMD|calc,0.92
09:00,80,40,CNC-2,0.88
bad-row,abc,0,X,0.9`;

  const parsed = parseEnergyCSV(raw);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.readings.length, 2);
  assert.equal(parsed.skippedRows, 1);

  const analysis = analyzeEnergyReadings(parsed.readings);
  const csv = exportEnergyReportCSV(parsed.readings, analysis);
  assert.ok(csv.includes("'=CMD|calc"));
});

test('Energy engine rejects empty reading arrays cleanly', () => {
  const empty = analyzeEnergyReadings([]);
  assert.equal(empty.valid, false);
  assert.equal(empty.readingCount, 0);
});

test('Energy engine preserves legitimate zero-valued config settings', () => {
  const readings = [
    { tsLabel: '00:00', hourOfDay: 0, kwh: 2, unitsProduced: 1, asset: 'Line A', loadTier: 'light' as const },
  ];
  const result = analyzeEnergyReadings(readings, {
    emissionFactorKgPerKwh: 0,
    offPeakRatePerKwh: 0,
    peakRatePerKwh: 0,
    demandChargePerKw: 0,
    peakStartHour: 0,
    peakEndHour: 24,
    shiftablePeakPct: 0,
    offPeakCarbonMultiplier: 0.5,
    intervalHours: 2,
  });

  assert.equal(result.valid, true);
  assert.equal(result.totalKwh, 2);
  assert.equal(result.avgKw, 1);
  assert.equal(result.totalCo2Kg, 0);
  assert.equal(result.totalCost, 0);
  assert.equal(result.projectedShiftedKwh, 0);
  assert.equal(result.projectedTotalSavings, 0);
});

test('Energy engine falls back safely when runtime config contains NaN or Infinity', () => {
  const readings = [
    { tsLabel: '08:00', hourOfDay: 8, kwh: 40, unitsProduced: 20, asset: 'Line A', loadTier: 'medium' as const },
    { tsLabel: '10:00', hourOfDay: 10, kwh: 80, unitsProduced: 35, asset: 'Line B', loadTier: 'peak' as const },
  ];

  const expected = analyzeEnergyReadings(readings);
  const actual = analyzeEnergyReadings(readings, {
    emissionFactorKgPerKwh: Number.NaN,
    offPeakRatePerKwh: Number.POSITIVE_INFINITY,
    peakRatePerKwh: Number.NaN,
    demandChargePerKw: Number.NEGATIVE_INFINITY,
    peakStartHour: Number.NaN,
    peakEndHour: Number.POSITIVE_INFINITY,
    shiftablePeakPct: Number.NaN,
    offPeakCarbonMultiplier: Number.NaN,
    intervalHours: Number.POSITIVE_INFINITY,
  });

  assert.deepEqual(actual, expected);
  for (const value of [
    actual.totalKwh,
    actual.peakKw,
    actual.avgKw,
    actual.totalCo2Kg,
    actual.totalCost,
    actual.projectedTotalSavings,
    actual.projectedCo2AvoidedKg,
  ]) {
    assert.ok(Number.isFinite(value), `Expected finite energy metric, received ${value}`);
  }
});

test('Math regressions: quantityDiscount upper bound, spcDrift null target, bucket POQ, seed=0, large Erlang-C, Helgeson-Birnie RPW', () => {
  // 1. quantityDiscount upper-tier eoqFeasible check
  const qd = quantityDiscount({
    annualDemand: 1000,
    orderCost: 50,
    unitCost: 20,
    holdingRate: 20,
    tiers: [
      { minQty: 1, discountPct: 0 },
      { minQty: 50, discountPct: 5 },
      { minQty: 500, discountPct: 10 },
    ],
  });
  assert.equal(qd.valid, true);
  // qEoq for tier 0 is ~158 (>= 50), so tier 0 is NOT feasible within [1, 50)
  assert.equal(qd.rows[0].eoqFeasible, false);
  // tier 1 [50, 500) contains qEoq (~162)
  assert.equal(qd.rows[1].eoqFeasible, true);
  assert.equal(qd.rows[2].eoqFeasible, false);

  // 2. spcDrift null/empty target does NOT silently coerce to 0
  const groups = [
    [10.0, 10.2, 9.8, 10.1],
    [10.1, 9.9, 10.0, 10.2],
    [9.9, 10.0, 10.1, 10.0],
  ];
  const driftNull = spcDrift({ subgroups: groups, target: null as unknown as number });
  const driftEmpty = spcDrift({ subgroups: groups, target: '' as unknown as number });
  assert.equal(driftNull.valid, true);
  assert.equal(driftEmpty.valid, true);
  assert.ok(Math.abs(driftNull.target - 10.0) < 0.2);
  assert.ok(Math.abs(driftEmpty.target - 10.0) < 0.2);

  // 3. Bucket-aware POQ sums actual upcoming net requirements
  const poqBucket = lotSize(40, {
    lotRule: 'poq',
    periodDemand: 100,
    periodCount: 3,
    upcomingNetReqs: [40, 15, 25],
  });
  assert.equal(poqBucket.orderQty, 80);

  // 4. generateDemandDataset respects explicit seed=0 (distinct from seed=42)
  const s0 = generateDemandDataset('stationary', { n: 12, seed: 0 }).history;
  const s42 = generateDemandDataset('stationary', { n: 12, seed: 42 }).history;
  assert.notDeepEqual(s0, s42);

  // 5. Iterative Erlang-C queueing stays finite at max server count (c = 50)
  const qLarge = queueing({ lambda: 40, mu: 1, servers: 50 });
  assert.equal(qLarge.valid, true);
  assert.ok(Number.isFinite(qLarge.p0) && qLarge.p0 > 0);
  assert.ok(Number.isFinite(qLarge.pWait));

  // 6. Helgeson-Birnie RPW uses sum of all transitive successors (not critical-path max)
  const lb = lineBalanceRPW({
    tasks: [
      { id: 'A', time: 2, successors: ['B', 'C'] },
      { id: 'B', time: 3, successors: ['D'] },
      { id: 'C', time: 4, successors: ['D'] },
      { id: 'D', time: 5, successors: [] },
    ],
    cycleTime: 10,
  });
  assert.equal(lb.valid, true);
  const taskA = lb.graph.tasks.find((t) => t.id === 'A');
  // True RPW(A) = 2 + 3 + 4 + 5 = 14 (critical path max would be 2 + 4 + 5 = 11)
  assert.equal(taskA?.positionalWeight, 14);
});
