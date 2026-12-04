import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileUp, Download, CheckCircle2 } from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { buildImportRows, detectMapping, MAPPABLE_FIELDS, parseCsv, TEMPLATE_CSV, type ColumnMapping, type MappableField } from '../utils/csv';
import { downloadText } from '../utils/download';
import { todayKey } from '../utils/dates';
import { cn } from '../utils/format';
import Button from '../components/ui/Button';
import Panel from '../components/ui/Panel';
import { inputClass, labelClass } from '../components/ui/styles';

const MAX_ROWS = 5000;

export default function ImportPage() {
  const { categories, accounts, transactions, addTransactions } = useFinance();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [defaultType, setDefaultType] = useState<'expense' | 'income'>('expense');
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  const rows = useMemo(() => {
    if (dataRows.length === 0 || mapping.date === undefined || mapping.amount === undefined) return [];
    return buildImportRows(dataRows, { mapping, categories, accounts, existing: transactions, defaultType, today: todayKey() });
  }, [dataRows, mapping, categories, accounts, transactions, defaultType]);

  const ready = rows.filter((r) => r.status === 'ready');
  const duplicates = rows.filter((r) => r.status === 'duplicate');
  const invalid = rows.filter((r) => r.status === 'invalid');

  const onFile = async (file: File | undefined) => {
    setError('');
    if (!file) return;
    if (!/\.csv$|text\/csv|application\/vnd\.ms-excel/i.test(file.name + ' ' + file.type)) {
      setError('Choose a .csv file. Export your bank statement or spreadsheet as CSV first.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('This file is larger than 5 MB. Split it into smaller files and import each one.');
      return;
    }
    const text = await file.text();
    const parsed = parseCsv(text);
    if (parsed.length < 2) {
      setError('The file needs a header row and at least one transaction row.');
      return;
    }
    if (parsed.length - 1 > MAX_ROWS) {
      setError(`Import up to ${MAX_ROWS} rows at a time.`);
      return;
    }
    const [head, ...body] = parsed;
    setFileName(file.name);
    setHeaders(head);
    setDataRows(body);
    setMapping(detectMapping(head));
  };

  const reset = () => {
    setFileName(''); setHeaders([]); setDataRows([]); setMapping({}); setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const runImport = async () => {
    if (ready.length === 0) return;
    setImporting(true);
    try {
      const saved = await addTransactions(ready.map((r) => r.draft!));
      toast(`Imported ${saved} transaction${saved === 1 ? '' : 's'}`);
      reset();
    } catch {
      toast('Import failed. Nothing was saved, so you can try again.', 'error');
    } finally {
      setImporting(false);
    }
  };

  const setField = (field: MappableField, value: string) => {
    setMapping((m) => {
      const next = { ...m };
      if (value === '') delete next[field];
      else next[field] = Number(value);
      return next;
    });
  };

  const [dragging, setDragging] = useState(false);
  const missingRequired = MAPPABLE_FIELDS.filter((f) => f.required && mapping[f.key] === undefined);

  return (
    <div className="space-y-6">
      <Panel
        title="Import transactions from CSV"
        subtitle="Bring in a bank statement or spreadsheet. You review every row before anything is saved."
        action={
          <Button variant="secondary" size="sm" icon={<Download className="h-4 w-4" />} onClick={() => downloadText('moneymate-import-template.csv', TEMPLATE_CSV, 'text/csv')}>
            Template
          </Button>
        }
      >
        <div className="space-y-5">
          <label
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); onFile(e.dataTransfer.files?.[0]); }}
            className={cn(
              'group relative flex cursor-pointer flex-col items-center gap-3 overflow-hidden rounded-2xl border border-dashed px-6 py-10 text-center transition duration-300 focus-within:ring-4 focus-within:ring-gold/25',
              dragging ? 'scale-[1.01] border-gold bg-gold/15' : 'border-gold/60 bg-gold/[0.06] hover:border-gold hover:bg-gold/10',
            )}
          >
            <span aria-hidden className="gold-line pointer-events-none absolute inset-x-10 top-0 h-px opacity-80" />
            <span className={cn('flex h-14 w-14 items-center justify-center rounded-2xl ring-1 transition duration-300',
              fileName ? 'bg-accent/15 text-accent ring-accent/25' : 'bg-gold/15 text-gold-text ring-gold/30', dragging && 'scale-110')}>
              {fileName ? <CheckCircle2 className="h-7 w-7" aria-hidden /> : <FileUp className="h-7 w-7" aria-hidden />}
            </span>
            <span className="text-sm font-semibold text-fg">
              {dragging ? 'Drop your CSV file here' : fileName || 'Choose a CSV file'}
            </span>
            <span className="text-xs text-fg-muted">
              {fileName ? 'Choose another file to replace it. ' : 'or drag and drop it here. '}
              Dates can be DD/MM/YYYY or YYYY-MM-DD. Amounts can include commas or ₹.
            </span>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>}
          <p className="text-xs text-fg-muted">
            Imported rows are checked for duplicates against your existing transactions and within the file. Your privacy: the file is read in this browser and never uploaded.
          </p>
        </div>
      </Panel>

      {headers.length > 0 && (
        <Panel title="Map your columns" subtitle="We guessed these from the header row. Change any that are wrong.">
          <div className="grid gap-4 sm:grid-cols-2">
            {MAPPABLE_FIELDS.map((f) => (
              <div key={f.key}>
                <label htmlFor={`map-${f.key}`} className={labelClass}>{f.label}{f.required && <span className="text-danger"> *</span>}</label>
                <select id={`map-${f.key}`} className={inputClass} value={mapping[f.key] ?? ''} onChange={(e) => setField(f.key, e.target.value)}>
                  <option value="">{f.required ? 'Choose a column' : 'Not in file'}</option>
                  {headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h || `Column ${i + 1}`}</option>)}
                </select>
              </div>
            ))}
          </div>
          <div className="mt-5 max-w-xs">
            <label htmlFor="default-type" className={labelClass}>Rows without a type column are</label>
            <select id="default-type" className={inputClass} value={defaultType} onChange={(e) => setDefaultType(e.target.value as 'expense' | 'income')}>
              <option value="expense">Expenses</option>
              <option value="income">Income</option>
            </select>
          </div>
          {missingRequired.length > 0 && (
            <p className="mt-4 text-sm text-warning">Choose a column for {missingRequired.map((f) => f.label).join(' and ')} to see a preview.</p>
          )}
        </Panel>
      )}

      {rows.length > 0 && (
        <Panel
          title="Preview"
          subtitle={`${ready.length} ready · ${duplicates.length} duplicate${duplicates.length === 1 ? '' : 's'} skipped · ${invalid.length} with errors`}
          action={<Button variant="ghost" size="sm" onClick={reset}>Start over</Button>}
        >
          <div className="max-h-[420px] overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="sticky top-0 bg-surface-2 text-xs uppercase tracking-wide text-fg-muted">
                <tr>
                  <th className="px-3 py-2">Line</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.slice(0, 200).map((r) => (
                  <tr key={r.line} className={cn(r.status === 'invalid' && 'bg-danger/5', r.status === 'duplicate' && 'opacity-60')}>
                    <td className="px-3 py-2 text-fg-muted">{r.line}</td>
                    <td className="px-3 py-2">
                      <span className={cn('rounded-md px-2 py-0.5 text-xs font-medium',
                        r.status === 'ready' ? 'bg-success/10 text-success' : r.status === 'duplicate' ? 'bg-fg-muted/10 text-fg-muted' : 'bg-danger/10 text-danger')}>
                        {r.status === 'ready' ? 'Ready' : r.status === 'duplicate' ? 'Duplicate' : 'Error'}
                      </span>
                      {r.messages.length > 0 && <p className="mt-1 text-xs text-fg-muted">{r.messages.join('; ')}</p>}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{r.preview.date}</td>
                    <td className="max-w-[220px] truncate px-3 py-2">{r.preview.description}</td>
                    <td className="px-3 py-2 capitalize">{r.preview.type}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{r.preview.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rows.length > 200 && <p className="mt-2 text-xs text-fg-muted">Showing the first 200 of {rows.length} rows. All rows are checked on import.</p>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-fg-muted">Only ready rows are imported. Duplicates and errors are skipped.</p>
            <Button onClick={runImport} disabled={ready.length === 0 || importing}>
              {importing ? 'Importing…' : `Import ${ready.length} transaction${ready.length === 1 ? '' : 's'}`}
            </Button>
          </div>
        </Panel>
      )}

      {accounts.length === 0 && (
        <p className="text-xs text-fg-muted">Tip: <Link to="/settings" className="text-accent hover:underline">add your accounts</Link> first so imported rows are linked to the right balance.</p>
      )}
    </div>
  );
}
