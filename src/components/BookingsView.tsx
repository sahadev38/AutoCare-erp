import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, LocateFixed, MessageCircle, Plus, Wrench } from 'lucide-react';
import {
  BookingStatus,
  ErpDatabase,
  OnlineBooking,
  RoadsideJob,
  VehicleType,
} from '../types/erp';
import { ROADSIDE_ISSUES } from '../data/seedData';
import { genId, nowTimeLabel, todayIso } from '../utils/format';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';

const HERO_IMAGE = '/src/assets/images/workshop_hero_bay_1798689405533.jpg';

interface BookingsViewProps {
  db: ErpDatabase;
  isCustomerMode: boolean;
  canDelete: boolean;
  onAddBooking: (booking: OnlineBooking) => void;
  onUpdateBooking: (booking: OnlineBooking) => void;
  onDeleteBooking: (id: string) => void;
  onAddRoadside: (job: RoadsideJob) => void;
  onConvertToJob: (booking: OnlineBooking) => void;
  onConvertToWash: (booking: OnlineBooking) => void;
  onWhatsAppBooking: (booking: OnlineBooking) => void;
  onImportFile: (file: File) => void;
}

export function BookingsView({
  db,
  isCustomerMode,
  canDelete,
  onAddBooking,
  onUpdateBooking,
  onDeleteBooking,
  onAddRoadside,
  onConvertToJob,
  onConvertToWash,
  onWhatsAppBooking,
  onImportFile,
}: BookingsViewProps) {
  const [subTab, setSubTab] = useState<'sheet' | 'portal'>(isCustomerMode ? 'portal' : 'sheet');
  const [portalMode, setPortalMode] = useState<'book' | 'sos'>('book');
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  // Booking form
  const [date, setDate] = useState(todayIso());
  const [timeSlot, setTimeSlot] = useState('10:30 AM');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [plateNo, setPlateNo] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehicleType, setVehicleType] = useState<VehicleType>('Car');
  const [serviceType, setServiceType] = useState<OnlineBooking['serviceType']>('Periodic Service');
  const [notes, setNotes] = useState('');

  // SOS form inside public portal
  const [sosIssue, setSosIssue] = useState(ROADSIDE_ISSUES[0]);
  const [sosLocation, setSosLocation] = useState('');
  const [sosCoords, setSosCoords] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);

  const captureGps = () => {
    if (!navigator.geolocation) {
      setSosCoords('GPS unavailable');
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSosCoords(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setGpsBusy(false);
      },
      () => {
        setSosCoords('Denied');
        setGpsBusy(false);
      },
      { timeout: 6000 },
    );
  };

  const MAX_BAYS_PER_SLOT = 3;
  const activeBookingsForDateSlot = (targetDate: string, targetSlot: string) =>
    db.bookings.filter((b) => b.date === targetDate && b.timeSlot === targetSlot && b.status !== 'Cancelled').length;
  const currentSlotCount = activeBookingsForDateSlot(date, timeSlot);
  const currentSlotFull = currentSlotCount >= MAX_BAYS_PER_SLOT;

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !plateNo.trim()) return;
    if (currentSlotFull) {
      setSubmittedMsg(`Slot ${timeSlot} on ${date} is full (${currentSlotCount}/${MAX_BAYS_PER_SLOT} bays booked). Please select another time slot.`);
      return;
    }
    const estMap: Record<OnlineBooking['serviceType'], number> = {
      'Periodic Service': 6500,
      'Mechanical Repair': 3000,
      'Foam / Full Wash': vehicleType === 'SUV' ? 1500 : vehicleType === 'Bike' ? 350 : 1100,
      'Parts Fitment': 2500,
      'AC / Electrical': 3200,
    };
    const newBooking: OnlineBooking = {
      id: genId('BK'),
      date,
      timeSlot,
      customerName: customerName.trim(),
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleModel: vehicleModel.trim() || vehicleType,
      vehicleType,
      serviceType,
      estimatedCost: estMap[serviceType],
      status: 'Pending',
      notes: notes.trim(),
    };
    onAddBooking(newBooking);
    setSubmittedMsg(`Booking confirmed (${newBooking.id}) for ${newBooking.date} at ${newBooking.timeSlot}. Added directly to the Online_Bookings Excel sheet.`);
    setCustomerName('');
    setPhone('');
    setPlateNo('');
    setVehicleModel('');
    setNotes('');
  };

  const handleSosSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim() || !sosLocation.trim()) return;
    const newSos: RoadsideJob = {
      id: genId('SOS'),
      date: todayIso(),
      time: nowTimeLabel(),
      customerName: customerName.trim(),
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      vehicleType,
      issue: sosIssue,
      location: sosLocation.trim(),
      coordinates: sosCoords.trim(),
      assignedTech: 'Ramesh Lama',
      recoveryVan: 'Van-01 (BA 2 KHA 419)',
      etaMin: 20,
      charge: sosIssue.includes('Towing') ? 3500 : 1500,
      status: 'Requested',
      paid: false,
      notes: notes.trim(),
    };
    onAddRoadside(newSos);
    setSubmittedMsg(`Emergency Roadside SOS logged (${newSos.id}). Our recovery team will call ${newSos.phone} shortly.`);
    setCustomerName('');
    setPhone('');
    setPlateNo('');
    setSosLocation('');
    setSosCoords('');
    setNotes('');
  };

  const columns: SheetColumn<OnlineBooking>[] = [
    { key: 'id', label: 'Booking ID', width: 95, getValue: (r) => r.id },
    { key: 'date', label: 'Date', width: 100, editable: true, type: 'date', getValue: (r) => r.date, setValue: (r, v) => ({ ...r, date: v }) },
    { key: 'timeSlot', label: 'Time Slot', width: 90, editable: true, getValue: (r) => r.timeSlot, setValue: (r, v) => ({ ...r, timeSlot: v }) },
    { key: 'customerName', label: 'Customer', width: 140, editable: true, getValue: (r) => r.customerName, setValue: (r, v) => ({ ...r, customerName: v }) },
    { key: 'phone', label: 'Phone', width: 110, editable: true, getValue: (r) => r.phone, setValue: (r, v) => ({ ...r, phone: v }) },
    { key: 'plateNo', label: 'Plate No', width: 130, editable: true, getValue: (r) => r.plateNo, setValue: (r, v) => ({ ...r, plateNo: v.toUpperCase() }) },
    { key: 'vehicleModel', label: 'Vehicle', width: 145, editable: true, getValue: (r) => r.vehicleModel, setValue: (r, v) => ({ ...r, vehicleModel: v }) },
    { key: 'serviceType', label: 'Service Type', width: 135, editable: true, type: 'select', options: ['Periodic Service', 'Mechanical Repair', 'Foam / Full Wash', 'Parts Fitment', 'AC / Electrical'], getValue: (r) => r.serviceType, setValue: (r, v) => ({ ...r, serviceType: v as OnlineBooking['serviceType'] }) },
    { key: 'estimatedCost', label: 'Est. Cost', width: 105, align: 'right', type: 'currency', editable: true, sumFooter: true, getValue: (r) => r.estimatedCost, setValue: (r, v) => ({ ...r, estimatedCost: Math.max(0, Number(v) || 0) }) },
    {
      key: 'status',
      label: 'Status',
      width: 95,
      editable: true,
      type: 'select',
      options: ['Pending', 'Confirmed', 'Converted', 'Cancelled'],
      getValue: (r) => r.status,
      setValue: (r, v) => ({ ...r, status: v as BookingStatus }),
      renderCell: (r) => (
        <span className={r.status === 'Converted' ? 'text-emerald-700 font-semibold' : r.status === 'Confirmed' ? 'text-blue-700 font-medium' : r.status === 'Cancelled' ? 'text-slate-400' : 'text-amber-700 font-semibold'}>
          {r.status}
        </span>
      ),
    },
    { key: 'notes', label: 'Notes', width: 200, editable: true, getValue: (r) => r.notes, setValue: (r, v) => ({ ...r, notes: v }) },
  ];

  const activeView = isCustomerMode ? 'portal' : subTab;

  return (
    <div className="space-y-4">
      {!isCustomerMode && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setSubTab('sheet')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors ${
                subTab === 'sheet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Bookings Sheet ({db.bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('portal')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors ${
                subTab === 'portal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Customer Booking Portal
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedMsg(null);
              setPortalMode('book');
              setSubTab('portal');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            <Plus className="w-3.5 h-3.5" />
            New Online Booking
          </button>
        </div>
      )}

      {activeView === 'sheet' ? (
        <ExcelSheetGrid
          sheetName="Online_Bookings"
          rows={db.bookings}
          columns={columns}
          currencySymbol={db.settings.currencySymbol}
          onUpdateRow={onUpdateBooking}
          onDeleteRow={onDeleteBooking}
          onImportFile={onImportFile}
          canDelete={canDelete}
          renderRowActions={(b) => (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onWhatsAppBooking(b)}
                className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
                title="Send WhatsApp Booking Confirmation"
              >
                <MessageCircle className="w-3.5 h-3.5" />
              </button>
              {b.status !== 'Converted' && b.status !== 'Cancelled' && (
                <button
                  type="button"
                  onClick={() => (b.serviceType === 'Foam / Full Wash' ? onConvertToWash(b) : onConvertToJob(b))}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                >
                  <ArrowUpRight className="w-3 h-3" />
                  {b.serviceType === 'Foam / Full Wash' ? 'To Wash' : 'To Job'}
                </button>
              )}
            </div>
          )}
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          {/* Visual Hero Column */}
          <div className="lg:col-span-5 relative min-h-[260px] bg-slate-900 flex flex-col justify-end overflow-hidden">
            <img
              src={HERO_IMAGE}
              alt="GadiCare automotive service lift, genuine parts shelves, and wash bay"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/15" />
            <div className="relative p-6 text-white space-y-2">
              <h3 className="text-2xl font-bold tracking-tight leading-tight text-balance">
                {db.settings.businessName}
              </h3>
              <p className="text-xs text-slate-200 leading-relaxed">
                {db.settings.tagline}
              </p>
              <div className="pt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-emerald-300">
                <span>{db.settings.address}</span>
                <span>SOS: {db.settings.roadsideHotline}</span>
              </div>
            </div>
          </div>

          {/* Interactive Customer Booking / SOS Form */}
          <div className="lg:col-span-7 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  {portalMode === 'book' ? 'Book Service or Wash Online' : 'Emergency Roadside Help (Bato ma Bigreko)'}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {portalMode === 'book'
                    ? 'Reserve a lift bay, spare parts fitment, or foam wash slot directly.'
                    : 'Share your landmark or GPS location for rapid towing and field mechanic dispatch.'}
                </p>
              </div>
              <div className="inline-flex p-1 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedMsg(null);
                    setPortalMode('book');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    portalMode === 'book' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Service Booking
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSubmittedMsg(null);
                    setPortalMode('sos');
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    portalMode === 'sos' ? 'bg-red-700 text-white shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Roadside SOS
                </button>
              </div>
            </div>

            {submittedMsg && (
              <div className="flex items-start gap-2.5 p-3.5 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>{submittedMsg}</span>
              </div>
            )}

            {portalMode === 'book' ? (
              <form onSubmit={handleBookingSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Your Name *</span>
                  <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full name" className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Phone Number *</span>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full px-3 py-2 font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Plate Number *</span>
                  <input required value={plateNo} onChange={(e) => setPlateNo(e.target.value)} placeholder="BA 21 CHA 4829" className="w-full px-3 py-2 font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Vehicle Model</span>
                  <input value={vehicleModel} onChange={(e) => setVehicleModel(e.target.value)} placeholder="Suzuki Swift / Hyundai Creta" className="w-full px-3 py-2 border border-slate-300 rounded" />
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
                  <span className="font-medium text-slate-700">Service Needed</span>
                  <select value={serviceType} onChange={(e) => setServiceType(e.target.value as OnlineBooking['serviceType'])} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                    <option>Periodic Service</option>
                    <option>Mechanical Repair</option>
                    <option>Foam / Full Wash</option>
                    <option>Parts Fitment</option>
                    <option>AC / Electrical</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Preferred Date</span>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Time Slot (Bay Capacity Guard)</span>
                  <select value={timeSlot} onChange={(e) => setTimeSlot(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded bg-white">
                    {['08:30 AM', '09:30 AM', '10:30 AM', '11:45 AM', '01:30 PM', '03:00 PM', '04:30 PM'].map((s) => {
                      const cnt = activeBookingsForDateSlot(date, s);
                      return (
                        <option key={s} value={s}>
                          {s} ({cnt}/{MAX_BAYS_PER_SLOT} bays{cnt >= MAX_BAYS_PER_SLOT ? ' — FULL' : ''})
                        </option>
                      );
                    })}
                  </select>
                </label>
                {currentSlotFull && (
                  <div className="sm:col-span-2 px-3 py-2 rounded border border-red-200 bg-red-50 text-red-800 text-xs font-medium">
                    All {MAX_BAYS_PER_SLOT} bays are booked for {date} at {timeSlot}. Please pick another time slot to prevent double-booking.
                  </div>
                )}
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-medium text-slate-700">Notes / Issue Details</span>
                  <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Describe symptoms, preferred oil brand, or wash extras..." className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <div className="sm:col-span-2 pt-1">
                  <button
                    type="submit"
                    disabled={currentSlotFull}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 transition-colors disabled:bg-slate-400 disabled:cursor-not-allowed"
                  >
                    <Wrench className="w-4 h-4" />
                    {currentSlotFull ? 'Slot Full — Choose Another Time' : 'Confirm Online Booking'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleSosSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Your Name *</span>
                  <input required value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Callback Phone *</span>
                  <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98XXXXXXXX" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Plate Number</span>
                  <input value={plateNo} onChange={(e) => setPlateNo(e.target.value)} placeholder="BA 19 CHA 8821" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-slate-700">Breakdown Problem</span>
                  <select value={sosIssue} onChange={(e) => setSosIssue(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                    {ROADSIDE_ISSUES.map((i) => (
                      <option key={i}>{i}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-medium text-slate-700">Where are you stuck? (Landmark / Highway) *</span>
                  <input required value={sosLocation} onChange={(e) => setSosLocation(e.target.value)} placeholder="e.g. Kalanki underpass heading toward Thankot" className="w-full px-3 py-2 border border-slate-300 rounded" />
                </label>
                <div className="sm:col-span-2 flex items-end gap-2">
                  <label className="flex-1 space-y-1">
                    <span className="font-medium text-slate-700">GPS Coordinates</span>
                    <input value={sosCoords} onChange={(e) => setSosCoords(e.target.value)} placeholder="Optional GPS pin" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
                  </label>
                  <button type="button" onClick={captureGps} disabled={gpsBusy} className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-slate-700 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200 whitespace-nowrap">
                    <LocateFixed className="w-3.5 h-3.5" />
                    {gpsBusy ? 'Finding...' : 'Share GPS'}
                  </button>
                </div>
                <div className="sm:col-span-2 pt-1">
                  <button type="submit" className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-red-700 rounded hover:bg-red-800 transition-colors">
                    Request Emergency Roadside Rescue
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
