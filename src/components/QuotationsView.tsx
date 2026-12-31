import React, { useMemo, useState } from 'react';
import { ArrowUpRight, MessageCircle, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import {
  ErpDatabase,
  QuotationLineItem,
  QuotationRecord,
  QuotationStatus,
  VehicleType,
} from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';

interface QuotationsViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  onAddQuotation: (quote: QuotationRecord) => void;
  onUpdateQuotation: (quote: QuotationRecord) => void;
  onDeleteQuotation: (id: string) => void;
  onConvertToJob: (quote: QuotationRecord) => void;
  onWhatsAppQuotation: (quote: QuotationRecord) => void;
}

export function QuotationsView({
  db,
  canDelete,
  onAddQuotation,
  onUpdateQuotation,
  onDeleteQuotation,
  onConvertToJob,
  onWhatsAppQuotation,
}: QuotationsViewProps) {
  const quotations = db.quotations ?? [];
  const sym = db.settings.currencySymbol;

  const [typeFilter, setTypeFilter] = useState<'All' | QuotationRecord['quoteType']>('All');
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [printQuote, setPrintQuote] = useState<QuotationRecord | null>(null);

  // Create Quotation form
  const [quoteType, setQuoteType] = useState<QuotationRecord['quoteType']>('Insurance Estimate');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [odometerKm, setOdometerKm] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [insuranceCompany, setInsuranceCompany] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [claimNo, setClaimNo] = useState('');
  const [surveyorName, setSurveyorName] = useState('');
  const [deductibleAmount, setDeductibleAmount] = useState('0');
  const [vatEnabled, setVatEnabled] = useState(db.settings.defaultVatEnabled);
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<QuotationLineItem[]>([
    { id: genId('QL'), category: 'Labor', name: 'Periodic Service / Inspection Labor', qty: 1, rate: 2500 },
  ]);
  const [partPickId, setPartPickId] = useState(db.parts[0]?.id ?? '');
  const [customCat, setCustomCat] = useState<QuotationLineItem['category']>('Dent / Paint');
  const [customName, setCustomName] = useState('');
  const [customRate, setCustomRate] = useState('');

  const filtered = useMemo(() => {
    return quotations.filter((q) => {
      if (typeFilter !== 'All' && q.quoteType !== typeFilter) return false;
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        q.id.toLowerCase().includes(s) ||
        q.customerName.toLowerCase().includes(s) ||
        q.plateNo.toLowerCase().includes(s) ||
        (q.insuranceCompany ?? '').toLowerCase().includes(s) ||
        (q.claimNo ?? '').toLowerCase().includes(s)
      );
    });
  }, [quotations, typeFilter, search]);

  const subtotal = items.reduce((s, it) => s + it.qty * it.rate, 0);
  const vatAmount = vatEnabled ? Math.round((subtotal * db.settings.defaultVatRate) / 100) : 0;
  const grandTotal = subtotal + vatAmount;
  const deductibleNum = Math.max(0, Number(deductibleAmount) || 0);

  const addPartLine = () => {
    const part = db.parts.find((p) => p.id === partPickId);
    if (!part) return;
    setItems((prev) => [
      ...prev,
      { id: genId('QL'), category: 'Part', partId: part.id, sku: part.sku, name: part.name, qty: 1, rate: part.sellPrice },
    ]);
  };

  const addCustomLine = () => {
    if (!customName.trim()) return;
    setItems((prev) => [
      ...prev,
      { id: genId('QL'), category: customCat, name: customName.trim(), qty: 1, rate: Math.max(0, Number(customRate) || 0) },
    ]);
    setCustomName('');
    setCustomRate('');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !plateNo.trim() || items.length === 0) return;
    const quote: QuotationRecord = {
      id: genId('EST'),
      date: todayIso(),
      validUntil,
      quoteType,
      customerName: customerName.trim(),
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim() || vehicleType,
      vehicleType,
      odometerKm: Math.max(0, Number(odometerKm) || 0),
      insuranceCompany: quoteType === 'Insurance Estimate' ? insuranceCompany.trim() : '',
      policyNo: quoteType === 'Insurance Estimate' ? policyNo.trim() : '',
      claimNo: quoteType === 'Insurance Estimate' ? claimNo.trim() : '',
      surveyorName: quoteType === 'Insurance Estimate' ? surveyorName.trim() : '',
      deductibleAmount: quoteType === 'Insurance Estimate' ? deductibleNum : 0,
      vatEnabled,
      subtotal,
      vatAmount,
      grandTotal,
      status: 'Draft',
      notes: notes.trim(),
      items,
    };
    onAddQuotation(quote);
    setPrintQuote(quote);
    setCustomerName('');
    setPhone('');
    setPlateNo('');
    setVehicleModel('');
    setOdometerKm('');
    setInsuranceCompany('');
    setPolicyNo('');
    setClaimNo('');
    setSurveyorName('');
    setDeductibleAmount('0');
    setNotes('');
    setItems([{ id: genId('QL'), category: 'Labor', name: 'Service / Repair Labor', qty: 1, rate: 2000 }]);
    setShowNew(false);
  };

  const totalPendingValue = quotations
    .filter((q) => q.status === 'Draft' || q.status === 'Sent' || q.status === 'Approved')
    .reduce((s, q) => s + q.grandTotal, 0);
  const insuranceCount = quotations.filter((q) => q.quoteType === 'Insurance Estimate').length;

  const columns: SheetColumn<QuotationRecord>[] = [
    { key: 'id', label: 'Est ID', width: 90, getValue: (r) => r.id },
    { key: 'date', label: 'Date (AD / BS)', width: 155, getValue: (r) => `${r.date} · ${formatBsDate(r.date)}` },
    {
      key: 'quoteType',
      label: 'Type',
      width: 130,
      getValue: (r) => r.quoteType,
      renderCell: (r) => (
        <span className={r.quoteType === 'Insurance Estimate' ? 'text-blue-700 font-semibold' : 'text-slate-700 font-medium'}>
          {r.quoteType}
        </span>
      ),
    },
    { key: 'plateNo', label: 'Plate No', width: 130, getValue: (r) => r.plateNo },
    { key: 'customerName', label: 'Customer', width: 145, editable: true, getValue: (r) => r.customerName, setValue: (r, v) => ({ ...r, customerName: v }) },
    { key: 'insuranceCompany', label: 'Insurer / Claim', width: 165, getValue: (r) => (r.insuranceCompany ? `${r.insuranceCompany} ${r.claimNo ? `(${r.claimNo})` : ''}` : '—') },
    { key: 'subtotal', label: 'Subtotal', width: 105, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.subtotal },
    { key: 'vatAmount', label: 'VAT', width: 95, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.vatAmount },
    {
      key: 'grandTotal',
      label: 'Grand Total',
      width: 120,
      align: 'right',
      type: 'computed',
      sumFooter: true,
      formulaLabel: (row) => `=G${row}+H${row}`,
      getValue: (r) => r.grandTotal,
      renderCell: (_r, v) => <span className="font-semibold text-emerald-800">{formatNpr(Number(v), sym)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      width: 100,
      editable: true,
      type: 'select',
      options: ['Draft', 'Sent', 'Approved', 'Converted', 'Rejected'],
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as QuotationStatus }),
      renderCell: (r) => (
        <span className={
          r.status === 'Converted' || r.status === 'Approved'
            ? 'text-emerald-700 font-semibold'
            : r.status === 'Rejected'
              ? 'text-red-600 font-medium'
              : r.status === 'Sent'
                ? 'text-blue-700 font-medium'
                : 'text-amber-700 font-medium'
        }>
          {r.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-md">
            {(['All', 'Service Quote', 'Insurance Estimate'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1 text-xs font-medium rounded ${typeFilter === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {t}
              </button>
            ))}
          </div>
          <span className="hidden sm:inline">
            Pipeline Value: <strong className="font-mono text-emerald-800">{formatNpr(totalPendingValue, sym)}</strong>
          </span>
          <span className="hidden md:inline">· Insurance Claims: <strong className="font-mono text-slate-900">{insuranceCount}</strong></span>
        </div>

        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New Quotation / Insurance Est.
        </button>
      </div>

      <ExcelSheetGrid
        sheetName="Quotations_Est"
        rows={filtered}
        columns={columns}
        currencySymbol={sym}
        onUpdateRow={onUpdateQuotation}
        onDeleteRow={onDeleteQuotation}
        canDelete={canDelete}
        toolbarExtra={
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plate, insurer, claim..."
              className="w-56 pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
            />
          </div>
        }
        renderRowActions={(q) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPrintQuote(q)}
              className="p-1 text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
              title="Print Estimate / Insurance Sheet"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onWhatsAppQuotation(q)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Send Quote via WhatsApp"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
            {q.status !== 'Converted' && q.status !== 'Rejected' && (
              <button
                type="button"
                onClick={() => onConvertToJob(q)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                title="Convert estimate directly into a Workshop Job Card"
              >
                <ArrowUpRight className="w-3 h-3" />
                To Job
              </button>
            )}
          </div>
        )}
      />

      {/* New Quotation / Insurance Estimate Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto">
          <form onSubmit={handleCreate} className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden my-auto text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Create Service Quotation / Insurance Estimate</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded">
                <button type="button" onClick={() => setQuoteType('Service Quote')} className={`py-2 font-semibold rounded ${quoteType === 'Service Quote' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
                  Customer Service Quote
                </button>
                <button type="button" onClick={() => setQuoteType('Insurance Estimate')} className={`py-2 font-semibold rounded ${quoteType === 'Insurance Estimate' ? 'bg-blue-700 text-white shadow-xs' : 'text-slate-600'}`}>
                  Insurance Claim Estimate
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Customer Name *</span>
                  <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Phone</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Plate Number *</span>
                  <input required value={plateNo} onChange={(e) => setPlateNo(e.target.value)} placeholder="BA 21 CHA 7742" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Vehicle Model</span>
                  <input value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="Kia Seltos / Swift" className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Type</span>
                  <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                    {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => <option key={t}>{t}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Valid Until</span>
                  <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
              </div>

              {quoteType === 'Insurance Estimate' && (
                <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="font-medium text-blue-950">Insurance Company</span>
                    <input value={insuranceCompany} onChange={(e) => setInsuranceCompany(e.target.value)} placeholder="Siddhartha Premier / Shikhar / Sagarmatha Lumbini" className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-blue-950">Excess / Deductible (Rs.)</span>
                    <input type="number" min={0} value={deductibleAmount} onChange={(e) => setDeductibleAmount(e.target.value)} className="w-full px-3 py-1.5 bg-white font-mono border border-blue-200 rounded" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-blue-950">Policy No.</span>
                    <input value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} className="w-full px-3 py-1.5 bg-white font-mono border border-blue-200 rounded" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-blue-950">Claim No.</span>
                    <input value={claimNo} onChange={(e) => setClaimNo(e.target.value)} className="w-full px-3 py-1.5 bg-white font-mono border border-blue-200 rounded" />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium text-blue-950">Surveyor Name</span>
                    <input value={surveyorName} onChange={(e) => setSurveyorName(e.target.value)} className="w-full px-3 py-1.5 bg-white border border-blue-200 rounded" />
                  </label>
                </div>
              )}

              {/* Line Items Builder */}
              <div className="space-y-2.5 border-t border-slate-200 pt-3">
                <div className="font-semibold text-slate-800">Estimate Line Items</div>
                <div className="flex flex-wrap gap-2">
                  <select value={partPickId} onChange={(e) => setPartPickId(e.target.value)} className="flex-1 min-w-[200px] px-2.5 py-1.5 border border-slate-300 rounded bg-white">
                    {db.parts.map((p) => (
                      <option key={p.id} value={p.id}>{p.sku} — {p.name} ({formatNpr(p.sellPrice)})</option>
                    ))}
                  </select>
                  <button type="button" onClick={addPartLine} className="px-3 py-1.5 font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100">
                    + Add Part
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <select value={customCat} onChange={(e) => setCustomCat(e.target.value as QuotationLineItem['category'])} className="px-2.5 py-1.5 border border-slate-300 rounded bg-white">
                    <option>Dent / Paint</option>
                    <option>Labor</option>
                    <option>Part</option>
                    <option>Wash</option>
                    <option>Other</option>
                  </select>
                  <input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="Line description (e.g. Fender denting & paint)" className="flex-1 min-w-[180px] px-2.5 py-1.5 border border-slate-300 rounded" />
                  <input type="number" min={0} value={customRate} onChange={(e) => setCustomRate(e.target.value)} placeholder="Rate" className="w-24 px-2.5 py-1.5 font-mono border border-slate-300 rounded" />
                  <button type="button" onClick={addCustomLine} className="px-3 py-1.5 font-medium text-slate-800 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200">
                    + Add Line
                  </button>
                </div>

                <div className="border border-slate-200 rounded divide-y divide-slate-100">
                  {items.map((it) => (
                    <div key={it.id} className="px-3 py-2 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono text-slate-500 w-20 shrink-0">{it.category}</span>
                      <input
                        value={it.name}
                        onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, name: e.target.value } : x)))}
                        className="flex-1 min-w-[150px] px-2 py-1 border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x)))}
                        className="w-14 px-2 py-1 text-right font-mono border border-slate-200 rounded"
                      />
                      <input
                        type="number"
                        min={0}
                        value={it.rate}
                        onChange={(e) => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, rate: Math.max(0, Number(e.target.value) || 0) } : x)))}
                        className="w-24 px-2 py-1 text-right font-mono border border-slate-200 rounded"
                      />
                      <span className="w-24 text-right font-mono font-semibold text-slate-900">{formatNpr(it.qty * it.rate, sym)}</span>
                      <button type="button" onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))} className="text-slate-400 hover:text-red-600 p-1">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-4 pt-2 border-t border-slate-200">
                <div className="space-y-2 flex-1 min-w-[200px]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)} className="accent-emerald-700" />
                    <span>Apply VAT ({db.settings.defaultVatRate}%)</span>
                  </label>
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Estimate notes, parts availability, warranty..." className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
                <div className="w-60 space-y-1 font-mono text-right">
                  <div className="flex justify-between text-slate-600"><span className="font-sans">Subtotal</span><span>{formatNpr(subtotal, sym)}</span></div>
                  {vatEnabled && <div className="flex justify-between text-slate-600"><span className="font-sans">VAT ({db.settings.defaultVatRate}%)</span><span>{formatNpr(vatAmount, sym)}</span></div>}
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-300"><span className="font-sans">Grand Total</span><span>{formatNpr(grandTotal, sym)}</span></div>
                  {quoteType === 'Insurance Estimate' && deductibleNum > 0 && (
                    <div className="flex justify-between text-[11px] text-blue-700 pt-0.5"><span className="font-sans">Est. Claimable</span><span>{formatNpr(Math.max(0, grandTotal - deductibleNum), sym)}</span></div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Estimate</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable A4 Estimate / Insurance Claim Sheet */}
      {printQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 overflow-y-auto print-invoice">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden my-auto print:shadow-none print:border-0">
            <div className="flex items-center justify-between px-5 py-2.5 bg-slate-50 border-b border-slate-200 no-print">
              <span className="text-xs font-semibold text-slate-800">
                {printQuote.quoteType} — <span className="font-mono">{printQuote.id}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => onWhatsAppQuotation(printQuote)} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </button>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                  <Printer className="w-3.5 h-3.5" /> Print
                </button>
                <button type="button" onClick={() => setPrintQuote(null)} className="p-1.5 text-slate-500 hover:text-slate-900"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="p-6 text-xs text-slate-900 space-y-5">
              <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
                <div>
                  <h2 className="text-xl font-bold">{db.settings.businessName}</h2>
                  <div className="text-slate-600">{db.settings.address}</div>
                  <div className="font-mono text-[11px] text-slate-600">Tel: {db.settings.phone} · PAN/VAT: {db.settings.panVatNo}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-sans text-sm font-bold uppercase text-slate-900">{printQuote.quoteType}</div>
                  <div className="font-bold">{printQuote.id}</div>
                  <div>BS: {formatBsDate(printQuote.date)} · AD: {printQuote.date}</div>
                  {printQuote.validUntil && <div className="text-slate-500">Valid until: {printQuote.validUntil}</div>}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded p-3">
                <div>
                  <div className="text-[10px] uppercase text-slate-500 font-semibold">Customer & Vehicle</div>
                  <div className="font-bold text-sm mt-0.5">{printQuote.customerName}</div>
                  <div className="font-mono">{printQuote.phone || '—'}</div>
                  <div className="font-mono font-semibold mt-1">{printQuote.plateNo} · {printQuote.vehicleModel}</div>
                </div>
                {printQuote.quoteType === 'Insurance Estimate' ? (
                  <div className="text-right">
                    <div className="text-[10px] uppercase text-blue-700 font-semibold">Insurance Claim Details</div>
                    <div className="font-bold mt-0.5">{printQuote.insuranceCompany || '—'}</div>
                    <div className="font-mono">Policy: {printQuote.policyNo || '—'}</div>
                    <div className="font-mono">Claim: {printQuote.claimNo || '—'}</div>
                    {printQuote.surveyorName && <div>Surveyor: {printQuote.surveyorName}</div>}
                  </div>
                ) : (
                  <div className="text-right">
                    <div className="text-[10px] uppercase text-slate-500 font-semibold">Estimate Status</div>
                    <div className="font-bold text-sm mt-0.5">{printQuote.status}</div>
                    {printQuote.odometerKm > 0 && <div className="font-mono">{printQuote.odometerKm.toLocaleString('en-IN')} km</div>}
                  </div>
                )}
              </div>

              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-300 text-slate-600 text-left">
                    <th className="py-2 font-semibold">Category</th>
                    <th className="py-2 font-semibold">Description</th>
                    <th className="py-2 text-right font-semibold">Qty</th>
                    <th className="py-2 text-right font-semibold">Rate</th>
                    <th className="py-2 text-right font-semibold">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {printQuote.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2 text-slate-500">{it.category}</td>
                      <td className="py-2 font-medium">{it.name}</td>
                      <td className="py-2 text-right font-mono">{it.qty}</td>
                      <td className="py-2 text-right font-mono">{formatNpr(it.rate, sym)}</td>
                      <td className="py-2 text-right font-mono font-semibold">{formatNpr(it.qty * it.rate, sym)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end border-t border-slate-200 pt-3">
                <div className="w-72 space-y-1 font-mono text-xs">
                  <div className="flex justify-between"><span className="font-sans text-slate-600">Subtotal</span><span>{formatNpr(printQuote.subtotal, sym)}</span></div>
                  {printQuote.vatEnabled && <div className="flex justify-between"><span className="font-sans text-slate-600">VAT ({db.settings.defaultVatRate}%)</span><span>{formatNpr(printQuote.vatAmount, sym)}</span></div>}
                  <div className="flex justify-between text-sm font-bold border-t border-slate-300 pt-1.5"><span className="font-sans">Total Estimate</span><span>{formatNpr(printQuote.grandTotal, sym)}</span></div>
                  {printQuote.quoteType === 'Insurance Estimate' && printQuote.deductibleAmount > 0 && (
                    <>
                      <div className="flex justify-between text-slate-600"><span className="font-sans">Less: Deductible / Excess</span><span>-{formatNpr(printQuote.deductibleAmount, sym)}</span></div>
                      <div className="flex justify-between font-bold text-blue-800 border-t border-dashed border-slate-300 pt-1"><span className="font-sans">Est. Insurance Payable</span><span>{formatNpr(Math.max(0, printQuote.grandTotal - printQuote.deductibleAmount), sym)}</span></div>
                    </>
                  )}
                </div>
              </div>

              {printQuote.notes && <div className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded p-2.5">{printQuote.notes}</div>}

              <div className="grid grid-cols-3 gap-6 pt-8 text-[10px] text-slate-500 text-center">
                <div className="border-t border-slate-400 pt-1.5">Customer Signature</div>
                <div className="border-t border-slate-400 pt-1.5">{printQuote.quoteType === 'Insurance Estimate' ? 'Surveyor Signature' : 'Service Advisor'}</div>
                <div className="border-t border-slate-400 pt-1.5">Authorized Stamp</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
