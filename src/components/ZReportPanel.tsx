import React, { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, MessageCircle, Printer, X } from 'lucide-react';
import { ErpDatabase, ZReportRecord } from '../types/erp';
import { formatNpr, genId, nowTimeLabel, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface ZReportPanelProps {
  db: ErpDatabase;
  closedByName: string;
  canEdit: boolean;
  onSaveZReport: (report: ZReportRecord, postVarianceVoucher: boolean) => void;
  onOpenWhatsAppReport: (report: ZReportRecord) => void;
}

const NEPAL_DENOMS = [1000, 500, 100, 50, 20, 10, 5, 1];

export function ZReportPanel({
  db,
  closedByName,
  canEdit,
  onSaveZReport,
  onOpenWhatsAppReport,
}: ZReportPanelProps) {
  const savedReports = db.zReports ?? [];
  const lastActual = savedReports[0]?.actualCash ?? 5000;

  const [reportDate, setReportDate] = useState(todayIso());
  const [openingFloat, setOpeningFloat] = useState(String(lastActual));
  const [denoms, setDenoms] = useState<Record<string, string>>({
    '1000': '0',
    '500': '0',
    '100': '0',
    '50': '0',
    '20': '0',
    '10': '0',
    '5': '0',
    '1': '0',
  });
  const [manualOverride, setManualOverride] = useState(false);
  const [manualActual, setManualActual] = useState('');
  const [notes, setNotes] = useState('');
  const [postVariance, setPostVariance] = useState(false);
  const [printReport, setPrintReport] = useState<ZReportRecord | null>(null);
  const [paperSize, setPaperSize] = useState<'80mm' | 'a4'>('80mm');

  const sym = db.settings.currencySymbol;

  const liveMetrics = useMemo(() => {
    const dayInvoices = db.invoices.filter((i) => i.date === reportDate);
    const grossSales = dayInvoices.reduce((s, i) => s + i.subtotal, 0);
    const discounts = dayInvoices.reduce((s, i) => s + i.discount, 0);
    const vatCollected = dayInvoices.reduce((s, i) => s + i.vatAmount, 0);
    const taxableSales = dayInvoices.reduce((s, i) => s + (i.vatEnabled ? i.subtotal - i.discount : 0), 0);
    const grandTotalSales = dayInvoices.reduce((s, i) => s + i.grandTotal, 0);

    const cashSales = dayInvoices.filter((i) => i.paymentMode === 'Cash').reduce((s, i) => s + i.grandTotal, 0);
    const qrSales = dayInvoices.filter((i) => i.paymentMode === 'Fonepay QR').reduce((s, i) => s + i.grandTotal, 0);
    const walletSales = dayInvoices.filter((i) => i.paymentMode === 'eSewa / Khalti').reduce((s, i) => s + i.grandTotal, 0);
    const bankSales = dayInvoices.filter((i) => i.paymentMode === 'Bank Transfer').reduce((s, i) => s + i.grandTotal, 0);
    const creditSales = dayInvoices.filter((i) => i.paymentMode === 'Credit (Udharo)').reduce((s, i) => s + i.grandTotal, 0);

    // Cash Udharo recoveries recorded in ledger or payments on this date
    const cashUdharoCollected = db.ledger
      .filter((l) => l.date === reportDate && l.category === 'Udharo Recovery' && l.paymentMode === 'Cash')
      .reduce((s, l) => s + l.credit, 0);

    // Cash Expenses / Supplier payouts from cash drawer
    const cashExpenses = db.ledger
      .filter((l) => l.date === reportDate && l.type === 'Expense' && l.paymentMode === 'Cash')
      .reduce((s, l) => s + l.debit, 0);

    const opening = Math.max(0, Number(openingFloat) || 0);
    const expectedCash = opening + cashSales + cashUdharoCollected - cashExpenses;

    return {
      invoiceCount: dayInvoices.length,
      grossSales,
      discounts,
      taxableSales,
      vatCollected,
      grandTotalSales,
      cashSales,
      qrSales,
      walletSales,
      bankSales,
      creditSales,
      cashUdharoCollected,
      cashExpenses,
      opening,
      expectedCash,
    };
  }, [db.invoices, db.ledger, reportDate, openingFloat]);

  const denomSum = useMemo(() => {
    return NEPAL_DENOMS.reduce((s, d) => s + d * Math.max(0, Number(denoms[String(d)]) || 0), 0);
  }, [denoms]);

  const actualCash = manualOverride ? Math.max(0, Number(manualActual) || 0) : denomSum;
  const variance = actualCash - liveMetrics.expectedCash;

  const buildSnapshot = (): ZReportRecord => ({
    id: genId('ZRP'),
    date: reportDate,
    bsDate: formatBsDate(reportDate),
    closedAt: nowTimeLabel(),
    closedBy: closedByName,
    openingFloat: liveMetrics.opening,
    invoiceCount: liveMetrics.invoiceCount,
    grossSales: liveMetrics.grossSales,
    discounts: liveMetrics.discounts,
    taxableSales: liveMetrics.taxableSales,
    vatCollected: liveMetrics.vatCollected,
    grandTotalSales: liveMetrics.grandTotalSales,
    cashSales: liveMetrics.cashSales,
    qrSales: liveMetrics.qrSales,
    walletSales: liveMetrics.walletSales,
    bankSales: liveMetrics.bankSales,
    creditSales: liveMetrics.creditSales,
    cashUdharoCollected: liveMetrics.cashUdharoCollected,
    cashExpenses: liveMetrics.cashExpenses,
    expectedCash: liveMetrics.expectedCash,
    actualCash,
    variance,
    denominations: manualOverride
      ? {}
      : Object.fromEntries(NEPAL_DENOMS.map((d) => [String(d), Math.max(0, Number(denoms[String(d)]) || 0)])),
    notes: notes.trim(),
  });

  const handleCloseDay = () => {
    const snapshot = buildSnapshot();
    onSaveZReport(snapshot, postVariance && variance !== 0);
    setPrintReport(snapshot);
    setNotes('');
  };

  const handleFillExpected = () => {
    setManualOverride(true);
    setManualActual(String(Math.max(0, liveMetrics.expectedCash)));
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Live Day Sales & Expected Cash Formula */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">End-of-Day Closing Z-Report</h3>
              <p className="text-[11px] text-slate-500 font-mono">
                BS Miti: {formatBsDate(reportDate)} · Auto-summed from POS & Ledger
              </p>
            </div>
            <input
              type="date"
              value={reportDate}
              onChange={(e) => setReportDate(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
            />
          </div>

          <div className="p-5 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="text-slate-500">Total Bills</div>
                <div className="font-mono text-lg font-bold text-slate-900 mt-0.5">{liveMetrics.invoiceCount}</div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="text-slate-500">Grand Sales</div>
                <div className="font-mono text-lg font-bold text-emerald-800 mt-0.5">
                  {formatNpr(liveMetrics.grandTotalSales, sym)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded col-span-2 sm:col-span-1">
                <div className="text-slate-500">VAT Collected</div>
                <div className="font-mono text-lg font-bold text-slate-900 mt-0.5">
                  {formatNpr(liveMetrics.vatCollected, sym)}
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded divide-y divide-slate-100 font-mono">
              <div className="px-3 py-2 flex justify-between bg-slate-50 font-sans font-semibold text-slate-700">
                <span>Payment Mode Breakdown</span>
                <span>Amount</span>
              </div>
              <div className="px-3 py-2 flex justify-between"><span>Cash Sales</span><span className="font-semibold">{formatNpr(liveMetrics.cashSales, sym)}</span></div>
              <div className="px-3 py-2 flex justify-between"><span>Fonepay QR</span><span>{formatNpr(liveMetrics.qrSales, sym)}</span></div>
              <div className="px-3 py-2 flex justify-between"><span>eSewa / Khalti</span><span>{formatNpr(liveMetrics.walletSales, sym)}</span></div>
              <div className="px-3 py-2 flex justify-between"><span>Bank Transfer</span><span>{formatNpr(liveMetrics.bankSales, sym)}</span></div>
              <div className="px-3 py-2 flex justify-between text-amber-700"><span>Credit (Udharo) Sales</span><span>{formatNpr(liveMetrics.creditSales, sym)}</span></div>
              <div className="px-3 py-2 flex justify-between text-slate-500"><span>Discounts Given</span><span>-{formatNpr(liveMetrics.discounts, sym)}</span></div>
            </div>

            {/* Cash Drawer Reconciliation Formula */}
            <div className="border border-emerald-200 bg-emerald-50/60 rounded p-4 space-y-2 font-mono">
              <div className="font-sans font-semibold text-emerald-950 text-xs mb-1">
                Expected Cash Drawer Formula
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="font-sans text-slate-700">Opening Cash Float (Rs.)</span>
                <input
                  type="number"
                  min={0}
                  value={openingFloat}
                  onChange={(e) => setOpeningFloat(e.target.value)}
                  className="w-32 px-2.5 py-1 text-right bg-white border border-slate-300 rounded font-mono font-semibold"
                />
              </div>
              <div className="flex justify-between text-slate-700">
                <span className="font-sans">+ Cash Sales Today</span>
                <span>{formatNpr(liveMetrics.cashSales, sym)}</span>
              </div>
              <div className="flex justify-between text-emerald-800">
                <span className="font-sans">+ Cash Udharo Collected</span>
                <span>{formatNpr(liveMetrics.cashUdharoCollected, sym)}</span>
              </div>
              <div className="flex justify-between text-red-700">
                <span className="font-sans">− Cash Expenses / Payouts</span>
                <span>{formatNpr(liveMetrics.cashExpenses, sym)}</span>
              </div>
              <div className="pt-2 border-t border-emerald-300 flex justify-between text-sm font-bold text-emerald-950">
                <span className="font-sans">Expected Cash in Drawer</span>
                <span>{formatNpr(liveMetrics.expectedCash, sym)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Physical Cash Count (Nepal Note Denominations) & Close Action */}
        <div className="xl:col-span-6 bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-slate-900">Physical Cash Counter (NPR Notes)</h3>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={handleFillExpected}
                className="text-emerald-700 font-medium hover:underline"
              >
                Match Expected
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => setManualOverride((v) => !v)}
                className="text-slate-600 hover:text-slate-900 underline"
              >
                {manualOverride ? 'Use Note Counter' : 'Manual Total'}
              </button>
            </div>
          </div>

          <div className="p-5 space-y-4 text-xs">
            {!manualOverride ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {NEPAL_DENOMS.map((d) => {
                  const count = Math.max(0, Number(denoms[String(d)]) || 0);
                  return (
                    <div key={d} className="border border-slate-200 rounded p-2 space-y-1">
                      <div className="flex justify-between font-mono text-[11px]">
                        <span className="font-bold text-slate-900">{d === 1 ? 'Coins' : `Rs. ${d}`}</span>
                        <span className="text-slate-400">{(d * count).toLocaleString('en-IN')}</span>
                      </div>
                      <input
                        type="number"
                        min={0}
                        value={denoms[String(d)]}
                        onChange={(e) => setDenoms((prev) => ({ ...prev, [String(d)]: e.target.value }))}
                        className="w-full px-2 py-1 font-mono text-right border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Counted Cash in Drawer (Rs.)</span>
                <input
                  type="number"
                  min={0}
                  value={manualActual}
                  onChange={(e) => setManualActual(e.target.value)}
                  className="w-full px-3 py-2.5 font-mono text-base font-bold border border-slate-300 rounded"
                />
              </label>
            )}

            {/* Variance Readout */}
            <div className={`p-4 rounded border font-mono space-y-1.5 ${
              variance === 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                : variance > 0
                  ? 'bg-blue-50 border-blue-200 text-blue-950'
                  : 'bg-red-50 border-red-200 text-red-950'
            }`}>
              <div className="flex justify-between">
                <span className="font-sans font-medium">Actual Counted Cash</span>
                <span className="font-bold">{formatNpr(actualCash, sym)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans font-medium">Expected Cash</span>
                <span>{formatNpr(liveMetrics.expectedCash, sym)}</span>
              </div>
              <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-current/20">
                <span className="font-sans">
                  {variance === 0 ? 'Balanced (Over/Short)' : variance > 0 ? 'Cash Over (+)' : 'Cash Short (−)'}
                </span>
                <span>
                  {variance >= 0 ? '+' : ''}{formatNpr(variance, sym)}
                </span>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Closing Notes / Shift Handover Remarks</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Rs. 5,000 kept as tomorrow float, excess deposited to bank..."
                className="w-full px-3 py-2 border border-slate-300 rounded"
              />
            </label>

            {variance !== 0 && (
              <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postVariance}
                  onChange={(e) => setPostVariance(e.target.checked)}
                  className="accent-emerald-700"
                />
                <span>Also post cash {variance > 0 ? 'overage (Income)' : 'shortage (Expense)'} adjustment voucher to Ledger</span>
              </label>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={!canEdit}
                onClick={handleCloseDay}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                Close Day & Save Z-Report
              </button>
              <button
                type="button"
                onClick={() => setPrintReport(buildSnapshot())}
                className="inline-flex items-center gap-1.5 py-2.5 px-3.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Preview
              </button>
              <button
                type="button"
                onClick={() => onOpenWhatsAppReport(buildSnapshot())}
                className="inline-flex items-center gap-1.5 py-2.5 px-3.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Owner WhatsApp
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Z-Reports History */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-900">Saved Day-Close Z-Report History ({savedReports.length})</h4>
          <span className="text-[11px] text-slate-500">Included in Excel export & JSON backup</span>
        </div>
        {savedReports.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-400">
            No Z-Reports closed yet. Click “Close Day & Save Z-Report” at the end of your shift.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-left">
                  <th className="px-4 py-2 font-semibold">Z-ID</th>
                  <th className="px-4 py-2 font-semibold">Date (AD / BS)</th>
                  <th className="px-4 py-2 font-semibold">Closed By</th>
                  <th className="px-4 py-2 font-semibold text-right">Bills</th>
                  <th className="px-4 py-2 font-semibold text-right">Total Sales</th>
                  <th className="px-4 py-2 font-semibold text-right">Expected</th>
                  <th className="px-4 py-2 font-semibold text-right">Actual</th>
                  <th className="px-4 py-2 font-semibold text-right">Variance</th>
                  <th className="px-4 py-2 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {savedReports.map((z) => (
                  <tr key={z.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2 font-semibold text-slate-900">{z.id}</td>
                    <td className="px-4 py-2 text-slate-700">{z.date} · {z.bsDate}</td>
                    <td className="px-4 py-2 font-sans text-slate-700">{z.closedBy} ({z.closedAt})</td>
                    <td className="px-4 py-2 text-right">{z.invoiceCount}</td>
                    <td className="px-4 py-2 text-right font-semibold text-emerald-800">{formatNpr(z.grandTotalSales, sym)}</td>
                    <td className="px-4 py-2 text-right">{formatNpr(z.expectedCash, sym)}</td>
                    <td className="px-4 py-2 text-right">{formatNpr(z.actualCash, sym)}</td>
                    <td className={`px-4 py-2 text-right font-bold ${z.variance === 0 ? 'text-emerald-700' : z.variance > 0 ? 'text-blue-700' : 'text-red-700'}`}>
                      {z.variance >= 0 ? '+' : ''}{formatNpr(z.variance, sym)}
                    </td>
                    <td className="px-4 py-2 text-right font-sans">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPrintReport(z)}
                          className="p-1 text-slate-600 hover:text-slate-900 border border-slate-200 rounded bg-white"
                          title="Print Z-Report"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenWhatsAppReport(z)}
                          className="p-1 text-emerald-700 hover:text-emerald-900 border border-emerald-200 rounded bg-emerald-50"
                          title="Send Summary via WhatsApp"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Printable Z-Report Modal (80mm / A4) */}
      {printReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print-invoice">
          <div className={`w-full ${paperSize === '80mm' ? 'max-w-[330px]' : 'max-w-lg'} bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden print:shadow-none print:border-0`}>
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200 no-print">
              <div className="inline-flex p-0.5 bg-slate-200/80 rounded text-[11px] font-medium">
                <button type="button" onClick={() => setPaperSize('80mm')} className={`px-2.5 py-1 rounded ${paperSize === '80mm' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>80mm Slip</button>
                <button type="button" onClick={() => setPaperSize('a4')} className={`px-2.5 py-1 rounded ${paperSize === 'a4' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>A4 Sheet</button>
              </div>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button type="button" onClick={() => setPrintReport(null)} className="p-1.5 text-slate-500 hover:text-slate-900"><X className="w-4 h-4" /></button>
              </div>
            </div>

            <div className="p-5 font-mono text-[11px] leading-snug text-slate-900 space-y-2.5">
              <div className="text-center border-b border-dashed border-slate-400 pb-2">
                <div className="text-sm font-bold">{db.settings.businessName}</div>
                <div>{db.settings.address}</div>
                <div className="font-bold mt-1">DAILY CLOSING Z-REPORT</div>
                <div>{printReport.id}</div>
              </div>
              <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2">
                <div className="flex justify-between"><span>Date (AD):</span><span>{printReport.date}</span></div>
                <div className="flex justify-between"><span>Miti (BS):</span><span>{printReport.bsDate}</span></div>
                <div className="flex justify-between"><span>Closed At:</span><span>{printReport.closedAt}</span></div>
                <div className="flex justify-between"><span>Closed By:</span><span>{printReport.closedBy}</span></div>
              </div>
              <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2">
                <div className="flex justify-between"><span>Bills Count:</span><span>{printReport.invoiceCount}</span></div>
                <div className="flex justify-between"><span>Cash Sales:</span><span>{formatNpr(printReport.cashSales, sym)}</span></div>
                <div className="flex justify-between"><span>Fonepay QR:</span><span>{formatNpr(printReport.qrSales, sym)}</span></div>
                <div className="flex justify-between"><span>eSewa / Khalti:</span><span>{formatNpr(printReport.walletSales, sym)}</span></div>
                <div className="flex justify-between"><span>Bank Transfer:</span><span>{formatNpr(printReport.bankSales, sym)}</span></div>
                <div className="flex justify-between"><span>Credit (Udharo):</span><span>{formatNpr(printReport.creditSales, sym)}</span></div>
                <div className="flex justify-between"><span>VAT Collected:</span><span>{formatNpr(printReport.vatCollected, sym)}</span></div>
                <div className="flex justify-between font-bold pt-1 border-t border-slate-300">
                  <span>TOTAL SALES:</span><span>{formatNpr(printReport.grandTotalSales, sym)}</span>
                </div>
              </div>
              <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2">
                <div className="flex justify-between"><span>Opening Float:</span><span>{formatNpr(printReport.openingFloat, sym)}</span></div>
                <div className="flex justify-between"><span>+ Cash Udharo In:</span><span>{formatNpr(printReport.cashUdharoCollected, sym)}</span></div>
                <div className="flex justify-between"><span>− Cash Expenses:</span><span>{formatNpr(printReport.cashExpenses, sym)}</span></div>
                <div className="flex justify-between font-bold"><span>EXPECTED CASH:</span><span>{formatNpr(printReport.expectedCash, sym)}</span></div>
                <div className="flex justify-between font-bold"><span>ACTUAL COUNT:</span><span>{formatNpr(printReport.actualCash, sym)}</span></div>
                <div className="flex justify-between font-bold">
                  <span>VARIANCE:</span>
                  <span>{printReport.variance >= 0 ? '+' : ''}{formatNpr(printReport.variance, sym)}</span>
                </div>
              </div>
              {printReport.notes && <div className="text-[10px] text-slate-600">Note: {printReport.notes}</div>}
              <div className="pt-4 flex justify-between text-[10px] text-slate-500">
                <span>Cashier Sign: __________</span>
                <span>Owner Sign: __________</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
