import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Banknote, Landmark, Smartphone, Wallet, X } from 'lucide-react';
import { ErpDatabase, PaymentMode } from '../types/erp';
import { formatNpr } from '../utils/format';

interface AccountBalancesPanelProps {
  db: ErpDatabase;
  canEdit: boolean;
  onTransferFunds: (fromMode: PaymentMode, toMode: PaymentMode, amount: number, note: string) => void;
}

const ACCOUNTS: Array<{ mode: PaymentMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { mode: 'Cash', label: 'Cash Drawer', icon: Banknote },
  { mode: 'Fonepay QR', label: 'Fonepay QR', icon: Smartphone },
  { mode: 'eSewa / Khalti', label: 'eSewa / Khalti Wallet', icon: Wallet },
  { mode: 'Bank Transfer', label: 'Bank Account', icon: Landmark },
];

export function AccountBalancesPanel({ db, canEdit, onTransferFunds }: AccountBalancesPanelProps) {
  const sym = db.settings.currencySymbol;
  const [selectedMode, setSelectedMode] = useState<PaymentMode>('Cash');
  const [showTransfer, setShowTransfer] = useState(false);
  const [fromMode, setFromMode] = useState<PaymentMode>('Cash');
  const [toMode, setToMode] = useState<PaymentMode>('Bank Transfer');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('Cash deposit to bank');

  const summaryByMode = useMemo(() => {
    return ACCOUNTS.map((acc) => {
      const rows = db.ledger.filter((l) => l.paymentMode === acc.mode);
      const inflow = rows.reduce((s, r) => s + r.credit, 0);
      const outflow = rows.reduce((s, r) => s + r.debit, 0);
      return { ...acc, inflow, outflow, balance: inflow - outflow, txCount: rows.length };
    });
  }, [db.ledger]);

  const selectedRows = useMemo(
    () => db.ledger.filter((l) => l.paymentMode === selectedMode).slice().reverse(),
    [db.ledger, selectedMode],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (amt <= 0 || fromMode === toMode) return;
    onTransferFunds(fromMode, toMode, amt, note.trim() || `${fromMode} → ${toMode} transfer`);
    setAmount('');
    setShowTransfer(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryByMode.map((acc) => {
          const Icon = acc.icon;
          const active = selectedMode === acc.mode;
          return (
            <button
              key={acc.mode}
              type="button"
              onClick={() => setSelectedMode(acc.mode)}
              className={`p-4 rounded-md border text-left transition-colors ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-medium ${active ? 'text-slate-300' : 'text-slate-500'}`}>{acc.label}</span>
                <Icon className={`w-4 h-4 ${active ? 'text-emerald-400' : 'text-emerald-700'}`} />
              </div>
              <div className={`text-2xl font-bold font-mono tabular-nums mt-1.5 ${acc.balance < 0 && !active ? 'text-red-700' : ''}`}>
                {formatNpr(acc.balance, sym)}
              </div>
              <div className={`text-[11px] font-mono mt-1.5 flex items-center justify-between ${active ? 'text-slate-400' : 'text-slate-500'}`}>
                <span>In: {formatNpr(acc.inflow, sym)}</span>
                <span>Out: {formatNpr(acc.outflow, sym)}</span>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md p-3">
        <div className="text-xs font-semibold text-slate-900">
          Account Statement: <span className="text-emerald-800">{selectedMode}</span> ({selectedRows.length} entries)
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowTransfer(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Transfer Between Accounts
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
              <th className="py-2.5 px-3 font-semibold">Date &amp; Ref</th>
              <th className="py-2.5 px-3 font-semibold">Category &amp; Particulars</th>
              <th className="py-2.5 px-3 font-semibold">Party</th>
              <th className="py-2.5 px-3 font-semibold text-right">Debit (Out)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Credit (In)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {selectedRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-400">No transactions recorded under {selectedMode} yet.</td>
              </tr>
            ) : (
              selectedRows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    {r.date} · {r.refNo}
                  </td>
                  <td className="py-2 px-3">
                    <div className="font-medium text-slate-900">{r.description}</div>
                    <div className="text-[11px] text-slate-500">{r.category}</div>
                  </td>
                  <td className="py-2 px-3 text-slate-700">{r.party || '—'}</td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-red-700">
                    {r.debit > 0 ? formatNpr(r.debit, sym) : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {r.credit > 0 ? formatNpr(r.credit, sym) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showTransfer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-md w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Inter-Account Transfer (Contra)</h3>
              <button type="button" onClick={() => setShowTransfer(false)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">From Account</span>
                <select value={fromMode} onChange={(e) => setFromMode(e.target.value as PaymentMode)} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  {ACCOUNTS.map((a) => <option key={a.mode} value={a.mode}>{a.label}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">To Account</span>
                <select value={toMode} onChange={(e) => setToMode(e.target.value as PaymentMode)} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  {ACCOUNTS.map((a) => <option key={a.mode} value={a.mode}>{a.label}</option>)}
                </select>
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Amount (Rs.) *</span>
                <input type="number" min="1" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Note</span>
                <input value={note} onChange={(e) => setNote(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowTransfer(false)} className="px-3.5 py-1.5 text-xs border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" disabled={fromMode === toMode} className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-50">Post Transfer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
