import React, { useState } from 'react';
import { PackageCheck, Plus, Sparkles, X } from 'lucide-react';
import { ErpDatabase, PaymentMode, PurchaseLineItem, PurchaseOrder, SupplierRecord } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { t } from '../utils/i18n';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { AutoPoModal } from './AutoPoModal';
import { SupplierDirectoryPanel } from './SupplierDirectoryPanel';

interface PurchasesViewProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  onAddPurchase: (po: PurchaseOrder) => void;
  onAddPurchasesBulk: (orders: PurchaseOrder[]) => void;
  onReceivePurchase: (poId: string) => void;
  onDeletePurchase: (id: string) => void;
  onAddSupplier: (supplier: SupplierRecord) => void;
  onDeleteSupplier: (id: string) => void;
}

export function PurchasesView({
  db,
  canEdit,
  canDelete,
  onAddPurchase,
  onAddPurchasesBulk,
  onReceivePurchase,
  onDeletePurchase,
  onAddSupplier,
  onDeleteSupplier,
}: PurchasesViewProps) {
  const [subTab, setSubTab] = useState<'orders' | 'suppliers'>('orders');
  const [showNew, setShowNew] = useState(false);
  const [showAutoPo, setShowAutoPo] = useState(false);

  const [billNo, setBillNo] = useState('');
  const [date, setDate] = useState(todayIso());
  const [supplier, setSupplier] = useState('');
  const [supplierPan, setSupplierPan] = useState('');
  const [phone, setPhone] = useState('');
  const [vatEnabled, setVatEnabled] = useState(true);
  const [paymentStatus, setPaymentStatus] = useState<PurchaseOrder['paymentStatus']>('Credit (Baki)');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Bank Transfer');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState<PurchaseLineItem[]>([]);
  const [pickPartId, setPickPartId] = useState(db.parts[0]?.id ?? '');
  const [pickQty, setPickQty] = useState('5');
  const [pickCost, setPickCost] = useState(String(db.parts[0]?.unitCost ?? 0));

  const addLine = () => {
    const part = db.parts.find((p) => p.id === pickPartId);
    if (!part) return;
    const qty = Math.max(1, Number(pickQty) || 1);
    const unitCost = Math.max(0, Number(pickCost) || part.unitCost);
    setItems((prev) => [
      ...prev,
      { partId: part.id, sku: part.sku, name: part.name, qty, unitCost },
    ]);
  };

  const subtotal = items.reduce((s, i) => s + i.qty * i.unitCost, 0);
  const vatAmount = vatEnabled ? Math.round((subtotal * db.settings.defaultVatRate) / 100) : 0;
  const grandTotal = subtotal + vatAmount;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplier.trim() || items.length === 0) return;
    onAddPurchase({
      id: genId('PO'),
      billNo: billNo.trim() || `BILL-${String(Date.now()).slice(-4)}`,
      date,
      supplier: supplier.trim(),
      supplierPan: supplierPan.trim(),
      phone: phone.trim(),
      vatEnabled,
      subtotal,
      vatAmount,
      grandTotal,
      paymentStatus,
      paymentMode,
      status: 'Ordered',
      notes: notes.trim(),
      items,
    });
    setBillNo('');
    setSupplier('');
    setSupplierPan('');
    setPhone('');
    setNotes('');
    setItems([]);
    setShowNew(false);
  };

  const columns: SheetColumn<PurchaseOrder>[] = [
    { key: 'id', label: 'PO ID', width: 90, getValue: (r) => r.id },
    { key: 'billNo', label: 'Supplier Bill No', width: 125, getValue: (r) => r.billNo },
    {
      key: 'date',
      label: 'Date (AD / BS)',
      width: 165,
      getValue: (r) => `${r.date} · ${formatBsDate(r.date)}`,
    },
    { key: 'supplier', label: 'Supplier', width: 175, getValue: (r) => r.supplier },
    { key: 'supplierPan', label: 'Supplier PAN', width: 110, getValue: (r) => r.supplierPan || '—' },
    { key: 'subtotal', label: 'Taxable / Sub', width: 110, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.subtotal },
    { key: 'vatAmount', label: 'VAT (13%)', width: 95, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.vatAmount },
    {
      key: 'grandTotal',
      label: 'Grand Total',
      width: 120,
      align: 'right',
      type: 'computed',
      sumFooter: true,
      formulaLabel: (row) => `=F${row}+G${row}`,
      getValue: (r) => r.grandTotal,
      renderCell: (r) => <span className="font-semibold text-slate-900">{formatNpr(r.grandTotal, db.settings.currencySymbol)}</span>,
    },
    { key: 'paymentStatus', label: 'Payment', width: 105, getValue: (r) => r.paymentStatus },
    {
      key: 'status',
      label: 'Stock Status',
      width: 105,
      getValue: (r) => r.status,
      renderCell: (r) => (
        <span className={r.status === 'Received' ? 'text-emerald-700 font-semibold' : r.status === 'Cancelled' ? 'text-slate-400' : 'text-amber-700 font-semibold'}>
          {r.status}
        </span>
      ),
    },
  ];

  const pendingPoCount = db.purchases.filter((p) => p.status === 'Ordered').length;
  const totalPurchaseSpend = db.purchases.reduce((s, p) => s + p.grandTotal, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setSubTab('orders')}
              className={`px-3 py-1 font-medium rounded ${subTab === 'orders' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              Purchase Orders ({db.purchases.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('suppliers')}
              className={`px-3 py-1 font-medium rounded ${subTab === 'suppliers' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {t(db.settings.uiLanguage, 'suppliersTab')}
            </button>
          </div>
          {subTab === 'orders' && (
            <div className="hidden md:flex items-center gap-3 text-xs text-slate-600">
              <span>Pending: <strong className="font-mono text-amber-700">{pendingPoCount}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Total: <strong className="font-mono text-slate-900">{formatNpr(totalPurchaseSpend, db.settings.currencySymbol)}</strong></span>
            </div>
          )}
        </div>

        {canEdit && subTab === 'orders' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAutoPo(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t(db.settings.uiLanguage, 'autoPoBtn')} ({db.parts.filter((p) => p.stockQty <= p.reorderLevel).length})
            </button>
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              New Purchase Order
            </button>
          </div>
        )}
      </div>

      {subTab === 'suppliers' ? (
        <SupplierDirectoryPanel
          db={db}
          canEdit={canEdit}
          canDelete={canDelete}
          onAddSupplier={onAddSupplier}
          onDeleteSupplier={onDeleteSupplier}
        />
      ) : (
        <ExcelSheetGrid
          sheetName="Purchases_PO"
          rows={db.purchases}
          columns={columns}
          currencySymbol={db.settings.currencySymbol}
          canEdit={false}
          canDelete={canDelete}
          onDeleteRow={onDeletePurchase}
          renderRowActions={(po) =>
            po.status === 'Ordered' && canEdit ? (
              <button
                type="button"
                onClick={() => onReceivePurchase(po.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
              >
                <PackageCheck className="w-3 h-3" />
                Receive Stock
              </button>
            ) : null
          }
        />
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Create Supplier Purchase Order / Bill</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[70vh] overflow-y-auto">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Supplier Name *</span>
                <input required value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Kantipur Lubes Pvt. Ltd." className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Supplier Bill No</span>
                <input value={billNo} onChange={(e) => setBillNo(e.target.value)} placeholder="KL-2083-450" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Supplier PAN</span>
                <input value={supplierPan} onChange={(e) => setSupplierPan(e.target.value)} placeholder="301849201" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Bill Date (BS: {formatBsDate(date)})</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Payment Terms</span>
                <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as PurchaseOrder['paymentStatus'])} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  <option value="Credit (Baki)">Credit (Baki — Adds to Supplier Payable)</option>
                  <option value="Paid">Paid Immediately (Posts to Ledger)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Mode</span>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Bank Transfer', 'Cash', 'Fonepay QR', 'eSewa / Khalti', 'Credit (Udharo)'].map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>

              {/* Line Items Picker */}
              <div className="sm:col-span-2 pt-2 border-t border-slate-200 space-y-2">
                <div className="font-semibold text-slate-700">Purchase Line Items (Auto-increments stock when received)</div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={pickPartId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setPickPartId(id);
                      const p = db.parts.find((x) => x.id === id);
                      if (p) setPickCost(String(p.unitCost));
                    }}
                    className="flex-1 min-w-[180px] px-2.5 py-2 border border-slate-300 rounded bg-white"
                  >
                    {db.parts.map((p) => (
                      <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>
                    ))}
                  </select>
                  <input type="number" min={1} value={pickQty} onChange={(e) => setPickQty(e.target.value)} placeholder="Qty" className="w-20 px-2.5 py-2 font-mono border border-slate-300 rounded" />
                  <input type="number" min={0} value={pickCost} onChange={(e) => setPickCost(e.target.value)} placeholder="Unit Cost" className="w-28 px-2.5 py-2 font-mono border border-slate-300 rounded" />
                  <button type="button" onClick={addLine} className="px-3 py-2 font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100">
                    + Add
                  </button>
                </div>
                {items.length > 0 && (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                    {items.map((it, idx) => (
                      <div key={`${it.sku}-${idx}`} className="flex items-center justify-between px-3 py-1.5">
                        <span className="truncate">{it.name} ({it.qty} × {formatNpr(it.unitCost)})</span>
                        <div className="flex items-center gap-3 font-mono">
                          <span className="font-semibold">{formatNpr(it.qty * it.unitCost)}</span>
                          <button type="button" onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))} className="text-red-500">Remove</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="sm:col-span-2 flex items-center justify-between pt-2 border-t border-slate-200 cursor-pointer">
                <span>Apply Nepal VAT ({db.settings.defaultVatRate}%)</span>
                <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)} className="w-4 h-4 accent-emerald-700" />
              </label>

              <div className="sm:col-span-2 flex justify-between font-mono text-sm font-bold text-slate-900">
                <span>Grand Total (Sub {formatNpr(subtotal)} + VAT {formatNpr(vatAmount)})</span>
                <span>{formatNpr(grandTotal)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" disabled={items.length === 0} className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:bg-slate-300">
                Save Purchase Order
              </button>
            </div>
          </form>
        </div>
      )}
      <AutoPoModal
        open={showAutoPo}
        db={db}
        onCreatePurchaseOrders={onAddPurchasesBulk}
        onClose={() => setShowAutoPo(false)}
      />
    </div>
  );
}
