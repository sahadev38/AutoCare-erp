import React, { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Printer, X } from 'lucide-react';
import { PartItem, WorkshopSettings } from '../types/erp';
import { formatNpr } from '../utils/format';

interface BarcodeLabelModalProps {
  open: boolean;
  parts: PartItem[];
  settings: WorkshopSettings;
  onClose: () => void;
}

function SvgBarcode({ value, height, width }: { value: string; height: number; width: number }) {
  const ref = useRef<SVGSVGElement | null>(null);
  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, {
        format: 'CODE128',
        displayValue: false,
        height,
        width,
        margin: 0,
        lineColor: '#0F172A',
        background: '#FFFFFF',
      });
    } catch {
      // Skip malformed barcodes silently
    }
  }, [value, height, width]);
  return <svg ref={ref} className="max-w-full mx-auto block" />;
}

export function BarcodeLabelModal({ open, parts, settings, onClose }: BarcodeLabelModalProps) {
  const [labelSize, setLabelSize] = useState<'50x25' | '38x25' | 'a4grid'>('a4grid');
  const [showBusiness, setShowBusiness] = useState(true);
  const [showRack, setShowRack] = useState(true);
  const [showVatNote, setShowVatNote] = useState(false);
  const [copiesMap, setCopiesMap] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!open) return;
    const init: Record<string, number> = {};
    parts.forEach((p) => {
      init[p.id] = 1;
    });
    setCopiesMap(init);
  }, [open, parts]);

  const expandedLabels = useMemo(() => {
    const out: Array<{ key: string; part: PartItem }> = [];
    parts.forEach((part) => {
      const count = Math.min(Math.max(0, copiesMap[part.id] ?? 1), 24);
      for (let i = 0; i < count; i++) {
        out.push({ key: `${part.id}-${i}`, part });
      }
    });
    return out;
  }, [parts, copiesMap]);

  if (!open) return null;

  const setAllCopies = (val: number) => {
    const next: Record<string, number> = {};
    parts.forEach((p) => {
      next[p.id] = Math.max(0, Math.min(24, val));
    });
    setCopiesMap(next);
  };

  const gridClass =
    labelSize === 'a4grid'
      ? 'grid grid-cols-2 sm:grid-cols-3 gap-3 print:grid-cols-3 print:gap-2'
      : labelSize === '50x25'
        ? 'flex flex-col items-center gap-3 print:gap-2'
        : 'flex flex-col items-center gap-2 print:gap-1';

  const cardSizeClass =
    labelSize === '50x25'
      ? 'w-[220px] min-h-[110px] p-2.5'
      : labelSize === '38x25'
        ? 'w-[175px] min-h-[96px] p-2'
        : 'w-full p-2.5';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-5 overflow-y-auto print-invoice">
      <div className="w-full max-w-4xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden my-auto print:shadow-none print:border-0">
        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 no-print">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Printable Spare Parts Price & Barcode Stickers ({expandedLabels.length} labels)
            </h3>
            <p className="text-[11px] text-slate-500">Code128 vector barcodes ready for thermal printers or A4 sticker sheets</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={expandedLabels.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Stickers
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-900 rounded">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Options Bar */}
        <div className="px-5 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex p-0.5 bg-slate-100 rounded border border-slate-200">
              {([
                ['a4grid', 'A4 3-Col Sheet'],
                ['50x25', '50×25mm Roll'],
                ['38x25', '38×25mm Roll'],
              ] as const).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setLabelSize(val)}
                  className={`px-2.5 py-1 font-medium rounded ${
                    labelSize === val ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
              <input type="checkbox" checked={showBusiness} onChange={(e) => setShowBusiness(e.target.checked)} className="accent-emerald-700" />
              Shop Name
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
              <input type="checkbox" checked={showRack} onChange={(e) => setShowRack(e.target.checked)} className="accent-emerald-700" />
              Rack Loc
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
              <input type="checkbox" checked={showVatNote} onChange={(e) => setShowVatNote(e.target.checked)} className="accent-emerald-700" />
              Incl. VAT Note
            </label>
          </div>
          <div className="flex items-center gap-1.5 text-[11px]">
            <span className="text-slate-500">All qty:</span>
            {[1, 2, 4].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setAllCopies(q)}
                className="px-2 py-0.5 border border-slate-300 rounded bg-slate-50 hover:bg-slate-100 font-mono"
              >
                ×{q}
              </button>
            ))}
          </div>
        </div>

        {/* Per-SKU Quantity Picker */}
        {parts.length > 1 && (
          <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 max-h-32 overflow-y-auto no-print">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px]">
              {parts.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 px-2 py-1 bg-white border border-slate-200 rounded">
                  <span className="truncate font-mono text-slate-700" title={p.name}>
                    <strong>{p.sku}</strong> · {p.name}
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={24}
                    value={copiesMap[p.id] ?? 1}
                    onChange={(e) =>
                      setCopiesMap((prev) => ({
                        ...prev,
                        [p.id]: Math.max(0, Math.min(24, Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-12 px-1.5 py-0.5 text-right font-mono border border-slate-300 rounded"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sticker Sheet Preview */}
        <div className="p-5 bg-slate-100/70 max-h-[60vh] overflow-y-auto print:bg-white print:p-0 print:max-h-none print:overflow-visible">
          {expandedLabels.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">Set at least 1 sticker copy to preview.</div>
          ) : (
            <div className={gridClass}>
              {expandedLabels.map(({ key, part }) => (
                <div
                  key={key}
                  className={`${cardSizeClass} bg-white border border-dashed border-slate-400 rounded-xs flex flex-col justify-between text-center break-inside-avoid print:border-solid print:border-slate-300`}
                >
                  {showBusiness && (
                    <div className="text-[9px] font-bold uppercase tracking-wider text-slate-700 truncate">
                      {settings.businessName}
                    </div>
                  )}
                  <div className="text-[11px] font-semibold text-slate-900 leading-tight truncate mt-0.5" title={part.name}>
                    {part.name}
                  </div>
                  <div className="my-1.5">
                    <SvgBarcode value={part.sku} height={labelSize === '38x25' ? 26 : 32} width={labelSize === '38x25' ? 1.25 : 1.5} />
                    <div className="font-mono text-[10px] tracking-widest text-slate-800 mt-0.5">
                      {part.sku}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-1 border-t border-slate-200 pt-1 text-[10px] font-mono">
                    <span className="text-slate-500 truncate">{showRack ? `Rack: ${part.rackLocation}` : part.brand}</span>
                    <span className="font-bold text-slate-950 whitespace-nowrap">
                      {formatNpr(part.sellPrice, settings.currencySymbol)}
                      {showVatNote ? '*' : ''}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
