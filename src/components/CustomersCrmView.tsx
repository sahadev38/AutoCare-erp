import React, { useMemo, useState } from 'react';
import { Car, FileText, History, MessageCircle, Plus, Search, Trash2, X } from 'lucide-react';
import { CustomerRecord, CustomerVehicle, ErpDatabase, VehicleType } from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { VehicleDossierModal } from './VehicleDossierModal';

function getCustomerVehicles(c: CustomerRecord): CustomerVehicle[] {
  if (c.vehicles && c.vehicles.length > 0) return c.vehicles;
  return [
    {
      id: `${c.id}-V1`,
      plateNo: c.plateNo,
      vehicleModel: c.vehicleModel,
      vehicleType: c.vehicleType,
      lastServiceDate: c.lastServiceDate,
      nextServiceDate: c.nextServiceDate,
      nextServiceKm: c.nextServiceKm,
    },
  ];
}

interface CustomersCrmViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  onAddCustomer: (customer: CustomerRecord) => void;
  onUpdateCustomer: (customer: CustomerRecord) => void;
  onDeleteCustomer: (id: string) => void;
  onWhatsAppCustomer: (customer: CustomerRecord) => void;
  onImportFile: (file: File) => void;
}

export function CustomersCrmView({
  db,
  canDelete,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
  onWhatsAppCustomer,
  onImportFile,
}: CustomersCrmViewProps) {
  const [search, setSearch] = useState('');
  const [dueSoonOnly, setDueSoonOnly] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [dossierPlate, setDossierPlate] = useState<string | null>(null);
  const [historyPlateFilter, setHistoryPlateFilter] = useState<string>('ALL');
  const [showAddVehicle, setShowAddVehicle] = useState(false);
  const [newVPlate, setNewVPlate] = useState('');
  const [newVModel, setNewVModel] = useState('');
  const [newVType, setNewVType] = useState<VehicleType>('Car');
  const [newVNextDate, setNewVNextDate] = useState('');
  const [newVNextKm, setNewVNextKm] = useState('');

  const selectedCustomer = useMemo(
    () => db.customers.find((c) => c.id === selectedCustomerId) ?? null,
    [db.customers, selectedCustomerId],
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [nextServiceDate, setNextServiceDate] = useState('');
  const [nextServiceKm, setNextServiceKm] = useState('');
  const [notes, setNotes] = useState('');

  const enriched = useMemo(() => {
    const today = todayIso();
    return db.customers.map((c) => {
      const vehicles = getCustomerVehicles(c);
      const plateSet = new Set(vehicles.map((v) => v.plateNo.toUpperCase()));
      const jobs = db.jobs.filter((j) => plateSet.has(j.plateNo.toUpperCase()) || (c.phone && j.phone === c.phone));
      const washes = db.wash.filter((w) => plateSet.has(w.plateNo.toUpperCase()) || (c.phone && w.phone === c.phone));
      const roadside = db.roadside.filter((r) => plateSet.has(r.plateNo.toUpperCase()) || (c.phone && r.phone === c.phone));
      const invoices = db.invoices.filter((i) => plateSet.has(i.plateNo.toUpperCase()) || (c.phone && i.phone === c.phone));
      const udharoRows = db.udharo.filter(
        (u) => u.partyType === 'Customer' && ((c.phone && u.phone === c.phone) || u.partyName.toLowerCase() === c.name.toLowerCase()),
      );
      const lifetimeSpend = invoices.reduce((s, i) => s + i.grandTotal, 0);
      const udharoDue = udharoRows.reduce((s, u) => s + Math.max(0, u.totalAmount - u.paidAmount), 0);
      const visits = jobs.length + washes.length + roadside.length;
      const soonestDate = vehicles
        .map((v) => v.nextServiceDate)
        .filter(Boolean)
        .sort()[0] || c.nextServiceDate;
      const daysUntilDue = soonestDate
        ? Math.ceil((Date.parse(soonestDate) - Date.parse(today)) / 86_400_000)
        : 999;

      return { ...c, vehicleCount: vehicles.length, lifetimeSpend, udharoDue, visits, daysUntilDue };
    });
  }, [db.customers, db.jobs, db.wash, db.roadside, db.invoices, db.udharo]);

  const dueSoonCount = enriched.filter((c) => c.daysUntilDue <= 30).length;
  const totalCustomerUdharo = enriched.reduce((s, c) => s + c.udharoDue, 0);

  const filtered = useMemo(() => {
    return enriched.filter((c) => {
      if (dueSoonOnly && c.daysUntilDue > 30) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.plateNo.toLowerCase().includes(q) ||
        c.vehicleModel.toLowerCase().includes(q)
      );
    });
  }, [enriched, dueSoonOnly, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !plateNo.trim()) return;
    onAddCustomer({
      id: genId('CUS'),
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
      address: address.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim() || vehicleType,
      vehicleType,
      lastServiceDate: todayIso(),
      nextServiceDate: nextServiceDate || '',
      nextServiceKm: Number(nextServiceKm) || 0,
      notes: notes.trim(),
    });
    setName('');
    setPhone('');
    setEmail('');
    setAddress('');
    setPlateNo('');
    setVehicleModel('');
    setNextServiceDate('');
    setNextServiceKm('');
    setNotes('');
    setShowNew(false);
  };

  type CustomerRow = (typeof enriched)[number];

  const columns: SheetColumn<CustomerRow>[] = [
    { key: 'id', label: 'ID', width: 85, getValue: (r) => r.id },
    { key: 'name', label: 'Customer Name', width: 150, editable: true, getValue: (r) => r.name, setValue: (r, v) => ({ ...r, name: v }) },
    { key: 'phone', label: 'Phone', width: 110, editable: true, getValue: (r) => r.phone, setValue: (r, v) => ({ ...r, phone: v }) },
    {
      key: 'plateNo',
      label: 'Vehicles / Plates',
      width: 175,
      editable: true,
      getValue: (r) => getCustomerVehicles(r).map((v) => v.plateNo).join(', '),
      setValue: (r, v) => ({ ...r, plateNo: v.toUpperCase() }),
      renderCell: (r) => {
        const list = getCustomerVehicles(r);
        return (
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-mono truncate">{list[0]?.plateNo || r.plateNo}</span>
            {list.length > 1 && (
              <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-1.5 rounded shrink-0">
                +{list.length - 1}
              </span>
            )}
          </div>
        );
      },
    },
    { key: 'vehicleModel', label: 'Primary Vehicle', width: 140, editable: true, getValue: (r) => r.vehicleModel, setValue: (r, v) => ({ ...r, vehicleModel: v }) },
    { key: 'visits', label: 'Visits', width: 70, align: 'right', type: 'number', sumFooter: true, getValue: (r) => r.visits },
    { key: 'lifetimeSpend', label: 'Lifetime Spend', width: 120, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.lifetimeSpend },
    {
      key: 'udharoDue',
      label: 'Udharo Due',
      width: 110,
      align: 'right',
      type: 'currency',
      sumFooter: true,
      getValue: (r) => r.udharoDue,
      renderCell: (r) =>
        r.udharoDue > 0 ? (
          <span className="font-semibold text-red-700">{formatNpr(r.udharoDue, db.settings.currencySymbol)}</span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    {
      key: 'nextServiceDate',
      label: 'Next Service (AD / BS)',
      width: 165,
      editable: true,
      type: 'date',
      getValue: (r) => r.nextServiceDate || '—',
      setValue: (r, v) => ({ ...r, nextServiceDate: v }),
      renderCell: (r) =>
        r.nextServiceDate ? (
          <span className={r.daysUntilDue <= 15 ? 'text-amber-700 font-semibold font-mono' : 'font-mono text-slate-700'}>
            {r.nextServiceDate} · {formatBsDate(r.nextServiceDate)}
          </span>
        ) : (
          <span className="text-slate-300">—</span>
        ),
    },
    { key: 'nextServiceKm', label: 'Due KM', width: 85, align: 'right', type: 'number', editable: true, getValue: (r) => r.nextServiceKm, setValue: (r, v) => ({ ...r, nextServiceKm: Math.max(0, Number(v) || 0) }) },
    { key: 'loyaltyPoints', label: 'Points', width: 75, align: 'right', type: 'number', editable: true, getValue: (r) => r.loyaltyPoints ?? 0, setValue: (r, v) => ({ ...r, loyaltyPoints: Math.max(0, Number(v) || 0) }) },
    { key: 'address', label: 'Address', width: 150, editable: true, getValue: (r) => r.address, setValue: (r, v) => ({ ...r, address: v }) },
  ];

  // Build 360 history across all linked vehicles (or single selected vehicle)
  const selectedVehicles = useMemo(
    () => (selectedCustomer ? getCustomerVehicles(selectedCustomer) : []),
    [selectedCustomer],
  );

  const selectedHistory = useMemo(() => {
    if (!selectedCustomer) return null;
    const allPlates = new Set(getCustomerVehicles(selectedCustomer).map((v) => v.plateNo.toUpperCase()));
    const matchPlate = (plate: string, phoneVal: string) => {
      const pu = plate.toUpperCase();
      if (historyPlateFilter !== 'ALL') {
        return pu === historyPlateFilter.toUpperCase();
      }
      return allPlates.has(pu) || (Boolean(selectedCustomer.phone) && phoneVal === selectedCustomer.phone);
    };
    return {
      jobs: db.jobs.filter((j) => matchPlate(j.plateNo, j.phone)),
      wash: db.wash.filter((w) => matchPlate(w.plateNo, w.phone)),
      roadside: db.roadside.filter((r) => matchPlate(r.plateNo, r.phone)),
      invoices: db.invoices.filter((i) => matchPlate(i.plateNo, i.phone)),
      udharo: db.udharo.filter(
        (u) =>
          u.partyType === 'Customer' &&
          ((selectedCustomer.phone && u.phone === selectedCustomer.phone) ||
            u.partyName.toLowerCase() === selectedCustomer.name.toLowerCase()),
      ),
    };
  }, [selectedCustomer, historyPlateFilter, db]);

  const handleAddVehicleToCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer || !newVPlate.trim()) return;
    const current = getCustomerVehicles(selectedCustomer);
    const added: CustomerVehicle = {
      id: genId('VEH'),
      plateNo: newVPlate.trim().toUpperCase(),
      vehicleModel: newVModel.trim() || newVType,
      vehicleType: newVType,
      lastServiceDate: todayIso(),
      nextServiceDate: newVNextDate,
      nextServiceKm: Number(newVNextKm) || 0,
    };
    onUpdateCustomer({ ...selectedCustomer, vehicles: [...current, added] });
    setNewVPlate('');
    setNewVModel('');
    setNewVNextDate('');
    setNewVNextKm('');
    setShowAddVehicle(false);
  };

  const handleRemoveVehicle = (vehicleId: string) => {
    if (!selectedCustomer) return;
    const current = getCustomerVehicles(selectedCustomer);
    if (current.length <= 1) return;
    const next = current.filter((v) => v.id !== vehicleId);
    onUpdateCustomer({
      ...selectedCustomer,
      plateNo: next[0].plateNo,
      vehicleModel: next[0].vehicleModel,
      vehicleType: next[0].vehicleType,
      vehicles: next,
    });
    if (historyPlateFilter !== 'ALL' && !next.some((v) => v.plateNo === historyPlateFilter)) {
      setHistoryPlateFilter('ALL');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span>
            Customers: <strong className="font-mono text-slate-900">{db.customers.length}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Total Customer Udharo: <strong className="font-mono text-red-700">{formatNpr(totalCustomerUdharo, db.settings.currencySymbol)}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setDueSoonOnly((v) => !v)}
            className={`font-medium underline-offset-2 ${dueSoonOnly ? 'text-amber-700 underline font-semibold' : 'text-amber-700 hover:underline'}`}
          >
            {dueSoonCount} Service Reminders Due Soon
          </button>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Customer
        </button>
      </div>

      <ExcelSheetGrid
        sheetName="Customers_CRM"
        rows={filtered}
        columns={columns}
        currencySymbol={db.settings.currencySymbol}
        onUpdateRow={(updated) => {
          const { vehicleCount: _vc, lifetimeSpend: _l, udharoDue: _u, visits: _v, daysUntilDue: _d, ...pure } = updated;
          void _vc;
          void _l;
          void _u;
          void _v;
          void _d;
          onUpdateCustomer(pure);
        }}
        onDeleteRow={onDeleteCustomer}
        onImportFile={onImportFile}
        canDelete={canDelete}
        highlightRow={(c) => (c.udharoDue > 0 ? 'warn' : null)}
        toolbarExtra={
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, plate..."
              className="w-56 pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded"
            />
          </div>
        }
        renderRowActions={(row) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onWhatsAppCustomer(row)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Send WhatsApp Service Reminder"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDossierPlate(row.plateNo)}
              className="p-1 text-blue-700 bg-white border border-blue-200 rounded hover:bg-blue-50"
              title="Printable Vehicle Service History Dossier"
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCustomerId(row.id);
                setHistoryPlateFilter('ALL');
                setShowAddVehicle(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
            >
              <History className="w-3 h-3" />
              Garage ({row.vehicleCount})
            </button>
          </div>
        )}
      />

      {/* 360° Multi-Vehicle Customer Garage & History Modal */}
      {selectedCustomer && selectedHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white">
              <div>
                <h3 className="text-sm font-bold">
                  {selectedCustomer.name} · <span className="font-mono text-emerald-300">{selectedVehicles.length} Vehicle{selectedVehicles.length > 1 ? 's' : ''}</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedCustomer.phone} · {selectedCustomer.address || 'Nepal'}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedCustomerId(null)} className="p-1 text-slate-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5 text-xs">
              {/* Linked Vehicles Garage */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Car className="w-4 h-4 text-emerald-700" />
                    Registered Vehicles ({selectedVehicles.length})
                  </h4>
                  <button
                    type="button"
                    onClick={() => setShowAddVehicle((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                  >
                    <Plus className="w-3 h-3" /> Add Vehicle
                  </button>
                </div>

                {showAddVehicle && (
                  <form onSubmit={handleAddVehicleToCustomer} className="p-3 bg-slate-50 border border-slate-200 rounded grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <input required value={newVPlate} onChange={(e) => setNewVPlate(e.target.value)} placeholder="Plate No *" className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded" />
                    <input value={newVModel} onChange={(e) => setNewVModel(e.target.value)} placeholder="Model (e.g. Dio / Creta)" className="px-2.5 py-1.5 bg-white border border-slate-300 rounded" />
                    <select value={newVType} onChange={(e) => setNewVType(e.target.value as VehicleType)} className="px-2.5 py-1.5 bg-white border border-slate-300 rounded">
                      {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => <option key={t}>{t}</option>)}
                    </select>
                    <input type="date" value={newVNextDate} onChange={(e) => setNewVNextDate(e.target.value)} className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded" />
                    <input type="number" value={newVNextKm} onChange={(e) => setNewVNextKm(e.target.value)} placeholder="Next due KM" className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded" />
                    <button type="submit" className="px-3 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                      Save Vehicle
                    </button>
                  </form>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setHistoryPlateFilter('ALL')}
                    className={`px-3 py-1.5 rounded border text-[11px] font-semibold ${
                      historyPlateFilter === 'ALL'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    All Vehicles ({selectedVehicles.length})
                  </button>
                  {selectedVehicles.map((v) => {
                    const active = historyPlateFilter === v.plateNo;
                    return (
                      <div
                        key={v.id}
                        className={`inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded border text-[11px] ${
                          active ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-800 border-slate-300'
                        }`}
                      >
                        <button type="button" onClick={() => setHistoryPlateFilter(v.plateNo)} className="text-left">
                          <span className="font-mono font-bold">{v.plateNo}</span>
                          <span className={`ml-1.5 ${active ? 'text-emerald-100' : 'text-slate-500'}`}>{v.vehicleModel}</span>
                        </button>
                        {selectedVehicles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveVehicle(v.id)}
                            className={`p-0.5 rounded ${active ? 'text-emerald-200 hover:text-white' : 'text-slate-400 hover:text-red-600'}`}
                            title="Remove vehicle"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded p-3">
                <div>
                  <div className="text-slate-500">Next Service (AD / BS)</div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {selectedCustomer.nextServiceDate
                      ? `${selectedCustomer.nextServiceDate} (${formatBsDate(selectedCustomer.nextServiceDate)})`
                      : 'Not set'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Next Due Odometer</div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {selectedCustomer.nextServiceKm ? `${selectedCustomer.nextServiceKm.toLocaleString('en-IN')} km` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Open Udharo Balance</div>
                  <div className="font-mono font-bold text-red-700 mt-0.5">
                    {formatNpr(
                      selectedHistory.udharo.reduce((s, u) => s + Math.max(0, u.totalAmount - u.paidAmount), 0),
                      db.settings.currencySymbol,
                    )}
                  </div>
                </div>
              </div>

              {/* Loyalty Points & Referral Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200 rounded px-3.5 py-2">
                <div>
                  <span className="text-slate-600">Loyalty Points:</span>{' '}
                  <strong className="font-mono text-emerald-900 text-sm">{selectedCustomer.loyaltyPoints ?? 0} pts</strong>
                  {selectedCustomer.referredBy && (
                    <span className="ml-2 text-slate-500">· Referred by {selectedCustomer.referredBy}</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateCustomer({ ...selectedCustomer, loyaltyPoints: (selectedCustomer.loyaltyPoints ?? 0) + 50 })}
                    className="px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-white border border-emerald-300 rounded hover:bg-emerald-100"
                  >
                    +50 Earn
                  </button>
                  <button
                    type="button"
                    disabled={(selectedCustomer.loyaltyPoints ?? 0) < 50}
                    onClick={() => onUpdateCustomer({ ...selectedCustomer, loyaltyPoints: Math.max(0, (selectedCustomer.loyaltyPoints ?? 0) - 50) })}
                    className="px-2 py-1 text-[11px] font-semibold text-amber-800 bg-white border border-amber-300 rounded hover:bg-amber-50 disabled:opacity-40"
                  >
                    -50 Redeem
                  </button>
                  <button
                    type="button"
                    onClick={() => setDossierPlate(historyPlateFilter === 'ALL' ? selectedCustomer.plateNo : historyPlateFilter)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
                  >
                    <FileText className="w-3 h-3" /> Print Dossier
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900">Workshop Job Cards ({selectedHistory.jobs.length})</h4>
                {selectedHistory.jobs.length === 0 ? (
                  <p className="text-slate-400">No job cards recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                    {selectedHistory.jobs.map((j) => (
                      <div key={j.id} className="px-3 py-2 flex items-center justify-between gap-2">
                        <div>
                          <div className="font-mono font-semibold text-slate-800">{j.id} · {j.date} ({formatBsDate(j.date)})</div>
                          <div className="text-slate-600">{j.complaint}</div>
                        </div>
                        <div className="text-right font-mono">
                          <div className="font-semibold">{formatNpr(j.laborCost + j.partsCost)}</div>
                          <div className="text-[11px] text-slate-500">{j.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900">Wash & Roadside History ({selectedHistory.wash.length + selectedHistory.roadside.length})</h4>
                {selectedHistory.wash.length + selectedHistory.roadside.length === 0 ? (
                  <p className="text-slate-400">No wash or roadside records yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                    {selectedHistory.wash.map((w) => (
                      <div key={w.id} className="px-3 py-2 flex justify-between">
                        <span>Wash: {w.packageName} · {w.date} ({formatBsDate(w.date)})</span>
                        <span className="font-mono">{formatNpr(w.price)}</span>
                      </div>
                    ))}
                    {selectedHistory.roadside.map((r) => (
                      <div key={r.id} className="px-3 py-2 flex justify-between">
                        <span>Roadside: {r.issue} · {r.date} ({formatBsDate(r.date)})</span>
                        <span className="font-mono">{formatNpr(r.charge)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-slate-900">Invoices ({selectedHistory.invoices.length})</h4>
                {selectedHistory.invoices.length === 0 ? (
                  <p className="text-slate-400">No invoices billed yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded">
                    {selectedHistory.invoices.map((inv) => (
                      <div key={inv.id} className="px-3 py-2 flex justify-between font-mono">
                        <span>{inv.invoiceNo} · {inv.date} ({formatBsDate(inv.date)}) · {inv.paymentMode}</span>
                        <span className="font-semibold text-emerald-800">{formatNpr(inv.grandTotal)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Customer Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleAdd} className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 bg-slate-50 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">Add Customer & Vehicle Profile</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3.5">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Full Name *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone *</span>
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Plate Number *</span>
                <input required value={plateNo} onChange={(e) => setPlateNo(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Model</span>
                <input value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Type</span>
                <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Address</span>
                <input value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Next Service Date</span>
                <input type="date" value={nextServiceDate} onChange={(e) => setNextServiceDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Next Service KM</span>
                <input type="number" value={nextServiceKm} onChange={(e) => setNextServiceKm(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferred oil, fleet notes..." className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Customer</button>
            </div>
          </form>
        </div>
      )}

      {dossierPlate && (
        <VehicleDossierModal
          plateNo={dossierPlate}
          db={db}
          onClose={() => setDossierPlate(null)}
        />
      )}
    </div>
  );
}
