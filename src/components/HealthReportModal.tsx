import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Printer, X } from 'lucide-react';
import { InspectionChecklistItem, InspectionTemplateType, WorkshopJob, WorkshopSettings } from '../types/erp';
import { formatBsDate } from '../utils/nepalDate';

interface HealthReportModalProps {
  job: WorkshopJob;
  settings: WorkshopSettings;
  templateType: InspectionTemplateType;
  items: InspectionChecklistItem[];
  inspectorName: string;
  onClose: () => void;
}

export function HealthReportModal({
  job,
  settings,
  templateType,
  items,
  inspectorName,
  onClose,
}: HealthReportModalProps) {
  const evaluated = items.filter((i) => i.status !== 'N/A');
  const passCount = evaluated.filter((i) => i.status === 'Pass').length;
  const warnCount = evaluated.filter((i) => i.status === 'Attention').length;
  const failCount = evaluated.filter((i) => i.status === 'Fail').length;
  const score = evaluated.length > 0 ? Math.round(((passCount + warnCount * 0.5) / evaluated.length) * 100) : 100;

  const grouped = Array.from(new Set(items.map((i) => i.group))).map((group) => ({
    group,
    rows: items.filter((i) => i.group === group),
  }));

  const recommendations = items.filter((i) => i.status === 'Fail' || i.status === 'Attention');

  const grade =
    score >= 85
      ? { label: 'EXCELLENT', tone: 'text-emerald-700 border-emerald-300 bg-emerald-50' }
      : score >= 65
      ? { label: 'FAIR — ATTENTION NEEDED', tone: 'text-amber-800 border-amber-300 bg-amber-50' }
      : { label: 'CRITICAL — SERVICE ADVISED', tone: 'text-red-700 border-red-300 bg-red-50' };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-4 overflow-y-auto print-invoice">
      <div className="bg-white border border-slate-200 rounded-lg max-w-3xl w-full overflow-hidden shadow-2xl my-auto print:shadow-none print:border-0">
        <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-200 no-print">
          <div className="text-xs font-semibold text-slate-900">
            Printable Vehicle Health Report — <span className="font-mono">{job.plateNo}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Health Report
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-900">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-900 max-h-[82vh] overflow-y-auto print:max-h-none">
          {/* Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div>
              <div className="text-lg font-bold tracking-tight">{settings.businessName}</div>
              <div className="text-slate-600">{settings.address} · Tel: {settings.phone}</div>
              <div className="font-semibold text-emerald-800 mt-2 uppercase tracking-wider text-[11px]">
                Vehicle Health &amp; Safety Inspection Report ({templateType})
              </div>
              <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                Job Card: {job.id} · Date: {job.date} ({formatBsDate(job.date)})
              </div>
            </div>
            <div className={`border rounded-md px-4 py-2.5 text-center ${grade.tone}`}>
              <div className="text-[10px] font-semibold uppercase tracking-wider">Health Score</div>
              <div className="text-3xl font-bold font-mono tabular-nums leading-tight">{score}%</div>
              <div className="text-[10px] font-bold mt-0.5">{grade.label}</div>
            </div>
          </div>

          {/* Vehicle Details */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded p-3">
            <div>
              <div className="text-[10px] uppercase text-slate-500">Plate No</div>
              <div className="font-mono font-bold text-slate-900">{job.plateNo}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500">Vehicle</div>
              <div className="font-semibold">{job.vehicleModel}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500">Customer</div>
              <div className="font-semibold">{job.customerName}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-slate-500">Odometer</div>
              <div className="font-mono font-semibold">{job.odometerKm.toLocaleString()} km</div>
            </div>
          </div>

          {/* Traffic Light Counters */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="border border-emerald-200 bg-emerald-50 rounded p-2.5">
              <div className="flex items-center justify-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Passed
              </div>
              <div className="text-xl font-bold font-mono text-emerald-800 mt-0.5">{passCount}</div>
            </div>
            <div className="border border-amber-200 bg-amber-50 rounded p-2.5">
              <div className="flex items-center justify-center gap-1 text-amber-700 font-semibold">
                <AlertTriangle className="w-4 h-4" /> Needs Attention
              </div>
              <div className="text-xl font-bold font-mono text-amber-800 mt-0.5">{warnCount}</div>
            </div>
            <div className="border border-red-200 bg-red-50 rounded p-2.5">
              <div className="flex items-center justify-center gap-1 text-red-700 font-semibold">
                <XCircle className="w-4 h-4" /> Action Required
              </div>
              <div className="text-xl font-bold font-mono text-red-800 mt-0.5">{failCount}</div>
            </div>
          </div>

          {/* Recommendations Callout */}
          {recommendations.length > 0 && (
            <div className="border border-amber-300 bg-amber-50/70 rounded p-3 space-y-1.5">
              <div className="font-semibold text-amber-900">Recommended Follow-Up Repairs ({recommendations.length})</div>
              <ul className="space-y-1 text-[11px] text-slate-800">
                {recommendations.map((rec) => (
                  <li key={rec.id} className="flex items-start gap-2">
                    <span className={`font-bold shrink-0 ${rec.status === 'Fail' ? 'text-red-700' : 'text-amber-700'}`}>
                      [{rec.status === 'Fail' ? 'URGENT' : 'MONITOR'}]
                    </span>
                    <span>
                      <strong>{rec.label}</strong>
                      {rec.note ? ` — ${rec.note}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* System Breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {grouped.map((g) => (
              <div key={g.group} className="border border-slate-200 rounded overflow-hidden">
                <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 font-semibold text-[11px] text-slate-800">
                  {g.group}
                </div>
                <div className="divide-y divide-slate-100">
                  {g.rows.map((row) => (
                    <div key={row.id} className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-700">{row.label}</span>
                      <span
                        className={`font-mono font-semibold shrink-0 ${
                          row.status === 'Pass'
                            ? 'text-emerald-700'
                            : row.status === 'Attention'
                            ? 'text-amber-700'
                            : row.status === 'Fail'
                            ? 'text-red-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {row.status === 'Attention' ? 'WARN' : row.status.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-8 pt-6 text-[11px] text-slate-600">
            <div className="border-t border-slate-400 pt-2">
              <div className="font-semibold text-slate-900">Inspected By</div>
              <div>{inspectorName} · {settings.businessName}</div>
            </div>
            <div className="border-t border-slate-400 pt-2 text-right">
              <div className="font-semibold text-slate-900">Customer Acknowledgement</div>
              <div>Thank you for trusting us with {job.plateNo}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
