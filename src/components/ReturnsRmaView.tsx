import React, { useMemo, useState } from 'react';
import { Award, MessageCircle, Plus, Printer, RotateCcw, X } from 'lucide-react';
import { ErpDatabase, ReturnRmaKind, ReturnRmaRecord, ReturnRmaStatus } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { WarrantyCertModal } from './WarrantyCertModal';

interface ReturnsRmaViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  onAddReturn: (record: ReturnRmaRecord) => void;
  onUpdateReturn: (record: ReturnRmaRecord) => void;
  onDeleteReturn: (id: string) => void;
  onWhatsAppReturn: (record: ReturnRmaRecord) => void;
}

const REASONS = [
  'Wrong Size / Fitment',
  'Defective Under Warranty',
  'Customer Changed Mind',
  'Damaged in Transit',
  'Duplicate Order',
  'Quality Issue',
];

const STATUS_OPTIONS: ReturnRmaStatus[] = [
  'Pending',
  'Sent to Supplier',
  'Approved',
  'Refunded',
  'Replaced',
  'Rejected',
];

export function ReturnsRmaView({
  db,
  canDelete,
  onAddReturn,
  onUpdateReturn,
  onDeleteReturn,
  onWhatsAppReturn,
}: ReturnsRmaViewProps) {
  const sym = db.settings.currencySymbol;
  const records = db.returns ?? [];

  const [kindFilter, setKindFilter] = useState<'All' | ReturnRmaKind>('All');
  const [showNew, setShowNew] = useState(false);
  const [printRecord, setPrintRecord] = useState<ReturnRmaRecord | null>(null);
  const [warrantyRecord, setWarrantyRecord] = useState<ReturnRmaRecord | null>(null);

  // Create form
  const [kind, setKind] = useState<ReturnRmaKind>('Customer Return');
  const [refNo, setRefNo] = useState('');
  const [partyName, setPartyName] = useState('');
  const [phone, setPhone] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [partId, setPartId] = useState(db.parts[0]?.id ?? '');
  const [qty, setQty] = useState('1');
  const [unitAmount, setUnitAmount] = useState(String(db.parts[0]?.sellPrice ?? 0));
  const [reason, setReason] = useState(REASONS[0]);
  const [restockPart, setRestockPart] = useState(true);
  const [refundToLedger, setRefundToLedger] = useState(true);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () => records.filter((r) => kindFilter === 'All' || r.kind === kindFilter),
    [records, kindFilter],
  );

  const openClaimsCount = records.filter((r) => r.status === 'Pending' || r.status === 'Sent to Supplier').length;
  const totalRefunded = records
    .filter((r) => r.kind === 'Customer Return' && r.status !== 'Rejected')
    .reduce((s, r) => s + r.totalAmount, 0);
  const warrantyValue = records
    .filter((r) => r.kind === 'Warranty Claim (RMA)' && r.status !== 'Rejected')
    .reduce((s, r) => s + r.totalAmount, 0);

  const handleSelectPart = (nextId: string) => {
    setPartId(nextId);
    const p = db.parts.find((item) => item.id === nextId);
    if (p) {
      setUnitAmount(String(kind === 'Customer Return' ? p.sellPrice : p.unitCost));
      if (kind === 'Warranty Claim (RMA)' && !partyName) {
        setPartyName(p.supplier);
      }
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const part = db.parts.find((p) => p.id === partId);
    const qtyNum = Math.max(1, Number(qty) || 1);
    const rateNum = Math.max(0, Number(unitAmount) || 0);
    if (!partyName.trim() || (!part && !refNo.trim())) return;

    const record: ReturnRmaRecord = {
      id: genId('RMA'),
      date: todayIso(),
      kind,
      refNo: refNo.trim() || (kind === 'Customer Return' ? 'Counter Return' : 'Supplier Claim'),
      partyName: partyName.trim(),
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      partId: part?.id,
      sku: part?.sku ?? 'MISC',
      itemName: part?.name ?? 'Returned Item',
      qty: qtyNum,
      unitAmount: rateNum,
      totalAmount: qtyNum * rateNum,
      restockPart: kind === 'Customer Return' && restockPart,
      refundToLedger: kind === 'Customer Return' && refundToLedger,
      reason,
      status: kind === 'Customer Return' ? 'Refunded' : 'Pending',
      notes: notes.trim(),
    };

    onAddReturn(record);
    setRefNo('');
    setPartyName('');
    setPhone('');
    setPlateNo('');
    setNotes('');
    setQty('1');
    setShowNew(false);
  };

  const columns: SheetColumn<ReturnRmaRecord>[] = [
    { key: 'id', label: 'RMA ID', width: 90, getValue: (r) => r.id },
    {
      key: 'date',
      label: 'Date (AD / BS)',
      width: 150,
      getValue: (r) => `${r.date} · ${formatBsDate(r.date)}`,
    },
    { key: 'kind', label: 'Type', width: 145, getValue: (r) => r.kind },
    { key: 'refNo', label: 'Bill / PO Ref', width: 120, getValue: (r) => r.refNo },
    { key: 'partyName', label: 'Customer / Supplier', width: 165, getValue: (r) => r.partyName },
    { key: 'itemName', label: 'Part / Item', width: 195, getValue: (r) => `${r.itemName} (${r.sku})` },
    { key: 'qty', label: 'Qty', width: 55, align: 'right', type: 'number', sumFooter: true, getValue: (r) => r.qty },
    {
      key: 'totalAmount',
      label: 'Total Amt',
      width: 110,
      align: 'right',
      type: 'currency',
      sumFooter: true,
      getValue: (r) => r.totalAmount,
      renderCell: (_r, v) => <span className="font-semibold text-slate-900">{formatNpr(Number(v), sym)}</span>,
    },
    { key: 'reason', label: 'Reason', width: 150, getValue: (r) => r.reason },
    {
      key: 'status',
      label: 'Status',
      width: 135,
      editable: true,
      type: 'select',
      options: STATUS_OPTIONS,
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as ReturnRmaStatus }),
      renderCell: (r) => (
        <span
          className={
            r.status === 'Refunded' || r.status === 'Replaced' || r.status === 'Approved'
              ? 'text-emerald-700 font-semibold'
              : r.status === 'Rejected'
                ? 'text-red-700 font-semibold'
                : 'text-amber-700 font-semibold'
          }
        >
          {r.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Open Returns / Warranty Claims</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-0.5">{openClaimsCount}</div>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <div className="text-xs text-slate-500">Customer Credit Notes Total</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {formatNpr(totalRefunded, sym)}
          </div>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <div className="text-xs text-slate-500">Supplier Warranty Claims Value</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
            {formatNpr(warrantyValue, sym)}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-md">
          {(['All', 'Customer Return', 'Warranty Claim (RMA)'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                kindFilter === k ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {k === 'All' ? `All (${records.length})` : k}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New Return / RMA Claim
        </button>
      </div>

      <ExcelSheetGrid
        sheetName="Returns_RMA"
        rows={filtered}
        columns={columns}
        currencySymbol={sym}
        canEdit={true}
        canDelete={canDelete}
        onUpdateRow={onUpdateReturn}
        onDeleteRow={onDeleteReturn}
        renderRowActions={(rec) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setPrintRecord(rec)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
              title="Print Credit Note / Claim Slip"
            >
              <Printer className="w-3 h-3" />
              Slip
            </button>
            <button
              type="button"
              onClick={() => setWarrantyRecord(rec)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Print Warranty Certificate"
            >
              <Award className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onWhatsAppReturn(rec)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Send WhatsApp Update"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      />

      {/* New Return / RMA Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-semibold text-slate-900">Record Return / Warranty Claim</h3>
              </div>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3">
              <div className="col-span-2 grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded">
                <button
                  type="button"
                  onClick={() => {
                    setKind('Customer Return');
                    setReason('Wrong Size / Fitment');
                    const p = db.parts.find((x) => x.id === partId);
                    if (p) setUnitAmount(String(p.sellPrice));
                  }}
                  className={`py-2 font-semibold rounded ${kind === 'Customer Return' ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}
                >
                  Customer Return (Credit Note)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKind('Warranty Claim (RMA)');
                    setReason('Defective Under Warranty');
                    const p = db.parts.find((x) => x.id === partId);
                    if (p) {
                      setUnitAmount(String(p.unitCost));
                      setPartyName(p.supplier);
                    }
                  }}
                  className={`py-2 font-semibold rounded ${kind === 'Warranty Claim (RMA)' ? 'bg-amber-600 text-white' : 'text-slate-600'}`}
                >
                  Warranty Claim (RMA)
                </button>
              </div>
              <label className="col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Select Spare Part</span>
                <select value={partId} onChange={(e) => handleSelectPart(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {db.parts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.sku} — {p.name} (Stock: {p.stockQty})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">{kind === 'Customer Return' ? 'Customer Name *' : 'Supplier Name *'}</span>
                <input required value={partyName} onChange={(e) => setPartyName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Invoice / PO Ref</span>
                <input value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="GCA-2083-..." className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Plate No. (Optional)</span>
                <input value={plateNo} onChange={(e) => setPlateNo(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded uppercase" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Quantity</span>
                <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Unit Value ({sym})</span>
                <input type="number" min={0} value={unitAmount} onChange={(e) => setUnitAmount(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Reason</span>
                <select value={reason} onChange={(e) => setReason(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {REASONS.map((rsn) => <option key={rsn}>{rsn}</option>)}
                </select>
              </label>
              {kind === 'Customer Return' && (
                <div className="col-span-2 space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={restockPart} onChange={(e) => setRestockPart(e.target.checked)} className="w-4 h-4 accent-emerald-700" />
                    Auto-restock returned qty back into Parts Inventory
                  </label>
                  <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={refundToLedger} onChange={(e) => setRefundToLedger(e.target.checked)} className="w-4 h-4 accent-emerald-700" />
                    Post refund expense voucher into Accounting Ledger
                  </label>
                </div>
              )}
              <label className="col-span-2 space-y-1">
                <span className="font-medium text-slate-700">Notes / Warranty Serial</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Condition, warranty card #, exchange notes..." className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-300 rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Record</button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Credit Note / RMA Claim Slip */}
      {printRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print-invoice">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden print:shadow-none print:border-0">
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200 no-print">
              <span className="text-xs font-semibold text-slate-800">{printRecord.kind} — {printRecord.id}</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button type="button" onClick={() => setPrintRecord(null)} className="p-1 text-slate-500 hover:text-slate-900">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 text-xs text-slate-900 space-y-4">
              <div className="flex justify-between border-b border-slate-300 pb-3">
                <div>
                  <div className="text-base font-bold">{db.settings.businessName}</div>
                  <div className="text-slate-600">{db.settings.address}</div>
                  <div className="text-slate-600">PAN/VAT: {db.settings.panVatNo} · Tel: {db.settings.phone}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="font-bold text-sm">{printRecord.kind === 'Customer Return' ? 'CREDIT NOTE' : 'WARRANTY RMA'}</div>
                  <div>{printRecord.id}</div>
                  <div className="text-slate-600">BS: {formatBsDate(printRecord.date)}</div>
                  <div className="text-slate-500">AD: {printRecord.date}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-slate-500">Party</div>
                  <div className="font-semibold">{printRecord.partyName}</div>
                  {printRecord.phone && <div className="font-mono text-slate-600">{printRecord.phone}</div>}
                </div>
                <div className="text-right">
                  <div className="text-slate-500">Reference / Status</div>
                  <div className="font-mono font-semibold">{printRecord.refNo}</div>
                  <div className="text-emerald-800 font-semibold">{printRecord.status}</div>
                </div>
              </div>
              <table className="w-full border border-slate-200">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-3 py-2 text-left">Item</th>
                    <th className="px-3 py-2 text-right">Qty</th>
                    <th className="px-3 py-2 text-right">Rate</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-t border-slate-200">
                    <td className="px-3 py-2">
                      {printRecord.itemName} <span className="font-mono text-slate-400">{printRecord.sku}</span>
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{printRecord.qty}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatNpr(printRecord.unitAmount, sym)}</td>
                    <td className="px-3 py-2 text-right font-mono font-bold">{formatNpr(printRecord.totalAmount, sym)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="text-slate-600">
                <strong>Reason:</strong> {printRecord.reason}
                {printRecord.notes ? <div className="mt-1"><strong>Notes:</strong> {printRecord.notes}</div> : null}
              </div>
              <div className="grid grid-cols-2 gap-8 pt-6 text-[11px] text-slate-500">
                <div className="border-t border-slate-400 pt-1">Party Signature</div>
                <div className="border-t border-slate-400 pt-1 text-right">Authorized Signature</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {warrantyRecord && (
        <WarrantyCertModal
          settings={db.settings}
          initialItemName={warrantyRecord.itemName}
          initialSku={warrantyRecord.sku}
          initialCustomer={warrantyRecord.partyName}
          initialPhone={warrantyRecord.phone}
          initialPlate={warrantyRecord.plateNo}
          initialRef={warrantyRecord.refNo}
          onClose={() => setWarrantyRecord(null)}
        />
      )}
    </div>
  );
}
