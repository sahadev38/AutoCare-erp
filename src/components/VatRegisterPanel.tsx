import React, { useMemo, useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import { ErpDatabase } from '../types/erp';
import { exportSingleSheetXlsx } from '../utils/excelEngine';
import { formatNpr } from '../utils/format';
import { formatBsDate, getBsMonthKey, isDateInFiscalYear } from '../utils/nepalDate';

interface VatRegisterPanelProps {
  db: ErpDatabase;
  fiscalYear: string;
}

export function VatRegisterPanel({ db, fiscalYear }: VatRegisterPanelProps) {
  const sym = db.settings.currencySymbol;
  const [view, setView] = useState<'monthly' | 'bikri' | 'kharid'>('monthly');

  const salesFiltered = useMemo(
    () => db.invoices.filter((i) => isDateInFiscalYear(i.date, fiscalYear)),
    [db.invoices, fiscalYear],
  );
  const purchasesFiltered = useMemo(
    () => db.purchases.filter((p) => isDateInFiscalYear(p.date, fiscalYear)),
    [db.purchases, fiscalYear],
  );

  const monthlyRows = useMemo(() => {
    const map = new Map<
      string,
      { key: string; label: string; salesTaxable: number; outputVat: number; salesExempt: number; purchaseTaxable: number; inputVat: number; purchaseExempt: number }
    >();
    const ensure = (date: string) => {
      const m = getBsMonthKey(date);
      if (!map.has(m.key)) {
        map.set(m.key, {
          key: m.key,
          label: m.label,
          salesTaxable: 0,
          outputVat: 0,
          salesExempt: 0,
          purchaseTaxable: 0,
          inputVat: 0,
          purchaseExempt: 0,
        });
      }
      return map.get(m.key)!;
    };

    for (const inv of salesFiltered) {
      const entry = ensure(inv.date);
      if (inv.vatEnabled) {
        entry.salesTaxable += Math.max(0, inv.subtotal - inv.discount);
        entry.outputVat += inv.vatAmount;
      } else {
        entry.salesExempt += Math.max(0, inv.subtotal - inv.discount);
      }
    }
    for (const po of purchasesFiltered) {
      const entry = ensure(po.date);
      if (po.vatEnabled) {
        entry.purchaseTaxable += po.subtotal;
        entry.inputVat += po.vatAmount;
      } else {
        entry.purchaseExempt += po.subtotal;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [salesFiltered, purchasesFiltered]);

  const totals = useMemo(
    () =>
      monthlyRows.reduce(
        (acc, r) => ({
          salesTaxable: acc.salesTaxable + r.salesTaxable,
          outputVat: acc.outputVat + r.outputVat,
          purchaseTaxable: acc.purchaseTaxable + r.purchaseTaxable,
          inputVat: acc.inputVat + r.inputVat,
        }),
        { salesTaxable: 0, outputVat: 0, purchaseTaxable: 0, inputVat: 0 },
      ),
    [monthlyRows],
  );

  const netVat = totals.outputVat - totals.inputVat;

  const exportIrdExcel = () => {
    if (view === 'kharid') {
      const headers = ['Miti (BS)', 'Date (AD)', 'Bill No', 'Supplier Name', 'PAN', 'Exempt', 'Taxable Purchase', 'Input VAT (13%)', 'Total'];
      const rows = purchasesFiltered.map((p) => [
        formatBsDate(p.date), p.date, p.billNo, p.supplier, p.supplierPan || '',
        p.vatEnabled ? 0 : p.subtotal, p.vatEnabled ? p.subtotal : 0, p.vatAmount, p.grandTotal,
      ]);
      exportSingleSheetXlsx(`IRD_Kharid_Khata_${fiscalYear === 'ALL' ? 'All' : fiscalYear.replace('/', '-')}`, headers, rows, 'xlsx');
    } else if (view === 'bikri') {
      const headers = ['Miti (BS)', 'Date (AD)', 'Invoice No', 'Buyer Name', 'PAN', 'Non-Taxable', 'Taxable Sales', 'Output VAT (13%)', 'Total'];
      const rows = salesFiltered.map((i) => [
        formatBsDate(i.date), i.date, i.invoiceNo, i.customerName, i.customerPan || '',
        i.vatEnabled ? 0 : Math.max(0, i.subtotal - i.discount), i.vatEnabled ? Math.max(0, i.subtotal - i.discount) : 0, i.vatAmount, i.grandTotal,
      ]);
      exportSingleSheetXlsx(`IRD_Bikri_Khata_${fiscalYear === 'ALL' ? 'All' : fiscalYear.replace('/', '-')}`, headers, rows, 'xlsx');
    } else {
      const headers = ['BS Month', 'Taxable Sales', 'Output VAT (13%)', 'Taxable Purchase', 'Input VAT (13%)', 'Net VAT Payable / (Credit)'];
      const rows = monthlyRows.map((m) => [
        m.label, m.salesTaxable, m.outputVat, m.purchaseTaxable, m.inputVat, m.outputVat - m.inputVat,
      ]);
      exportSingleSheetXlsx(`IRD_Monthly_VAT_Summary_${fiscalYear === 'ALL' ? 'All' : fiscalYear.replace('/', '-')}`, headers, rows, 'xlsx');
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Taxable Sales (Bikri)</div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">{formatNpr(totals.salesTaxable, sym)}</div>
          <div className="text-[11px] font-mono text-emerald-700">Output VAT: {formatNpr(totals.outputVat, sym)}</div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Taxable Purchase (Kharid)</div>
          <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">{formatNpr(totals.purchaseTaxable, sym)}</div>
          <div className="text-[11px] font-mono text-amber-700">Input VAT: {formatNpr(totals.inputVat, sym)}</div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">{netVat >= 0 ? 'Net VAT Payable to IRD' : 'VAT Credit Carry-Forward'}</div>
          <div className={`text-lg font-bold font-mono mt-0.5 ${netVat >= 0 ? 'text-red-700' : 'text-emerald-800'}`}>
            {formatNpr(Math.abs(netVat), sym)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4 flex items-center justify-end">
          <button
            type="button"
            onClick={exportIrdExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export {view === 'monthly' ? 'Summary' : view === 'bikri' ? 'Bikri Khata' : 'Kharid Khata'} (.xlsx)
          </button>
        </div>
      </div>

      {/* View Toggle */}
      <div className="inline-flex p-1 bg-slate-200/70 rounded-md">
        {([
          ['monthly', 'Monthly VAT Return Summary'],
          ['bikri', `Bikri Khata / Sales (${salesFiltered.length})`],
          ['kharid', `Kharid Khata / Purchase (${purchasesFiltered.length})`],
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`px-3 py-1.5 text-xs font-medium rounded ${view === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="overflow-x-auto">
          {view === 'monthly' && (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Nepali Month (BS)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Taxable Sales</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Output VAT (13%)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Taxable Purchase</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Input VAT (13%)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Net VAT Payable / (Credit)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlyRows.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">No VAT transactions found for this fiscal year.</td></tr>
                ) : (
                  monthlyRows.map((m) => {
                    const diff = m.outputVat - m.inputVat;
                    return (
                      <tr key={m.key} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">{m.label}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatNpr(m.salesTaxable, sym)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-700">{formatNpr(m.outputVat, sym)}</td>
                        <td className="px-4 py-2.5 text-right font-mono">{formatNpr(m.purchaseTaxable, sym)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-amber-700">{formatNpr(m.inputVat, sym)}</td>
                        <td className={`px-4 py-2.5 text-right font-mono font-bold ${diff >= 0 ? 'text-red-700' : 'text-emerald-800'}`}>
                          {diff >= 0 ? formatNpr(diff, sym) : `(${formatNpr(Math.abs(diff), sym)})`}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}

          {view === 'bikri' && (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Miti (BS)</th>
                  <th className="px-4 py-2.5 font-semibold">Invoice No</th>
                  <th className="px-4 py-2.5 font-semibold">Buyer Name</th>
                  <th className="px-4 py-2.5 font-semibold">Buyer PAN</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Taxable Sales</th>
                  <th className="px-4 py-2.5 font-semibold text-right">VAT (13%)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesFiltered.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-slate-600">{formatBsDate(i.date)}</td>
                    <td className="px-4 py-2 font-mono font-semibold text-slate-900">{i.invoiceNo}</td>
                    <td className="px-4 py-2">{i.customerName}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{i.customerPan || '—'}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatNpr(i.vatEnabled ? Math.max(0, i.subtotal - i.discount) : 0, sym)}</td>
                    <td className="px-4 py-2 text-right font-mono text-emerald-700">{formatNpr(i.vatAmount, sym)}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold">{formatNpr(i.grandTotal, sym)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {view === 'kharid' && (
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Miti (BS)</th>
                  <th className="px-4 py-2.5 font-semibold">Bill No</th>
                  <th className="px-4 py-2.5 font-semibold">Supplier</th>
                  <th className="px-4 py-2.5 font-semibold">PAN</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Taxable Purchase</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Input VAT (13%)</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchasesFiltered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-mono text-slate-600">{formatBsDate(p.date)}</td>
                    <td className="px-4 py-2 font-mono font-semibold text-slate-900">{p.billNo}</td>
                    <td className="px-4 py-2">{p.supplier}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">{p.supplierPan || '—'}</td>
                    <td className="px-4 py-2 text-right font-mono">{formatNpr(p.vatEnabled ? p.subtotal : 0, sym)}</td>
                    <td className="px-4 py-2 text-right font-mono text-amber-700">{formatNpr(p.vatAmount, sym)}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold">{formatNpr(p.grandTotal, sym)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
