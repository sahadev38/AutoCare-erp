import React, { useState } from 'react';
import { ArrowRight, MessageCircle, Plus, Receipt, X } from 'lucide-react';
import {
  ErpDatabase,
  PosLineItem,
  VehicleType,
  WashStatus,
  WashTicket,
} from '../types/erp';
import { WASH_PACKAGES } from '../data/seedData';
import { formatNpr, genId, nowTimeLabel, todayIso } from '../utils/format';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';

interface WashCenterViewProps {
  db: ErpDatabase;
  canDelete: boolean;
  onAddWash: (ticket: WashTicket) => void;
  onUpdateWash: (ticket: WashTicket) => void;
  onDeleteWash: (id: string) => void;
  onImportFile: (file: File) => void;
  onWhatsAppWash: (ticket: WashTicket) => void;
  onSendToPos: (payload: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  }) => void;
}

const BAYS: WashTicket['bay'][] = ['Bay 1 (Foam)', 'Bay 2 (Detail)', 'Bay 3 (Underbody/Bike)'];
const STATUS_ORDER: WashStatus[] = ['Queued', 'Washing', 'Drying', 'Ready', 'Paid'];

export function WashCenterView({
  db,
  canDelete,
  onAddWash,
  onUpdateWash,
  onDeleteWash,
  onImportFile,
  onWhatsAppWash,
  onSendToPos,
}: WashCenterViewProps) {
  const [showNew, setShowNew] = useState(false);
  const [plateNo, setPlateNo] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [bay, setBay] = useState<WashTicket['bay']>('Bay 1 (Foam)');
  const [packageName, setPackageName] = useState<WashTicket['packageName']>('Foam Wash');

  const computedPrice = WASH_PACKAGES.find((p) => p.name === packageName)?.prices[vehicleType] ?? 700;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plateNo.trim()) return;
    onAddWash({
      id: genId('WSH'),
      date: todayIso(),
      time: nowTimeLabel(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim() || vehicleType,
      vehicleType,
      customerName: customerName.trim() || 'Walk-in Wash',
      phone: phone.trim(),
      bay,
      packageName,
      operator: 'Prakash Magar',
      price: computedPrice,
      status: 'Queued',
    });
    setPlateNo('');
    setVehicleModel('');
    setCustomerName('');
    setPhone('');
    setShowNew(false);
  };

  const advanceStatus = (t: WashTicket) => {
    const idx = STATUS_ORDER.indexOf(t.status);
    if (idx >= 0 && idx < STATUS_ORDER.length - 1) {
      onUpdateWash({ ...t, status: STATUS_ORDER[idx + 1] });
    }
  };

  const columns: SheetColumn<WashTicket>[] = [
    { key: 'id', label: 'Token', width: 95, getValue: (r) => r.id },
    { key: 'date', label: 'Date', width: 95, getValue: (r) => r.date },
    { key: 'time', label: 'In Time', width: 85, getValue: (r) => r.time },
    { key: 'plateNo', label: 'Plate No', width: 135, editable: true, getValue: (r) => r.plateNo, setValue: (r, v) => ({ ...r, plateNo: v.toUpperCase() }) },
    { key: 'vehicleModel', label: 'Vehicle', width: 140, editable: true, getValue: (r) => r.vehicleModel, setValue: (r, v) => ({ ...r, vehicleModel: v }) },
    { key: 'bay', label: 'Wash Bay', width: 145, editable: true, type: 'select', options: BAYS, getValue: (r) => r.bay, setValue: (r, v) => ({ ...r, bay: v as WashTicket['bay'] }) },
    { key: 'packageName', label: 'Package', width: 150, editable: true, type: 'select', options: WASH_PACKAGES.map((p) => p.name), getValue: (r) => r.packageName, setValue: (r, v) => ({ ...r, packageName: v as WashTicket['packageName'] }) },
    { key: 'customerName', label: 'Customer', width: 130, editable: true, getValue: (r) => r.customerName, setValue: (r, v) => ({ ...r, customerName: v }) },
    { key: 'operator', label: 'Operator', width: 120, editable: true, getValue: (r) => r.operator, setValue: (r, v) => ({ ...r, operator: v }) },
    { key: 'price', label: 'Rate', width: 100, align: 'right', type: 'currency', editable: true, sumFooter: true, getValue: (r) => r.price, setValue: (r, v) => ({ ...r, price: Math.max(0, Number(v) || 0) }) },
    {
      key: 'status',
      label: 'Status',
      width: 95,
      editable: true,
      type: 'select',
      options: STATUS_ORDER,
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as WashStatus }),
      renderCell: (r) => (
        <span className={r.status === 'Ready' || r.status === 'Paid' ? 'text-emerald-700 font-semibold' : r.status === 'Washing' ? 'text-blue-700 font-semibold' : 'text-amber-700 font-medium'}>
          {r.status}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Live Bay Overview Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {BAYS.map((bayName) => {
          const active = db.wash.find((w) => w.bay === bayName && w.status !== 'Paid');
          return (
            <div key={bayName} className="bg-white border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{bayName}</span>
                <span className={active ? 'text-blue-700 font-medium' : 'text-slate-400'}>
                  {active ? active.status : 'Idle'}
                </span>
              </div>
              {active ? (
                <div>
                  <div className="font-mono text-sm font-semibold text-slate-900">{active.plateNo}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {active.vehicleModel} · {active.packageName}
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-emerald-800">
                      {formatNpr(active.price, db.settings.currencySymbol)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onWhatsAppWash(active)}
                        className="p-1.5 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
                        title="Send WhatsApp Status"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                      {active.status !== 'Ready' ? (
                        <button
                          type="button"
                          onClick={() => advanceStatus(active)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-800 bg-slate-100 rounded hover:bg-slate-200"
                        >
                          Next Stage <ArrowRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            onSendToPos({
                              customerName: active.customerName,
                              phone: active.phone,
                              plateNo: active.plateNo,
                              sourceRef: active.id,
                              items: [
                                {
                                  id: genId('LN'),
                                  sourceType: 'wash',
                                  name: `${active.packageName} (${active.vehicleType})`,
                                  qty: 1,
                                  rate: active.price,
                                },
                              ],
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800"
                        >
                          <Receipt className="w-3 h-3" /> Send to POS
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-slate-400 py-3">Bay ready for next vehicle.</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
        >
          <Plus className="w-3.5 h-3.5" />
          New Wash Token
        </button>
      </div>

      <ExcelSheetGrid
        sheetName="Wash_Queue"
        rows={db.wash}
        columns={columns}
        currencySymbol={db.settings.currencySymbol}
        onUpdateRow={onUpdateWash}
        onDeleteRow={onDeleteWash}
        onImportFile={onImportFile}
        canDelete={canDelete}
        renderRowActions={(w) => (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onWhatsAppWash(w)}
              className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
              title="Send WhatsApp Status"
            >
              <MessageCircle className="w-3.5 h-3.5" />
            </button>
            {w.status !== 'Paid' && (
              <button
                type="button"
                onClick={() => advanceStatus(w)}
                className="px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
              >
                Next
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onSendToPos({
                  customerName: w.customerName,
                  phone: w.phone,
                  plateNo: w.plateNo,
                  sourceRef: w.id,
                  items: [
                    {
                      id: genId('LN'),
                      sourceType: 'wash',
                      name: `${w.packageName} (${w.vehicleType})`,
                      qty: 1,
                      rate: w.price,
                    },
                  ],
                })
              }
              className="px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
            >
              Bill
            </button>
          </div>
        )}
      />

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleAdd} className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Issue Wash Center Token</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3.5 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Plate Number *</span>
                <input required value={plateNo} onChange={(e) => setPlateNo(e.target.value)} placeholder="BAGMATI-01-028..." className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Model</span>
                <input value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="Fortuner / MT-15" className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Vehicle Type</span>
                <select value={vehicleType} onChange={(e) => setVehicleType(e.target.value as VehicleType)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Wash Bay</span>
                <select value={bay} onChange={(e) => setBay(e.target.value as WashTicket['bay'])} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {BAYS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Wash Package</span>
                <select value={packageName} onChange={(e) => setPackageName(e.target.value as WashTicket['packageName'])} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {WASH_PACKAGES.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name} — {formatNpr(p.prices[vehicleType] ?? 700)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Customer Name</span>
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <div className="col-span-2 flex items-center justify-between pt-2 border-t border-slate-200 font-mono">
                <span className="text-slate-600">Auto-Calculated Rate</span>
                <span className="text-base font-bold text-emerald-800">{formatNpr(computedPrice)}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                Add to Wash Queue
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
