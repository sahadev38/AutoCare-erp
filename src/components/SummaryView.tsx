import React from 'react';
import { AlertTriangle, ArrowRight, BellRing, FileSpreadsheet, Landmark, Plus, Receipt, RotateCcw, Truck, Wrench } from 'lucide-react';
import { ErpDatabase, SheetId } from '../types/erp';
import { formatNpr, todayIso } from '../utils/format';
import { t } from '../utils/i18n';

interface SummaryViewProps {
  db: ErpDatabase;
  allowedSheets: SheetId[];
  onNavigate: (sheet: SheetId) => void;
  onExportWorkbook: () => void;
}

export function SummaryView({
  db,
  allowedSheets,
  onNavigate,
  onExportWorkbook,
}: SummaryViewProps) {
  const posSales = db.invoices.reduce((s, i) => s + i.grandTotal, 0);
  const openJobs = db.jobs.filter((j) => j.status !== 'Completed').length;
  const openRoadside = db.roadside.filter((r) => r.status !== 'Resolved' && r.status !== 'Cancelled').length;
  const washQueue = db.wash.filter((w) => w.status !== 'Paid').length;
  const lowStockParts = db.parts.filter((p) => p.stockQty <= p.reorderLevel);
  const totalCredits = db.ledger.reduce((s, l) => s + l.credit, 0);
  const totalDebits = db.ledger.reduce((s, l) => s + l.debit, 0);
  const netBalance = totalCredits - totalDebits;
  const partsValuation = db.parts.reduce((s, p) => s + p.stockQty * p.unitCost, 0);
  const today = todayIso();

  // Today's Action Center live alert metrics
  const overdueServices = db.customers.reduce((count, c) => {
    const vehicles = c.vehicles && c.vehicles.length > 0 ? c.vehicles : [{ nextServiceDate: c.nextServiceDate }];
    return count + vehicles.filter((v) => v.nextServiceDate && v.nextServiceDate <= today).length;
  }, 0);
  const dueOrOverdueCheques = (db.cheques ?? []).filter(
    (chq) => (chq.status === 'Pending' || chq.status === 'Deposited') && chq.clearanceDate <= today,
  );
  const overdueUdharo = db.udharo.filter(
    (u) => u.status !== 'Settled' && u.totalAmount > u.paidAmount && u.dueDate && u.dueDate < today,
  );
  const pendingReturns = (db.returns ?? []).filter(
    (r) => r.status === 'Pending' || r.status === 'Sent to Supplier',
  );
  const expiringPackages = (db.packages ?? []).filter(
    (p) => p.status === 'Active' && (p.totalCredits - p.usedCredits <= 1 || (p.expiryDate && p.expiryDate <= today)),
  );

  const canGo = (id: SheetId) => allowedSheets.includes(id);

  const actionItems: Array<{
    key: string;
    label: string;
    detail: string;
    count: number;
    tone: 'red' | 'amber' | 'emerald';
    target: SheetId;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      key: 'cheques',
      label: 'PDC Cheques Due / Overdue',
      detail: formatNpr(dueOrOverdueCheques.reduce((s, c) => s + c.amount, 0), db.settings.currencySymbol),
      count: dueOrOverdueCheques.length,
      tone: dueOrOverdueCheques.length > 0 ? 'red' : 'emerald',
      target: 'ledger',
      icon: Landmark,
    },
    {
      key: 'udharo',
      label: 'Overdue Udharo Accounts',
      detail: formatNpr(overdueUdharo.reduce((s, u) => s + Math.max(0, u.totalAmount - u.paidAmount), 0), db.settings.currencySymbol),
      count: overdueUdharo.length,
      tone: overdueUdharo.length > 0 ? 'red' : 'emerald',
      target: 'ledger',
      icon: AlertTriangle,
    },
    {
      key: 'services',
      label: 'Vehicle Service Due Today / Past',
      detail: overdueServices > 0 ? 'Send WhatsApp reminder' : 'All up to date',
      count: overdueServices,
      tone: overdueServices > 0 ? 'amber' : 'emerald',
      target: 'reminders',
      icon: BellRing,
    },
    {
      key: 'parts',
      label: 'Low-Stock Spare Parts',
      detail: lowStockParts.length > 0 ? 'Auto-draft PO ready' : 'Stock healthy',
      count: lowStockParts.length,
      tone: lowStockParts.length > 0 ? 'amber' : 'emerald',
      target: 'purchases',
      icon: Plus,
    },
    {
      key: 'returns',
      label: 'Pending Returns & Warranty RMA',
      detail: pendingReturns.length > 0 ? 'Follow up supplier' : 'No open claims',
      count: pendingReturns.length,
      tone: pendingReturns.length > 0 ? 'amber' : 'emerald',
      target: 'returns',
      icon: RotateCcw,
    },
    {
      key: 'packages',
      label: 'Low-Credit / Expiring AMCs',
      detail: expiringPackages.length > 0 ? 'Offer renewal' : 'All plans healthy',
      count: expiringPackages.length,
      tone: expiringPackages.length > 0 ? 'amber' : 'emerald',
      target: 'packages',
      icon: Wrench,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        <div className="bg-white p-5">
          <div className="text-xs text-slate-500">POS Billed Revenue</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatNpr(posSales, db.settings.currencySymbol)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            =SUM(POS_Invoices!K2:K{Math.max(2, db.invoices.length + 1)})
          </div>
        </div>
        <div className="bg-white p-5">
          <div className="text-xs text-slate-500">Net Cashbook Balance</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
            {formatNpr(netBalance, db.settings.currencySymbol)}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            =SUM(Ledger!Credit)-SUM(Ledger!Debit)
          </div>
        </div>
        <div className="bg-white p-5">
          <div className="text-xs text-slate-500">Parts Stock Valuation</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatNpr(partsValuation, db.settings.currencySymbol)}
          </div>
          <div className="text-[11px] font-mono text-amber-700 mt-1">
            {lowStockParts.length} SKUs at or below reorder
          </div>
        </div>
        <div className="bg-white p-5">
          <div className="text-xs text-slate-500">Active Operations</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {openJobs + openRoadside + washQueue}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {openJobs} Jobs · {openRoadside} SOS · {washQueue} Wash
          </div>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        {canGo('pos') && (
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
          >
            <Receipt className="w-3.5 h-3.5" />
            New POS Bill
          </button>
        )}
        {canGo('jobs') && (
          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
          >
            <Wrench className="w-3.5 h-3.5" />
            Job Cards
          </button>
        )}
        {canGo('roadside') && (
          <button
            type="button"
            onClick={() => onNavigate('roadside')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50 whitespace-nowrap"
          >
            <Truck className="w-3.5 h-3.5" />
            Roadside SOS ({openRoadside})
          </button>
        )}
        {canGo('bookings') && (
          <button
            type="button"
            onClick={() => onNavigate('bookings')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Online Bookings ({db.bookings.length})
          </button>
        )}
        <button
          type="button"
          onClick={onExportWorkbook}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap sm:ml-auto"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Export 12-Sheet .xlsx Workbook
        </button>
      </div>

      {/* Today's Action Center */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-semibold text-slate-900">{t(db.settings.uiLanguage, 'actionCenter')}</h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {actionItems.reduce((s, a) => s + a.count, 0)} item(s) requiring attention
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-200">
          {actionItems.map((item) => {
            const Icon = item.icon;
            const enabled = canGo(item.target);
            const countClass =
              item.tone === 'red'
                ? 'text-red-700'
                : item.tone === 'amber'
                ? 'text-amber-700'
                : 'text-emerald-700';
            return (
              <button
                key={item.key}
                type="button"
                disabled={!enabled}
                onClick={() => enabled && onNavigate(item.target)}
                className="bg-white p-3.5 text-left flex items-center justify-between gap-3 hover:bg-slate-50 disabled:opacity-60 disabled:cursor-default transition-colors"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${countClass}`} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{item.label}</div>
                    <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">{item.detail}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-lg font-bold font-mono tabular-nums ${countClass}`}>{item.count}</span>
                  {enabled && <ArrowRight className="w-3.5 h-3.5 text-slate-400" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Operational Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Open Roadside & Active Jobs */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
            <h3 className="text-xs font-semibold text-slate-900">Active Roadside SOS & Dispatch</h3>
            {canGo('roadside') && (
              <button
                type="button"
                onClick={() => onNavigate('roadside')}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
              >
                Open Sheet <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {db.roadside.filter((r) => r.status !== 'Resolved').length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-400">No active roadside emergencies.</div>
            ) : (
              db.roadside
                .filter((r) => r.status !== 'Resolved')
                .map((sos) => (
                  <div key={sos.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 truncate">
                        {sos.issue} · <span className="font-mono font-normal text-slate-600">{sos.plateNo}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {sos.location} · {sos.recoveryVan}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className={sos.status === 'Requested' ? 'text-red-700 font-semibold' : 'text-amber-700 font-semibold'}>
                        {sos.status}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">ETA {sos.etaMin}m</div>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>

        {/* Low Stock Reorder Alerts */}
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-50">
            <h3 className="text-xs font-semibold text-slate-900">Parts Reorder Alerts (Stock &lt;= Reorder)</h3>
            {canGo('parts') && (
              <button
                type="button"
                onClick={() => onNavigate('parts')}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:underline"
              >
                Open Inventory <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {lowStockParts.length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-400">All spare parts are above reorder levels.</div>
            ) : (
              lowStockParts.slice(0, 5).map((p) => (
                <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">{p.name}</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {p.sku} · Rack {p.rackLocation} · {p.supplier}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <div className={p.stockQty <= 2 ? 'text-red-700 font-bold' : 'text-amber-700 font-semibold'}>
                      {p.stockQty} left
                    </div>
                    <div className="text-[11px] text-slate-400">Min {p.reorderLevel}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Workbook Sheet Index Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-semibold text-slate-900">Workbook Sheet Index</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="px-4 py-2 text-left font-semibold">Sheet Name</th>
                <th className="px-4 py-2 text-right font-semibold">Row Count</th>
                <th className="px-4 py-2 text-right font-semibold">Sheet Total / Metric</th>
                <th className="px-4 py-2 text-right font-semibold">Open</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { id: 'bookings' as SheetId, name: 'Online_Bookings', count: db.bookings.length, metric: formatNpr(db.bookings.reduce((a, b) => a + b.estimatedCost, 0), db.settings.currencySymbol) },
                { id: 'roadside' as SheetId, name: 'Roadside_SOS', count: db.roadside.length, metric: formatNpr(db.roadside.reduce((a, b) => a + b.charge, 0), db.settings.currencySymbol) },
                { id: 'jobs' as SheetId, name: 'Workshop_Jobs', count: db.jobs.length, metric: formatNpr(db.jobs.reduce((a, b) => a + b.laborCost + b.partsCost, 0), db.settings.currencySymbol) },
                { id: 'wash' as SheetId, name: 'Wash_Queue', count: db.wash.length, metric: formatNpr(db.wash.reduce((a, b) => a + b.price, 0), db.settings.currencySymbol) },
                { id: 'parts' as SheetId, name: 'Parts_Inventory', count: db.parts.length, metric: formatNpr(partsValuation, db.settings.currencySymbol) },
                { id: 'pos' as SheetId, name: 'POS_Invoices', count: db.invoices.length, metric: formatNpr(posSales, db.settings.currencySymbol) },
                { id: 'ledger' as SheetId, name: 'Accounting_Ledger', count: db.ledger.length, metric: formatNpr(netBalance, db.settings.currencySymbol) },
                { id: 'staff' as SheetId, name: 'Staff_Roles', count: db.staff.length, metric: `${db.staff.filter((s) => s.active).length} active` },
              ].map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2 font-mono font-medium text-slate-900">{row.name}</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-600">{row.count}</td>
                  <td className="px-4 py-2 text-right font-mono tabular-nums text-slate-900">{row.metric}</td>
                  <td className="px-4 py-2 text-right">
                    {canGo(row.id) ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(row.id)}
                        className="text-emerald-800 font-medium hover:underline"
                      >
                        Go to tab
                      </button>
                    ) : (
                      <span className="text-slate-300">Restricted</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
