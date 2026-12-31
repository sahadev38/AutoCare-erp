import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, FileSpreadsheet, Landmark, Plus, Trash2, X } from 'lucide-react';
import { ChequeStatus, ChequeType, ErpDatabase, PdcChequeRecord } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface ChequeRegisterPanelProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  onAddCheque: (cheque: PdcChequeRecord) => void;
  onUpdateCheque: (cheque: PdcChequeRecord, postToLedger?: boolean) => void;
  onDeleteCheque: (id: string) => void;
}

const NEPAL_BANKS = [
  'Nabil Bank Ltd.',
  'NIC Asia Bank',
  'Global IME Bank',
  'Sanima Bank',
  'Himalayan Bank',
  'Nepal Investment Mega Bank',
  'Siddhartha Bank',
  'Prabhu Bank',
  'Everest Bank',
  'Rastriya Banijya Bank',
];

function diffDays(isoDate: string): number {
  const today = new Date(`${todayIso()}T00:00:00`);
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 9999;
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function ChequeRegisterPanel({
  db,
  canEdit,
  canDelete,
  onAddCheque,
  onUpdateCheque,
  onDeleteCheque,
}: ChequeRegisterPanelProps) {
  const cheques = db.cheques ?? [];
  const sym = db.settings.currencySymbol;

  const [typeFilter, setTypeFilter] = useState<'All' | ChequeType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Alert' | ChequeStatus>('All');
  const [showNew, setShowNew] = useState(false);

  const [type, setType] = useState<ChequeType>('Received');
  const [chequeNo, setChequeNo] = useState('');
  const [bankName, setBankName] = useState(NEPAL_BANKS[0]);
  const [partyName, setPartyName] = useState('');
  const [phone, setPhone] = useState('');
  const [refNo, setRefNo] = useState('');
  const [issueDate, setIssueDate] = useState(todayIso());
  const [clearanceDate, setClearanceDate] = useState(todayIso());
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => {
    const active = cheques.filter((c) => c.status === 'Pending' || c.status === 'Deposited');
    const dueToday = active.filter((c) => diffDays(c.clearanceDate) === 0);
    const overdue = active.filter((c) => diffDays(c.clearanceDate) < 0);
    const upcoming7 = active.filter((c) => {
      const d = diffDays(c.clearanceDate);
      return d > 0 && d <= 7;
    });
    const bounced = cheques.filter((c) => c.status === 'Bounced');
    return { dueToday, overdue, upcoming7, bounced };
  }, [cheques]);

  const filtered = useMemo(() => {
    return cheques
      .filter((c) => typeFilter === 'All' || c.type === typeFilter)
      .filter((c) => {
        if (statusFilter === 'All') return true;
        if (statusFilter === 'Alert') {
          const isOpen = c.status === 'Pending' || c.status === 'Deposited';
          return c.status === 'Bounced' || (isOpen && diffDays(c.clearanceDate) <= 7);
        }
        return c.status === statusFilter;
      })
      .sort((a, b) => a.clearanceDate.localeCompare(b.clearanceDate));
  }, [cheques, typeFilter, statusFilter]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!chequeNo.trim() || !partyName.trim() || amt <= 0) return;
    onAddCheque({
      id: genId('CHQ'),
      type,
      chequeNo: chequeNo.trim(),
      bankName,
      partyName: partyName.trim(),
      phone: phone.trim(),
      refNo: refNo.trim() || 'PDC',
      issueDate,
      clearanceDate,
      amount: amt,
      status: 'Pending',
      postedToLedger: false,
      notes: notes.trim(),
    });
    setChequeNo('');
    setPartyName('');
    setPhone('');
    setRefNo('');
    setAmount('');
    setNotes('');
    setShowNew(false);
  };

  const exportChequesXlsx = () => {
    const headers = ['ID', 'Type', 'Cheque No', 'Bank', 'Party', 'Phone', 'Ref No', 'Issue Date', 'Clearance (AD)', 'Clearance (BS)', 'Amount', 'Status', 'Posted to Ledger', 'Notes'];
    const rows = filtered.map((c) => [
      c.id,
      c.type,
      c.chequeNo,
      c.bankName,
      c.partyName,
      c.phone,
      c.refNo,
      c.issueDate,
      c.clearanceDate,
      formatBsDate(c.clearanceDate),
      c.amount,
      c.status,
      c.postedToLedger ? 'Yes' : 'No',
      c.notes,
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Cheque_Register');
    XLSX.writeFile(wb, `GadiCare_PDC_Cheque_Register_${todayIso()}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {/* Clearance Alert Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        <div className="bg-red-50 p-4">
          <div className="text-xs font-medium text-red-700">Overdue Uncleared</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-800 mt-1">{metrics.overdue.length}</div>
          <div className="text-[11px] font-mono text-red-700 mt-0.5">
            {formatNpr(metrics.overdue.reduce((s, c) => s + c.amount, 0), sym)}
          </div>
        </div>
        <div className="bg-amber-50 p-4">
          <div className="text-xs font-medium text-amber-800">Clearing Due Today</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-900 mt-1">{metrics.dueToday.length}</div>
          <div className="text-[11px] font-mono text-amber-800 mt-0.5">
            {formatNpr(metrics.dueToday.reduce((s, c) => s + c.amount, 0), sym)}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs font-medium text-slate-600">Upcoming (Next 7 Days)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{metrics.upcoming7.length}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            {formatNpr(metrics.upcoming7.reduce((s, c) => s + c.amount, 0), sym)}
          </div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs font-medium text-slate-600">Bounced Cheques</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">{metrics.bounced.length}</div>
          <div className="text-[11px] font-mono text-slate-500 mt-0.5">
            {formatNpr(metrics.bounced.reduce((s, c) => s + c.amount, 0), sym)}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-slate-200 rounded overflow-hidden text-xs">
            {(['All', 'Received', 'Issued'] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`px-3 py-1.5 font-medium ${typeFilter === tp ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
              >
                {tp === 'All' ? 'All PDCs' : tp === 'Received' ? 'Received (In)' : 'Issued (Out)'}
              </button>
            ))}
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded"
          >
            <option value="All">All Statuses</option>
            <option value="Alert">Alerts Only (Due / Overdue / Bounced)</option>
            <option value="Pending">Pending</option>
            <option value="Deposited">Deposited</option>
            <option value="Cleared">Cleared</option>
            <option value="Bounced">Bounced</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportChequesXlsx}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export .xlsx
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={() => setShowNew(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Log PDC Cheque
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
              <th className="py-2.5 px-3 font-semibold">Type & Cheque No</th>
              <th className="py-2.5 px-3 font-semibold">Bank & Party</th>
              <th className="py-2.5 px-3 font-semibold">Clearance Date (AD / BS)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
              <th className="py-2.5 px-3 font-semibold">Alert</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  <Landmark className="w-5 h-5 mx-auto mb-2 text-slate-300" />
                  No cheques match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((chq) => {
                const days = diffDays(chq.clearanceDate);
                const isOpen = chq.status === 'Pending' || chq.status === 'Deposited';
                const alertText = !isOpen
                  ? chq.postedToLedger
                    ? 'In Ledger'
                    : '—'
                  : days < 0
                  ? `${Math.abs(days)}d overdue`
                  : days === 0
                  ? 'Due today'
                  : `In ${days}d`;
                const alertClass =
                  isOpen && days < 0
                    ? 'text-red-700 font-semibold'
                    : isOpen && days === 0
                    ? 'text-amber-700 font-semibold'
                    : chq.status === 'Bounced'
                    ? 'text-red-700 font-semibold'
                    : 'text-slate-500';
                return (
                  <tr key={chq.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-slate-900">{chq.chequeNo}</div>
                      <div className={`text-[11px] font-medium ${chq.type === 'Received' ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {chq.type} · Ref {chq.refNo}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{chq.partyName}</div>
                      <div className="text-[11px] text-slate-500">{chq.bankName}{chq.phone ? ` · ${chq.phone}` : ''}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <div className="text-slate-900">{chq.clearanceDate}</div>
                      <div className="text-[11px] text-slate-500">{formatBsDate(chq.clearanceDate)}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatNpr(chq.amount, sym)}
                    </td>
                    <td className={`py-2.5 px-3 text-[11px] ${alertClass}`}>{alertText}</td>
                    <td className="py-2.5 px-3">
                      {canEdit ? (
                        <select
                          value={chq.status}
                          onChange={(e) => onUpdateCheque({ ...chq, status: e.target.value as ChequeStatus }, false)}
                          className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Deposited">Deposited</option>
                          <option value="Cleared">Cleared</option>
                          <option value="Bounced">Bounced</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className="font-medium text-slate-700">{chq.status}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {canEdit && chq.status !== 'Cleared' && chq.status !== 'Cancelled' && (
                          <button
                            type="button"
                            onClick={() => onUpdateCheque({ ...chq, status: 'Cleared', postedToLedger: true }, !chq.postedToLedger)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                            title="Mark Cleared & Post to Accounting Ledger"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            Clear
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDeleteCheque(chq.id)}
                            className="p-1 text-slate-400 hover:text-red-700"
                            title="Delete cheque"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Log PDC Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-md w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Log Post-Dated Cheque (PDC)</h3>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Direction</span>
                <select value={type} onChange={(e) => setType(e.target.value as ChequeType)} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  <option value="Received">Received (from Customer)</option>
                  <option value="Issued">Issued (to Supplier)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Cheque Number</span>
                <input required value={chequeNo} onChange={(e) => setChequeNo(e.target.value)} placeholder="e.g. 00481920" className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Bank Name</span>
                <select value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  {NEPAL_BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Party Name</span>
                <input required value={partyName} onChange={(e) => setPartyName(e.target.value)} placeholder="Customer or Supplier" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98..." className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Issue Date</span>
                <input type="date" required value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Clearance / Maturity Date</span>
                <input type="date" required value={clearanceDate} onChange={(e) => setClearanceDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Amount (Rs.)</span>
                <input type="number" min="1" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Ref Bill / PO</span>
                <input value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="e.g. UDH-05 / PO-001" className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional branch or clearing note" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="px-3.5 py-1.5 text-xs border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save PDC</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
