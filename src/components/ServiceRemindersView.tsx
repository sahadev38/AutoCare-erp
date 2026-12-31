import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { BellRing, CalendarCheck2, FileSpreadsheet, History, MessageCircle, Search, Wrench, X } from 'lucide-react';
import { CustomerRecord, ErpDatabase, VehicleType } from '../types/erp';
import { formatNpr, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface ServiceRemindersViewProps {
  db: ErpDatabase;
  onWhatsAppReminder: (customer: CustomerRecord, plateNo: string, vehicleModel: string, nextServiceDate: string, nextServiceKm: number) => void;
  onMarkServicedToday: (customerId: string, plateNo: string) => void;
  onCreateJobFromReminder: (customer: CustomerRecord, plateNo: string, vehicleModel: string, vehicleType: VehicleType) => void;
}

interface ReminderRow {
  rowKey: string;
  customer: CustomerRecord;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  lastServiceDate: string;
  nextServiceDate: string;
  nextServiceKm: number;
  daysUntilDue: number;
  bucket: 'Overdue' | 'Due Soon' | 'Upcoming' | 'Scheduled' | 'No Date';
  visitCount: number;
  lifetimeSpend: number;
}

function diffDaysFromToday(isoDate: string): number {
  if (!isoDate) return 9999;
  const today = new Date(`${todayIso()}T00:00:00`);
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 9999;
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function ServiceRemindersView({
  db,
  onWhatsAppReminder,
  onMarkServicedToday,
  onCreateJobFromReminder,
}: ServiceRemindersViewProps) {
  const [filter, setFilter] = useState<'all' | 'overdue' | '7d' | '30d'>('overdue');
  const [search, setSearch] = useState('');
  const [historyRow, setHistoryRow] = useState<ReminderRow | null>(null);

  const sym = db.settings.currencySymbol;

  const allRows = useMemo<ReminderRow[]>(() => {
    const rows: ReminderRow[] = [];
    for (const c of db.customers) {
      const vehicles = c.vehicles && c.vehicles.length > 0
        ? c.vehicles
        : [{
            id: `${c.id}-primary`,
            plateNo: c.plateNo,
            vehicleModel: c.vehicleModel,
            vehicleType: c.vehicleType,
            lastServiceDate: c.lastServiceDate,
            nextServiceDate: c.nextServiceDate,
            nextServiceKm: c.nextServiceKm,
          }];
      for (const v of vehicles) {
        const plateNorm = v.plateNo.trim().toUpperCase();
        const jobsForPlate = db.jobs.filter((j) => j.plateNo.trim().toUpperCase() === plateNorm);
        const invsForPlate = db.invoices.filter((i) => i.plateNo.trim().toUpperCase() === plateNorm);
        const washForPlate = db.wash.filter((w) => w.plateNo.trim().toUpperCase() === plateNorm);
        const days = diffDaysFromToday(v.nextServiceDate);
        const bucket: ReminderRow['bucket'] =
          !v.nextServiceDate
            ? 'No Date'
            : days < 0
            ? 'Overdue'
            : days <= 7
            ? 'Due Soon'
            : days <= 30
            ? 'Upcoming'
            : 'Scheduled';
        rows.push({
          rowKey: `${c.id}::${v.plateNo}`,
          customer: c,
          plateNo: v.plateNo,
          vehicleModel: v.vehicleModel,
          vehicleType: v.vehicleType,
          lastServiceDate: v.lastServiceDate,
          nextServiceDate: v.nextServiceDate,
          nextServiceKm: v.nextServiceKm,
          daysUntilDue: days,
          bucket,
          visitCount: jobsForPlate.length + washForPlate.length,
          lifetimeSpend: invsForPlate.reduce((s, i) => s + i.grandTotal, 0),
        });
      }
    }
    return rows.sort((a, b) => a.daysUntilDue - b.daysUntilDue);
  }, [db.customers, db.jobs, db.invoices, db.wash]);

  const counts = useMemo(() => {
    const overdue = allRows.filter((r) => r.daysUntilDue < 0).length;
    const due7 = allRows.filter((r) => r.daysUntilDue >= 0 && r.daysUntilDue <= 7).length;
    const due30 = allRows.filter((r) => r.daysUntilDue >= 0 && r.daysUntilDue <= 30).length;
    return { overdue, due7, due30, total: allRows.length };
  }, [allRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (filter === 'overdue' && r.daysUntilDue >= 0) return false;
      if (filter === '7d' && (r.daysUntilDue < 0 || r.daysUntilDue > 7)) return false;
      if (filter === '30d' && (r.daysUntilDue < 0 || r.daysUntilDue > 30)) return false;
      if (!q) return true;
      return (
        r.customer.name.toLowerCase().includes(q) ||
        r.customer.phone.toLowerCase().includes(q) ||
        r.plateNo.toLowerCase().includes(q) ||
        r.vehicleModel.toLowerCase().includes(q)
      );
    });
  }, [allRows, filter, search]);

  const exportRemindersXlsx = () => {
    const headers = ['Customer', 'Phone', 'Plate No', 'Vehicle Model', 'Type', 'Last Service (AD)', 'Next Due (AD)', 'Next Due (BS)', 'Next KM', 'Days Until Due', 'Status', 'Visits', 'Spend'];
    const body = filtered.map((r) => [
      r.customer.name,
      r.customer.phone,
      r.plateNo,
      r.vehicleModel,
      r.vehicleType,
      r.lastServiceDate || '',
      r.nextServiceDate || '',
      r.nextServiceDate ? formatBsDate(r.nextServiceDate) : '',
      r.nextServiceKm,
      r.daysUntilDue === 9999 ? '' : r.daysUntilDue,
      r.bucket,
      r.visitCount,
      r.lifetimeSpend,
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...body]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Service_Reminders');
    XLSX.writeFile(wb, `GadiCare_Service_Reminders_${todayIso()}.xlsx`);
  };

  const selectedPlateHistory = useMemo(() => {
    if (!historyRow) return null;
    const norm = historyRow.plateNo.trim().toUpperCase();
    return {
      jobs: db.jobs.filter((j) => j.plateNo.trim().toUpperCase() === norm),
      invoices: db.invoices.filter((i) => i.plateNo.trim().toUpperCase() === norm),
      wash: db.wash.filter((w) => w.plateNo.trim().toUpperCase() === norm),
    };
  }, [historyRow, db.jobs, db.invoices, db.wash]);

  return (
    <div className="space-y-4">
      {/* Header KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        <button
          type="button"
          onClick={() => setFilter('overdue')}
          className={`p-4 text-left transition-colors ${filter === 'overdue' ? 'bg-red-50' : 'bg-white hover:bg-slate-50'}`}
        >
          <div className="text-xs text-red-700 font-medium">Overdue Service</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-800 mt-1">{counts.overdue}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Past due date</div>
        </button>
        <button
          type="button"
          onClick={() => setFilter('7d')}
          className={`p-4 text-left transition-colors ${filter === '7d' ? 'bg-amber-50' : 'bg-white hover:bg-slate-50'}`}
        >
          <div className="text-xs text-amber-800 font-medium">Due in 7 Days</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-800 mt-1">{counts.due7}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Call / WhatsApp now</div>
        </button>
        <button
          type="button"
          onClick={() => setFilter('30d')}
          className={`p-4 text-left transition-colors ${filter === '30d' ? 'bg-emerald-50' : 'bg-white hover:bg-slate-50'}`}
        >
          <div className="text-xs text-emerald-800 font-medium">Due in 30 Days</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">{counts.due30}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Upcoming queue</div>
        </button>
        <button
          type="button"
          onClick={() => setFilter('all')}
          className={`p-4 text-left transition-colors ${filter === 'all' ? 'bg-slate-100' : 'bg-white hover:bg-slate-50'}`}
        >
          <div className="text-xs text-slate-600 font-medium">Tracked Vehicles</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{counts.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Across {db.customers.length} accounts</div>
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search plate, customer, phone..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded w-60 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />
          </div>
          <div className="inline-flex border border-slate-200 rounded overflow-hidden text-xs">
            {[
              { id: 'overdue', label: `Overdue (${counts.overdue})` },
              { id: '7d', label: `≤ 7 Days (${counts.due7})` },
              { id: '30d', label: `≤ 30 Days (${counts.due30})` },
              { id: 'all', label: `All (${counts.total})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id as typeof filter)}
                className={`px-3 py-1.5 font-medium transition-colors ${
                  filter === tab.id ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          onClick={exportRemindersXlsx}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Export Queue (.xlsx)
        </button>
      </div>

      {/* Queue Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
              <th className="py-2.5 px-3 font-semibold">Plate & Vehicle</th>
              <th className="py-2.5 px-3 font-semibold">Customer & Phone</th>
              <th className="py-2.5 px-3 font-semibold">Last Service</th>
              <th className="py-2.5 px-3 font-semibold">Next Due (AD / BS)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Due KM</th>
              <th className="py-2.5 px-3 font-semibold">Urgency</th>
              <th className="py-2.5 px-3 font-semibold text-right">History</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  <BellRing className="w-5 h-5 mx-auto mb-2 text-slate-300" />
                  No vehicles match this reminder window.
                </td>
              </tr>
            ) : (
              filtered.map((row) => {
                const statusClass =
                  row.bucket === 'Overdue'
                    ? 'text-red-700 font-semibold'
                    : row.bucket === 'Due Soon'
                    ? 'text-amber-700 font-semibold'
                    : row.bucket === 'Upcoming'
                    ? 'text-emerald-700 font-semibold'
                    : 'text-slate-600';
                return (
                  <tr key={row.rowKey} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-mono font-semibold text-slate-900">{row.plateNo}</div>
                      <div className="text-[11px] text-slate-500">{row.vehicleModel} · {row.vehicleType}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{row.customer.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{row.customer.phone}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {row.lastServiceDate ? formatBsDate(row.lastServiceDate) : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      <div className="text-slate-900">{row.nextServiceDate || 'Not set'}</div>
                      {row.nextServiceDate && (
                        <div className="text-[11px] text-slate-500">{formatBsDate(row.nextServiceDate)}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.nextServiceKm > 0 ? `${row.nextServiceKm.toLocaleString()} km` : '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={statusClass}>
                        {row.daysUntilDue === 9999
                          ? 'No date'
                          : row.daysUntilDue < 0
                          ? `${Math.abs(row.daysUntilDue)}d overdue`
                          : row.daysUntilDue === 0
                          ? 'Due today'
                          : `In ${row.daysUntilDue}d`}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <button
                        type="button"
                        onClick={() => setHistoryRow(row)}
                        className="inline-flex items-center gap-1 text-slate-700 hover:text-emerald-700 font-medium"
                      >
                        <History className="w-3.5 h-3.5" />
                        {row.visitCount} ({formatNpr(row.lifetimeSpend, sym)})
                      </button>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            onWhatsAppReminder(row.customer, row.plateNo, row.vehicleModel, row.nextServiceDate, row.nextServiceKm)
                          }
                          title="Send WhatsApp Reminder"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                        >
                          <MessageCircle className="w-3 h-3" />
                          WhatsApp
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onCreateJobFromReminder(row.customer, row.plateNo, row.vehicleModel, row.vehicleType)
                          }
                          title="Open Workshop Job Card"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                        >
                          <Wrench className="w-3 h-3" />
                          Job
                        </button>
                        <button
                          type="button"
                          onClick={() => onMarkServicedToday(row.customer.id, row.plateNo)}
                          title="Mark Serviced Today (+90 days)"
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
                        >
                          <CalendarCheck2 className="w-3 h-3" />
                          Done
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Vehicle Service History Modal */}
      {historyRow && selectedPlateHistory && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-md w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Service History — <span className="font-mono">{historyRow.plateNo}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  {historyRow.customer.name} · {historyRow.vehicleModel} ({historyRow.customer.phone})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryRow(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div>
                <h4 className="font-semibold text-slate-800 mb-2">Workshop Jobs ({selectedPlateHistory.jobs.length})</h4>
                {selectedPlateHistory.jobs.length === 0 ? (
                  <p className="text-slate-400">No recorded job cards for this plate yet.</p>
                ) : (
                  <div className="border border-slate-200 rounded divide-y divide-slate-200">
                    {selectedPlateHistory.jobs.map((j) => (
                      <div key={j.id} className="p-2.5 flex items-start justify-between gap-3">
                        <div>
                          <div className="font-medium text-slate-900">
                            <span className="font-mono">{j.id}</span> · {j.complaint}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {j.date} ({formatBsDate(j.date)}) · {j.odometerKm.toLocaleString()} km · Tech: {j.mechanic}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="font-semibold text-slate-900">{formatNpr(j.laborCost + j.partsCost, sym)}</div>
                          <div className="text-[11px] text-slate-500">{j.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold text-slate-800 mb-2">POS Invoices ({selectedPlateHistory.invoices.length})</h4>
                {selectedPlateHistory.invoices.length === 0 ? (
                  <p className="text-slate-400">No POS bills linked to this plate yet.</p>
                ) : (
                  <div className="border border-slate-200 rounded divide-y divide-slate-200">
                    {selectedPlateHistory.invoices.map((inv) => (
                      <div key={inv.id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-mono font-semibold text-slate-900">{inv.invoiceNo}</div>
                          <div className="text-[11px] text-slate-500">{inv.date} · {inv.paymentMode}</div>
                        </div>
                        <div className="font-mono font-semibold text-emerald-700">
                          {formatNpr(inv.grandTotal, sym)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold text-slate-800 mb-2">Wash Center Visits ({selectedPlateHistory.wash.length})</h4>
                {selectedPlateHistory.wash.length === 0 ? (
                  <p className="text-slate-400">No wash visits recorded for this plate.</p>
                ) : (
                  <div className="border border-slate-200 rounded divide-y divide-slate-200">
                    {selectedPlateHistory.wash.map((w) => (
                      <div key={w.id} className="p-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-medium text-slate-900">{w.packageName}</div>
                          <div className="text-[11px] text-slate-500">{w.date} · {w.bay}</div>
                        </div>
                        <div className="font-mono text-slate-800">{formatNpr(w.price, sym)}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
