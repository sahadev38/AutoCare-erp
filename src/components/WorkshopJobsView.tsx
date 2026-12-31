import React, { useMemo, useState } from 'react';
import { LayoutGrid, MessageCircle, Plus, QrCode, Receipt, Search, X } from 'lucide-react';
import {
  ErpDatabase,
  JobStatus,
  PosLineItem,
  VehicleInspection,
  VehicleIntakeChecklist,
  VehicleType,
  WorkshopJob,
  WorkshopJobPart,
} from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { t } from '../utils/i18n';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { JobCardModal } from './JobCardModal';
import { BayBoardPanel } from './BayBoardPanel';

interface WorkshopJobsViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  advisorName: string;
  onAddJob: (job: WorkshopJob) => void;
  onUpdateJob: (job: WorkshopJob) => void;
  onDeleteJob: (id: string) => void;
  onImportFile: (file: File) => void;
  onWhatsAppJob: (job: WorkshopJob) => void;
  onSendToPos: (payload: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  }) => void;
}

const STATUS_FILTERS: Array<'All' | JobStatus> = [
  'All',
  'Intake',
  'In Repair',
  'Waiting Parts',
  'Ready',
  'Completed',
];

export function WorkshopJobsView({
  db,
  canDelete,
  advisorName,
  onAddJob,
  onUpdateJob,
  onDeleteJob,
  onImportFile,
  onWhatsAppJob,
  onSendToPos,
}: WorkshopJobsViewProps) {
  const [viewMode, setViewMode] = useState<'sheet' | 'board'>('sheet');
  const [statusFilter, setStatusFilter] = useState<'All' | JobStatus>('All');
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [activeCardJobId, setActiveCardJobId] = useState<string | null>(null);
  const activeCardJob = useMemo(
    () => db.jobs.find((j) => j.id === activeCardJobId) ?? null,
    [db.jobs, activeCardJobId],
  );

  const mechanics = useMemo(
    () => db.staff.filter((s) => s.role === 'mechanic' || s.role === 'roadside' || s.role === 'owner').map((s) => s.name),
    [db.staff],
  );

  // New Job Card form
  const [plateNo, setPlateNo] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [odometerKm, setOdometerKm] = useState('');
  const [complaint, setComplaint] = useState('');
  const [mechanic, setMechanic] = useState(mechanics[0] ?? 'Bikash Tamang');
  const [bay, setBay] = useState('Lift Bay 1');
  const [laborCost, setLaborCost] = useState('1500');
  const [selectedParts, setSelectedParts] = useState<WorkshopJobPart[]>([]);
  const [partPickId, setPartPickId] = useState(db.parts[0]?.id ?? '');

  const filtered = useMemo(() => {
    return db.jobs.filter((j) => {
      if (statusFilter !== 'All' && j.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        j.id.toLowerCase().includes(q) ||
        j.plateNo.toLowerCase().includes(q) ||
        j.customerName.toLowerCase().includes(q) ||
        j.vehicleModel.toLowerCase().includes(q) ||
        j.complaint.toLowerCase().includes(q)
      );
    });
  }, [db.jobs, statusFilter, search]);

  const addPartToJob = () => {
    const part = db.parts.find((p) => p.id === partPickId);
    if (!part) return;
    setSelectedParts((prev) => {
      const idx = prev.findIndex((p) => p.partId === part.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { partId: part.id, sku: part.sku, name: part.name, qty: 1, unitPrice: part.sellPrice }];
    });
  };

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNo.trim() || !customerName.trim()) return;
    const partsTotal = selectedParts.reduce((s, p) => s + p.qty * p.unitPrice, 0);
    const job: WorkshopJob = {
      id: genId('JC'),
      date: todayIso(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim() || vehicleType,
      vehicleType,
      customerName: customerName.trim(),
      phone: phone.trim(),
      odometerKm: Number(odometerKm) || 0,
      complaint: complaint.trim() || 'General Inspection',
      mechanic,
      bay,
      laborCost: Number(laborCost) || 0,
      partsCost: partsTotal,
      status: 'Intake',
      paymentStatus: 'Unpaid',
      partsUsed: selectedParts,
    };
    onAddJob(job);
    setPlateNo('');
    setVehicleModel('');
    setCustomerName('');
    setPhone('');
    setOdometerKm('');
    setComplaint('');
    setLaborCost('1500');
    setSelectedParts([]);
    setShowNew(false);
  };

  const columns: SheetColumn<WorkshopJob>[] = [
    { key: 'id', label: 'Job ID', width: 95, getValue: (r) => r.id },
    { key: 'date', label: 'Date', width: 100, editable: true, type: 'date', getValue: (r) => r.date, setValue: (r, v) => ({ ...r, date: v }) },
    { key: 'plateNo', label: 'Plate No', width: 135, editable: true, getValue: (r) => r.plateNo, setValue: (r, v) => ({ ...r, plateNo: v.toUpperCase() }) },
    { key: 'vehicleModel', label: 'Vehicle', width: 145, editable: true, getValue: (r) => r.vehicleModel, setValue: (r, v) => ({ ...r, vehicleModel: v }) },
    { key: 'customerName', label: 'Customer', width: 140, editable: true, getValue: (r) => r.customerName, setValue: (r, v) => ({ ...r, customerName: v }) },
    { key: 'mechanic', label: 'Mechanic', width: 125, editable: true, type: 'select', options: mechanics, getValue: (r) => r.mechanic, setValue: (r, v) => ({ ...r, mechanic: v }) },
    { key: 'bay', label: 'Bay', width: 95, editable: true, type: 'select', options: ['Lift Bay 1', 'Lift Bay 2', 'Express Bay', 'AC Bay'], getValue: (r) => r.bay, setValue: (r, v) => ({ ...r, bay: v }) },
    {
      key: 'laborCost',
      label: 'Labor Cost',
      width: 105,
      align: 'right',
      type: 'currency',
      editable: true,
      sumFooter: true,
      getValue: (r) => r.laborCost,
      setValue: (r, v) => ({ ...r, laborCost: Math.max(0, Number(v) || 0) }),
    },
    {
      key: 'partsCost',
      label: 'Parts Cost',
      width: 105,
      align: 'right',
      type: 'currency',
      editable: true,
      sumFooter: true,
      getValue: (r) => r.partsCost,
      setValue: (r, v) => ({ ...r, partsCost: Math.max(0, Number(v) || 0) }),
    },
    {
      key: 'totalCost',
      label: 'Total Cost',
      width: 115,
      align: 'right',
      type: 'computed',
      sumFooter: true,
      formulaLabel: (row) => `=H${row}+I${row}`,
      getValue: (r) => r.laborCost + r.partsCost,
      renderCell: (_r, v) => (
        <span className="font-semibold text-emerald-800">{formatNpr(Number(v), db.settings.currencySymbol)}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 115,
      editable: true,
      type: 'select',
      options: ['Intake', 'In Repair', 'Waiting Parts', 'Ready', 'Completed'],
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as JobStatus }),
      renderCell: (r) => {
        const tone =
          r.status === 'Completed' || r.status === 'Ready'
            ? 'text-emerald-700 font-semibold'
            : r.status === 'Waiting Parts'
              ? 'text-amber-700 font-semibold'
              : 'text-blue-700 font-medium';
        return <span className={tone}>{r.status}</span>;
      },
    },
    {
      key: 'paymentStatus',
      label: 'Payment',
      width: 90,
      editable: true,
      type: 'select',
      options: ['Unpaid', 'Partial', 'Paid'],
      getValue: (r) => r.paymentStatus,
      setValue: (r, v) => ({ ...r, paymentStatus: v as WorkshopJob['paymentStatus'] }),
      renderCell: (r) => (
        <span className={r.paymentStatus === 'Paid' ? 'text-emerald-700 font-medium' : r.paymentStatus === 'Partial' ? 'text-amber-700 font-medium' : 'text-red-700 font-medium'}>
          {r.paymentStatus}
        </span>
      ),
    },
    { key: 'complaint', label: 'Complaint / Work', width: 220, editable: true, getValue: (r) => r.complaint, setValue: (r, v) => ({ ...r, complaint: v }) },
  ];

  const handleBillJob = (job: WorkshopJob) => {
    const items: PosLineItem[] = [];
    if (job.laborCost > 0) {
      items.push({
        id: genId('LN'),
        sourceType: 'labor',
        name: `Workshop Labor — ${job.vehicleModel} (${job.id})`,
        qty: 1,
        rate: job.laborCost,
      });
    }
    if (job.partsUsed.length > 0) {
      job.partsUsed.forEach((p) => {
        items.push({
          id: genId('LN'),
          sourceType: 'part',
          refId: p.partId,
          sku: p.sku,
          name: p.name,
          qty: p.qty,
          rate: p.unitPrice,
        });
      });
    } else if (job.partsCost > 0) {
      items.push({
        id: genId('LN'),
        sourceType: 'part',
        name: `Spare Parts Consolidated (${job.id})`,
        qty: 1,
        rate: job.partsCost,
      });
    }
    onSendToPos({
      customerName: job.customerName,
      phone: job.phone,
      plateNo: job.plateNo,
      sourceRef: job.id,
      items,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setViewMode('sheet')}
              className={`px-3 py-1 font-medium rounded whitespace-nowrap ${
                viewMode === 'sheet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sheet Grid
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1 px-3 py-1 font-medium rounded whitespace-nowrap ${
                viewMode === 'board' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
              {t(db.settings.uiLanguage, 'bayBoardTab')}
            </button>
          </div>
          {viewMode === 'sheet' && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New Job Card
        </button>
      </div>

      {viewMode === 'board' ? (
        <BayBoardPanel
          db={db}
          onUpdateJob={onUpdateJob}
          onOpenJobCard={(jobId) => setActiveCardJobId(jobId)}
        />
      ) : (
      <ExcelSheetGrid
        sheetName="Workshop_Jobs"
        rows={filtered}
        columns={columns}
        currencySymbol={db.settings.currencySymbol}
        onUpdateRow={onUpdateJob}
        onDeleteRow={onDeleteJob}
        onImportFile={onImportFile}
        canDelete={canDelete}
        highlightRow={(j) => (j.status === 'Waiting Parts' ? 'warn' : null)}
        toolbarExtra={
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter plate, vehicle, customer..."
              className="w-56 pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>
        }
        renderRowActions={(job) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveCardJobId(job.id)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
              title="Printable Job Card, Intake Checklist & QR Tracker"
            >
              <QrCode className="w-3 h-3" />
              Card
            </button>
            <button
              type="button"
              onClick={() => onWhatsAppJob(job)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Send WhatsApp Status Update"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleBillJob(job)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
            >
              <Receipt className="w-3 h-3" />
              Bill
            </button>
          </div>
        )}
      />
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleCreateJob}
            className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Create Workshop Job Card</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs max-h-[70vh] overflow-y-auto">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Plate Number *</span>
                <input
                  required
                  value={plateNo}
                  onChange={(e) => setPlateNo(e.target.value)}
                  placeholder="BA 21 CHA 4829"
                  className="w-full px-3 py-2 font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Model</span>
                <input
                  value={vehicleModel}
                  onChange={(e) => setVehicleModel(e.target.value)}
                  placeholder="Hyundai Creta / Swift"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Customer Name *</span>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="98XXXXXXXX"
                  className="w-full px-3 py-2 font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Type</span>
                <select
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                >
                  {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Odometer (km)</span>
                <input
                  type="number"
                  value={odometerKm}
                  onChange={(e) => setOdometerKm(e.target.value)}
                  placeholder="42500"
                  className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Assigned Mechanic</span>
                <select
                  value={mechanic}
                  onChange={(e) => setMechanic(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                >
                  {mechanics.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Service Bay</span>
                <select
                  value={bay}
                  onChange={(e) => setBay(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded bg-white"
                >
                  {['Lift Bay 1', 'Lift Bay 2', 'Express Bay', 'AC Bay'].map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Customer Complaint / Work Scope</span>
                <input
                  value={complaint}
                  onChange={(e) => setComplaint(e.target.value)}
                  placeholder="Oil change, brake squeal, AC gas check..."
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Estimated Labor Charge (Rs.)</span>
                <input
                  type="number"
                  value={laborCost}
                  onChange={(e) => setLaborCost(e.target.value)}
                  className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
                />
              </label>

              {/* Spare Parts Picker */}
              <div className="sm:col-span-2 pt-2 border-t border-slate-200 space-y-2">
                <div className="font-medium text-slate-700">Attach Spare Parts (from Parts Inventory)</div>
                <div className="flex gap-2">
                  <select
                    value={partPickId}
                    onChange={(e) => setPartPickId(e.target.value)}
                    className="flex-1 px-2.5 py-2 border border-slate-300 rounded bg-white"
                  >
                    {db.parts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name} ({formatNpr(p.sellPrice)}) [Stock: {p.stockQty}]
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addPartToJob}
                    className="px-3 py-2 font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap"
                  >
                    + Add Part
                  </button>
                </div>
                {selectedParts.length > 0 && (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                    {selectedParts.map((sp) => (
                      <div key={sp.partId} className="flex items-center justify-between px-3 py-1.5">
                        <span className="truncate">{sp.name} × {sp.qty}</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono">{formatNpr(sp.qty * sp.unitPrice)}</span>
                          <button
                            type="button"
                            onClick={() => setSelectedParts((prev) => prev.filter((x) => x.partId !== sp.partId))}
                            className="text-red-500 hover:text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowNew(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
              >
                Save Job Card
              </button>
            </div>
          </form>
        </div>
      )}
      <JobCardModal
        job={activeCardJob}
        db={db}
        settings={db.settings}
        inspectorName={advisorName}
        onSaveIntake={(jobId: string, intake: VehicleIntakeChecklist, inspection?: VehicleInspection) => {
          const target = db.jobs.find((j) => j.id === jobId);
          if (target) onUpdateJob({ ...target, intake, ...(inspection ? { inspection } : {}) });
        }}
        onOpenWhatsApp={onWhatsAppJob}
        onClose={() => setActiveCardJobId(null)}
      />
    </div>
  );
}
