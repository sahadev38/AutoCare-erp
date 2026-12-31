import React, { useMemo, useState } from 'react';
import { Banknote, FileSpreadsheet, Plus, X } from 'lucide-react';
import { ErpDatabase, StaffAdvanceRecord, StaffAttendanceRecord, StaffMember, UserRole } from '../types/erp';
import { ROLE_DEFINITIONS } from '../data/seedData';
import { exportSingleSheetXlsx } from '../utils/excelEngine';
import { formatNpr, genId } from '../utils/format';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { StaffAttendancePayrollPanel } from './StaffAttendancePayrollPanel';
import { t } from '../utils/i18n';

interface StaffRolesViewProps {
  db: ErpDatabase;
  activeRole: UserRole;
  canManage: boolean;
  onSwitchRole: (role: UserRole) => void;
  onAddStaff: (member: StaffMember) => void;
  onUpdateStaff: (member: StaffMember) => void;
  onDeleteStaff: (id: string) => void;
  onPostCommissionPayout: (mechanicName: string, amount: number, periodLabel: string) => void;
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

export function StaffRolesView({
  db,
  activeRole,
  canManage,
  onSwitchRole,
  onAddStaff,
  onUpdateStaff,
  onDeleteStaff,
  onPostCommissionPayout,
  onSaveAttendance,
  onAddAdvance,
  onDeleteAdvance,
  onPayPayroll,
}: StaffRolesViewProps) {
  const [subTab, setSubTab] = useState<'rbac' | 'attendance' | 'commission'>('rbac');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [name, setName] = useState('');
  const [role, setRole] = useState<StaffMember['role']>('mechanic');
  const [phone, setPhone] = useState('');
  const [shift, setShift] = useState<StaffMember['shift']>('Day (9AM–6PM)');
  const [salaryNpr, setSalaryNpr] = useState('28000');
  const [specialty, setSpecialty] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddStaff({
      id: genId('STF'),
      name: name.trim(),
      role,
      phone: phone.trim(),
      shift,
      salaryNpr: Number(salaryNpr) || 0,
      active: true,
      specialty: specialty.trim(),
    });
    setName('');
    setPhone('');
    setSpecialty('');
    setShowNew(false);
  };

  const columns: SheetColumn<StaffMember>[] = [
    { key: 'id', label: 'ID', width: 85, getValue: (r) => r.id },
    { key: 'name', label: 'Staff Name', width: 165, editable: true, getValue: (r) => r.name, setValue: (r, v) => ({ ...r, name: v }) },
    {
      key: 'role',
      label: 'Role',
      width: 120,
      editable: true,
      type: 'select',
      options: ['owner', 'advisor', 'mechanic', 'cashier', 'washer', 'roadside'],
      getValue: (r) => r.role,
      setValue: (r, v) => ({ ...r, role: v as StaffMember['role'] }),
      renderCell: (r) => <span className="font-medium text-slate-900">{ROLE_DEFINITIONS[r.role].label}</span>,
    },
    { key: 'phone', label: 'Phone', width: 115, editable: true, getValue: (r) => r.phone, setValue: (r, v) => ({ ...r, phone: v }) },
    { key: 'shift', label: 'Shift', width: 145, editable: true, type: 'select', options: ['Morning (7AM–3PM)', 'Day (9AM–6PM)', 'Evening (12PM–8PM)', 'On-Call 24/7'], getValue: (r) => r.shift, setValue: (r, v) => ({ ...r, shift: v as StaffMember['shift'] }) },
    { key: 'salaryNpr', label: 'Monthly Salary', width: 120, align: 'right', type: 'currency', editable: true, sumFooter: true, getValue: (r) => r.salaryNpr, setValue: (r, v) => ({ ...r, salaryNpr: Math.max(0, Number(v) || 0) }) },
    {
      key: 'commissionRatePct',
      label: 'Comm %',
      width: 80,
      align: 'right',
      type: 'number',
      editable: true,
      getValue: (r) => r.commissionRatePct ?? (r.role === 'mechanic' || r.role === 'roadside' ? 15 : 0),
      setValue: (r, v) => ({ ...r, commissionRatePct: Math.min(100, Math.max(0, Number(v) || 0)) }),
    },
    { key: 'specialty', label: 'Specialty', width: 200, editable: true, getValue: (r) => r.specialty, setValue: (r, v) => ({ ...r, specialty: v }) },
    {
      key: 'active',
      label: 'Status',
      width: 80,
      editable: true,
      type: 'select',
      options: ['Yes', 'No'],
      getValue: (r) => (r.active ? 'Yes' : 'No'),
      setValue: (r, v) => ({ ...r, active: v === 'Yes' }),
      renderCell: (r) => <span className={r.active ? 'text-emerald-700 font-medium' : 'text-slate-400'}>{r.active ? 'Active' : 'Inactive'}</span>,
    },
  ];

  const sym = db.settings.currencySymbol;
  const periodLabel = fromDate || toDate ? `${fromDate || 'Start'} to ${toDate || 'Today'}` : 'All Time';

  const mechanicReport = useMemo(() => {
    const inRange = (d: string) => {
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const techStaff = db.staff.filter((s) => s.role === 'mechanic' || s.role === 'roadside' || s.role === 'owner');
    const names = Array.from(
      new Set([
        ...techStaff.map((s) => s.name),
        ...db.jobs.map((j) => j.mechanic).filter(Boolean),
        ...db.roadside.map((r) => r.assignedTech).filter(Boolean),
      ]),
    );

    return names.map((techName) => {
      const staffRec = db.staff.find((s) => s.name === techName);
      const commPct = staffRec?.commissionRatePct ?? (staffRec?.role === 'mechanic' || staffRec?.role === 'roadside' ? 15 : 0);
      const jobs = db.jobs.filter((j) => j.mechanic === techName && inRange(j.date));
      const completedJobs = jobs.filter((j) => j.status === 'Ready' || j.status === 'Completed').length;
      const laborRev = jobs.reduce((s, j) => s + j.laborCost, 0);
      const partsRev = jobs.reduce((s, j) => s + j.partsCost, 0);
      const sosJobs = db.roadside.filter((r) => r.assignedTech === techName && inRange(r.date));
      const sosRev = sosJobs.reduce((s, r) => s + r.charge, 0);
      const commissionEarned = Math.round(((laborRev + sosRev) * commPct) / 100);
      const totalOutput = laborRev + partsRev + sosRev;
      const totalTasks = jobs.length + sosJobs.length;
      return {
        name: techName,
        roleLabel: staffRec ? ROLE_DEFINITIONS[staffRec.role].label : 'Technician',
        commPct,
        jobCount: jobs.length,
        completedJobs,
        sosCount: sosJobs.length,
        laborRev,
        partsRev,
        sosRev,
        totalOutput,
        commissionEarned,
        avgPerJob: totalTasks > 0 ? Math.round(totalOutput / totalTasks) : 0,
      };
    }).sort((a, b) => b.totalOutput - a.totalOutput);
  }, [db.staff, db.jobs, db.roadside, fromDate, toDate]);

  const maxOutput = Math.max(1, ...mechanicReport.map((m) => m.totalOutput));
  const totalCommissionDue = mechanicReport.reduce((s, m) => s + m.commissionEarned, 0);
  const totalLabor = mechanicReport.reduce((s, m) => s + m.laborRev, 0);
  const totalSos = mechanicReport.reduce((s, m) => s + m.sosRev, 0);

  const exportCommissionXlsx = () => {
    const headers = ['Technician', 'Role', 'Jobs', 'Completed', 'SOS Calls', 'Labor (Rs.)', 'Parts (Rs.)', 'SOS Rev (Rs.)', 'Total Output', 'Comm %', 'Commission Earned'];
    const rows = mechanicReport.map((m) => [
      m.name, m.roleLabel, m.jobCount, m.completedJobs, m.sosCount, m.laborRev, m.partsRev, m.sosRev, m.totalOutput, m.commPct, m.commissionEarned,
    ]);
    exportSingleSheetXlsx('Mechanic_Commission_Report', headers, rows, 'xlsx');
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setSubTab('rbac')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded ${subTab === 'rbac' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            RBAC Matrix & Staff Sheet
          </button>
          <button
            type="button"
            onClick={() => setSubTab('attendance')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded ${subTab === 'attendance' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            {t(db.settings.uiLanguage, 'attendancePayrollTab')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('commission')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded ${subTab === 'commission' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Mechanic Labor & Commission Report
          </button>
        </div>

        {subTab === 'commission' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded" />
            <span className="text-slate-400">to</span>
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded" />
            <button
              type="button"
              onClick={exportCommissionXlsx}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Export Report (.xlsx)
            </button>
          </div>
        )}
      </div>

      {subTab === 'attendance' ? (
        <StaffAttendancePayrollPanel
          db={db}
          canManage={canManage}
          onSaveAttendance={onSaveAttendance}
          onAddAdvance={onAddAdvance}
          onDeleteAdvance={onDeleteAdvance}
          onPayPayroll={onPayPayroll}
        />
      ) : subTab === 'commission' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-md p-4">
            <div>
              <div className="text-xs text-slate-500">Total Workshop Labor</div>
              <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">{formatNpr(totalLabor, sym)}</div>
            </div>
            <div className="lg:border-l lg:border-slate-200 lg:pl-4">
              <div className="text-xs text-slate-500">Roadside SOS Revenue</div>
              <div className="text-xl font-bold font-mono text-slate-900 mt-0.5">{formatNpr(totalSos, sym)}</div>
            </div>
            <div className="lg:border-l lg:border-slate-200 lg:pl-4">
              <div className="text-xs text-slate-500">Total Commission Earned</div>
              <div className="text-xl font-bold font-mono text-emerald-800 mt-0.5">{formatNpr(totalCommissionDue, sym)}</div>
            </div>
            <div className="lg:border-l lg:border-slate-200 lg:pl-4">
              <div className="text-xs text-slate-500">Report Period</div>
              <div className="text-sm font-mono font-semibold text-slate-700 mt-1">{periodLabel}</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Technician Productivity & Commission Breakdown</h3>
              <span className="text-[11px] text-slate-500">Edit Comm % inside the Staff Roster sheet (default 15%)</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                    <th className="px-4 py-2.5 font-semibold">Technician</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Jobs (Done)</th>
                    <th className="px-4 py-2.5 font-semibold text-right">SOS</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Labor</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Parts</th>
                    <th className="px-4 py-2.5 font-semibold w-44">Total Output</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Comm %</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Earned</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mechanicReport.map((m) => (
                    <tr key={m.name} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{m.name}</div>
                        <div className="text-[11px] text-slate-500">{m.roleLabel} · Avg {formatNpr(m.avgPerJob, sym)}/task</div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{m.jobCount} ({m.completedJobs})</td>
                      <td className="px-4 py-3 text-right font-mono">{m.sosCount}</td>
                      <td className="px-4 py-3 text-right font-mono">{formatNpr(m.laborRev, sym)}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-500">{formatNpr(m.partsRev, sym)}</td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900 mb-1">{formatNpr(m.totalOutput, sym)}</div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 rounded-full"
                            style={{ width: `${Math.max(4, Math.round((m.totalOutput / maxOutput) * 100))}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono">{m.commPct}%</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-emerald-800">{formatNpr(m.commissionEarned, sym)}</td>
                      <td className="px-4 py-3 text-right">
                        {canManage && m.commissionEarned > 0 ? (
                          <button
                            type="button"
                            onClick={() => onPostCommissionPayout(m.name, m.commissionEarned, periodLabel)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap"
                          >
                            <Banknote className="w-3 h-3" />
                            Post Payout
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* Multi-Role Matrix */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-semibold text-slate-900">Multi-Role Access Matrix (RBAC)</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Preview any staff role instantly to verify which ERP sheets and controls are accessible.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Role</th>
                <th className="px-4 py-2.5 font-semibold">Accessible Sheets</th>
                <th className="px-4 py-2.5 font-semibold">Edit Inventory</th>
                <th className="px-4 py-2.5 font-semibold">Edit Ledger</th>
                <th className="px-4 py-2.5 font-semibold">Delete Rows</th>
                <th className="px-4 py-2.5 font-semibold text-right">Switch View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(Object.keys(ROLE_DEFINITIONS) as UserRole[]).map((roleId) => {
                const def = ROLE_DEFINITIONS[roleId];
                const isActive = activeRole === roleId;
                return (
                  <tr key={roleId} className={isActive ? 'bg-emerald-50/50' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-slate-900">{def.label}</div>
                      <div className="text-[11px] text-slate-500">{def.nepaliLabel}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600">
                      {def.allowedSheets.join(' · ')}
                    </td>
                    <td className="px-4 py-2.5">{def.canEditInventory ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-2.5">{def.canEditLedger ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-2.5">{def.canDeleteRows ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSwitchRole(roleId)}
                        className={`px-3 py-1 text-xs font-medium rounded border transition-colors ${
                          isActive
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {isActive ? 'Active Role' : 'Preview Role'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-slate-900">Staff Roster Sheet</h3>
        {canManage && (
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Staff Member
          </button>
        )}
      </div>

      <ExcelSheetGrid
        sheetName="Staff_Roles"
        rows={db.staff}
        columns={columns}
        currencySymbol={db.settings.currencySymbol}
        onUpdateRow={onUpdateStaff}
        onDeleteRow={onDeleteStaff}
        canEdit={canManage}
        canDelete={canManage}
      />
      </>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleAdd} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Add Staff Member</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Full Name *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Role</span>
                  <select value={role} onChange={(e) => setRole(e.target.value as StaffMember['role'])} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                    <option value="advisor">Service Advisor</option>
                    <option value="mechanic">Mechanic</option>
                    <option value="cashier">Cashier / POS</option>
                    <option value="washer">Wash Operator</option>
                    <option value="roadside">Roadside Team</option>
                    <option value="owner">Owner / Admin</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Shift</span>
                  <select value={shift} onChange={(e) => setShift(e.target.value as StaffMember['shift'])} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                    <option>Morning (7AM–3PM)</option>
                    <option>Day (9AM–6PM)</option>
                    <option>Evening (12PM–8PM)</option>
                    <option>On-Call 24/7</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Phone</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Salary (Rs.)</span>
                  <input type="number" value={salaryNpr} onChange={(e) => setSalaryNpr(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Specialty</span>
                <input value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Engine diagnostics, ceramic detail..." className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                Save Staff
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
