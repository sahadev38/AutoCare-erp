import React, { useState } from 'react';
import { BatteryCharging, Building2, CheckCircle2, Plus, Recycle, Trash2, X } from 'lucide-react';
import {
  ComponentHealthRecord,
  ComponentHealthType,
  ErpDatabase,
  FleetContract,
  ScrapDisposalRecord,
  ScrapItemType,
} from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';

interface FleetAndLogsViewProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  onAddFleet: (contract: FleetContract) => void;
  onBillFleet: (contract: FleetContract, monthKey: string) => void;
  onDeleteFleet: (id: string) => void;
  onAddHealth: (record: ComponentHealthRecord) => void;
  onDeleteHealth: (id: string) => void;
  onAddScrap: (record: ScrapDisposalRecord, postToLedger: boolean) => void;
  onPostScrapToLedger: (record: ScrapDisposalRecord) => void;
  onDeleteScrap: (id: string) => void;
}

export function FleetAndLogsView({
  db,
  canEdit,
  canDelete,
  onAddFleet,
  onBillFleet,
  onDeleteFleet,
  onAddHealth,
  onDeleteHealth,
  onAddScrap,
  onPostScrapToLedger,
  onDeleteScrap,
}: FleetAndLogsViewProps) {
  const sym = db.settings.currencySymbol;
  const currentMonth = todayIso().slice(0, 7);
  const [subTab, setSubTab] = useState<'fleet' | 'health' | 'scrap'>('fleet');

  // Fleet modal
  const [showFleetModal, setShowFleetModal] = useState(false);
  const [fCompany, setFCompany] = useState('');
  const [fPan, setFPan] = useState('');
  const [fContact, setFContact] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fVehicles, setFVehicles] = useState('');
  const [fRetainer, setFRetainer] = useState('25000');
  const [fDiscount, setFDiscount] = useState('10');

  // Health modal
  const [showHealthModal, setShowHealthModal] = useState(false);
  const [hPlate, setHPlate] = useState('');
  const [hModel, setHModel] = useState('');
  const [hType, setHType] = useState<ComponentHealthType>('EV Battery Pack');
  const [hBrand, setHBrand] = useState('');
  const [hReading, setHReading] = useState('');
  const [hCondition, setHCondition] = useState<ComponentHealthRecord['condition']>('Good');
  const [hWarranty, setHWarranty] = useState('');

  // Scrap modal
  const [showScrapModal, setShowScrapModal] = useState(false);
  const [sType, setSType] = useState<ScrapItemType>('Used Engine Oil');
  const [sQty, setSQty] = useState('');
  const [sUnit, setSUnit] = useState('Litre');
  const [sBuyer, setSBuyer] = useState('');
  const [sAmount, setSAmount] = useState('');
  const [sPostLedger, setSPostLedger] = useState(true);

  const fleets = db.fleetContracts ?? [];
  const healthLogs = db.componentHealth ?? [];
  const scrapLogs = db.scrapLogs ?? [];

  const handleCreateFleet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fCompany.trim()) return;
    onAddFleet({
      id: genId('FLT'),
      companyName: fCompany.trim(),
      panNo: fPan.trim(),
      contactName: fContact.trim(),
      phone: fPhone.trim(),
      vehicles: fVehicles.split(',').map((v) => v.trim().toUpperCase()).filter(Boolean),
      monthlyRetainer: Number(fRetainer) || 0,
      billingDay: 5,
      discountPct: Number(fDiscount) || 0,
      lastBilledMonth: '',
      status: 'Active',
      notes: '',
    });
    setFCompany('');
    setFPan('');
    setFContact('');
    setFPhone('');
    setFVehicles('');
    setShowFleetModal(false);
  };

  const handleCreateHealth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hPlate.trim() || !hBrand.trim()) return;
    onAddHealth({
      id: genId('HLT'),
      date: todayIso(),
      plateNo: hPlate.trim().toUpperCase(),
      vehicleModel: hModel.trim(),
      componentType: hType,
      brandSerial: hBrand.trim(),
      reading: hReading.trim(),
      condition: hCondition,
      warrantyExpiry: hWarranty,
      notes: '',
    });
    setHPlate('');
    setHModel('');
    setHBrand('');
    setHReading('');
    setHWarranty('');
    setShowHealthModal(false);
  };

  const handleCreateScrap = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(sAmount) || 0;
    if (!sBuyer.trim() || !sQty.trim()) return;
    onAddScrap(
      {
        id: genId('SCR'),
        date: todayIso(),
        itemType: sType,
        qty: Number(sQty) || 0,
        unit: sUnit.trim() || 'Pcs',
        buyerName: sBuyer.trim(),
        amount: amt,
        postedToLedger: sPostLedger && amt > 0,
        notes: '',
      },
      sPostLedger && amt > 0,
    );
    setSQty('');
    setSBuyer('');
    setSAmount('');
    setShowScrapModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setSubTab('fleet')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded ${subTab === 'fleet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Building2 className="w-3.5 h-3.5" /> Fleet Contracts ({fleets.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('health')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded ${subTab === 'health' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <BatteryCharging className="w-3.5 h-3.5" /> Tyre, Battery & EV Health ({healthLogs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('scrap')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded ${subTab === 'scrap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'}`}
          >
            <Recycle className="w-3.5 h-3.5" /> Scrap & Used Oil Log ({scrapLogs.length})
          </button>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() =>
              subTab === 'fleet'
                ? setShowFleetModal(true)
                : subTab === 'health'
                ? setShowHealthModal(true)
                : setShowScrapModal(true)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <Plus className="w-3.5 h-3.5" />
            {subTab === 'fleet' ? 'New Fleet Contract' : subTab === 'health' ? 'Log Component Health' : 'Log Scrap / Oil Sale'}
          </button>
        )}
      </div>

      {/* Fleet Contracts Tab */}
      {subTab === 'fleet' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Company / PAN</th>
                  <th className="px-4 py-2.5 font-semibold">Contact</th>
                  <th className="px-4 py-2.5 font-semibold">Linked Plates</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Monthly Retainer</th>
                  <th className="px-4 py-2.5 font-semibold text-center">Disc.</th>
                  <th className="px-4 py-2.5 font-semibold">Billing ({currentMonth})</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fleets.map((f) => {
                  const billedThisMonth = f.lastBilledMonth === currentMonth;
                  return (
                    <tr key={f.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{f.companyName}</div>
                        <div className="text-[11px] font-mono text-slate-500">{f.id} · PAN: {f.panNo || '—'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div>{f.contactName}</div>
                        <div className="font-mono text-[11px] text-slate-500">{f.phone}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-700">{f.vehicles.join(', ')}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold">{formatNpr(f.monthlyRetainer, sym)}</td>
                      <td className="px-4 py-3 text-center font-mono">{f.discountPct}%</td>
                      <td className="px-4 py-3">
                        {billedThisMonth ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Billed
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">Due</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        {canEdit && !billedThisMonth && (
                          <button
                            type="button"
                            onClick={() => onBillFleet(f, currentMonth)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                          >
                            Bill Month
                          </button>
                        )}
                        {canDelete && (
                          <button type="button" onClick={() => onDeleteFleet(f.id)} className="p-1 text-slate-400 hover:text-red-700">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tyre, Battery & EV Health Tab */}
      {subTab === 'health' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Plate / Vehicle</th>
                  <th className="px-4 py-2.5 font-semibold">Component</th>
                  <th className="px-4 py-2.5 font-semibold">Brand / Serial</th>
                  <th className="px-4 py-2.5 font-semibold">Reading (SOH / V / mm)</th>
                  <th className="px-4 py-2.5 font-semibold">Condition</th>
                  <th className="px-4 py-2.5 font-semibold">Warranty</th>
                  {canDelete && <th className="px-4 py-2.5 font-semibold text-right">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {healthLogs.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-600">{h.date}</td>
                    <td className="px-4 py-2.5">
                      <div className="font-mono font-semibold text-slate-900">{h.plateNo}</div>
                      <div className="text-[11px] text-slate-500">{h.vehicleModel}</div>
                    </td>
                    <td className="px-4 py-2.5 font-medium">{h.componentType}</td>
                    <td className="px-4 py-2.5 text-slate-700">{h.brandSerial}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-900">{h.reading}</td>
                    <td className="px-4 py-2.5">
                      <span className={`font-semibold ${h.condition === 'Replace' ? 'text-red-700' : h.condition === 'Monitor' ? 'text-amber-700' : 'text-emerald-700'}`}>
                        {h.condition}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600">{h.warrantyExpiry || '—'}</td>
                    {canDelete && (
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => onDeleteHealth(h.id)} className="text-slate-400 hover:text-red-700">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Scrap & Used Oil Disposal Tab */}
      {subTab === 'scrap' && (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Material Type</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Qty</th>
                  <th className="px-4 py-2.5 font-semibold">Recycler / Buyer</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Sale Amount</th>
                  <th className="px-4 py-2.5 font-semibold">Ledger Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scrapLogs.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono text-slate-600">{s.date}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{s.itemType}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{s.qty} {s.unit}</td>
                    <td className="px-4 py-2.5 text-slate-700">{s.buyerName}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-semibold text-emerald-800">{formatNpr(s.amount, sym)}</td>
                    <td className="px-4 py-2.5">
                      {s.postedToLedger ? (
                        <span className="text-emerald-700 font-semibold">Posted</span>
                      ) : (
                        <span className="text-amber-700 font-semibold">Unposted</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                      {canEdit && !s.postedToLedger && s.amount > 0 && (
                        <button
                          type="button"
                          onClick={() => onPostScrapToLedger(s)}
                          className="px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                        >
                          Post Income
                        </button>
                      )}
                      {canDelete && (
                        <button type="button" onClick={() => onDeleteScrap(s.id)} className="p-1 text-slate-400 hover:text-red-700">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Fleet Modal */}
      {showFleetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateFleet} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">New Fleet / Corporate Contract</h3>
              <button type="button" onClick={() => setShowFleetModal(false)}><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-5 space-y-3">
              <input required value={fCompany} onChange={(e) => setFCompany(e.target.value)} placeholder="Company Name *" className="w-full px-3 py-2 border border-slate-300 rounded" />
              <div className="grid grid-cols-2 gap-2">
                <input value={fPan} onChange={(e) => setFPan(e.target.value)} placeholder="PAN / VAT No" className="px-3 py-2 font-mono border border-slate-300 rounded" />
                <input value={fPhone} onChange={(e) => setFPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 font-mono border border-slate-300 rounded" />
              </div>
              <input value={fContact} onChange={(e) => setFContact(e.target.value)} placeholder="Contact Person" className="w-full px-3 py-2 border border-slate-300 rounded" />
              <input value={fVehicles} onChange={(e) => setFVehicles(e.target.value)} placeholder="Plates (comma-separated: BA 2 KHA 1111, ...)" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              <div className="grid grid-cols-2 gap-2">
                <input type="number" value={fRetainer} onChange={(e) => setFRetainer(e.target.value)} placeholder="Monthly Retainer" className="px-3 py-2 font-mono border border-slate-300 rounded" />
                <input type="number" value={fDiscount} onChange={(e) => setFDiscount(e.target.value)} placeholder="Discount %" className="px-3 py-2 font-mono border border-slate-300 rounded" />
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowFleetModal(false)} className="px-3 py-1.5 border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Contract</button>
            </div>
          </form>
        </div>
      )}

      {/* Health Modal */}
      {showHealthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateHealth} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Log Tyre / Battery / EV Health</h3>
              <button type="button" onClick={() => setShowHealthModal(false)}><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input required value={hPlate} onChange={(e) => setHPlate(e.target.value)} placeholder="Plate No *" className="px-3 py-2 font-mono border border-slate-300 rounded" />
                <input value={hModel} onChange={(e) => setHModel(e.target.value)} placeholder="Vehicle Model" className="px-3 py-2 border border-slate-300 rounded" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select value={hType} onChange={(e) => setHType(e.target.value as ComponentHealthType)} className="px-3 py-2 border border-slate-300 rounded">
                  <option>EV Battery Pack</option>
                  <option>12V Battery</option>
                  <option>Tyre</option>
                </select>
                <select value={hCondition} onChange={(e) => setHCondition(e.target.value as ComponentHealthRecord['condition'])} className="px-3 py-2 border border-slate-300 rounded">
                  <option>Good</option>
                  <option>Monitor</option>
                  <option>Replace</option>
                </select>
              </div>
              <input required value={hBrand} onChange={(e) => setHBrand(e.target.value)} placeholder="Brand & Serial No *" className="w-full px-3 py-2 border border-slate-300 rounded" />
              <input value={hReading} onChange={(e) => setHReading(e.target.value)} placeholder="Reading (e.g. SOH 95%, 12.6V, Tread 4.5mm)" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              <label className="block space-y-1">
                <span className="text-slate-600">Warranty Expiry (optional)</span>
                <input type="date" value={hWarranty} onChange={(e) => setHWarranty(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowHealthModal(false)} className="px-3 py-1.5 border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Record</button>
            </div>
          </form>
        </div>
      )}

      {/* Scrap Modal */}
      {showScrapModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleCreateScrap} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Log Scrap Metal / Used Oil Disposal</h3>
              <button type="button" onClick={() => setShowScrapModal(false)}><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="p-5 space-y-3">
              <select value={sType} onChange={(e) => setSType(e.target.value as ScrapItemType)} className="w-full px-3 py-2 border border-slate-300 rounded">
                <option>Used Engine Oil</option>
                <option>Scrap Metal</option>
                <option>Old Batteries</option>
                <option>Old Tyres</option>
                <option>Filters / Misc</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input required type="number" step="any" value={sQty} onChange={(e) => setSQty(e.target.value)} placeholder="Qty *" className="px-3 py-2 font-mono border border-slate-300 rounded" />
                <input value={sUnit} onChange={(e) => setSUnit(e.target.value)} placeholder="Unit (Litre/Kg/Pcs)" className="px-3 py-2 border border-slate-300 rounded" />
              </div>
              <input required value={sBuyer} onChange={(e) => setSBuyer(e.target.value)} placeholder="Buyer / Recycler Name *" className="w-full px-3 py-2 border border-slate-300 rounded" />
              <input type="number" value={sAmount} onChange={(e) => setSAmount(e.target.value)} placeholder={`Sale Amount (${sym})`} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" checked={sPostLedger} onChange={(e) => setSPostLedger(e.target.checked)} className="rounded border-slate-300" />
                Post sale income directly to Accounting_Ledger
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowScrapModal(false)} className="px-3 py-1.5 border border-slate-300 rounded bg-white">Cancel</button>
              <button type="submit" className="px-4 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Log</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
