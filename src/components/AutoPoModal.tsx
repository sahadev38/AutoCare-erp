import React, { useMemo, useState } from 'react';
import { PackagePlus, Sparkles, X } from 'lucide-react';
import { ErpDatabase, PurchaseOrder } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';

interface AutoPoModalProps {
  open: boolean;
  db: ErpDatabase;
  onCreatePurchaseOrders: (orders: PurchaseOrder[]) => void;
  onClose: () => void;
}

export function AutoPoModal({ open, db, onCreatePurchaseOrders, onClose }: AutoPoModalProps) {
  const sym = db.settings.currencySymbol;
  const lowStockParts = useMemo(
    () => db.parts.filter((p) => p.stockQty <= p.reorderLevel),
    [db.parts],
  );

  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    lowStockParts.forEach((p) => { map[p.id] = true; });
    return map;
  });
  const [orderQtys, setOrderQtys] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    lowStockParts.forEach((p) => {
      map[p.id] = Math.max(p.reorderLevel * 2 - p.stockQty, 2);
    });
    return map;
  });
  const [vatEnabled, setVatEnabled] = useState(db.settings.defaultVatEnabled);

  if (!open) return null;

  const togglePart = (id: string) => {
    setSelectedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const getQty = (p: (typeof lowStockParts)[number]) =>
    orderQtys[p.id] ?? Math.max(p.reorderLevel * 2 - p.stockQty, 2);

  const isSelected = (id: string) => selectedIds[id] ?? true;

  // Group checked items by supplier
  const grouped = new Map<string, typeof lowStockParts>();
  lowStockParts.forEach((p) => {
    if (!isSelected(p.id)) return;
    const supp = p.supplier.trim() || 'General Spare Supplier';
    const arr = grouped.get(supp) ?? [];
    arr.push(p);
    grouped.set(supp, arr);
  });

  const handleGenerate = () => {
    if (grouped.size === 0) return;
    const orders: PurchaseOrder[] = [];
    let counter = 1;
    grouped.forEach((parts, supplier) => {
      const items = parts.map((p) => ({
        partId: p.id,
        sku: p.sku,
        name: p.name,
        qty: Math.max(1, getQty(p)),
        unitCost: p.unitCost,
      }));
      const subtotal = items.reduce((s, i) => s + i.qty * i.unitCost, 0);
      const vatAmount = vatEnabled ? Math.round((subtotal * db.settings.defaultVatRate) / 100) : 0;
      orders.push({
        id: genId('PO'),
        billNo: `AUTO-${String(Date.now()).slice(-4)}-${counter++}`,
        date: todayIso(),
        supplier,
        supplierPan: '',
        phone: '',
        vatEnabled,
        subtotal,
        vatAmount,
        grandTotal: subtotal + vatAmount,
        paymentStatus: 'Credit (Baki)',
        paymentMode: 'Bank Transfer',
        status: 'Ordered',
        notes: `Auto-drafted from ${parts.length} low-stock SKU(s).`,
        items,
      });
    });
    onCreatePurchaseOrders(orders);
    onClose();
  };

  const estGrandTotal = Array.from(grouped.values()).reduce((sum, parts) => {
    const sub = parts.reduce((s, p) => s + getQty(p) * p.unitCost, 0);
    const vat = vatEnabled ? Math.round((sub * db.settings.defaultVatRate) / 100) : 0;
    return sum + sub + vat;
  }, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden text-xs">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              Auto-Draft Purchase Orders from Low Stock ({lowStockParts.length} SKUs)
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto">
          {lowStockParts.length === 0 ? (
            <div className="py-10 text-center text-slate-500">
              All spare parts are currently above reorder levels. No auto-PO needed right now.
            </div>
          ) : (
            <>
              <div className="text-slate-600">
                Selected SKUs will automatically be grouped by supplier into ready-to-receive Purchase Orders.
              </div>
              <table className="w-full border border-slate-200 border-collapse">
                <thead className="bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-2.5 py-2 w-8"></th>
                    <th className="px-2.5 py-2 text-left">SKU / Part</th>
                    <th className="px-2.5 py-2 text-left">Supplier</th>
                    <th className="px-2.5 py-2 text-right">Stock / Min</th>
                    <th className="px-2.5 py-2 text-right w-24">Order Qty</th>
                    <th className="px-2.5 py-2 text-right">Est. Cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lowStockParts.map((p) => {
                    const checked = isSelected(p.id);
                    const qty = getQty(p);
                    return (
                      <tr key={p.id} className={checked ? '' : 'opacity-45'}>
                        <td className="px-2.5 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePart(p.id)}
                            className="w-3.5 h-3.5 accent-emerald-700"
                          />
                        </td>
                        <td className="px-2.5 py-2">
                          <div className="font-medium text-slate-900">{p.name}</div>
                          <div className="font-mono text-[10px] text-slate-500">{p.sku}</div>
                        </td>
                        <td className="px-2.5 py-2 text-slate-600">{p.supplier || 'General Spare Supplier'}</td>
                        <td className="px-2.5 py-2 text-right font-mono text-red-700 font-semibold">
                          {p.stockQty} / {p.reorderLevel}
                        </td>
                        <td className="px-2.5 py-2 text-right">
                          <input
                            type="number"
                            min={1}
                            disabled={!checked}
                            value={qty}
                            onChange={(e) =>
                              setOrderQtys((prev) => ({
                                ...prev,
                                [p.id]: Math.max(1, Number(e.target.value) || 1),
                              }))
                            }
                            className="w-16 px-2 py-1 text-right font-mono border border-slate-300 rounded"
                          />
                        </td>
                        <td className="px-2.5 py-2 text-right font-mono font-semibold text-slate-900">
                          {formatNpr(qty * p.unitCost, sym)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
              <input type="checkbox" checked={vatEnabled} onChange={(e) => setVatEnabled(e.target.checked)} className="w-3.5 h-3.5 accent-emerald-700" />
              Include {db.settings.defaultVatRate}% VAT
            </label>
            <span className="font-mono text-slate-700">
              {grouped.size} PO(s) · <strong>{formatNpr(estGrandTotal, sym)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-300 rounded">
              Cancel
            </button>
            <button
              type="button"
              disabled={grouped.size === 0}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              Generate {grouped.size} PO Draft{grouped.size === 1 ? '' : 's'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
