import React, { useMemo } from 'react';
import { QrCode, Users, Wrench } from 'lucide-react';
import { ErpDatabase, JobStatus, WorkshopJob } from '../types/erp';
import { formatNpr } from '../utils/format';

interface BayBoardPanelProps {
  db: ErpDatabase;
  onUpdateJob: (job: WorkshopJob) => void;
  onOpenJobCard: (jobId: string) => void;
}

const DEFAULT_BAYS = ['Lift Bay 1', 'Lift Bay 2', 'Lift Bay 3', 'Diagnostic Bay', 'Dent / Paint Bay', 'Bike Bay'];
const JOB_STATUSES: JobStatus[] = ['Intake', 'In Repair', 'Waiting Parts', 'Ready', 'Completed'];

export function BayBoardPanel({ db, onUpdateJob, onOpenJobCard }: BayBoardPanelProps) {
  const sym = db.settings.currencySymbol;
  const activeJobs = useMemo(
    () => db.jobs.filter((j) => j.status !== 'Completed'),
    [db.jobs],
  );

  const bayNames = useMemo(() => {
    const set = new Set<string>(DEFAULT_BAYS);
    activeJobs.forEach((j) => {
      if (j.bay.trim()) set.add(j.bay.trim());
    });
    return Array.from(set);
  }, [activeJobs]);

  const mechanicLoad = useMemo(() => {
    const staffNames = db.staff
      .filter((s) => s.active && (s.role === 'mechanic' || s.role === 'roadside' || s.role === 'owner'))
      .map((s) => s.name);
    const map = new Map<string, { name: string; activeCount: number; inRepair: number; waitingParts: number; laborValue: number; bays: string[] }>();
    for (const n of staffNames) {
      map.set(n, { name: n, activeCount: 0, inRepair: 0, waitingParts: 0, laborValue: 0, bays: [] });
    }
    for (const j of activeJobs) {
      if (!map.has(j.mechanic)) {
        map.set(j.mechanic, { name: j.mechanic, activeCount: 0, inRepair: 0, waitingParts: 0, laborValue: 0, bays: [] });
      }
      const m = map.get(j.mechanic)!;
      m.activeCount += 1;
      if (j.status === 'In Repair') m.inRepair += 1;
      if (j.status === 'Waiting Parts') m.waitingParts += 1;
      m.laborValue += j.laborCost;
      if (!m.bays.includes(j.bay)) m.bays.push(j.bay);
    }
    return Array.from(map.values()).sort((a, b) => b.activeCount - a.activeCount);
  }, [db.staff, activeJobs]);

  return (
    <div className="space-y-5">
      {/* Mechanic Load Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Users className="w-4 h-4 text-emerald-700" />
            Mechanic Workload Balance
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {activeJobs.length} active vehicle(s) across {bayNames.length} bays
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200">
          {mechanicLoad.map((m) => {
            const loadPct = Math.min(100, Math.round((m.activeCount / 4) * 100));
            return (
              <div key={m.name} className="bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 truncate">{m.name}</span>
                  <span className={`font-mono text-xs font-bold tabular-nums ${m.activeCount >= 3 ? 'text-red-700' : m.activeCount >= 2 ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {m.activeCount} job{m.activeCount === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded overflow-hidden">
                  <div
                    className={`h-full ${m.activeCount >= 3 ? 'bg-red-600' : m.activeCount >= 2 ? 'bg-amber-500' : 'bg-emerald-600'}`}
                    style={{ width: `${Math.max(8, loadPct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>{m.bays.length > 0 ? m.bays.join(', ') : 'Available'}</span>
                  <span className="text-slate-700">{formatNpr(m.laborValue, sym)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Lift Bay Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {bayNames.map((bay) => {
          const jobsInBay = activeJobs.filter((j) => j.bay.trim() === bay);
          const occupied = jobsInBay.length > 0;
          return (
            <div key={bay} className="bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
              <div className={`px-4 py-2.5 border-b border-slate-200 flex items-center justify-between ${occupied ? 'bg-slate-900 text-white' : 'bg-slate-50 text-slate-700'}`}>
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <Wrench className={`w-3.5 h-3.5 ${occupied ? 'text-emerald-400' : 'text-slate-400'}`} />
                  {bay}
                </div>
                <span className={`text-[10px] font-mono uppercase tracking-wider ${occupied ? 'text-emerald-300' : 'text-slate-400'}`}>
                  {occupied ? `${jobsInBay.length} Active` : 'Free'}
                </span>
              </div>

              <div className="p-3 space-y-2.5 flex-1">
                {jobsInBay.length === 0 ? (
                  <div className="py-8 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded">
                    Bay open for next vehicle
                  </div>
                ) : (
                  jobsInBay.map((job) => (
                    <div key={job.id} className="p-2.5 border border-slate-200 rounded bg-slate-50 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-slate-900">{job.plateNo}</div>
                          <div className="text-[11px] text-slate-600 truncate">{job.vehicleModel} · {job.customerName}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenJobCard(job.id)}
                          className="p-1 text-slate-600 bg-white border border-slate-300 rounded hover:bg-slate-100 shrink-0"
                          title="Open Job Card & Health Checklist"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-700 line-clamp-2">{job.complaint}</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <select
                          value={job.status}
                          onChange={(e) => onUpdateJob({ ...job, status: e.target.value as JobStatus })}
                          className="px-2 py-1 text-[10px] font-semibold bg-white border border-slate-300 rounded"
                        >
                          {JOB_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                        <select
                          value={job.bay}
                          onChange={(e) => onUpdateJob({ ...job, bay: e.target.value })}
                          className="px-2 py-1 text-[10px] bg-white border border-slate-300 rounded"
                        >
                          {bayNames.map((b) => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-0.5">
                        <span>Tech: {job.mechanic}</span>
                        <span className="font-semibold text-emerald-800">{formatNpr(job.laborCost + job.partsCost, sym)}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
