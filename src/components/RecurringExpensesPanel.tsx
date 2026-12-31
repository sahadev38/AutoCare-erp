import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { ErpDatabase, PaymentMode, RecurringExpense } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';

interface RecurringExpensesPanelProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  onAddRecurring: (expense: RecurringExpense) => void;
  onPayRecurring: (expense: RecurringExpense, monthKey: string) => void;
  onDeleteRecurring: (id: string) => void;
}

const CATEGORIES = ['Rent & Lease', 'Workshop Utilities', 'Staff Salary', 'Internet & Software', 'Insurance & Taxes', 'Maintenance', 'Other Expense'];

export function RecurringExpensesPanel({
  db,
  canEdit,
  canDelete,
  onAddRecurring,
  onPayRecurring,
  onDeleteRecurring,
}: RecurringExpensesPanelProps) {
  const sym = db.settings.currencySymbol;
  const items = db.recurringExpenses ?? [];
  const currentMonth = todayIso().slice(0, 7);
  const currentDay = Number(todayIso().slice(8, 10)) || 1;

  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [vendor, setVendor] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDay, setDueDay] = useState('5');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Bank Transfer');
  const [notes, setNotes] = useState('');

  const summary = useMemo(() => {
    const monthlyTotal = items.filter((i) => i.active).reduce((s, i) => s + i.amount, 0);
    const paidThisMonth = items.filter((i) => i.active && i.lastPaidMonth === currentMonth);
    const unpaidThisMonth = items.filter((i) => i.active && i.lastPaidMonth !== currentMonth);
    const overdue = unpaidThisMonth.filter((i) => currentDay > i.dueDay);
    return {
      monthlyTotal,
      paidSum: paidThisMonth.reduce((s, i) => s + i.amount, 0),
      unpaidSum: unpaidThisMonth.reduce((s, i) => s + i.amount, 0),
      overdueCount: overdue.length,
    };
  }, [items, currentMonth, currentDay]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!title.trim() || amt <= 0) return;
    onAddRecurring({
      id: genId('REC'),
      title: title.trim(),
      category,
      vendor: vendor.trim() || 'Monthly Vendor',
      amount: amt,
      dueDay: Math.min(31, Math.max(1, Number(dueDay) || 1)),
      paymentMode,
      lastPaidMonth: '',
      active: true,
      notes: notes.trim(),
    });
    setTitle('');
    setVendor('');
    setAmount('');
    setNotes('');
    setShowNew(false);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        <div className="bg-white p-4">
          <div className="text-xs text-slate-500">Monthly Fixed Budget</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">{formatNpr(summary.monthlyTotal, sym)}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{items.length} recurring items</div>
        </div>
        <div className="bg-emerald-50 p-4">
          <div className="text-xs text-emerald-800">Paid ({currentMonth})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-900 mt-1">{formatNpr(summary.paidSum, sym)}</div>
        </div>
        <div className="bg-amber-50 p-4">
          <div className="text-xs text-amber-800">Pending ({currentMonth})</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-900 mt-1">{formatNpr(summary.unpaidSum, sym)}</div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs text-red-700">Overdue Bills</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-1">{summary.overdueCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Day {currentDay} of month</div>
        </div>
      </div>

      <div className="flex items-center justify-between bg-white border border-slate-200 rounded-md p-3">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <CalendarClock className="w-4 h-4 text-emerald-700" />
          <span>1-click <strong>Pay &amp; Post</strong> records the expense directly into <span className="font-mono">Accounting_Ledger</span>.</span>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Recurring Bill
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
              <th className="py-2.5 px-3 font-semibold">Expense & Vendor</th>
              <th className="py-2.5 px-3 font-semibold">Category</th>
              <th className="py-2.5 px-3 font-semibold">Due Day</th>
              <th className="py-2.5 px-3 font-semibold">Mode</th>
              <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
              <th className="py-2.5 px-3 font-semibold">Status ({currentMonth})</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((item) => {
              const isPaid = item.lastPaidMonth === currentMonth;
              const isOverdue = !isPaid && currentDay > item.dueDay;
              return (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{item.title}</div>
                    <div className="text-[11px] text-slate-500">{item.vendor}{item.notes ? ` · ${item.notes}` : ''}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{item.category}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">Every {item.dueDay}{item.dueDay === 1 ? 'st' : item.dueDay === 2 ? 'nd' : item.dueDay === 3 ? 'rd' : 'th'}</td>
                  <td className="py-2.5 px-3 text-slate-600">{item.paymentMode}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {formatNpr(item.amount, sym)}
                  </td>
                  <td className="py-2.5 px-3">
                    {isPaid ? (
                      <span className="font-semibold text-emerald-700">Paid ({item.lastPaidMonth})</span>
                    ) : isOverdue ? (
                      <span className="font-semibold text-red-700">Overdue ({currentDay - item.dueDay}d)</span>
                    ) : (
                      <span className="font-semibold text-amber-700">Due in {item.dueDay - currentDay}d</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {canEdit && !isPaid && (
                        <button
                          type="button"
                          onClick={() => onPayRecurring(item, currentMonth)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Pay &amp; Post
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteRecurring(item.id)}
                          className="p-1 text-slate-400 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-md w-full max-w-md overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">New Recurring Monthly Expense</h3>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Expense Title *</span>
                <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Workshop Rent" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Vendor / Landlord</span>
                <input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="e.g. NEA / WorldLink" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Payment Mode</span>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  {(['Cash', 'Fonepay QR', 'eSewa / Khalti', 'Bank Transfer'] as PaymentMode[]).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Amount (Rs.) *</span>
                <input type="number" min="1" required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Due Day (1–31)</span>
                <input type="number" min="1" max="31" required value={dueDay} onChange={(e) => setDueDay(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="px-3.5 py-1.5 text-xs border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Template</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
