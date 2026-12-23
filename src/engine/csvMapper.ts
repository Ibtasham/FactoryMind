/**
 * Flexible ERP / Excel CSV Column-Mapping Engine.
 * Pure TypeScript, zero DOM dependencies.
 *
 * Allows SME manufacturers to upload arbitrary messy spreadsheets without
 * reformatting headers first, preview every parsed row and warning, and emit
 * canonical FactoryMind CSV or Product objects for live workspace import.
 */

import { escapeCsvCell } from './formatters.ts';

export type CanonicalProductField =
  | 'sku'
  | 'name'
  | 'category'
  | 'unit'
  | 'stock'
  | 'unitCost'
  | 'monthlyDemand'
  | 'annualDemand'
  | 'leadTimeDays'
  | 'orderCost'
  | 'holdingRatePct'
  | 'serviceLevelPct'
  | 'supplier';

export interface FieldSpec {
  key: CanonicalProductField;
  label: string;
  required: boolean;
  aliases: string[];
  hint: string;
}

export const CANONICAL_PRODUCT_FIELDS: FieldSpec[] = [
  {
    key: 'sku',
    label: 'SKU / Part Code',
    required: true,
    aliases: ['sku', 'itemcode', 'partnumber', 'partno', 'materialid', 'code', 'productid', 'item_id', 'ref'],
    hint: 'Unique item identifier (e.g. BRG-6205)',
  },
  {
    key: 'name',
    label: 'Item Name / Description',
    required: true,
    aliases: ['name', 'title', 'description', 'itemname', 'productname', 'materialdesc', 'partname'],
    hint: 'Human-readable item description',
  },
  {
    key: 'category',
    label: 'Category',
    required: false,
    aliases: ['category', 'group', 'itemgroup', 'family', 'class', 'type', 'department'],
    hint: 'Defaults to "General" if unmapped',
  },
  {
    key: 'unit',
    label: 'Unit of Measure',
    required: false,
    aliases: ['unit', 'uom', 'unitofmeasure', 'measure', 'pack'],
    hint: 'Defaults to "pcs"',
  },
  {
    key: 'stock',
    label: 'On-Hand Stock',
    required: true,
    aliases: ['stock', 'onhand', 'qtyonhand', 'qty', 'quantity', 'balance', 'inventory', 'available'],
    hint: 'Current physical units in stock (≥ 0)',
  },
  {
    key: 'unitCost',
    label: 'Unit Cost ($)',
    required: true,
    aliases: ['unitcost', 'unitprice', 'cost', 'stdcost', 'price', 'rate', 'avgcost', 'landedcost'],
    hint: 'Cost per unit (> 0)',
  },
  {
    key: 'monthlyDemand',
    label: 'Monthly Demand',
    required: false,
    aliases: ['monthlydemand', 'demandmonthly', 'avgmonthly', 'usagepermonth', 'monthlyusage', 'monthlysales', 'demand'],
    hint: 'Units consumed per month (or map Annual Demand)',
  },
  {
    key: 'annualDemand',
    label: 'Annual Demand (auto ÷ 12)',
    required: false,
    aliases: ['annualdemand', 'yearlydemand', 'annualusage', 'annualsales', 'yearlyusage', 'demandyear'],
    hint: 'Automatically divided by 12 if Monthly Demand is empty',
  },
  {
    key: 'leadTimeDays',
    label: 'Lead Time (Days)',
    required: false,
    aliases: ['leadtimedays', 'leadtime', 'lt', 'supplierlt', 'leaddays', 'deliverydays'],
    hint: 'Supplier replenishment lead time in days (default 14)',
  },
  {
    key: 'orderCost',
    label: 'Ordering Cost ($/PO)',
    required: false,
    aliases: ['ordercost', 'orderingcost', 'setupcost', 'pocost'],
    hint: 'Fixed cost per purchase order (default 120)',
  },
  {
    key: 'holdingRatePct',
    label: 'Holding Rate (%/yr)',
    required: false,
    aliases: ['holdingratepct', 'holdingrate', 'carryingcost', 'holdingpct'],
    hint: 'Annual carrying cost % of unit cost (default 22)',
  },
  {
    key: 'serviceLevelPct',
    label: 'Service Level (%)',
    required: false,
    aliases: ['servicelevelpct', 'servicelevel', 'targetsl', 'sl'],
    hint: 'Cycle service level target (default 95)',
  },
  {
    key: 'supplier',
    label: 'Supplier (kept in notes)',
    required: false,
    aliases: ['supplier', 'vendor', 'manufacturer', 'source'],
    hint: 'Optional supplier name',
  },
];

export interface ParsedTableResult {
  headers: string[];
  rows: string[][];
  delimiter: ',' | ';' | '\t';
  error?: string;
}

export type ColumnMapping = Partial<Record<CanonicalProductField, number | null>>;

export interface MappedPreviewRow {
  line: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  stock: number;
  unitCost: number;
  monthlyDemand: number;
  leadTimeDays: number;
  orderCost: number;
  holdingRatePct: number;
  serviceLevelPct: number;
  issues: string[];
  valid: boolean;
}

export function detectDelimiter(firstLine: string): ',' | ';' | '\t' {
  const tabs = (firstLine.match(/\t/g) || []).length;
  const semis = (firstLine.match(/;/g) || []).length;
  const commas = (firstLine.match(/,/g) || []).length;
  if (tabs > commas && tabs >= semis) return '\t';
  if (semis > commas) return ';';
  return ',';
}

function splitDelimitedRow(line: string, delim: string): string[] {
  const cells: string[] = [];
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
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

export function parseRawSpreadsheetCSV(text: string): ParsedTableResult {
  const cleaned = String(text || '').replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { headers: [], rows: [], delimiter: ',', error: 'CSV content is empty.' };
  }
  const lines = cleaned.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return {
      headers: [],
      rows: [],
      delimiter: ',',
      error: 'Include a header row plus at least one data row.',
    };
  }
  const delimiter = detectDelimiter(lines[0]);
  const headers = splitDelimitedRow(lines[0], delimiter);
  const rows = lines.slice(1).map((line) => splitDelimitedRow(line, delimiter));
  return { headers, rows, delimiter };
}

function normalizeHeaderToken(h: string): string {
  return String(h || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function autoSuggestMapping(headers: string[]): ColumnMapping {
  const norm = headers.map(normalizeHeaderToken);
  const mapping: ColumnMapping = {};
  const usedCols = new Set<number>();

  // Pass 1: exact alias match
  for (const field of CANONICAL_PRODUCT_FIELDS) {
    const idx = norm.findIndex((tok, i) => !usedCols.has(i) && field.aliases.includes(tok));
    if (idx >= 0) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }

  // Pass 2: substring match for unmapped fields
  for (const field of CANONICAL_PRODUCT_FIELDS) {
    if (mapping[field.key] != null) continue;
    const idx = norm.findIndex(
      (tok, i) =>
        !usedCols.has(i) &&
        tok.length >= 3 &&
        field.aliases.some((alias) => alias.length >= 4 && (tok.includes(alias) || alias.includes(tok)))
    );
    if (idx >= 0) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }

  return mapping;
}

function parseCleanNumber(raw: string | undefined): number {
  if (raw == null) return NaN;
  const stripped = String(raw).replace(/[$,%\s]/g, '').replace(/,/g, '');
  if (!stripped) return NaN;
  return Number(stripped);
}

export function buildMappedPreview(
  table: ParsedTableResult,
  mapping: ColumnMapping
): {
  rows: MappedPreviewRow[];
  validCount: number;
  invalidCount: number;
} {
  const seenSkus = new Set<string>();
  const rows: MappedPreviewRow[] = table.rows.map((cells, idx) => {
    const get = (field: CanonicalProductField): string => {
      const col = mapping[field];
      if (col == null || col < 0 || col >= cells.length) return '';
      return cells[col] ?? '';
    };

    const sku = get('sku').trim();
    const name = get('name').trim();
    const category = get('category').trim() || 'General';
    const unit = get('unit').trim() || 'pcs';
    const stockRaw = parseCleanNumber(get('stock'));
    const unitCostRaw = parseCleanNumber(get('unitCost'));
    const monthlyRaw = parseCleanNumber(get('monthlyDemand'));
    const annualRaw = parseCleanNumber(get('annualDemand'));
    const ltRaw = parseCleanNumber(get('leadTimeDays'));
    const orderCostRaw = parseCleanNumber(get('orderCost'));
    const holdRaw = parseCleanNumber(get('holdingRatePct'));
    const slRaw = parseCleanNumber(get('serviceLevelPct'));

    const issues: string[] = [];
    if (!sku) issues.push('Missing SKU');
    else if (seenSkus.has(sku.toUpperCase())) issues.push(`Duplicate SKU "${sku}"`);
    else seenSkus.add(sku.toUpperCase());

    if (!name) issues.push('Missing name');
    if (!Number.isFinite(stockRaw) || stockRaw < 0) issues.push('Invalid stock (must be ≥ 0)');
    if (!Number.isFinite(unitCostRaw) || unitCostRaw <= 0) issues.push('Invalid unit cost (must be > 0)');

    let monthlyDemand = 0;
    if (Number.isFinite(monthlyRaw) && monthlyRaw >= 0) {
      monthlyDemand = monthlyRaw;
    } else if (Number.isFinite(annualRaw) && annualRaw >= 0) {
      monthlyDemand = Number((annualRaw / 12).toFixed(2));
    }

    const leadTimeDays = Number.isFinite(ltRaw) && ltRaw >= 0 ? ltRaw : 14;
    const orderCost = Number.isFinite(orderCostRaw) && orderCostRaw >= 0 ? orderCostRaw : 120;
    const holdingRatePct = Number.isFinite(holdRaw) && holdRaw > 0 && holdRaw <= 200 ? holdRaw : 22;
    const serviceLevelPct = Number.isFinite(slRaw) && slRaw >= 50 && slRaw <= 99.9 ? slRaw : 95;

    return {
      line: idx + 2,
      sku,
      name,
      category,
      unit,
      stock: Number.isFinite(stockRaw) && stockRaw >= 0 ? stockRaw : 0,
      unitCost: Number.isFinite(unitCostRaw) && unitCostRaw > 0 ? unitCostRaw : 0,
      monthlyDemand,
      leadTimeDays,
      orderCost,
      holdingRatePct,
      serviceLevelPct,
      issues,
      valid: issues.length === 0,
    };
  });

  const validCount = rows.filter((r) => r.valid).length;
  return { rows, validCount, invalidCount: rows.length - validCount };
}

export function mappedRowsToCanonicalCSV(rows: MappedPreviewRow[]): string {
  const headers = [
    'sku',
    'name',
    'category',
    'unit',
    'stock',
    'unitCost',
    'orderCost',
    'holdingRate',
    'leadTimeDays',
    'serviceLevel',
    'avgMonthlyDemand',
  ];
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const r of rows) {
    if (!r.valid) continue;
    lines.push(
      [
        r.sku,
        r.name,
        r.category,
        r.unit,
        r.stock,
        r.unitCost,
        r.orderCost,
        r.holdingRatePct,
        r.leadTimeDays,
        r.serviceLevelPct,
        r.monthlyDemand,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

export const SAMPLE_MESSY_ERP_CSV = `ItemCode,Title,ItemGroup,UOM,OnHand,UnitPrice,AnnualUsage,SupplierLT
CNC-BLT-12,M12 Titanium Flange Bolt,Fasteners,pcs,420,3.85,2400,10
ELC-DRV-48,48V Brushless Servo Driver,Electronics,units,18,142.00,144,21
HYD-SL-08,Viton Hydraulic Shaft Seal,Seals,pcs,95,11.50,720,14`;
