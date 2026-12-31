import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, FileSpreadsheet, Plus, Trash2, Wrench, X } from 'lucide-react';
import { EquipmentItem, EquipmentStatus, ErpDatabase } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface EquipmentViewProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  onAddEquipment: (item: EquipmentItem) => void;
  onUpdateEquipment: (item: EquipmentItem) => void;
  onLogService: (item: EquipmentItem, cost: number, postToLedger: boolean) => void;
  onDeleteEquipment: (id: string) => void;
}

const CATEGORIES: EquipmentItem['category'][] = [
  'Hydraulic Lift',
  'Compressor',
  'Diagnostic Tool',
  'Wash Equipment',
  'Power Tool',
  'Safety / Misc',
];

export function EquipmentView({
  db,
  canEdit,
  canDelete,
  onAddEquipment,
  onUpdateEquipment,
  onLogService,
  onDeleteEquipment,
}: EquipmentViewProps) {
  const sym = db.settings.currencySymbol;
  const items = db.equipment ?? [];
  const today = todayIso();

  const [statusFilter, setStatusFilter] = useState<'All' | EquipmentStatus>('All');
  const [showNew, setShowNew] = useState(false);
  const [serviceTarget, setServiceTarget] = useState<EquipmentItem | null>(null);
  const [serviceCost, setServiceCost] = useState('0');
  const [postExpense, setPostExpense] = useState(true);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<EquipmentItem['category']>('Hydraulic Lift');
  const [brandModel, setBrandModel] = useState('');
  const [serialNo, setSerialNo] = useState('');
  const [locationBay, setLocationBay] = useState('Lift Bay 1');
  const [custodian, setCustodian] = useState(db.staff[0]?.name ?? 'Bikash Tamang');
  const [nextServiceDate, setNextServiceDate] = useState(today);
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => {
    const due = items.filter((i) => i.status === 'Maintenance Due' || (i.nextServiceDate && i.nextServiceDate <= today && i.status === 'Operational')).length;
    const repair = items.filter((i) => i.status === 'Under Repair').length;
    const totalMaint = items.reduce((s, i) => s + i.maintenanceCostTotal, 0);
    return { total: items.length, due, repair, totalMaint };
  }, [items, today]);

  const filtered = useMemo(
    () => items.filter((i) => statusFilter === 'All' || i.status === statusFilter),
    [items, statusFilter],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddEquipment({
      id: genId('EQP'),
      name: name.trim(),
      category,
      brandModel: brandModel.trim() || '—',
      serialNo: serialNo.trim() || '—',
      locationBay: locationBay.trim() || 'Main Floor',
      custodian,
      purchaseDate: today,
      lastServiceDate: today,
      nextServiceDate,
      maintenanceCostTotal: 0,
      status: 'Operational',
      notes: notes.trim(),
    });
    setName('');
    setBrandModel('');
    setSerialNo('');
    setNotes('');
    setShowNew(false);
  };

  const handleConfirmService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceTarget) return;
    onLogService(serviceTarget, Math.max(0, Number(serviceCost) || 0), postExpense);
    setServiceTarget(null);
    setServiceCost('0');
  };

  const exportXlsx = () => {
    const headers = ['ID', 'Name', 'Category', 'Brand/Model', 'Serial', 'Location', 'Custodian', 'Last Service', 'Next Due (AD)', 'Next Due (BS)', 'Maint Cost Total', 'Status', 'Notes'];
    const rows = filtered.map((i) => [
      i.id, i.name, i.category, i.brandModel, i.serialNo, i.locationBay, i.custodian,
      i.lastServiceDate, i.nextServiceDate, i.nextServiceDate ? formatBsDate(i.nextServiceDate) : '',
      i.maintenanceCostTotal, i.status, i.notes,
    ]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Equipment_Log');
    XLSX.writeFile(wb, `GadiCare_Equipment_Tracker_${today}.xlsx`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-200 border border-slate-200 rounded-md overflow-hidden">
        <div className="bg-white p-4">
          <div className="text-xs text-slate-500">Total Workshop Assets</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{metrics.total}</div>
        </div>
        <div className="bg-amber-50 p-4">
          <div className="text-xs text-amber-800">Maintenance Due</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-900 mt-1">{metrics.due}</div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs text-red-700">Under Repair</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">{metrics.repair}</div>
        </div>
        <div className="bg-white p-4">
          <div className="text-xs text-slate-500">Cumulative Maint. Cost</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">{formatNpr(metrics.totalMaint, sym)}</div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-md p-3">
        <div className="inline-flex flex-wrap border border-slate-200 rounded overflow-hidden text-xs">
          {(['All', 'Operational', 'Maintenance Due', 'Under Repair', 'Retired'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 font-medium ${statusFilter === st ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportXlsx}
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
              Add Equipment
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-md overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
              <th className="py-2.5 px-3 font-semibold">Tool / Equipment</th>
              <th className="py-2.5 px-3 font-semibold">Category &amp; Bay</th>
              <th className="py-2.5 px-3 font-semibold">Custodian</th>
              <th className="py-2.5 px-3 font-semibold">Next Due (AD / BS)</th>
              <th className="py-2.5 px-3 font-semibold text-right">Maint. Cost</th>
              <th className="py-2.5 px-3 font-semibold">Status</th>
              <th className="py-2.5 px-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  <Wrench className="w-5 h-5 mx-auto mb-2 text-slate-300" />
                  No equipment records match this filter.
                </td>
              </tr>
            ) : (
              filtered.map((item) => {
                const isOverdue = item.nextServiceDate && item.nextServiceDate <= today && item.status !== 'Retired';
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900">{item.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{item.brandModel} · SN: {item.serialNo}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-800">{item.category}</div>
                      <div className="text-[11px] text-slate-500">{item.locationBay}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{item.custodian}</td>
                    <td className="py-2.5 px-3 font-mono">
                      <div className={isOverdue ? 'text-red-700 font-semibold' : 'text-slate-900'}>{item.nextServiceDate}</div>
                      {item.nextServiceDate && <div className="text-[11px] text-slate-500">{formatBsDate(item.nextServiceDate)}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {formatNpr(item.maintenanceCostTotal, sym)}
                    </td>
                    <td className="py-2.5 px-3">
                      <select
                        value={item.status}
                        onChange={(e) => onUpdateEquipment({ ...item, status: e.target.value as EquipmentStatus })}
                        className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                      >
                        <option value="Operational">Operational</option>
                        <option value="Maintenance Due">Maintenance Due</option>
                        <option value="Under Repair">Under Repair</option>
                        <option value="Retired">Retired</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setServiceTarget(item);
                            setServiceCost('0');
                          }}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          Serviced
                        </button>
                        {canDelete && (
                          <button type="button" onClick={() => onDeleteEquipment(item.id)} className="p-1 text-slate-400 hover:text-red-700">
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

      {showNew && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-md w-full max-w-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Register Workshop Tool / Equipment</h3>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Equipment Name *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Hydraulic Scissor Lift" className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value as EquipmentItem['category'])} className="w-full px-2.5 py-2 border border-slate-300 rounded">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Location / Bay</span>
                <input value={locationBay} onChange={(e) => setLocationBay(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Brand / Model</span>
                <input value={brandModel} onChange={(e) => setBrandModel(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Serial Number</span>
                <input value={serialNo} onChange={(e) => setSerialNo(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Custodian</span>
                <input value={custodian} onChange={(e) => setCustodian(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Next Service Due</span>
                <input type="date" required value={nextServiceDate} onChange={(e) => setNextServiceDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Maintenance Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="px-3.5 py-1.5 text-xs border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Asset</button>
            </div>
          </form>
        </div>
      )}

      {serviceTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleConfirmService} className="bg-white border border-slate-200 rounded-md w-full max-w-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Log Equipment Maintenance</h3>
              <button type="button" onClick={() => setServiceTarget(null)} className="text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="font-semibold text-slate-900">{serviceTarget.name}</div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Maintenance Cost (Rs.)</span>
                <input type="number" min="0" value={serviceCost} onChange={(e) => setServiceCost(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded font-mono" />
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={postExpense} onChange={(e) => setPostExpense(e.target.checked)} className="w-4 h-4 accent-emerald-700" />
                <span>Post expense to <span className="font-mono">Accounting_Ledger</span></span>
              </label>
              <p className="text-[11px] text-slate-500">Sets status back to Operational and schedules next check in 90 days.</p>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setServiceTarget(null)} className="px-3 py-1.5 text-xs border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Mark Serviced</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
