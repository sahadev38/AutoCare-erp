import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CheckCircle2, Printer, ShieldCheck, X } from 'lucide-react';
import { WorkshopJob, WorkshopSettings } from '../types/erp';
import { formatNpr, nowTimeLabel, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface GatePassModalProps {
  job: WorkshopJob;
  settings: WorkshopSettings;
  issuedBy: string;
  onClose: () => void;
}

export function GatePassModal({ job, settings, issuedBy, onClose }: GatePassModalProps) {
  const [qrUrl, setQrUrl] = useState('');
  const [exitNote, setExitNote] = useState('All tools removed, vehicle road-tested, customer keys handed over.');
  const total = job.laborCost + job.partsCost;
  const passNo = `GP-${job.id.replace(/[^0-9A-Z]/g, '')}`;
  const isCleared = job.paymentStatus === 'Paid';

  useEffect(() => {
    const payload = `GATEPASS|${passNo}|${job.plateNo}|${job.paymentStatus}|${todayIso()}`;
    void QRCode.toDataURL(payload, { width: 110, margin: 1 }).then(setQrUrl).catch(() => {});
  }, [passNo, job.plateNo, job.paymentStatus]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/65 p-4">
      <div className="w-full max-w-lg bg-white border border-slate-300 rounded-lg shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 bg-slate-900 text-white no-print">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Vehicle Gate Pass & Exit Receipt
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-emerald-700 rounded hover:bg-emerald-600"
            >
              <Printer className="w-3.5 h-3.5" /> Print Gate Pass
            </button>
            <button type="button" onClick={onClose} className="p-1 text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4 text-xs print-sheet">
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
            <div>
              <div className="text-lg font-bold text-slate-900">{settings.businessName}</div>
              <div className="text-slate-600">{settings.address}</div>
              <div className="font-mono text-[11px] text-slate-500">Tel: {settings.phone} · PAN: {settings.panVatNo}</div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 border border-slate-900 px-2 py-0.5 inline-block">
                GATE PASS / EXIT
              </div>
              <div className="font-mono text-[11px] font-semibold text-slate-700 mt-1">{passNo}</div>
              <div className="font-mono text-[11px] text-slate-500">
                {todayIso()} · {formatBsDate(todayIso())} · {nowTimeLabel()}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded p-3.5">
            <div className="space-y-1 flex-1">
              <div className="text-[11px] uppercase tracking-wider text-slate-500">Authorized Vehicle</div>
              <div className="text-lg font-bold font-mono text-slate-900">{job.plateNo}</div>
              <div className="text-slate-700 font-medium">{job.vehicleModel} ({job.vehicleType})</div>
              <div className="text-slate-500">Customer: <strong className="text-slate-900">{job.customerName}</strong> · {job.phone}</div>
            </div>
            {qrUrl && (
              <img src={qrUrl} alt="Gate Pass QR" className="w-24 h-24 border border-slate-300 bg-white p-1 shrink-0" />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 border border-slate-200 rounded p-3">
            <div>
              <span className="text-slate-500 block text-[11px]">Job Card Ref</span>
              <strong className="font-mono text-slate-900">{job.id}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Odometer / Mechanic</span>
              <strong className="font-mono text-slate-900">{job.odometerKm.toLocaleString('en-IN')} km · {job.mechanic}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Bill Amount</span>
              <strong className="font-mono text-slate-900">{formatNpr(total, settings.currencySymbol)}</strong>
            </div>
            <div>
              <span className="text-slate-500 block text-[11px]">Exit Clearance</span>
              <strong className={`inline-flex items-center gap-1 font-semibold ${isCleared ? 'text-emerald-700' : 'text-amber-700'}`}>
                {isCleared && <CheckCircle2 className="w-3.5 h-3.5" />}
                {isCleared ? 'CLEARED — PAID' : `HOLD / ${job.paymentStatus.toUpperCase()}`}
              </strong>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-slate-600 block">Release Remarks / Work Completed</label>
            <textarea
              rows={2}
              value={exitNote}
              onChange={(e) => setExitNote(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded bg-white no-print"
            />
            <p className="hidden print:block text-xs text-slate-700 border border-slate-200 p-2 rounded">{exitNote}</p>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-10 text-[11px] text-slate-600 text-center">
            <div className="border-t border-slate-400 pt-1.5">
              <div className="font-semibold text-slate-900">Issued By</div>
              <div>{issuedBy}</div>
            </div>
            <div className="border-t border-slate-400 pt-1.5">
              <div className="font-semibold text-slate-900">Security / Gate</div>
              <div>Exit Verified</div>
            </div>
            <div className="border-t border-slate-400 pt-1.5">
              <div className="font-semibold text-slate-900">Customer / Driver</div>
              <div>Received in Good Order</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
