import assert from 'node:assert/strict';
import test from 'node:test';
import {
  autoSuggestMapping,
  buildMappedPreview,
  detectDelimiter,
  mappedRowsToCanonicalCSV,
  parseRawSpreadsheetCSV,
  SAMPLE_MESSY_ERP_CSV,
} from './csvMapper.ts';

test('CSV column mapper detects delimiters and auto-maps messy ERP headers', () => {
  assert.equal(detectDelimiter('a;b;c'), ';');
  assert.equal(detectDelimiter('a\tb\tc'), '\t');
  assert.equal(detectDelimiter('a,b,c'), ',');

  const parsed = parseRawSpreadsheetCSV(SAMPLE_MESSY_ERP_CSV);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.rows.length, 3);

  const mapping = autoSuggestMapping(parsed.headers);
  assert.equal(mapping.sku, 0);
  assert.equal(mapping.name, 1);
  assert.equal(mapping.category, 2);
  assert.equal(mapping.unit, 3);
  assert.equal(mapping.stock, 4);
  assert.equal(mapping.unitCost, 5);
  assert.equal(mapping.annualDemand, 6);
  assert.equal(mapping.leadTimeDays, 7);

  const preview = buildMappedPreview(parsed, mapping);
  assert.equal(preview.validCount, 3);
  assert.equal(preview.invalidCount, 0);
  // AnnualUsage 2400 -> monthlyDemand 200
  assert.equal(preview.rows[0].monthlyDemand, 200);

  const canonical = mappedRowsToCanonicalCSV(preview.rows);
  assert.ok(canonical.startsWith('sku,name,category,unit,stock,unitCost'));
  assert.ok(canonical.includes('CNC-BLT-12'));
});

test('CSV column mapper catches duplicate SKUs, negative stock, and escapes formula cells', () => {
  const messy = `Code,Description,Qty,Price
A-1,=BAD_FORMULA,10,5.50
A-1,Duplicate,20,6.00
B-2,Bad Qty,-5,4.00`;

  const parsed = parseRawSpreadsheetCSV(messy);
  const mapping = autoSuggestMapping(parsed.headers);
  const preview = buildMappedPreview(parsed, mapping);

  assert.equal(preview.validCount, 1);
  assert.equal(preview.invalidCount, 2);
  assert.ok(preview.rows[1].issues.some((i) => i.includes('Duplicate')));
  assert.ok(preview.rows[2].issues.some((i) => i.includes('Invalid stock')));

  const canonical = mappedRowsToCanonicalCSV(preview.rows);
  assert.ok(canonical.includes("'=BAD_FORMULA"));
});
