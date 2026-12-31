import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Droplets, MessageCircle, Phone, Search, Truck, Wrench } from 'lucide-react';
import { ErpDatabase, JobStatus, RoadsideStatus, WashStatus } from '../types/erp';
import { formatNpr } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { buildWhatsAppUrl } from '../utils/whatsapp';

interface JobTrackerViewProps {
  db: ErpDatabase;
  initialQuery: string;
  onExitToErp: () => void;
}

const JOB_STEPS: JobStatus[] = ['Intake', 'In Repair', 'Waiting Parts', 'Ready', 'Completed'];
const WASH_STEPS: WashStatus[] = ['Queued', 'Washing', 'Drying', 'Ready', 'Paid'];
const SOS_STEPS: RoadsideStatus[] = ['Requested', 'Assigned', 'En Route', 'On Site', 'Resolved'];

export function JobTrackerView({ db, initialQuery, onExitToErp }: JobTrackerViewProps) {
  const [query, setQuery] = useState(initialQuery);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return { jobs: [], washes: [], roadside: [] };
    return {
      jobs: db.jobs.filter((j) => j.id.toLowerCase() === q || j.plateNo.toLowerCase().includes(q) || j.id.toLowerCase().includes(q)),
      washes: db.wash.filter((w) => w.id.toLowerCase() === q || w.plateNo.toLowerCase().includes(q) || w.id.toLowerCase().includes(q)),
      roadside: db.roadside.filter((r) => r.id.toLowerCase() === q || r.plateNo.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)),
    };
  }, [db.jobs, db.wash, db.roadside, query]);

  const totalMatches = results.jobs.length + results.washes.length + results.roadside.length;
  const waHelpUrl = buildWhatsAppUrl(
    db.storefront.whatsappNo || db.settings.phone,
    `Namaste ${db.settings.businessName}, malai mero gadi (${query || 'Status'}) ko update chahiyeko thiyo.`,
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean Mobile-First Header */}
      <header className="bg-slate-900 text-white px-4 sm:px-6 py-4">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight">{db.settings.businessName}</h1>
            <p className="text-[11px] text-emerald-400 font-mono">Live Vehicle Service Tracker</p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={`tel:${db.settings.phone}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 rounded text-white"
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Call</span>
            </a>
            <button
              type="button"
              onClick={onExitToErp}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-slate-800/70 hover:bg-slate-700 rounded text-slate-300"
              title="Back to ERP"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ERP</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 max-w-2xl w-full mx-auto space-y-5">
        {/* Lookup Input */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5 shadow-xs">
          <label className="text-xs font-semibold text-slate-700 block">
            Enter Job Card ID (e.g. JC-101) or Vehicle Plate Number
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="BA 21 CHA 4829 or JC-101..."
              className="w-full pl-9 pr-3 py-2.5 text-sm font-mono border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
        </div>

        {/* Empty / Not Found */}
        {query.trim() && totalMatches === 0 && (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
            <Clock className="w-7 h-7 text-slate-300 mx-auto" />
            <div className="text-sm font-semibold text-slate-800">No vehicle found for “{query}”</div>
            <p className="text-xs text-slate-500">
              Double-check your plate number or Job ID, or call our desk at {db.settings.phone}.
            </p>
          </div>
        )}

        {/* Workshop Job Results */}
        {results.jobs.map((job) => {
          const stepIndex = JOB_STEPS.indexOf(job.status);
          const estTotal = job.laborCost + job.partsCost;
          return (
            <div key={job.id} className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-xs">
              <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 mb-1">
                    <Wrench className="w-3.5 h-3.5" /> Workshop Job Card · {job.id}
                  </div>
                  <div className="font-mono text-xl font-bold text-slate-900">{job.plateNo}</div>
                  <div className="text-xs text-slate-600 mt-0.5">{job.vehicleModel} · {job.bay}</div>
                </div>
                <span className={`px-2.5 py-1 text-xs font-bold rounded ${
                  job.status === 'Ready' || job.status === 'Completed'
                    ? 'bg-emerald-100 text-emerald-800'
                    : job.status === 'Waiting Parts'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-blue-100 text-blue-800'
                }`}>
                  {job.status}
                </span>
              </div>

              <div className="p-5 space-y-5">
                {/* Stepper Timeline */}
                <div className="grid grid-cols-5 gap-1">
                  {JOB_STEPS.map((st, idx) => {
                    const done = idx <= stepIndex;
                    return (
                      <div key={st} className="text-center space-y-1.5">
                        <div className={`h-2 rounded-full ${done ? 'bg-emerald-600' : 'bg-slate-200'}`} />
                        <div className={`text-[10px] leading-tight ${done ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>
                          {st}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 border border-slate-200 rounded p-3">
                  <div>
                    <div className="text-slate-500">Checked In</div>
                    <div className="font-mono font-semibold text-slate-900">{formatBsDate(job.date)} ({job.date})</div>
                  </div>
                  <div>
                    <div className="text-slate-500">Assigned Mechanic</div>
                    <div className="font-semibold text-slate-900">{job.mechanic}</div>
                  </div>
                  <div className="col-span-2">
                    <div className="text-slate-500">Work Scope</div>
                    <div className="text-slate-900 font-medium mt-0.5">{job.complaint}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="text-slate-600">Estimated Bill ({job.paymentStatus})</span>
                  <span className="font-mono text-base font-bold text-emerald-800">
                    {formatNpr(estTotal, db.settings.currencySymbol)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}

        {/* Wash Ticket Results */}
        {results.washes.map((w) => {
          const stepIndex = WASH_STEPS.indexOf(w.status);
          return (
            <div key={w.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 mb-1">
                    <Droplets className="w-3.5 h-3.5" /> Wash Bay · {w.id}
                  </div>
                  <div className="font-mono text-xl font-bold text-slate-900">{w.plateNo}</div>
                  <div className="text-xs text-slate-600">{w.packageName} · {w.bay}</div>
                </div>
                <span className="px-2.5 py-1 text-xs font-bold rounded bg-blue-100 text-blue-800">{w.status}</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {WASH_STEPS.map((st, idx) => (
                  <div key={st} className="text-center space-y-1">
                    <div className={`h-2 rounded-full ${idx <= stepIndex ? 'bg-blue-600' : 'bg-slate-200'}`} />
                    <div className={`text-[10px] ${idx <= stepIndex ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>{st}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {/* Roadside SOS Results */}
        {results.roadside.map((r) => {
          const stepIndex = Math.max(0, SOS_STEPS.indexOf(r.status));
          return (
            <div key={r.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 shadow-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-700 mb-1">
                    <Truck className="w-3.5 h-3.5" /> Roadside Rescue · {r.id}
                  </div>
                  <div className="font-mono text-xl font-bold text-slate-900">{r.plateNo || r.customerName}</div>
                  <div className="text-xs text-slate-600">{r.issue} · {r.location}</div>
                </div>
                <span className="px-2.5 py-1 text-xs font-bold rounded bg-red-100 text-red-800">{r.status}</span>
              </div>
              <div className="grid grid-cols-5 gap-1">
                {SOS_STEPS.map((st, idx) => (
                  <div key={st} className="text-center space-y-1">
                    <div className={`h-2 rounded-full ${idx <= stepIndex ? 'bg-red-600' : 'bg-slate-200'}`} />
                    <div className={`text-[10px] ${idx <= stepIndex ? 'font-semibold text-slate-900' : 'text-slate-400'}`}>{st}</div>
                  </div>
                ))}
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between pt-2 border-t border-slate-100">
                <span>Crew: {r.assignedTech} ({r.recoveryVan})</span>
                <span className="font-mono font-semibold text-slate-900">ETA {r.etaMin} min</span>
              </div>
            </div>
          );
        })}

        {/* Quick WhatsApp Support Card */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-emerald-950">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <div>
              <div className="font-semibold">Need an update or pickup timing?</div>
              <div className="text-emerald-800">{db.settings.address} · 24/7 SOS: {db.settings.roadsideHotline}</div>
            </div>
          </div>
          <a
            href={waHelpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            WhatsApp Desk
          </a>
        </div>
      </main>
    </div>
  );
}
