import React, { useMemo, useState } from 'react';
import { Award, MapPin, Search } from 'lucide-react';
import { ErpDatabase, PartItem } from '../types/erp';
import { formatNpr } from '../utils/format';

interface PartsRackFinderPanelProps {
  db: ErpDatabase;
  onIssueWarrantyCert: (part: PartItem) => void;
}

export function PartsRackFinderPanel({ db, onIssueWarrantyCert }: PartsRackFinderPanelProps) {
  const sym = db.settings.currencySymbol;
  const [selectedRack, setSelectedRack] = useState<string>('ALL');
  const [modelQuery, setModelQuery] = useState('');

  const racks = useMemo(() => {
    const map = new Map<string, PartItem[]>();
    for (const p of db.parts) {
      const rack = (p.rackLocation || 'UNASSIGNED').trim().toUpperCase();
      if (!map.has(rack)) map.set(rack, []);
      map.get(rack)!.push(p);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [db.parts]);

  const modelChips = useMemo(() => {
    const tokens = new Set<string>();
    for (const p of db.parts) {
      p.compatibleModel
        .split(/[,/|]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2)
        .forEach((s) => tokens.add(s));
    }
    return Array.from(tokens).slice(0, 12);
  }, [db.parts]);

  const matchedParts = useMemo(() => {
    const q = modelQuery.trim().toLowerCase();
    return db.parts.filter((p) => {
      const rack = (p.rackLocation || 'UNASSIGNED').trim().toUpperCase();
      if (selectedRack !== 'ALL' && rack !== selectedRack) return false;
      if (!q) return true;
      return (
        p.compatibleModel.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [db.parts, selectedRack, modelQuery]);

  return (
    <div className="space-y-4">
      {/* Visual Rack / Bin Zone Map */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <MapPin className="w-4 h-4 text-emerald-700" />
            Parts Store Rack / Bin Map ({racks.length} zones)
          </div>
          {selectedRack !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedRack('ALL')}
              className="text-[11px] font-semibold text-emerald-700 hover:underline"
            >
              Show All Racks
            </button>
          )}
        </div>
        <div className="p-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {racks.map(([rack, list]) => {
            const hasLow = list.some((p) => p.stockQty <= p.reorderLevel);
            const active = selectedRack === rack;
            return (
              <button
                key={rack}
                type="button"
                onClick={() => setSelectedRack(active ? 'ALL' : rack)}
                className={`p-3 rounded border text-left transition-colors ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : hasLow
                    ? 'bg-amber-50 border-amber-300 hover:bg-amber-100 text-slate-900'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-900'
                }`}
              >
                <div className="font-mono text-sm font-bold">{rack}</div>
                <div className={`text-[11px] font-mono mt-0.5 ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {list.length} SKU{list.length === 1 ? '' : 's'}
                </div>
                {hasLow && (
                  <div className={`text-[10px] font-semibold mt-1 ${active ? 'text-amber-200' : 'text-amber-800'}`}>
                    Low stock
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Vehicle Compatibility Finder */}
      <div className="bg-white border border-slate-200 rounded-md p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={modelQuery}
              onChange={(e) => setModelQuery(e.target.value)}
              placeholder="Search compatible vehicle (e.g. Creta, Scorpio, Pulsar, Universal)..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>
          <span className="text-xs font-mono text-slate-500">{matchedParts.length} matching part(s)</span>
        </div>

        {modelChips.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {modelChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setModelQuery(modelQuery === chip ? '' : chip)}
                className={`px-2.5 py-1 text-[11px] rounded border transition-colors ${
                  modelQuery.toLowerCase() === chip.toLowerCase()
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
          {matchedParts.map((part) => (
            <div key={part.id} className="p-3 border border-slate-200 rounded bg-slate-50/70 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{part.name}</div>
                  <div className="text-[11px] font-mono text-slate-500">{part.sku} · {part.brand}</div>
                </div>
                <span className="font-mono text-xs font-bold px-2 py-0.5 bg-white border border-slate-300 rounded shrink-0">
                  {part.rackLocation || '—'}
                </span>
              </div>
              <div className="text-[11px] text-slate-600">
                Fits: <span className="font-medium text-slate-900">{part.compatibleModel}</span>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-200">
                <div className="font-mono tabular-nums">
                  <span className={part.stockQty <= part.reorderLevel ? 'text-red-700 font-bold' : 'text-emerald-700 font-semibold'}>
                    {part.stockQty} in stock
                  </span>
                  <span className="text-slate-400 mx-1.5">·</span>
                  <span className="font-semibold text-slate-900">{formatNpr(part.sellPrice, sym)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onIssueWarrantyCert(part)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
                  title="Print Warranty Certificate for this part"
                >
                  <Award className="w-3 h-3 text-emerald-700" />
                  Warranty
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
