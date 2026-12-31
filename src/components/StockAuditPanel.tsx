import React, { useMemo, useState } from 'react';
import { ClipboardCheck, FileSpreadsheet, RotateCcw } from 'lucide-react';
import { ErpDatabase, StockAuditLine, StockAuditRecord } from '../types/erp';
import { exportSingleSheetXlsx } from '../utils/excelEngine';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface StockAuditPanelProps {
  db: ErpDatabase;
  canEdit: boolean;
  auditorName: string;
  onApplyStockAudit: (record: StockAuditRecord, postToLedger: boolean) => void;
}

const AUDIT_REASONS = ['Counting Error', 'Damaged / Defective', 'Shrinkage / Lost', 'Found Extra', 'Internal Workshop Use'];

export function StockAuditPanel({ db, canEdit, auditorName, onApplyStockAudit }: StockAuditPanelProps) {
  const sym = db.settings.currencySymbol;
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [auditNotes, setAuditNotes] = useState('');
  const [postToLedger, setPostToLedger] = useState(true);

  const rows = useMemo<StockAuditLine[]>(() => {
    return db.parts.map((part) => {
      const hasInput = counts[part.id] !== undefined && counts[part.id] !== '';
      const physicalQty = hasInput ? Math.max(0, Number(counts[part.id]) || 0) : part.stockQty;
      const variance = physicalQty - part.stockQty;
      return {
        partId: part.id,
        sku: part.sku,
        name: part.name,
        systemQty: part.stockQty,
        physicalQty,
        variance,
        unitCost: part.unitCost,
        varianceValue: variance * part.unitCost,
        reason: reasons[part.id] || (variance === 0 ? 'Matched' : 'Counting Error'),
      };
    });
  }, [db.parts, counts, reasons]);

  const changedRows = useMemo(() => rows.filter((r) => r.variance !== 0), [rows]);
  const surplusValue = changedRows.filter((r) => r.varianceValue > 0).reduce((s, r) => s + r.varianceValue, 0);
  const shortageValue = changedRows.filter((r) => r.varianceValue < 0).reduce((s, r) => s + Math.abs(r.varianceValue), 0);
  const netValue = surplusValue - shortageValue;
  const countedCount = Object.values(counts).filter((v) => v !== '').length;

  const handleApply = () => {
    if (!canEdit || changedRows.length === 0) return;
    const record: StockAuditRecord = {
      id: genId('AUD'),
      date: todayIso(),
      auditor: auditorName,
      countedSkus: countedCount || rows.length,
      surplusValue,
      shortageValue,
      netValue,
      postedToLedger: postToLedger && netValue !== 0,
      notes: auditNotes.trim() || `Physical count reconciliation (${changedRows.length} adjusted SKUs)`,
      lines: changedRows,
    };
    onApplyStockAudit(record, postToLedger);
    setCounts({});
    setReasons({});
    setAuditNotes('');
  };

  const handleExportAudit = () => {
    const headers = ['SKU', 'PartName', 'SystemQty', 'PhysicalQty', 'Variance', 'UnitCost', 'VarianceValue', 'Reason'];
    const data = rows.map((r) => [r.sku, r.name, r.systemQty, r.physicalQty, r.variance, r.unitCost, r.varianceValue, r.reason]);
    exportSingleSheetXlsx('Stock_Audit_Count', headers, data, 'xlsx');
  };

  const audits = db.stockAudits ?? [];

  return (
    <div className="space-y-4">
      {/* KPI summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">SKUs Counted / Adjusted</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {countedCount} / {changedRows.length} diff
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Surplus Value (+)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
            {formatNpr(surplusValue, sym)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Shortage / Loss (-)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-0.5">
            {formatNpr(shortageValue, sym)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Net Adjustment Value</div>
          <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${netValue < 0 ? 'text-red-700' : 'text-emerald-800'}`}>
            {netValue >= 0 ? '+' : ''}{formatNpr(netValue, sym)}
          </div>
        </div>
      </div>

      {/* Audit table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200">
          <div className="text-xs text-slate-600">
            Enter actual physical rack counts below. Unedited rows stay equal to system quantity.
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCounts({});
                setReasons({});
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleExportAudit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Count (.xlsx)
            </button>
          </div>
        </div>

        <div className="overflow-x-auto sheet-scroll max-h-[50vh]">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 text-slate-700 z-10">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">SKU</th>
                <th className="px-3 py-2 text-left font-semibold">Part Name</th>
                <th className="px-3 py-2 text-right font-semibold">System Qty</th>
                <th className="px-3 py-2 text-right font-semibold w-28">Physical Qty</th>
                <th className="px-3 py-2 text-right font-semibold">Variance</th>
                <th className="px-3 py-2 text-right font-semibold">Unit Cost</th>
                <th className="px-3 py-2 text-right font-semibold">Diff Value</th>
                <th className="px-3 py-2 text-left font-semibold w-44">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const isDiff = r.variance !== 0;
                return (
                  <tr key={r.partId} className={isDiff ? (r.variance < 0 ? 'bg-red-50/40' : 'bg-emerald-50/40') : ''}>
                    <td className="px-3 py-2 font-mono text-slate-700">{r.sku}</td>
                    <td className="px-3 py-2 font-medium text-slate-900">{r.name}</td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">{r.systemQty}</td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        min={0}
                        value={counts[r.partId] ?? ''}
                        placeholder={String(r.systemQty)}
                        onChange={(e) => setCounts((prev) => ({ ...prev, [r.partId]: e.target.value }))}
                        className="w-20 px-2 py-1 text-right font-mono border border-slate-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                    </td>
                    <td className={`px-3 py-2 text-right font-mono font-bold tabular-nums ${r.variance < 0 ? 'text-red-700' : r.variance > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {r.variance > 0 ? `+${r.variance}` : r.variance}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">{formatNpr(r.unitCost, sym)}</td>
                    <td className={`px-3 py-2 text-right font-mono font-semibold tabular-nums ${r.varianceValue < 0 ? 'text-red-700' : r.varianceValue > 0 ? 'text-emerald-700' : 'text-slate-400'}`}>
                      {r.varianceValue > 0 ? '+' : ''}{formatNpr(r.varianceValue, sym)}
                    </td>
                    <td className="px-3 py-2">
                      <select
                        disabled={!isDiff}
                        value={reasons[r.partId] || 'Counting Error'}
                        onChange={(e) => setReasons((prev) => ({ ...prev, [r.partId]: e.target.value }))}
                        className="w-full px-2 py-1 border border-slate-300 rounded bg-white disabled:bg-slate-50 disabled:text-slate-400"
                      >
                        {isDiff ? (
                          AUDIT_REASONS.map((rsn) => <option key={rsn}>{rsn}</option>)
                        ) : (
                          <option>Matched</option>
                        )}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Apply action footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
            <input
              value={auditNotes}
              onChange={(e) => setAuditNotes(e.target.value)}
              placeholder="Audit note (e.g. Monthly Rack A-E physical check)"
              className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-slate-300 rounded"
            />
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer whitespace-nowrap">
              <input type="checkbox" checked={postToLedger} onChange={(e) => setPostToLedger(e.target.checked)} className="w-4 h-4 accent-emerald-700" />
              Post net variance to Ledger
            </label>
          </div>
          <button
            type="button"
            disabled={!canEdit || changedRows.length === 0}
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            Apply & Reconcile ({changedRows.length} SKUs)
          </button>
        </div>
      </div>

      {/* Audit history */}
      {audits.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
            Completed Stock Audits ({audits.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="px-4 py-2 text-left font-medium">Audit ID</th>
                  <th className="px-4 py-2 text-left font-medium">Date (BS)</th>
                  <th className="px-4 py-2 text-left font-medium">Auditor</th>
                  <th className="px-4 py-2 text-right font-medium">Adjusted SKUs</th>
                  <th className="px-4 py-2 text-right font-medium">Net Value</th>
                  <th className="px-4 py-2 text-left font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2 font-mono text-slate-700">{a.id}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{a.date} · {formatBsDate(a.date)}</td>
                    <td className="px-4 py-2 text-slate-700">{a.auditor}</td>
                    <td className="px-4 py-2 text-right font-mono">{a.lines.length}</td>
                    <td className={`px-4 py-2 text-right font-mono font-semibold ${a.netValue < 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                      {a.netValue >= 0 ? '+' : ''}{formatNpr(a.netValue, sym)}
                    </td>
                    <td className="px-4 py-2 text-slate-600">{a.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
