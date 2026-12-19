import { ArrowDown, CalendarDays, FileText, Users, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { Select } from '../components/ui/Field';
import { Spinner } from '../components/ui/Spinner';
import * as reportsApi from '../features/reports/reportsApi';
import { getApiError } from '../lib/api/errors';

const REPORT_TYPES = [
  { value: 'monthly', label: 'Monthly rent report', icon: CalendarDays, description: 'Expected, collected, outstanding per tenant for a specific month' },
  { value: 'yearly', label: 'Yearly rent report', icon: CalendarDays, description: 'Annual summary with monthly breakdown' },
  { value: 'tenant', label: 'Tenant report', icon: Users, description: 'All invoices and payments for a specific tenant' },
  { value: 'unit', label: 'Unit report', icon: FileText, description: 'All invoices and payments for a specific rental unit' },
  { value: 'outstanding', label: 'Outstanding rent report', icon: FileText, description: 'All unpaid and overdue invoices grouped by tenant' },
  { value: 'payments', label: 'Payment history', icon: Wallet, description: 'All payments with optional filters (tenant, unit, date range)' },
  { value: 'deposits', label: 'Deposits report', icon: FileText, description: 'Security deposits with deductions and refunds' },
  { value: 'expenses', label: 'Expenses report', icon: FileText, description: 'Property expenses by category and date range' },
  { value: 'income-summary', label: 'Income summary (P&L)', icon: Wallet, description: 'Rental income minus expenses for a year' },
] as const;

type ReportType = typeof REPORT_TYPES[number]['value'];

const FORMATS = [
  { value: 'json', label: 'JSON' },
  { value: 'pdf', label: 'PDF' },
  { value: 'csv', label: 'CSV' },
  { value: 'xlsx', label: 'Excel' },
] as const;

export function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>('monthly');
  const [format, setFormat] = useState<'json' | 'pdf' | 'csv' | 'xlsx'>('pdf');
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [year, setYear] = useState(new Date().getFullYear());
  const [tenantId, setTenantId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [category, setCategory] = useState('');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const downloadReport = async () => {
    setGenerating(true);
    setError(null);
    try {
      const params: Record<string, string> = { format };
      if (reportType === 'monthly') params.month = month;
      if (reportType === 'yearly') params.year = String(year);
      if (reportType === 'tenant') params.tenantId = tenantId;
      if (reportType === 'unit') params.unitId = unitId;
      if (reportType === 'payments') {
        if (tenantId) params.tenantId = tenantId;
        if (unitId) params.unitId = unitId;
        if (from) params.from = from;
        if (to) params.to = to;
      }
      if (reportType === 'deposits') {
        if (tenantId) params.tenantId = tenantId;
        if (unitId) params.unitId = unitId;
      }
      if (reportType === 'expenses') {
        if (from) params.from = from;
        if (to) params.to = to;
        if (category) params.category = category;
      }
      if (reportType === 'income-summary' && year) params.year = String(year);

      const blob = await reportsApi.downloadReport(reportType, params);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${reportType}-report.${format === 'xlsx' ? 'xlsx' : format === 'pdf' ? 'pdf' : format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setGenerating(false);
    }
  };

  const previewReport = async () => {
    setGenerating(true);
    setError(null);
    try {
      const params: Record<string, string> = { format: 'json' };
      if (reportType === 'monthly') params.month = month;
      if (reportType === 'yearly') params.year = String(year);
      if (reportType === 'tenant') params.tenantId = tenantId;
      if (reportType === 'unit') params.unitId = unitId;
      if (reportType === 'payments') {
        if (tenantId) params.tenantId = tenantId;
        if (unitId) params.unitId = unitId;
        if (from) params.from = from;
        if (to) params.to = to;
      }
      if (reportType === 'deposits') {
        if (tenantId) params.tenantId = tenantId;
        if (unitId) params.unitId = unitId;
      }
      if (reportType === 'expenses') {
        if (from) params.from = from;
        if (to) params.to = to;
        if (category) params.category = category;
      }
      if (reportType === 'income-summary' && year) params.year = String(year);

      const data = await reportsApi.previewReport(reportType, params);
      const newWindow = window.open();
      if (!newWindow) return;
      newWindow.document.write(JSON.stringify(data, null, 2));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Generate and download financial reports in PDF, CSV, Excel, or JSON format."
      />

      {error ? (
        <Alert tone="error" className="mb-4">
          <div className="flex items-start justify-between gap-3">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} className="shrink-0 text-xs font-semibold underline underline-offset-2">Dismiss</button>
          </div>
        </Alert>
      ) : null}

      <section aria-label="Report type selector" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-5">
        {REPORT_TYPES.map((r) => (
          <button
            key={r.value}
            type="button"
            onClick={() => setReportType(r.value)}
            className={`p-4 rounded-xl border-2 transition-colors text-left ${
              reportType === r.value
                ? 'border-brand-600 bg-brand-50 dark:border-brand-400 dark:bg-brand-950/40'
                : 'border-slate-200 hover:border-brand-300 dark:border-slate-700 dark:hover:border-brand-700'
            }`}
          >
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
              {r.icon ? <r.icon className="size-5" aria-hidden="true" /> : <FileText className="size-5" aria-hidden="true" />}
            </div>
            <div className="mt-3 min-w-0">
              <h3 className="font-semibold text-slate-900 dark:text-white">{r.label}</h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{r.description}</p>
            </div>
          </button>
        ))}
      </section>

      <section aria-label="Report options" className="mb-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h3 className="font-semibold text-slate-900 dark:text-white">Options</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Select label="Format" value={format} onChange={(e) => setFormat(e.target.value as 'json' | 'pdf' | 'csv' | 'xlsx')}>
              {FORMATS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
            </Select>
          </div>

          {reportType === 'monthly' && (
            <div>
              <Input label="Month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            </div>
          )}

          {reportType === 'yearly' && (
            <div>
              <Input label="Year" type="number" min="2020" max={new Date().getFullYear() + 5} value={year} onChange={(e) => setYear(Number(e.target.value))} />
            </div>
          )}

          {reportType === 'tenant' && (
            <div>
              <Input label="Tenant" placeholder="Tenant ID" value={tenantId} onChange={(e) => setTenantId(e.target.value)} />
            </div>
          )}

          {reportType === 'unit' && (
            <div>
              <Input label="Unit" placeholder="Unit ID" value={unitId} onChange={(e) => setUnitId(e.target.value)} />
            </div>
          )}

          {reportType === 'payments' && (
            <>
              <div>
                <Input label="Tenant (optional)" placeholder="Tenant ID" value={tenantId} onChange={(e) => setTenantId(e.target.value)} />
              </div>
              <div>
                <Input label="Unit (optional)" placeholder="Unit ID" value={unitId} onChange={(e) => setUnitId(e.target.value)} />
              </div>
              <div>
                <Input label="From (optional)" type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <Input label="To (optional)" type="month" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
            </>
          )}

          {reportType === 'deposits' && (
            <>
              <div>
                <Input label="Tenant (optional)" placeholder="Tenant ID" value={tenantId} onChange={(e) => setTenantId(e.target.value)} />
              </div>
              <div>
                <Input label="Unit (optional)" placeholder="Unit ID" value={unitId} onChange={(e) => setUnitId(e.target.value)} />
              </div>
            </>
          )}

          {reportType === 'expenses' && (
            <>
              <div>
                <Input label="From (optional)" type="month" value={from} onChange={(e) => setFrom(e.target.value)} />
              </div>
              <div>
                <Input label="To (optional)" type="month" value={to} onChange={(e) => setTo(e.target.value)} />
              </div>
              <div>
                <Select label="Category (optional)" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">All categories</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="repairs">Repairs</option>
                  <option value="plumbing">Plumbing</option>
                  <option value="electricity">Electricity</option>
                  <option value="water">Water</option>
                  <option value="property_taxes">Property Taxes</option>
                  <option value="renovation">Renovation</option>
                  <option value="other">Other</option>
                </Select>
              </div>
            </>
          )}

          {reportType === 'income-summary' && (
            <div>
              <Input label="Year" type="number" min="2020" max={new Date().getFullYear() + 5} value={year} onChange={(e) => setYear(Number(e.target.value))} />
            </div>
          )}
        </div>
      </section>

      <section aria-label="Actions" className="flex flex-wrap gap-3">
        <Button onClick={previewReport} disabled={generating}>
          {generating ? <Spinner className="size-4 animate-spin" aria-hidden="true" /> : null}
          <FileText className="size-4" aria-hidden="true" /> Preview (JSON)
        </Button>
        <Button variant="secondary" onClick={downloadReport} disabled={generating}>
          {generating ? <Spinner className="size-4 animate-spin" aria-hidden="true" /> : null}
          <ArrowDown className="size-4" aria-hidden="true" /> Download {format.toUpperCase()}
        </Button>
      </section>
    </>
  );
}