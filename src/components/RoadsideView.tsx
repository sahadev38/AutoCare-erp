import React, { useMemo, useState } from 'react';
import { LocateFixed, MessageCircle, Plus, Receipt, Search, X } from 'lucide-react';
import {
  ErpDatabase,
  PosLineItem,
  RoadsideJob,
  RoadsideStatus,
  VehicleType,
} from '../types/erp';
import { ROADSIDE_ISSUES } from '../data/seedData';
import { formatNpr, genId, nowTimeLabel, todayIso } from '../utils/format';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';

interface RoadsideViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  onAddRoadside: (job: RoadsideJob) => void;
  onUpdateRoadside: (job: RoadsideJob) => void;
  onDeleteRoadside: (id: string) => void;
  onImportFile: (file: File) => void;
  onWhatsAppRoadside: (sos: RoadsideJob) => void;
  onSendToPos: (payload: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  }) => void;
}

export function RoadsideView({
  db,
  canDelete,
  onAddRoadside,
  onUpdateRoadside,
  onDeleteRoadside,
  onImportFile,
  onWhatsAppRoadside,
  onSendToPos,
}: RoadsideViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | RoadsideStatus>('All');
  const [search, setSearch] = useState('');
  const [showNew, setShowNew] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [issue, setIssue] = useState(ROADSIDE_ISSUES[0]);
  const [location, setLocation] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const [assignedTech, setAssignedTech] = useState('Ramesh Lama');
  const [recoveryVan, setRecoveryVan] = useState('Van-01 (BA 2 KHA 419)');
  const [etaMin, setEtaMin] = useState('20');
  const [charge, setCharge] = useState('1500');
  const [notes, setNotes] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);

  const activeCount = db.roadside.filter((r) => r.status !== 'Resolved' && r.status !== 'Cancelled').length;
  const resolvedRevenue = db.roadside.filter((r) => r.status === 'Resolved').reduce((s, r) => s + r.charge, 0);

  const captureGps = () => {
    if (!navigator.geolocation) {
      setCoordinates('GPS unavailable');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoordinates(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setGpsLoading(false);
      },
      () => {
        setCoordinates('Location denied');
        setGpsLoading(false);
      },
      { timeout: 6000 },
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !location.trim()) return;
    onAddRoadside({
      id: genId('SOS'),
      date: todayIso(),
      time: nowTimeLabel(),
      customerName: customerName.trim(),
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleType,
      issue,
      location: location.trim(),
      coordinates: coordinates.trim(),
      assignedTech,
      recoveryVan,
      etaMin: Number(etaMin) || 20,
      charge: Number(charge) || 0,
      status: 'Requested',
      paid: false,
      notes: notes.trim(),
    });
    setCustomerName('');
    setPhone('');
    setPlateNo('');
    setLocation('');
    setCoordinates('');
    setNotes('');
    setShowNew(false);
  };

  const filtered = useMemo(() => {
    return db.roadside.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        r.plateNo.toLowerCase().includes(q) ||
        r.issue.toLowerCase().includes(q)
      );
    });
  }, [db.roadside, statusFilter, search]);

  const columns: SheetColumn<RoadsideJob>[] = [
    { key: 'id', label: 'SOS ID', width: 95, getValue: (r) => r.id },
    { key: 'date', label: 'Date', width: 95, getValue: (r) => r.date },
    { key: 'time', label: 'Time', width: 85, getValue: (r) => r.time },
    { key: 'customerName', label: 'Caller', width: 135, editable: true, getValue: (r) => r.customerName, setValue: (r, v) => ({ ...r, customerName: v }) },
    { key: 'phone', label: 'Phone', width: 110, editable: true, getValue: (r) => r.phone, setValue: (r, v) => ({ ...r, phone: v }) },
    { key: 'plateNo', label: 'Plate No', width: 125, editable: true, getValue: (r) => r.plateNo, setValue: (r, v) => ({ ...r, plateNo: v.toUpperCase() }) },
    { key: 'issue', label: 'Breakdown Issue', width: 175, editable: true, type: 'select', options: ROADSIDE_ISSUES, getValue: (r) => r.issue, setValue: (r, v) => ({ ...r, issue: v }) },
    { key: 'location', label: 'Road / Landmark', width: 230, editable: true, getValue: (r) => r.location, setValue: (r, v) => ({ ...r, location: v }) },
    { key: 'coordinates', label: 'GPS', width: 125, getValue: (r) => r.coordinates || '—' },
    { key: 'recoveryVan', label: 'Van / Unit', width: 140, editable: true, getValue: (r) => r.recoveryVan, setValue: (r, v) => ({ ...r, recoveryVan: v }) },
    { key: 'etaMin', label: 'ETA (min)', width: 80, align: 'right', type: 'number', editable: true, getValue: (r) => r.etaMin, setValue: (r, v) => ({ ...r, etaMin: Math.max(0, Number(v) || 0) }) },
    { key: 'charge', label: 'Charge', width: 105, align: 'right', type: 'currency', editable: true, sumFooter: true, getValue: (r) => r.charge, setValue: (r, v) => ({ ...r, charge: Math.max(0, Number(v) || 0) }) },
    {
      key: 'status',
      label: 'Status',
      width: 110,
      editable: true,
      type: 'select',
      options: ['Requested', 'Assigned', 'En Route', 'On Site', 'Resolved', 'Cancelled'],
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as RoadsideStatus }),
      renderCell: (r) => (
        <span
          className={
            r.status === 'Requested'
              ? 'text-red-700 font-semibold'
              : r.status === 'En Route' || r.status === 'On Site'
                ? 'text-amber-700 font-semibold'
                : r.status === 'Resolved'
                  ? 'text-emerald-700 font-semibold'
                  : 'text-slate-700'
          }
        >
          {r.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Roadside Operational Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Active Breakdown Calls (Bato ma Bigreko)</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-0.5">{activeCount}</div>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <div className="text-xs text-slate-500">24/7 Emergency Hotline</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {db.settings.roadsideHotline}
          </div>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <div className="text-xs text-slate-500">Resolved Recovery Revenue</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
            {formatNpr(resolvedRevenue, db.settings.currencySymbol)}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-md">
          {(['All', 'Requested', 'Assigned', 'En Route', 'On Site', 'Resolved'] as const).map((st) => (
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

        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded hover:bg-red-800 whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Dispatch Roadside Van
        </button>
      </div>

      <ExcelSheetGrid
        sheetName="Roadside_SOS"
        rows={filtered}
        columns={columns}
        currencySymbol={db.settings.currencySymbol}
        onUpdateRow={onUpdateRoadside}
        onDeleteRow={onDeleteRoadside}
        onImportFile={onImportFile}
        canDelete={canDelete}
        highlightRow={(r) => (r.status === 'Requested' ? 'danger' : r.status === 'En Route' ? 'warn' : null)}
        toolbarExtra={
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search location, phone, issue..."
              className="w-56 pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>
        }
        renderRowActions={(sos) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onWhatsAppRoadside(sos)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Send WhatsApp Rescue ETA"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onSendToPos({
                  customerName: sos.customerName,
                  phone: sos.phone,
                  plateNo: sos.plateNo,
                  sourceRef: sos.id,
                  items: [
                    {
                      id: genId('LN'),
                      sourceType: 'roadside',
                      name: `Roadside: ${sos.issue} (${sos.location})`,
                      qty: 1,
                      rate: sos.charge,
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
            >
              <Receipt className="w-3 h-3" />
              Bill
            </button>
          </div>
        )}
      />

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleSubmit} className="w-full max-w-xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">New Roadside Breakdown Dispatch (Bato ma Bigreko)</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Customer Name *</span>
                <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone Number *</span>
                <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Plate Number</span>
                <input value={plateNo} onChange={(e) => setPlateNo(e.target.value)} placeholder="BA 19 CHA 8821" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Type</span>
                <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Breakdown Issue</span>
                <select value={issue} onChange={(e) => setIssue(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {ROADSIDE_ISSUES.map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Road / Landmark Location *</span>
                <input required value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. Koteshwor Ring Road near Petrol Pump" className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <div className="sm:col-span-2 flex items-end gap-2">
                <label className="flex-1 space-y-1">
                  <span className="font-medium text-slate-700">GPS Coordinates</span>
                  <input value={coordinates} onChange={(e) => setCoordinates(e.target.value)} placeholder="27.6588, 85.3247" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <button
                  type="button"
                  onClick={captureGps}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200 whitespace-nowrap"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  {gpsLoading ? 'Locating...' : 'Get GPS'}
                </button>
              </div>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Recovery Van / Unit</span>
                <select value={recoveryVan} onChange={(e) => setRecoveryVan(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  <option>Van-01 (BA 2 KHA 419)</option>
                  <option>Tow-02 (BA 3 KHA 802)</option>
                  <option>Bike-SOS (BA 88 PA 210)</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Assigned Technician</span>
                <input value={assignedTech} onChange={(e) => setAssignedTech(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">ETA (minutes)</span>
                <input type="number" value={etaMin} onChange={(e) => setEtaMin(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Estimated Charge (Rs.)</span>
                <input type="number" value={charge} onChange={(e) => setCharge(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-700">Notes</span>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Tools or spare battery needed..." className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded hover:bg-red-800">
                Create Dispatch
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
