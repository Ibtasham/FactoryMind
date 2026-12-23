import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { Button, Modal, Select } from '../ui/Primitives';
import {
  autoSuggestMapping,
  buildMappedPreview,
  CANONICAL_PRODUCT_FIELDS,
  CanonicalProductField,
  ColumnMapping,
  mappedRowsToCanonicalCSV,
  parseRawSpreadsheetCSV,
  SAMPLE_MESSY_ERP_CSV,
} from '../../engine/csvMapper';
import { fmtMoney, fmtNum } from '../../engine/formatters';
import { useStore } from '../../store/StoreContext';

export const CsvMappingModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { importProductsCSV, pushToast, recordAction } = useStore();
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('Pasted CSV');
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [parseError, setParseError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const table = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseRawSpreadsheetCSV(rawText);
  }, [rawText]);

  const preview = useMemo(() => {
    if (!table || table.error) return null;
    return buildMappedPreview(table, mapping);
  }, [table, mapping]);

  const loadRaw = (text: string, label: string) => {
    setRawText(text);
    setFileName(label);
    const parsed = parseRawSpreadsheetCSV(text);
    if (parsed.error) {
      setParseError(parsed.error);
      setMapping({});
      return;
    }
    setParseError(null);
    setMapping(autoSuggestMapping(parsed.headers));
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => loadRaw(String(reader.result || ''), file.name);
    reader.onerror = () => setParseError(`Could not read "${file.name}".`);
    reader.readAsText(file);
    e.target.value = '';
  };

  const updateMap = (field: CanonicalProductField, value: string) => {
    setMapping((prev) => ({
      ...prev,
      [field]: value === '' ? null : Number(value),
    }));
  };

  const missingRequired = useMemo(() => {
    if (!table || table.error) return [];
    return CANONICAL_PRODUCT_FIELDS.filter((f) => f.required && mapping[f.key] == null).map((f) => f.label);
  }, [table, mapping]);

  const handleCommit = () => {
    if (!preview || preview.validCount === 0) return;
    const canonicalCsv = mappedRowsToCanonicalCSV(preview.rows);
    try {
      const res = importProductsCSV(canonicalCsv);
      recordAction('import', 'Mapped ERP CSV import', `${res.created} created, ${res.updated} updated from ${fileName}`, 'inventory');
      pushToast({
        type: 'success',
        message: `Imported ${res.created} new and updated ${res.updated} SKU(s) via Column Mapper.`,
      });
      setRawText('');
      setMapping({});
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to import mapped CSV.';
      setParseError(msg);
      pushToast({ type: 'error', message: msg });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import ERP / Excel CSV (Column Mapper)"
      subtitle="Upload or paste any spreadsheet export — map columns interactively before importing into your workspace."
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Choose CSV File
            </Button>
            <Button size="sm" variant="secondary" onClick={() => loadRaw(SAMPLE_MESSY_ERP_CSV, 'sample-erp-export.csv')}>
              <FileSpreadsheet className="h-3.5 w-3.5" /> Try Sample Messy ERP CSV
            </Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv,.tsv,.txt" className="hidden" onChange={handleFile} />
          </div>
          {table && !table.error && (
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">
              {table.headers.length} columns · {table.rows.length} rows · delimiter {table.delimiter === '\t' ? 'TAB' : `"${table.delimiter}"`}
            </span>
          )}
        </div>

        <textarea
          aria-label="Paste raw CSV spreadsheet content"
          rows={4}
          value={rawText}
          onChange={(e) => loadRaw(e.target.value, 'Pasted CSV')}
          placeholder="Paste CSV/TSV rows with any column headers (e.g. ItemCode, Title, OnHand, UnitPrice, AnnualUsage)..."
          className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101827] p-2.5 font-mono text-xs text-slate-900 dark:text-slate-100"
        />

        {parseError && (
          <div role="alert" className="rounded-md border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
            {parseError}
          </div>
        )}

        {table && !table.error && (
          <>
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Map Spreadsheet Columns to FactoryMind Fields
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {CANONICAL_PRODUCT_FIELDS.map((field) => (
                  <label key={field.key} className="block space-y-1 text-[11px]">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {field.label}
                      {field.required && <span className="text-rose-500 ml-0.5">*</span>}
                    </span>
                    <Select
                      aria-label={`Map ${field.label}`}
                      value={mapping[field.key] != null ? String(mapping[field.key]) : ''}
                      onChange={(e) => updateMap(field.key, e.target.value)}
                    >
                      <option value="">— Skip / Default —</option>
                      {table.headers.map((h, i) => (
                        <option key={`${i}-${h}`} value={String(i)}>
                          {h || `Column ${i + 1}`}
                        </option>
                      ))}
                    </Select>
                  </label>
                ))}
              </div>
            </div>

            {missingRequired.length > 0 && (
              <div role="alert" className="rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/35 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                Map required field(s) to continue: {missingRequired.join(', ')}.
              </div>
            )}

            {preview && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    Preview (first {Math.min(5, preview.rows.length)} of {preview.rows.length} rows)
                  </span>
                  <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                    {preview.validCount} valid · {preview.invalidCount} skipped
                  </span>
                </div>
                <div className="overflow-x-auto rounded-md border border-slate-200 dark:border-slate-700/55">
                  <table className="w-full text-[11px]">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-[#19263a] border-b border-slate-200 dark:border-slate-700/55 text-left text-slate-600 dark:text-slate-300">
                        <th className="py-1.5 px-2">SKU</th>
                        <th className="py-1.5 px-2">Name</th>
                        <th className="py-1.5 px-2 text-right">Stock</th>
                        <th className="py-1.5 px-2 text-right">Cost</th>
                        <th className="py-1.5 px-2 text-right">Mo. Demand</th>
                        <th className="py-1.5 px-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {preview.rows.slice(0, 5).map((r) => (
                        <tr key={r.line}>
                          <td className="py-1.5 px-2 font-mono">{r.sku || '—'}</td>
                          <td className="py-1.5 px-2 truncate max-w-[160px]">{r.name || '—'}</td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">{fmtNum(r.stock, 0)}</td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">{fmtMoney(r.unitCost)}</td>
                          <td className="py-1.5 px-2 text-right font-mono tabular-nums">{fmtNum(r.monthlyDemand, 1)}</td>
                          <td className="py-1.5 px-2">
                            {r.valid ? (
                              <span className="text-[var(--fm-success)] font-medium">Ready</span>
                            ) : (
                              <span className="text-[var(--fm-critical)]">{r.issues.join('; ')}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700/55">
          <Button variant="secondary" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!preview || preview.validCount === 0 || missingRequired.length > 0}
            onClick={handleCommit}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Import {preview ? preview.validCount : 0} Valid Row(s)
          </Button>
        </div>
      </div>
    </Modal>
  );
};
