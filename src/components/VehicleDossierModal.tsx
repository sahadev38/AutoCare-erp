import React, { useMemo } from 'react';
import { BatteryCharging, FileText, Printer, RotateCcw, Wrench, X } from 'lucide-react';
import { ErpDatabase } from '../types/erp';
import { formatNpr, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface VehicleDossierModalProps {
  plateNo: string;
  db: ErpDatabase;
  onClose: () => void;
}

export function VehicleDossierModal({ plateNo, db, onClose }: VehicleDossierModalProps) {
  const sym = db.settings.currencySymbol;
  const target = plateNo.trim().toUpperCase();

  const dossier = useMemo(() => {
    const match = (p: string) => p.trim().toUpperCase() === target;
    const jobs = db.jobs.filter((j) => match(j.plateNo)).sort((a, b) => b.date.localeCompare(a.date));
    const invoices = db.invoices.filter((i) => match(i.plateNo)).sort((a, b) => b.date.localeCompare(a.date));
    const wash = db.wash.filter((w) => match(w.plateNo)).sort((a, b) => b.date.localeCompare(a.date));
    const roadside = db.roadside.filter((r) => match(r.plateNo)).sort((a, b) => b.date.localeCompare(a.date));
    const returns = (db.returns ?? []).filter((r) => match(r.plateNo)).sort((a, b) => b.date.localeCompare(a.date));
    const packages = (db.packages ?? []).filter((p) => match(p.plateNo));
    const health = (db.componentHealth ?? []).filter((h) => match(h.plateNo)).sort((a, b) => b.date.localeCompare(a.date));

    const customer = db.customers.find(
      (c) => match(c.plateNo) || (c.vehicles ?? []).some((v) => match(v.plateNo)),
    );
    const vehicleModel = jobs[0]?.vehicleModel || wash[0]?.vehicleModel || customer?.vehicleModel || health[0]?.vehicleModel || 'Vehicle';
    const totalSpend = invoices.reduce((s, i) => s + i.grandTotal, 0);
    const latestOdo = jobs.length > 0 ? Math.max(...jobs.map((j) => j.odometerKm || 0)) : 0;

    return {
      customer,
      vehicleModel,
      jobs,
      invoices,
      wash,
      roadside,
      returns,
      packages,
      health,
      totalSpend,
      latestOdo,
      totalVisits: jobs.length + wash.length + roadside.length,
    };
  }, [db, target]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/65 p-4">
      <div className="w-full max-w-3xl max-h-[90vh] bg-white border border-slate-300 rounded-lg shadow-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-3 bg-slate-900 text-white shrink-0 no-print">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <FileText className="w-4 h-4 text-emerald-400" />
            Vehicle Service History Dossier — <span className="font-mono text-emerald-300">{target}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-emerald-700 rounded hover:bg-emerald-600"
            >
              <Printer className="w-3.5 h-3.5" /> Print Dossier
            </button>
            <button type="button" onClick={onClose} className="p-1 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs print-sheet">
          {/* Header */}
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
            <div>
              <div className="text-lg font-bold text-slate-900">{db.settings.businessName}</div>
              <div className="text-slate-500">{db.settings.address} · {db.settings.phone}</div>
              <div className="text-[11px] font-mono text-slate-500">PAN/VAT: {db.settings.panVatNo}</div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">Vehicle Service Dossier</div>
              <div className="text-base font-bold font-mono text-slate-900 mt-0.5">{target}</div>
              <div className="text-[11px] font-mono text-slate-500">Generated {todayIso()} ({formatBsDate(todayIso())})</div>
            </div>
          </div>

          {/* Summary strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded p-3.5">
            <div>
              <span className="text-[11px] text-slate-500 block">Model / Owner</span>
              <strong className="text-slate-900">{dossier.vehicleModel}</strong>
              <div className="text-[11px] text-slate-500">{dossier.customer?.name ?? 'Walk-in Owner'}</div>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Total Visits</span>
              <strong className="text-base font-mono text-slate-900">{dossier.totalVisits}</strong>
              <div className="text-[11px] text-slate-500">{dossier.jobs.length} jobs · {dossier.wash.length} wash · {dossier.roadside.length} SOS</div>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Latest Odometer</span>
              <strong className="text-base font-mono text-slate-900">
                {dossier.latestOdo > 0 ? `${dossier.latestOdo.toLocaleString('en-IN')} km` : '—'}
              </strong>
            </div>
            <div>
              <span className="text-[11px] text-slate-500 block">Lifetime Spend</span>
              <strong className="text-base font-mono text-emerald-800">{formatNpr(dossier.totalSpend, sym)}</strong>
              <div className="text-[11px] text-slate-500">{dossier.invoices.length} invoices</div>
            </div>
          </div>

          {/* Workshop Jobs History */}
          <section className="space-y-2">
            <h4 className="font-semibold text-slate-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
              <Wrench className="w-3.5 h-3.5 text-emerald-700" /> Workshop Job Cards ({dossier.jobs.length})
            </h4>
            {dossier.jobs.length === 0 ? (
              <p className="text-slate-400">No job cards recorded for this plate.</p>
            ) : (
              <table className="w-full border border-slate-200 border-collapse">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left font-medium">Date (BS)</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Job ID</th>
                    <th className="px-2.5 py-1.5 text-right font-medium">KM</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Work / Complaint</th>
                    <th className="px-2.5 py-1.5 text-right font-medium">Total</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dossier.jobs.map((j) => (
                    <tr key={j.id}>
                      <td className="px-2.5 py-1.5 font-mono text-slate-600">{j.date} · {formatBsDate(j.date)}</td>
                      <td className="px-2.5 py-1.5 font-mono font-semibold">{j.id}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono">{j.odometerKm.toLocaleString('en-IN')}</td>
                      <td className="px-2.5 py-1.5 text-slate-700">{j.complaint}</td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-semibold">{formatNpr(j.laborCost + j.partsCost, sym)}</td>
                      <td className="px-2.5 py-1.5">{j.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          {/* Tyre, Battery & EV Health History */}
          {dossier.health.length > 0 && (
            <section className="space-y-2">
              <h4 className="font-semibold text-slate-900 flex items-center gap-1.5 border-b border-slate-200 pb-1">
                <BatteryCharging className="w-3.5 h-3.5 text-emerald-700" /> Tyre, Battery & EV Health Log ({dossier.health.length})
              </h4>
              <table className="w-full border border-slate-200 border-collapse">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-1.5 text-left font-medium">Date</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Component</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Brand / Serial</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Reading</th>
                    <th className="px-2.5 py-1.5 text-left font-medium">Condition</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dossier.health.map((h) => (
                    <tr key={h.id}>
                      <td className="px-2.5 py-1.5 font-mono">{h.date}</td>
                      <td className="px-2.5 py-1.5 font-medium">{h.componentType}</td>
                      <td className="px-2.5 py-1.5 text-slate-600">{h.brandSerial}</td>
                      <td className="px-2.5 py-1.5 font-mono">{h.reading}</td>
                      <td className={`px-2.5 py-1.5 font-semibold ${h.condition === 'Replace' ? 'text-red-700' : h.condition === 'Monitor' ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {h.condition}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {/* Invoices & Returns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <section className="space-y-1.5">
              <h4 className="font-semibold text-slate-900 border-b border-slate-200 pb-1">POS Invoices ({dossier.invoices.length})</h4>
              {dossier.invoices.length === 0 ? (
                <p className="text-slate-400">None yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded">
                  {dossier.invoices.map((inv) => (
                    <li key={inv.id} className="px-2.5 py-1.5 flex items-center justify-between">
                      <span className="font-mono">{inv.invoiceNo} · {inv.date}</span>
                      <strong className="font-mono">{formatNpr(inv.grandTotal, sym)}</strong>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-1.5">
              <h4 className="font-semibold text-slate-900 border-b border-slate-200 pb-1 flex items-center gap-1">
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" /> Warranty / Returns ({dossier.returns.length})
              </h4>
              {dossier.returns.length === 0 ? (
                <p className="text-slate-400">No warranty claims or returns.</p>
              ) : (
                <ul className="divide-y divide-slate-100 border border-slate-200 rounded">
                  {dossier.returns.map((r) => (
                    <li key={r.id} className="px-2.5 py-1.5 flex items-center justify-between">
                      <span>{r.itemName} ({r.status})</span>
                      <span className="font-mono text-slate-600">{r.date}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
