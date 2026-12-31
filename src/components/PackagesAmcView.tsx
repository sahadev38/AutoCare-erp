import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, MessageCircle, Plus, Receipt, X } from 'lucide-react';
import {
  ErpDatabase,
  PosLineItem,
  ServicePackagePlan,
  ServicePackageType,
  VehicleType,
} from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { t } from '../utils/i18n';

interface PackagesAmcViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  onAddPackage: (pkg: ServicePackagePlan) => void;
  onUpdatePackage: (pkg: ServicePackagePlan) => void;
  onDeletePackage: (id: string) => void;
  onRedeemVisit: (pkg: ServicePackagePlan, note: string, createWashTicket: boolean) => void;
  onSendToPos: (payload: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  }) => void;
  onWhatsAppPackage: (pkg: ServicePackagePlan) => void;
}

const PLAN_PRESETS: Array<{ planType: ServicePackageType; name: string; credits: number; price: number; months: number }> = [
  { planType: 'Wash Card', name: '10-Wash Foam Pass (Car)', credits: 10, price: 5800, months: 6 },
  { planType: 'Wash Card', name: '10-Wash Foam Pass (SUV)', credits: 10, price: 7500, months: 6 },
  { planType: 'Wash Card', name: '10-Wash Foam Pass (Bike)', credits: 10, price: 2800, months: 6 },
  { planType: 'Service Bundle', name: '3-Pack Periodic Service Bundle', credits: 3, price: 14500, months: 12 },
  { planType: 'AMC Plan', name: 'Annual Car Care AMC (4 Services)', credits: 4, price: 16500, months: 12 },
];

function addMonthsIso(dateStr: string, months: number): string {
  const d = new Date(dateStr || todayIso());
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function PackagesAmcView({
  db,
  canDelete,
  onAddPackage,
  onUpdatePackage,
  onDeletePackage,
  onRedeemVisit,
  onSendToPos,
  onWhatsAppPackage,
}: PackagesAmcViewProps) {
  const lang = db.settings.uiLanguage;
  const sym = db.settings.currencySymbol;
  const packages = db.packages ?? [];

  const [typeFilter, setTypeFilter] = useState<'All' | ServicePackageType>('All');
  const [showNew, setShowNew] = useState(false);
  const [redeemTarget, setRedeemTarget] = useState<ServicePackagePlan | null>(null);
  const [redeemNote, setRedeemNote] = useState('');
  const [autoWashTicket, setAutoWashTicket] = useState(true);

  // Create form state
  const [planType, setPlanType] = useState<ServicePackageType>('Wash Card');
  const [name, setName] = useState('10-Wash Foam Pass (Car)');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [totalCredits, setTotalCredits] = useState('10');
  const [price, setPrice] = useState('5800');
  const [startDate, setStartDate] = useState(todayIso());
  const [expiryDate, setExpiryDate] = useState(addMonthsIso(todayIso(), 6));
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () => packages.filter((p) => typeFilter === 'All' || p.planType === typeFilter),
    [packages, typeFilter],
  );

  const activeCount = packages.filter((p) => p.status === 'Active').length;
  const totalValue = packages.reduce((s, p) => s + p.price, 0);
  const remainingVisits = packages
    .filter((p) => p.status === 'Active')
    .reduce((s, p) => s + Math.max(0, p.totalCredits - p.usedCredits), 0);

  const applyPreset = (preset: (typeof PLAN_PRESETS)[number]) => {
    setPlanType(preset.planType);
    setName(preset.name);
    setTotalCredits(String(preset.credits));
    setPrice(String(preset.price));
    setExpiryDate(addMonthsIso(startDate, preset.months));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !name.trim()) return;
    const newPkg: ServicePackagePlan = {
      id: genId('PKG'),
      planType,
      name: name.trim(),
      customerName: customerName.trim(),
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim(),
      vehicleType,
      totalCredits: Math.max(1, Number(totalCredits) || 1),
      usedCredits: 0,
      price: Math.max(0, Number(price) || 0),
      startDate,
      expiryDate,
      status: 'Active',
      notes: notes.trim(),
      redemptions: [],
    };
    onAddPackage(newPkg);
    setCustomerName('');
    setPhone('');
    setPlateNo('');
    setVehicleModel('');
    setNotes('');
    setShowNew(false);
  };

  const handleConfirmRedeem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!redeemTarget) return;
    onRedeemVisit(
      redeemTarget,
      redeemNote.trim() || `${redeemTarget.planType} visit redeemed`,
      redeemTarget.planType === 'Wash Card' && autoWashTicket,
    );
    setRedeemTarget(null);
    setRedeemNote('');
  };

  const columns: SheetColumn<ServicePackagePlan>[] = [
    { key: 'id', label: 'ID', width: 90, getValue: (r) => r.id },
    { key: 'planType', label: 'Type', width: 115, getValue: (r) => r.planType },
    { key: 'name', label: 'Plan Name', width: 210, editable: true, getValue: (r) => r.name, setValue: (r, v) => ({ ...r, name: v }) },
    { key: 'customerName', label: 'Customer', width: 145, editable: true, getValue: (r) => r.customerName, setValue: (r, v) => ({ ...r, customerName: v }) },
    { key: 'plateNo', label: 'Plate No', width: 130, editable: true, getValue: (r) => r.plateNo, setValue: (r, v) => ({ ...r, plateNo: v.toUpperCase() }) },
    { key: 'totalCredits', label: 'Total', width: 65, align: 'right', type: 'number', getValue: (r) => r.totalCredits },
    { key: 'usedCredits', label: 'Used', width: 65, align: 'right', type: 'number', getValue: (r) => r.usedCredits },
    {
      key: 'remaining',
      label: 'Left',
      width: 70,
      align: 'right',
      type: 'computed',
      formulaLabel: (row) => `=F${row}-G${row}`,
      getValue: (r) => Math.max(0, r.totalCredits - r.usedCredits),
      renderCell: (r, v) => (
        <span className={Number(v) === 0 ? 'text-slate-400 font-semibold' : 'text-emerald-800 font-bold'}>
          {v} / {r.totalCredits}
        </span>
      ),
    },
    { key: 'price', label: 'Plan Price', width: 105, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.price },
    {
      key: 'expiryDate',
      label: 'Expiry (AD / BS)',
      width: 145,
      getValue: (r) => r.expiryDate,
      renderCell: (r) => <span className="font-mono text-slate-600">{r.expiryDate} · {formatBsDate(r.expiryDate)}</span>,
    },
    {
      key: 'status',
      label: 'Status',
      width: 95,
      editable: true,
      type: 'select',
      options: ['Active', 'Exhausted', 'Expired'],
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as ServicePackagePlan['status'] }),
      renderCell: (r) => (
        <span className={r.status === 'Active' ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
          {r.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Active Cards & AMC Plans</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">{activeCount}</div>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <div className="text-xs text-slate-500">Prepaid Visits Remaining</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-0.5">{remainingVisits}</div>
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-4">
          <div className="text-xs text-slate-500">Total Package Sales Value</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {formatNpr(totalValue, sym)}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-md">
          {(['All', 'Wash Card', 'Service Bundle', 'AMC Plan'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTypeFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                typeFilter === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {key === 'All' ? `All (${packages.length})` : key}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          {t(lang, 'newPlan')}
        </button>
      </div>

      <ExcelSheetGrid
        sheetName="Packages_AMC"
        rows={filtered}
        columns={columns}
        currencySymbol={sym}
        canEdit={true}
        canDelete={canDelete}
        onUpdateRow={onUpdatePackage}
        onDeleteRow={onDeletePackage}
        renderRowActions={(pkg) => {
          const left = Math.max(0, pkg.totalCredits - pkg.usedCredits);
          return (
            <div className="inline-flex items-center gap-1">
              {pkg.status === 'Active' && left > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRedeemTarget(pkg);
                    setRedeemNote(pkg.planType === 'Wash Card' ? 'Foam Wash — Bay 1' : 'Periodic Service Check');
                    setAutoWashTicket(pkg.planType === 'Wash Card');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3 h-3" />
                  {t(lang, 'redeemVisit')}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onSendToPos({
                    customerName: pkg.customerName,
                    phone: pkg.phone,
                    plateNo: pkg.plateNo,
                    sourceRef: pkg.id,
                    items: [
                      {
                        id: genId('LN'),
                        sourceType: 'custom',
                        name: `${pkg.planType}: ${pkg.name}`,
                        qty: 1,
                        rate: pkg.price,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                title={t(lang, 'sellViaPos')}
              >
                <Receipt className="w-3 h-3" />
                POS
              </button>
              <button
                type="button"
                onClick={() => onWhatsAppPackage(pkg)}
                className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
                title="Send Balance via WhatsApp"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        }}
      />

      {/* New Package / Wash Card Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreate} className="w-full max-w-xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-700" />
                <h3 className="text-sm font-semibold text-slate-900">{t(lang, 'newPlan')}</h3>
              </div>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <div className="text-[11px] font-medium text-slate-500 mb-1.5">Quick Presets</div>
                <div className="flex flex-wrap gap-1.5">
                  {PLAN_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 border border-slate-200 rounded hover:bg-emerald-50 hover:border-emerald-300"
                    >
                      {preset.name} ({formatNpr(preset.price, sym)})
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Plan Type</span>
                  <select value={planType} onChange={(e) => setPlanType(e.target.value as ServicePackageType)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                    <option value="Wash Card">Wash Card</option>
                    <option value="Service Bundle">Service Bundle</option>
                    <option value="AMC Plan">AMC Plan</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Plan Name</span>
                  <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Customer Name</span>
                  <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="e.g. Hari Shrestha" className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Phone</span>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Plate No.</span>
                  <input value={plateNo} onChange={(e) => setPlateNo(e.target.value)} placeholder="BA 21 CHA 4401" className="w-full px-3 py-2 font-mono border border-slate-300 rounded uppercase" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Vehicle Model / Type</span>
                  <div className="flex gap-1.5">
                    <input value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="Hyundai Creta" className="flex-1 px-2.5 py-2 border border-slate-300 rounded" />
                    <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)} className="w-24 px-1.5 py-2 border border-slate-300 rounded bg-white">
                      <option>Car</option><option>SUV</option><option>Pickup</option><option>Bike</option><option>Scooter</option><option>Van</option>
                    </select>
                  </div>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Total Visits / Credits</span>
                  <input type="number" min={1} value={totalCredits} onChange={(e) => setTotalCredits(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Package Price ({sym})</span>
                  <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Start Date</span>
                  <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Expiry Date</span>
                  <input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="col-span-2 space-y-1">
                  <span className="font-medium text-slate-700">Notes / Included Benefits</span>
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Includes 2 free interior vacuums & jumpstart priority" className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-300 rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Plan</button>
            </div>
          </form>
        </div>
      )}

      {/* Redeem Visit Modal */}
      {redeemTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleConfirmRedeem} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Redeem 1 Visit — {redeemTarget.id}</h3>
              <button type="button" onClick={() => setRedeemTarget(null)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded">
                <div className="font-semibold text-slate-900">{redeemTarget.name}</div>
                <div className="text-slate-600 mt-0.5">
                  {redeemTarget.customerName} · <span className="font-mono">{redeemTarget.plateNo}</span>
                </div>
                <div className="font-mono text-emerald-800 font-semibold mt-1">
                  Remaining: {redeemTarget.totalCredits - redeemTarget.usedCredits} → {Math.max(0, redeemTarget.totalCredits - redeemTarget.usedCredits - 1)} visits
                </div>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Service / Wash Note</span>
                <input value={redeemNote} onChange={(e) => setRedeemNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              {redeemTarget.planType === 'Wash Card' && (
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={autoWashTicket} onChange={(e) => setAutoWashTicket(e.target.checked)} className="w-4 h-4 accent-emerald-700" />
                  Also add Rs. 0 prepaid ticket to Wash Center Queue
                </label>
              )}
              {redeemTarget.redemptions.length > 0 && (
                <div className="pt-2 border-t border-slate-200">
                  <div className="text-[11px] font-medium text-slate-500 mb-1">Recent Redemptions</div>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {redeemTarget.redemptions.slice(-4).reverse().map((r) => (
                      <div key={r.id} className="flex justify-between text-[11px] text-slate-600">
                        <span>{r.note}</span>
                        <span className="font-mono">{r.date}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setRedeemTarget(null)} className="px-4 py-2 font-medium text-slate-700 bg-white border border-slate-300 rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Confirm Redeem</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
