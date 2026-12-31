import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, FileSpreadsheet, Plus, Printer, Trash2, X } from 'lucide-react';
import {
  ErpDatabase,
  StaffAdvanceRecord,
  StaffAttendanceRecord,
  StaffAttendanceStatus,
  StaffMember,
} from '../types/erp';
import { ROLE_DEFINITIONS } from '../data/seedData';
import { exportSingleSheetXlsx } from '../utils/excelEngine';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface StaffAttendancePayrollPanelProps {
  db: ErpDatabase;
  canManage: boolean;
  onSaveAttendance: (record: StaffAttendanceRecord) => void;
  onAddAdvance: (advance: StaffAdvanceRecord, postToLedger: boolean) => void;
  onDeleteAdvance: (id: string) => void;
  onPayPayroll: (payload: {
    staff: StaffMember;
    monthKey: string;
    baseSalary: number;
    deductionDays: number;
    commission: number;
    advanceDeducted: number;
    netPay: number;
  }) => void;
}

const ATT_STATUSES: StaffAttendanceStatus[] = ['Present', 'Half Day', 'Absent', 'Leave'];

export function StaffAttendancePayrollPanel({
  db,
  canManage,
  onSaveAttendance,
  onAddAdvance,
  onDeleteAdvance,
  onPayPayroll,
}: StaffAttendancePayrollPanelProps) {
  const sym = db.settings.currencySymbol;
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const monthKey = selectedDate.slice(0, 7);

  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [advStaffId, setAdvStaffId] = useState(db.staff[0]?.id ?? '');
  const [advAmount, setAdvAmount] = useState('');
  const [advReason, setAdvReason] = useState('');
  const [advPostLedger, setAdvPostLedger] = useState(true);

  const [slipTarget, setSlipTarget] = useState<{
    staff: StaffMember;
    presentDays: number;
    halfDays: number;
    absentDays: number;
    leaveDays: number;
    attendancePay: number;
    commission: number;
    advancesDue: number;
    netPay: number;
  } | null>(null);

  const attendanceList = db.attendance ?? [];
  const advancesList = db.staffAdvances ?? [];

  const getDailyStatus = (staffId: string): StaffAttendanceStatus | null => {
    const rec = attendanceList.find((a) => a.date === selectedDate && a.staffId === staffId);
    return rec?.status ?? null;
  };

  const payrollRows = useMemo(() => {
    return db.staff.filter((s) => s.active).map((staff) => {
      const monthAtt = attendanceList.filter((a) => a.staffId === staff.id && a.date.startsWith(monthKey));
      const presentDays = monthAtt.filter((a) => a.status === 'Present').length;
      const halfDays = monthAtt.filter((a) => a.status === 'Half Day').length;
      const absentDays = monthAtt.filter((a) => a.status === 'Absent').length;
      const leaveDays = monthAtt.filter((a) => a.status === 'Leave').length;

      // Deduction model: Absent deducts 1/30th salary, Half Day deducts 0.5/30th
      const dailyRate = staff.salaryNpr / 30;
      const deductionDays = absentDays + halfDays * 0.5;
      const attendancePay = Math.max(0, Math.round(staff.salaryNpr - deductionDays * dailyRate));

      const commPct = staff.commissionRatePct ?? (staff.role === 'mechanic' || staff.role === 'roadside' ? 15 : 0);
      const jobsRev = db.jobs
        .filter((j) => j.mechanic === staff.name && j.date.startsWith(monthKey))
        .reduce((s, j) => s + j.laborCost, 0);
      const sosRev = db.roadside
        .filter((r) => r.assignedTech === staff.name && r.date.startsWith(monthKey))
        .reduce((s, r) => s + r.charge, 0);
      const commission = Math.round(((jobsRev + sosRev) * commPct) / 100);

      const advancesDue = advancesList
        .filter((a) => a.staffId === staff.id && !a.settled)
        .reduce((s, a) => s + a.amount, 0);

      const netPay = Math.max(0, attendancePay + commission - advancesDue);
      return {
        staff,
        presentDays,
        halfDays,
        absentDays,
        leaveDays,
        deductionDays,
        attendancePay,
        commission,
        advancesDue,
        netPay,
      };
    });
  }, [db.staff, attendanceList, advancesList, db.jobs, db.roadside, monthKey]);

  const totalPayrollNet = payrollRows.reduce((s, r) => s + r.netPay, 0);
  const totalOpenAdvances = advancesList.filter((a) => !a.settled).reduce((s, a) => s + a.amount, 0);
  const markedToday = db.staff.filter((s) => s.active && getDailyStatus(s.id) !== null).length;

  const handleAdvanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const staff = db.staff.find((s) => s.id === advStaffId);
    const amt = Number(advAmount);
    if (!staff || !Number.isFinite(amt) || amt <= 0) return;
    onAddAdvance(
      {
        id: genId('ADV'),
        date: todayIso(),
        staffId: staff.id,
        staffName: staff.name,
        amount: amt,
        reason: advReason.trim() || 'Staff salary advance',
        settled: false,
      },
      advPostLedger,
    );
    setAdvAmount('');
    setAdvReason('');
    setShowAdvanceModal(false);
  };

  const handleExportPayroll = () => {
    const headers = ['Staff ID', 'Name', 'Role', 'Month', 'Present', 'Half Day', 'Absent', 'Base Salary', 'Adj. Salary', 'Commission', 'Advances Due', 'Net Payable'];
    const rows = payrollRows.map((r) => [
      r.staff.id,
      r.staff.name,
      ROLE_DEFINITIONS[r.staff.role].label,
      monthKey,
      r.presentDays,
      r.halfDays,
      r.absentDays,
      r.staff.salaryNpr,
      r.attendancePay,
      r.commission,
      r.advancesDue,
      r.netPay,
    ]);
    exportSingleSheetXlsx(`Payroll_${monthKey}`, headers, rows, 'xlsx');
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Attendance Marked ({selectedDate})</div>
          <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">
            {markedToday} / {db.staff.filter((s) => s.active).length}
          </div>
          <div className="text-[11px] font-mono text-slate-400">{formatBsDate(selectedDate, 'named')}</div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Payroll Month Net Liability</div>
          <div className="text-xl font-bold font-mono text-emerald-800 mt-0.5">{formatNpr(totalPayrollNet, sym)}</div>
          <div className="text-[11px] font-mono text-slate-400">{monthKey}</div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Unsettled Staff Advances</div>
          <div className="text-xl font-bold font-mono text-amber-700 mt-0.5">{formatNpr(totalOpenAdvances, sym)}</div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4 flex flex-wrap items-center gap-2">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowAdvanceModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-300 rounded hover:bg-amber-100"
            >
              <Plus className="w-3.5 h-3.5" /> Record Advance
            </button>
          )}
          <button
            type="button"
            onClick={handleExportPayroll}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" /> Export Payroll
          </button>
        </div>
      </div>

      {/* Daily Attendance Sheet */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Daily Staff Attendance Sheet</h3>
            <p className="text-[11px] text-slate-500">Absent deducts 1/30th day salary; Half Day deducts 0.5/30th in monthly payroll.</p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1 font-mono bg-white border border-slate-300 rounded"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Staff Member</th>
                <th className="px-4 py-2.5 font-semibold">Role / Shift</th>
                <th className="px-4 py-2.5 font-semibold">Today&apos;s Status ({selectedDate})</th>
                <th className="px-4 py-2.5 font-semibold text-right">Month Summary ({monthKey})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payrollRows.map((row) => {
                const current = getDailyStatus(row.staff.id);
                return (
                  <tr key={row.staff.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{row.staff.name}</div>
                      <div className="text-[11px] font-mono text-slate-400">{row.staff.id}</div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      <div>{ROLE_DEFINITIONS[row.staff.role].label}</div>
                      <div className="text-[11px] text-slate-400">{row.staff.shift}</div>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="inline-flex border border-slate-200 rounded overflow-hidden">
                        {ATT_STATUSES.map((st) => {
                          const active = current === st;
                          const cls = active
                            ? st === 'Present'
                              ? 'bg-emerald-700 text-white'
                              : st === 'Half Day'
                              ? 'bg-amber-500 text-white'
                              : st === 'Absent'
                              ? 'bg-red-700 text-white'
                              : 'bg-blue-700 text-white'
                            : 'bg-white text-slate-600 hover:bg-slate-50';
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={!canManage}
                              onClick={() =>
                                onSaveAttendance({
                                  id: `ATT-${selectedDate}-${row.staff.id}`,
                                  date: selectedDate,
                                  staffId: row.staff.id,
                                  staffName: row.staff.name,
                                  status: st,
                                })
                              }
                              className={`px-2.5 py-1 text-[11px] font-medium transition-colors ${cls} ${!canManage ? 'opacity-60 cursor-not-allowed' : ''}`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[11px] text-slate-600">
                      <span className="text-emerald-700 font-semibold">P:{row.presentDays}</span> ·{' '}
                      <span className="text-amber-700 font-semibold">H:{row.halfDays}</span> ·{' '}
                      <span className="text-red-700 font-semibold">A:{row.absentDays}</span> ·{' '}
                      <span className="text-blue-700 font-semibold">L:{row.leaveDays}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monthly Payroll Calculator */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-semibold text-slate-900">Monthly Payroll & Salary Slip Generator ({monthKey})</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Staff</th>
                <th className="px-4 py-2.5 font-semibold text-right">Base Salary</th>
                <th className="px-4 py-2.5 font-semibold text-right">Adj. Pay</th>
                <th className="px-4 py-2.5 font-semibold text-right">+ Commission</th>
                <th className="px-4 py-2.5 font-semibold text-right">- Advances</th>
                <th className="px-4 py-2.5 font-semibold text-right">Net Payable</th>
                <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payrollRows.map((r) => (
                <tr key={r.staff.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{r.staff.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{formatNpr(r.staff.salaryNpr, sym)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-slate-700">{formatNpr(r.attendancePay, sym)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-emerald-700">+{formatNpr(r.commission, sym)}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-red-700">
                    {r.advancesDue > 0 ? `-${formatNpr(r.advancesDue, sym)}` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">{formatNpr(r.netPay, sym)}</td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      onClick={() => setSlipTarget(r)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                    >
                      <Printer className="w-3 h-3" /> Slip
                    </button>
                    {canManage && r.netPay > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onPayPayroll({
                            staff: r.staff,
                            monthKey,
                            baseSalary: r.staff.salaryNpr,
                            deductionDays: r.deductionDays,
                            commission: r.commission,
                            advanceDeducted: r.advancesDue,
                            netPay: r.netPay,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                      >
                        <Banknote className="w-3 h-3" /> Pay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Advances Log */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
          Staff Salary Advances History ({advancesList.length})
        </div>
        {advancesList.length === 0 ? (
          <div className="p-4 text-xs text-slate-400">No advances recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="px-4 py-2 font-medium">Date</th>
                  <th className="px-4 py-2 font-medium">Staff</th>
                  <th className="px-4 py-2 font-medium">Reason</th>
                  <th className="px-4 py-2 font-medium text-right">Amount</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                  {canManage && <th className="px-4 py-2 font-medium text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advancesList.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2 font-mono text-slate-600">{a.date}</td>
                    <td className="px-4 py-2 font-medium text-slate-900">{a.staffName}</td>
                    <td className="px-4 py-2 text-slate-600">{a.reason}</td>
                    <td className="px-4 py-2 text-right font-mono font-semibold text-slate-900">{formatNpr(a.amount, sym)}</td>
                    <td className="px-4 py-2">
                      {a.settled ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3 h-3" /> Settled
                        </span>
                      ) : (
                        <span className="text-amber-700 font-semibold">Pending Deduction</span>
                      )}
                    </td>
                    {canManage && (
                      <td className="px-4 py-2 text-right">
                        <button type="button" onClick={() => onDeleteAdvance(a.id)} className="text-slate-400 hover:text-red-700">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Record Advance Modal */}
      {showAdvanceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleAdvanceSubmit} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Record Staff Salary Advance</h3>
              <button type="button" onClick={() => setShowAdvanceModal(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Staff Member</span>
                <select value={advStaffId} onChange={(e) => setAdvStaffId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded">
                  {db.staff.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({ROLE_DEFINITIONS[s.role].label})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Amount ({sym})</span>
                <input required type="number" min="1" value={advAmount} onChange={(e) => setAdvAmount(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" placeholder="5000" />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Reason / Note</span>
                <input value={advReason} onChange={(e) => setAdvReason(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" placeholder="e.g. Personal / Dashain advance" />
              </label>
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={advPostLedger} onChange={(e) => setAdvPostLedger(e.target.checked)} className="rounded border-slate-300" />
                Also post cash expense to Accounting_Ledger now
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdvanceModal(false)} className="px-4 py-1.5 border border-slate-300 rounded bg-white">
                Cancel
              </button>
              <button type="submit" className="px-4 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                Save Advance
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable Salary Slip Modal */}
      {slipTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg bg-white border border-slate-300 rounded-lg shadow-2xl overflow-hidden">
            <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between no-print">
              <span className="text-xs font-semibold">Printable Salary Slip — {slipTarget.staff.name}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold bg-emerald-700 rounded hover:bg-emerald-600"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Slip
                </button>
                <button type="button" onClick={() => setSlipTarget(null)} className="text-slate-300 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 space-y-4 text-xs print-sheet">
              <div className="flex items-start justify-between border-b border-slate-300 pb-3">
                <div>
                  <div className="text-base font-bold text-slate-900">{db.settings.businessName}</div>
                  <div className="text-slate-500">{db.settings.address} · {db.settings.phone}</div>
                  <div className="font-mono text-[11px] text-slate-500">PAN/VAT: {db.settings.panVatNo}</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">Salary Slip</div>
                  <div className="font-mono text-slate-700 mt-0.5">Period: {monthKey}</div>
                  <div className="font-mono text-[11px] text-slate-500">{formatBsDate(todayIso(), 'named')}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded p-3">
                <div><span className="text-slate-500">Employee:</span> <strong>{slipTarget.staff.name}</strong></div>
                <div><span className="text-slate-500">ID:</span> <strong className="font-mono">{slipTarget.staff.id}</strong></div>
                <div><span className="text-slate-500">Role:</span> <strong>{ROLE_DEFINITIONS[slipTarget.staff.role].label}</strong></div>
                <div><span className="text-slate-500">Attendance:</span> <strong className="font-mono">P:{slipTarget.presentDays} H:{slipTarget.halfDays} A:{slipTarget.absentDays} L:{slipTarget.leaveDays}</strong></div>
              </div>
              <table className="w-full border border-slate-200 border-collapse">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="px-3 py-2 text-slate-600">Monthly Base Salary</td>
                    <td className="px-3 py-2 text-right font-mono">{formatNpr(slipTarget.staff.salaryNpr, sym)}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="px-3 py-2 text-slate-600">Attendance-Adjusted Basic Pay</td>
                    <td className="px-3 py-2 text-right font-mono">{formatNpr(slipTarget.attendancePay, sym)}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="px-3 py-2 text-emerald-700">Labor & Roadside Commission</td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-700">+{formatNpr(slipTarget.commission, sym)}</td>
                  </tr>
                  <tr className="border-b border-slate-200">
                    <td className="px-3 py-2 text-red-700">Less: Pending Advances Deducted</td>
                    <td className="px-3 py-2 text-right font-mono text-red-700">-{formatNpr(slipTarget.advancesDue, sym)}</td>
                  </tr>
                  <tr className="bg-slate-50 font-bold text-slate-900">
                    <td className="px-3 py-2.5 text-sm">Net Salary Payable</td>
                    <td className="px-3 py-2.5 text-right font-mono text-sm">{formatNpr(slipTarget.netPay, sym)}</td>
                  </tr>
                </tbody>
              </table>
              <div className="grid grid-cols-2 gap-10 pt-8 text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-1.5">Employee Signature</div>
                <div className="border-t border-slate-400 pt-1.5 text-right">Authorized Signatory / Owner</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
