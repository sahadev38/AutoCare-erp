import React, { useMemo, useState } from 'react';
import { Building2, Plus, Search, Trash2, TrendingDown, TrendingUp, X } from 'lucide-react';
import { ErpDatabase, SupplierRecord } from '../types/erp';
import { formatNpr, genId } from '../utils/format';

interface SupplierDirectoryPanelProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  onAddSupplier: (supplier: SupplierRecord) => void;
  onDeleteSupplier: (id: string) => void;
}

export function SupplierDirectoryPanel({
  db,
  canEdit,
  canDelete,
  onAddSupplier,
  onDeleteSupplier,
}: SupplierDirectoryPanelProps) {
  const sym = db.settings.currencySymbol;
  const savedSuppliers = db.suppliers ?? [];

  const [view, setView] = useState<'directory' | 'prices'>('directory');
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);

  const [name, setName] = useState('');
  const [panNo, setPanNo] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('Net 15 Days');
  const [categories, setCategories] = useState('');
  const [notes, setNotes] = useState('');

  // Merge directory entries with suppliers seen in POs / Parts
  const directoryRows = useMemo(() => {
    const map = new Map<string, {
      id: string;
      isSaved: boolean;
      name: string;
      panNo: string;
      phone: string;
      address: string;
      paymentTerms: string;
      categories: string;
      poCount: number;
      totalSpend: number;
      payableDue: number;
      skuCount: number;
    }>();

    for (const s of savedSuppliers) {
      map.set(s.name.trim().toLowerCase(), {
        id: s.id,
        isSaved: true,
        name: s.name,
        panNo: s.panNo,
        phone: s.phone,
        address: s.address,
        paymentTerms: s.paymentTerms,
        categories: s.categories,
        poCount: 0,
        totalSpend: 0,
        payableDue: 0,
        skuCount: 0,
      });
    }

    for (const po of db.purchases) {
      const key = po.supplier.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: `AUTO-${key}`,
          isSaved: false,
          name: po.supplier,
          panNo: po.supplierPan,
          phone: po.phone,
          address: '—',
          paymentTerms: '—',
          categories: 'From PO',
          poCount: 0,
          totalSpend: 0,
          payableDue: 0,
          skuCount: 0,
        });
      }
      const row = map.get(key)!;
      row.poCount += 1;
      row.totalSpend += po.grandTotal;
      if (!row.panNo && po.supplierPan) row.panNo = po.supplierPan;
      if (!row.phone && po.phone) row.phone = po.phone;
    }

    for (const p of db.parts) {
      const key = p.supplier.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: `AUTO-${key}`,
          isSaved: false,
          name: p.supplier,
          panNo: '',
          phone: '',
          address: '—',
          paymentTerms: '—',
          categories: p.category,
          poCount: 0,
          totalSpend: 0,
          payableDue: 0,
          skuCount: 0,
        });
      }
      map.get(key)!.skuCount += 1;
    }

    for (const u of db.udharo) {
      if (u.partyType !== 'Supplier' || u.status === 'Settled') continue;
      const key = u.partyName.trim().toLowerCase();
      if (map.has(key)) {
        map.get(key)!.payableDue += Math.max(0, u.totalAmount - u.paidAmount);
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((r) => !q || r.name.toLowerCase().includes(q) || r.categories.toLowerCase().includes(q) || r.panNo.includes(q))
      .sort((a, b) => b.totalSpend - a.totalSpend);
  }, [savedSuppliers, db.purchases, db.parts, db.udharo, search]);

  // Part price history comparison across POs & current catalog cost
  const priceHistoryRows = useMemo(() => {
    const skuMap = new Map<string, {
      sku: string;
      name: string;
      catalogCost: number;
      catalogSupplier: string;
      entries: Array<{ date: string; supplier: string; unitCost: number; qty: number; billNo: string }>;
    }>();

    for (const part of db.parts) {
      skuMap.set(part.sku, {
        sku: part.sku,
        name: part.name,
        catalogCost: part.unitCost,
        catalogSupplier: part.supplier,
        entries: [],
      });
    }

    for (const po of db.purchases) {
      for (const item of po.items) {
        if (!skuMap.has(item.sku)) {
          skuMap.set(item.sku, {
            sku: item.sku,
            name: item.name,
            catalogCost: item.unitCost,
            catalogSupplier: po.supplier,
            entries: [],
          });
        }
        skuMap.get(item.sku)!.entries.push({
          date: po.date,
          supplier: po.supplier,
          unitCost: item.unitCost,
          qty: item.qty,
          billNo: po.billNo,
        });
      }
    }

    const q = search.trim().toLowerCase();
    return Array.from(skuMap.values())
      .filter((r) => !q || r.sku.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.catalogSupplier.toLowerCase().includes(q))
      .map((r) => {
        const sorted = [...r.entries].sort((a, b) => b.date.localeCompare(a.date));
        const allCosts = sorted.length > 0 ? sorted.map((e) => e.unitCost) : [r.catalogCost];
        const minCost = Math.min(...allCosts);
        const maxCost = Math.max(...allCosts);
        const bestSupplier = sorted.find((e) => e.unitCost === minCost)?.supplier ?? r.catalogSupplier;
        const latestCost = sorted[0]?.unitCost ?? r.catalogCost;
        return {
          ...r,
          sorted,
          minCost,
          maxCost,
          latestCost,
          bestSupplier,
          spread: maxCost - minCost,
        };
      })
      .sort((a, b) => b.sorted.length - a.sorted.length || b.spread - a.spread);
  }, [db.parts, db.purchases, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddSupplier({
      id: genId('SUP'),
      name: name.trim(),
      panNo: panNo.trim(),
      phone: phone.trim(),
      address: address.trim(),
      paymentTerms: paymentTerms.trim(),
      categories: categories.trim(),
      notes: notes.trim(),
    });
    setName('');
    setPanNo('');
    setPhone('');
    setAddress('');
    setCategories('');
    setNotes('');
    setShowNew(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-slate-200 rounded overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setView('directory')}
              className={`px-3 py-1.5 font-medium ${view === 'directory' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              Supplier Directory ({directoryRows.length})
            </button>
            <button
              type="button"
              onClick={() => setView('prices')}
              className={`px-3 py-1.5 font-medium ${view === 'prices' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              Part Price History ({priceHistoryRows.length})
            </button>
          </div>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={view === 'directory' ? 'Search supplier, PAN, category...' : 'Search SKU or part name...'}
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded w-60"
            />
          </div>
        </div>
        {canEdit && view === 'directory' && (
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Supplier
          </button>
        )}
      </div>

      {view === 'directory' ? (
        <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">Supplier & Categories</th>
                <th className="py-2.5 px-3 font-semibold">PAN / Contact</th>
                <th className="py-2.5 px-3 font-semibold">Terms</th>
                <th className="py-2.5 px-3 font-semibold text-right">SKUs</th>
                <th className="py-2.5 px-3 font-semibold text-right">POs</th>
                <th className="py-2.5 px-3 font-semibold text-right">Total Purchased</th>
                <th className="py-2.5 px-3 font-semibold text-right">Baki Payable</th>
                <th className="py-2.5 px-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {directoryRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    <Building2 className="w-5 h-5 mx-auto mb-2 text-slate-300" />
                    No suppliers match your search.
                  </td>
                </tr>
              ) : (
                directoryRows.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{s.name}</div>
                      <div className="text-[11px] text-slate-500">{s.categories || 'General Parts'} · {s.address}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                      <div>PAN: {s.panNo || '—'}</div>
                      <div className="text-slate-500">{s.phone || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{s.paymentTerms}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{s.skuCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{s.poCount}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatNpr(s.totalSpend, sym)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-mono font-semibold tabular-nums ${s.payableDue > 0 ? 'text-amber-700' : 'text-slate-400'}`}>
                      {s.payableDue > 0 ? formatNpr(s.payableDue, sym) : 'Settled'}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {canDelete && s.isSaved && (
                        <button
                          type="button"
                          onClick={() => onDeleteSupplier(s.id)}
                          className="p-1 text-slate-400 hover:text-red-700"
                          title="Delete supplier"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-3 font-semibold">SKU & Part Name</th>
                <th className="py-2.5 px-3 font-semibold">Best Rate Supplier</th>
                <th className="py-2.5 px-3 font-semibold text-right">Lowest Cost</th>
                <th className="py-2.5 px-3 font-semibold text-right">Latest Cost</th>
                <th className="py-2.5 px-3 font-semibold text-right">Highest Cost</th>
                <th className="py-2.5 px-3 font-semibold text-right">Variance</th>
                <th className="py-2.5 px-3 font-semibold">Recent PO History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {priceHistoryRows.map((row) => (
                <tr key={row.sku} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-mono font-semibold text-slate-900">{row.sku}</div>
                    <div className="text-[11px] text-slate-600">{row.name}</div>
                  </td>
                  <td className="py-2.5 px-3 font-medium text-emerald-800">{row.bestSupplier}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                    {formatNpr(row.minCost, sym)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-900 tabular-nums">
                    {formatNpr(row.latestCost, sym)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-slate-600 tabular-nums">
                    {formatNpr(row.maxCost, sym)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {row.spread > 0 ? (
                      <span className="inline-flex items-center gap-0.5 text-amber-700 font-semibold">
                        <TrendingUp className="w-3 h-3" /> +{formatNpr(row.spread, sym)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 text-emerald-700">
                        <TrendingDown className="w-3 h-3" /> Stable
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-[11px] text-slate-600">
                    {row.sorted.length === 0 ? (
                      <span className="text-slate-400">Catalog baseline ({row.catalogSupplier})</span>
                    ) : (
                      row.sorted.slice(0, 2).map((e, i) => (
                        <div key={i} className="font-mono">
                          {e.date}: {formatNpr(e.unitCost, sym)} ({e.supplier}, ×{e.qty})
                        </div>
                      ))
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-md w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Add Supplier to Directory</h3>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Supplier / Company Name *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">PAN / VAT No</span>
                <input value={panNo} onChange={(e) => setPanNo(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Address</span>
                <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Teku, Kathmandu" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Payment Terms</span>
                <input value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} placeholder="Net 15 Days" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Categories Supplied</span>
                <input value={categories} onChange={(e) => setCategories(e.target.value)} placeholder="Oils, Filters, Batteries..." className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bulk discount tiers, delivery days..." className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="px-3.5 py-1.5 text-xs border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Supplier</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
