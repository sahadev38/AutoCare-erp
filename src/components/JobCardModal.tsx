import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Camera, Check, ClipboardCheck, Copy, FileText, MessageCircle, Printer, Save, ShieldCheck, Trash2, X } from 'lucide-react';
import {
  ErpDatabase,
  InspectionChecklistItem,
  InspectionItemStatus,
  InspectionTemplateType,
  IntakePhoto,
  VehicleInspection,
  VehicleIntakeChecklist,
  WorkshopJob,
  WorkshopSettings,
} from '../types/erp';
import { formatNpr, genId, nowTimeLabel } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';
import { buildShareUrl } from '../utils/urlModes';
import { buildInspectionItems, defaultTemplateForVehicle } from '../utils/inspectionTemplates';
import { HealthReportModal } from './HealthReportModal';
import { GatePassModal } from './GatePassModal';
import { VehicleDossierModal } from './VehicleDossierModal';

interface JobCardModalProps {
  job: WorkshopJob | null;
  db?: ErpDatabase;
  settings: WorkshopSettings;
  inspectorName: string;
  onSaveIntake: (jobId: string, intake: VehicleIntakeChecklist, inspection?: VehicleInspection) => void;
  onOpenWhatsApp: (job: WorkshopJob) => void;
  onClose: () => void;
}

const FUEL_LEVELS: VehicleIntakeChecklist['fuelLevel'][] = ['E', '1/4', '1/2', '3/4', 'F'];

const BODY_ZONES = [
  'Front Bumper',
  'Rear Bumper',
  'Left Side / Doors',
  'Right Side / Doors',
  'Hood / Bonnet',
  'Roof',
  'Windshield / Glass',
  'Tires / Rims',
  'Headlights / Taillights',
  'Interior / Seats',
];

const VALUABLES_LIST = [
  'Spare Tire',
  'Jack & Tools',
  'Bluebook / Docs',
  'Audio / Dashcam',
  'Floor Mats',
  'Original Key Left',
];

const PHOTO_LABELS: IntakePhoto['label'][] = ['Damage', 'Front', 'Rear', 'Left', 'Right', 'Odometer', 'Interior', 'Other'];

async function compressImageToDataUrl(file: File, maxWidth = 680, quality = 0.65): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

export function JobCardModal({
  job,
  db,
  settings,
  inspectorName,
  onSaveIntake,
  onOpenWhatsApp,
  onClose,
}: JobCardModalProps) {
  const [fuelLevel, setFuelLevel] = useState<VehicleIntakeChecklist['fuelLevel']>('1/2');
  const [damagedZones, setDamagedZones] = useState<string[]>([]);
  const [valuables, setValuables] = useState<string[]>(['Original Key Left', 'Floor Mats']);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<IntakePhoto[]>([]);
  const [customerSignature, setCustomerSignature] = useState<string>('');
  const [nextPhotoLabel, setNextPhotoLabel] = useState<IntakePhoto['label']>('Damage');
  const [lightboxPhoto, setLightboxPhoto] = useState<IntakePhoto | null>(null);
  const [templateType, setTemplateType] = useState<InspectionTemplateType>('Car (ICE)');
  const [inspectionItems, setInspectionItems] = useState<InspectionChecklistItem[]>([]);
  const [showInspection, setShowInspection] = useState(false);
  const [showHealthReport, setShowHealthReport] = useState(false);
  const [showGatePass, setShowGatePass] = useState(false);
  const [showDossier, setShowDossier] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const trackUrl = job ? buildShareUrl('track', { job: job.id }) : '';

  useEffect(() => {
    if (!job) return;
    setFuelLevel(job.intake?.fuelLevel ?? '1/2');
    setDamagedZones(job.intake?.damagedZones ?? []);
    setValuables(job.intake?.valuables ?? ['Original Key Left', 'Floor Mats']);
    setNotes(job.intake?.notes ?? '');
    setPhotos(job.intake?.photos ?? []);
    setCustomerSignature(job.intake?.customerSignature ?? '');
    const initialTpl = job.inspection?.templateType ?? defaultTemplateForVehicle(job.vehicleType);
    setTemplateType(initialTpl);
    setInspectionItems(job.inspection?.items ?? buildInspectionItems(initialTpl));
    setShowInspection(Boolean(job.inspection));
    setLightboxPhoto(null);
    setShowGatePass(false);
    setShowDossier(false);
    setCopiedLink(false);
    setSavedNotice(false);

    const url = buildShareUrl('track', { job: job.id });
    QRCode.toDataURL(url, { width: 180, margin: 1, color: { dark: '#0F172A', light: '#FFFFFF' } })
      .then((data) => setQrDataUrl(data))
      .catch(() => setQrDataUrl(''));
  }, [job]);

  if (!job) return null;

  const toggleZone = (z: string) => {
    setDamagedZones((prev) => (prev.includes(z) ? prev.filter((x) => x !== z) : [...prev, z]));
  };

  const toggleValuable = (v: string) => {
    setValuables((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const added: IntakePhoto[] = [];
    for (const file of files.slice(0, 6)) {
      try {
        const dataUrl = await compressImageToDataUrl(file);
        added.push({
          id: genId('IMG'),
          dataUrl,
          label: nextPhotoLabel,
          caption: '',
          takenAt: `${job.date} ${nowTimeLabel()}`,
        });
      } catch {
        // Skip unreadable image
      }
    }
    if (added.length > 0) {
      setPhotos((prev) => [...prev, ...added].slice(0, 12));
    }
    e.target.value = '';
  };

  const handleTemplateSwitch = (nextTpl: InspectionTemplateType) => {
    setTemplateType(nextTpl);
    setInspectionItems(buildInspectionItems(nextTpl));
    setShowInspection(true);
  };

  const updateInspectionStatus = (id: string, status: InspectionItemStatus) => {
    setInspectionItems((prev) => prev.map((it) => (it.id === id ? { ...it, status } : it)));
  };

  const updateInspectionNote = (id: string, note: string) => {
    setInspectionItems((prev) => prev.map((it) => (it.id === id ? { ...it, note } : it)));
  };

  const handleSave = () => {
    const inspectionPayload: VehicleInspection | undefined = showInspection
      ? {
          templateType,
          items: inspectionItems,
          updatedAt: `${job.date} ${nowTimeLabel()}`,
          inspector: inspectorName,
        }
      : job.inspection;
    onSaveIntake(
      job.id,
      {
        fuelLevel,
        damagedZones,
        valuables,
        notes: notes.trim(),
        inspector: inspectorName,
        checkedAt: `${job.date} ${nowTimeLabel()}`,
        photos,
        ...(customerSignature ? { customerSignature } : {}),
      },
      inspectionPayload,
    );
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleCopyTrackUrl = async () => {
    try {
      await navigator.clipboard.writeText(trackUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore
    }
  };

  const totalCost = job.laborCost + job.partsCost;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-5 overflow-y-auto print-invoice">
      <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden my-auto print:shadow-none print:border-0">
        {/* Action Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-slate-50 border-b border-slate-200 no-print">
          <div className="text-xs font-semibold text-slate-900">
            Printable Job Card & Vehicle Intake — <span className="font-mono text-emerald-800">{job.id}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleCopyTrackUrl()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Copy QR Link'}
            </button>
            <button
              type="button"
              onClick={() => onOpenWhatsApp(job)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              <Save className="w-3.5 h-3.5" />
              {savedNotice ? 'Saved!' : 'Save Intake'}
            </button>
            <button
              type="button"
              onClick={() => setShowGatePass(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              Gate Pass
            </button>
            {db && (
              <button
                type="button"
                onClick={() => setShowDossier(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100"
              >
                <FileText className="w-3.5 h-3.5 text-blue-700" />
                Dossier
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Job Card
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-900 rounded">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Sheet Body */}
        <div className="p-5 sm:p-6 space-y-5 text-slate-900 text-xs max-h-[82vh] overflow-y-auto print:max-h-none print:overflow-visible">
          {/* Header with Live Tracking QR */}
          <div className="flex items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
            <div className="space-y-0.5">
              <div className="text-lg font-bold tracking-tight">{settings.businessName}</div>
              <div className="text-slate-600">{settings.address}</div>
              <div className="font-mono text-[11px] text-slate-600">
                Tel: {settings.phone} · SOS: {settings.roadsideHotline} · PAN/VAT: {settings.panVatNo}
              </div>
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs">
                <span className="font-bold text-slate-900">JOB CARD: {job.id}</span>
                <span className="text-slate-700">BS: {formatBsDate(job.date)}</span>
                <span className="text-slate-500">AD: {job.date}</span>
              </div>
            </div>

            <div className="text-center shrink-0">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR tracker for ${job.id}`} className="w-24 h-24 border border-slate-200 rounded p-0.5 mx-auto" />
              ) : (
                <div className="w-24 h-24 border border-dashed border-slate-300 rounded flex items-center justify-center text-[10px] text-slate-400">
                  QR Code
                </div>
              )}
              <div className="text-[10px] font-mono text-slate-600 mt-1">Scan for Live Status</div>
            </div>
          </div>

          {/* Vehicle & Customer Block */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded p-3">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Plate Number</div>
              <div className="font-mono font-bold text-sm text-slate-900 mt-0.5">{job.plateNo}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Vehicle Model</div>
              <div className="font-semibold text-slate-900 mt-0.5">{job.vehicleModel} ({job.vehicleType})</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Customer</div>
              <div className="font-semibold text-slate-900 mt-0.5">{job.customerName}</div>
              <div className="font-mono text-[11px] text-slate-600">{job.phone || '—'}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-slate-500">Odometer / Bay</div>
              <div className="font-mono font-semibold text-slate-900 mt-0.5">
                {job.odometerKm ? `${job.odometerKm.toLocaleString('en-IN')} km` : '—'}
              </div>
              <div className="text-[11px] text-slate-600">{job.bay} · {job.mechanic}</div>
            </div>
          </div>

          {/* Reported Complaint */}
          <div className="border border-slate-200 rounded p-3">
            <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 mb-1">
              Customer Complaint / Requested Work
            </div>
            <div className="text-slate-900 font-medium">{job.complaint}</div>
          </div>

          {/* Interactive Vehicle Intake Checklist */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Fuel & Damage Inspection */}
            <div className="border border-slate-200 rounded p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-600">
                  Fuel Level at Intake
                </span>
                <span className="font-mono font-bold text-emerald-800">{fuelLevel}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {FUEL_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setFuelLevel(lvl)}
                    className={`py-1.5 font-mono text-[11px] font-semibold rounded border transition-colors ${
                      fuelLevel === lvl
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-600">
                  Pre-Existing Scratches / Dents (check marked)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {BODY_ZONES.map((zone) => {
                    const marked = damagedZones.includes(zone);
                    return (
                      <label
                        key={zone}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                          marked
                            ? 'bg-amber-50 border-amber-300 text-amber-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={marked}
                          onChange={() => toggleZone(zone)}
                          className="accent-amber-600"
                        />
                        <span className="truncate">{zone}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Valuables & Inspection Notes */}
            <div className="border border-slate-200 rounded p-3 space-y-3 flex flex-col">
              <div className="space-y-1.5">
                <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-600">
                  Accessories & Valuables Checked In
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {VALUABLES_LIST.map((item) => {
                    const checked = valuables.includes(item);
                    return (
                      <label
                        key={item}
                        className={`flex items-center gap-1.5 px-2 py-1 rounded border text-[11px] cursor-pointer ${
                          checked
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-medium'
                            : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleValuable(item)}
                          className="accent-emerald-700"
                        />
                        <span className="truncate">{item}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="space-y-1 flex-1 flex flex-col pt-2 border-t border-slate-200">
                <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-600">
                  Intake Inspection Notes (Dents / Warning Lights / Items)
                </span>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Note visible scratches, cracked glass, warning lights, or customer instructions..."
                  className="w-full flex-1 px-2.5 py-1.5 text-[11px] border border-slate-300 rounded resize-none focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </label>
            </div>
          </div>

          {/* Estimated Parts & Labor Table */}
          <div className="border border-slate-200 rounded overflow-hidden">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-slate-600">
                  <th className="px-3 py-2 text-left font-semibold">Item / Work Description</th>
                  <th className="px-3 py-2 text-right font-semibold w-16">Qty</th>
                  <th className="px-3 py-2 text-right font-semibold w-28">Rate</th>
                  <th className="px-3 py-2 text-right font-semibold w-28">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-3 py-2">Workshop Labor Charge ({job.bay})</td>
                  <td className="px-3 py-2 text-right font-mono">1</td>
                  <td className="px-3 py-2 text-right font-mono">{formatNpr(job.laborCost, settings.currencySymbol)}</td>
                  <td className="px-3 py-2 text-right font-mono font-medium">{formatNpr(job.laborCost, settings.currencySymbol)}</td>
                </tr>
                {job.partsUsed.length > 0 ? (
                  job.partsUsed.map((p) => (
                    <tr key={p.partId}>
                      <td className="px-3 py-2">
                        {p.name} <span className="font-mono text-[10px] text-slate-400">{p.sku}</span>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">{p.qty}</td>
                      <td className="px-3 py-2 text-right font-mono">{formatNpr(p.unitPrice, settings.currencySymbol)}</td>
                      <td className="px-3 py-2 text-right font-mono font-medium">
                        {formatNpr(p.qty * p.unitPrice, settings.currencySymbol)}
                      </td>
                    </tr>
                  ))
                ) : job.partsCost > 0 ? (
                  <tr>
                    <td className="px-3 py-2">Spare Parts (Estimated / Consolidated)</td>
                    <td className="px-3 py-2 text-right font-mono">1</td>
                    <td className="px-3 py-2 text-right font-mono">{formatNpr(job.partsCost, settings.currencySymbol)}</td>
                    <td className="px-3 py-2 text-right font-mono font-medium">{formatNpr(job.partsCost, settings.currencySymbol)}</td>
                  </tr>
                ) : null}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 border-t border-slate-300 font-bold">
                  <td colSpan={3} className="px-3 py-2 text-right">Estimated Total (excl. VAT)</td>
                  <td className="px-3 py-2 text-right font-mono text-emerald-800 text-sm">
                    {formatNpr(totalCost, settings.currencySymbol)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Vehicle Intake Damage Photos */}
          <div className="border border-slate-200 rounded p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[10px] uppercase tracking-wider font-semibold text-slate-600">
                Intake Condition & Damage Photos ({photos.length})
              </div>
              <div className="flex items-center gap-1.5 no-print">
                <select
                  value={nextPhotoLabel}
                  onChange={(e) => setNextPhotoLabel(e.target.value as IntakePhoto['label'])}
                  className="px-2 py-1 text-[11px] border border-slate-300 rounded bg-white"
                >
                  {PHOTO_LABELS.map((lbl) => (
                    <option key={lbl} value={lbl}>{lbl}</option>
                  ))}
                </select>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  multiple
                  className="hidden"
                  onChange={(e) => void handlePhotoUpload(e)}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Add / Snap Photo
                </button>
              </div>
            </div>

            {photos.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded no-print">
                No intake photos attached yet. Snap scratches, dents, odometer reading, or bumper angles before work begins.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {photos.map((photo) => (
                  <div key={photo.id} className="border border-slate-200 rounded overflow-hidden bg-slate-50 flex flex-col">
                    <button
                      type="button"
                      onClick={() => setLightboxPhoto(photo)}
                      className="block w-full aspect-4/3 overflow-hidden bg-slate-200"
                    >
                      <img src={photo.dataUrl} alt={photo.label} className="w-full h-full object-cover" />
                    </button>
                    <div className="p-1.5 flex items-center justify-between gap-1 text-[10px]">
                      <span className="font-semibold text-slate-800 truncate">{photo.label}</span>
                      <button
                        type="button"
                        onClick={() => setPhotos((prev) => prev.filter((p) => p.id !== photo.id))}
                        className="text-slate-400 hover:text-red-600 no-print"
                        title="Remove photo"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Digital Vehicle Inspection Checklist (Car / Bike / EV) */}
          <div className="border border-slate-200 rounded p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-slate-700">
                <ClipboardCheck className="w-3.5 h-3.5 text-emerald-700" />
                Digital Multi-Point Inspection ({templateType})
              </div>
              <div className="flex flex-wrap items-center gap-1.5 no-print">
                {showInspection && (
                  <button
                    type="button"
                    onClick={() => setShowHealthReport(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold text-white bg-slate-900 rounded hover:bg-slate-800 mr-1"
                  >
                    <Printer className="w-3 h-3" />
                    Health Report
                  </button>
                )}
                {(['Car (ICE)', 'Bike / Scooter', 'EV (Electric)'] as InspectionTemplateType[]).map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => handleTemplateSwitch(tpl)}
                    className={`px-2 py-1 text-[10px] font-semibold rounded border ${
                      showInspection && templateType === tpl
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {tpl}
                  </button>
                ))}
              </div>
            </div>

            {!showInspection ? (
              <div className="py-3 text-center text-[11px] text-slate-500 border border-dashed border-slate-200 rounded no-print">
                Select a template above (<span className="font-semibold">Car (ICE)</span>, <span className="font-semibold">Bike / Scooter</span>, or <span className="font-semibold">EV (Electric)</span>) to attach a digital safety checklist.
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-3 text-[11px] font-mono">
                  <span className="text-emerald-700 font-semibold">
                    Pass: {inspectionItems.filter((i) => i.status === 'Pass').length}
                  </span>
                  <span className="text-amber-700 font-semibold">
                    Attention: {inspectionItems.filter((i) => i.status === 'Attention').length}
                  </span>
                  <span className="text-red-700 font-semibold">
                    Fail: {inspectionItems.filter((i) => i.status === 'Fail').length}
                  </span>
                  <span className="text-slate-400">
                    N/A: {inspectionItems.filter((i) => i.status === 'N/A').length}
                  </span>
                </div>
                <div className="border border-slate-200 rounded divide-y divide-slate-200 max-h-64 overflow-y-auto print:max-h-none">
                  {inspectionItems.map((item) => (
                    <div key={item.id} className="p-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-[11px]">
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] text-slate-400 mr-1.5">{item.group}</span>
                        <span className="font-medium text-slate-800">{item.label}</span>
                        {item.status !== 'Pass' && item.status !== 'N/A' && (
                          <input
                            type="text"
                            value={item.note}
                            onChange={(e) => updateInspectionNote(item.id, e.target.value)}
                            placeholder="Mechanic note / recommended repair..."
                            className="mt-1 w-full px-2 py-1 text-[10px] bg-slate-50 border border-slate-300 rounded no-print"
                          />
                        )}
                        {item.note && (
                          <div className="hidden print:block text-[10px] text-slate-600 italic mt-0.5">Note: {item.note}</div>
                        )}
                      </div>
                      <div className="inline-flex border border-slate-200 rounded overflow-hidden shrink-0">
                        {(['Pass', 'Attention', 'Fail', 'N/A'] as InspectionItemStatus[]).map((st) => {
                          const active = item.status === st;
                          const activeStyle =
                            st === 'Pass'
                              ? 'bg-emerald-700 text-white'
                              : st === 'Attention'
                              ? 'bg-amber-500 text-white'
                              : st === 'Fail'
                              ? 'bg-red-700 text-white'
                              : 'bg-slate-600 text-white';
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() => updateInspectionStatus(item.id, st)}
                              className={`px-2 py-0.5 text-[10px] font-semibold ${active ? activeStyle : 'bg-white text-slate-500 hover:bg-slate-50'}`}
                            >
                              {st === 'Attention' ? 'Warn' : st}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Digital Customer Signature Footer */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-5 text-[11px] text-slate-600">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">Customer Digital Signature</span>
                <button
                  type="button"
                  onClick={() => {
                    const canvas = sigCanvasRef.current;
                    if (canvas) {
                      const ctx = canvas.getContext('2d');
                      ctx?.clearRect(0, 0, canvas.width, canvas.height);
                    }
                    setCustomerSignature('');
                  }}
                  className="text-[10px] text-red-700 hover:underline no-print"
                >
                  Clear Signature
                </button>
              </div>
              {customerSignature ? (
                <img
                  src={customerSignature}
                  alt="Customer signature"
                  className="h-20 w-full object-contain bg-slate-50 border border-slate-300 rounded"
                />
              ) : (
                <canvas
                  ref={sigCanvasRef}
                  width={320}
                  height={80}
                  className="w-full h-20 bg-slate-50 border border-dashed border-slate-400 rounded cursor-crosshair touch-none no-print"
                  onPointerDown={(e) => {
                    const canvas = sigCanvasRef.current;
                    if (!canvas) return;
                    const rect = canvas.getBoundingClientRect();
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;
                    isDrawingRef.current = true;
                    ctx.strokeStyle = '#0f172a';
                    ctx.lineWidth = 2;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    ctx.moveTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
                  }}
                  onPointerMove={(e) => {
                    if (!isDrawingRef.current) return;
                    const canvas = sigCanvasRef.current;
                    if (!canvas) return;
                    const rect = canvas.getBoundingClientRect();
                    const ctx = canvas.getContext('2d');
                    if (!ctx) return;
                    ctx.lineTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
                    ctx.stroke();
                  }}
                  onPointerUp={() => {
                    if (!isDrawingRef.current) return;
                    isDrawingRef.current = false;
                    const canvas = sigCanvasRef.current;
                    if (canvas) setCustomerSignature(canvas.toDataURL('image/png'));
                  }}
                  onPointerLeave={() => {
                    if (!isDrawingRef.current) return;
                    isDrawingRef.current = false;
                    const canvas = sigCanvasRef.current;
                    if (canvas) setCustomerSignature(canvas.toDataURL('image/png'));
                  }}
                />
              )}
              <div className="border-t border-slate-400 pt-1">I authorize the above work and acknowledge the intake inspection.</div>
            </div>
            <div className="border-t border-slate-400 pt-2 text-right self-end">
              <div className="font-semibold text-slate-900">Service Advisor ({inspectorName})</div>
              <div className="font-mono text-[10px] text-slate-400 mt-0.5">{trackUrl}</div>
            </div>
          </div>
        </div>
      </div>

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/85 p-4 no-print"
          onClick={() => setLightboxPhoto(null)}
        >
          <div className="max-w-2xl w-full bg-white rounded-lg overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-2 bg-slate-100 border-b border-slate-200 text-xs">
              <span className="font-semibold text-slate-900">{lightboxPhoto.label} · {lightboxPhoto.takenAt}</span>
              <button type="button" onClick={() => setLightboxPhoto(null)} className="p-1 text-slate-500 hover:text-slate-900">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={lightboxPhoto.dataUrl} alt={lightboxPhoto.label} className="w-full max-h-[75vh] object-contain bg-slate-900" />
          </div>
        </div>
      )}

      {showHealthReport && (
        <HealthReportModal
          job={job}
          settings={settings}
          templateType={templateType}
          items={inspectionItems}
          inspectorName={inspectorName}
          onClose={() => setShowHealthReport(false)}
        />
      )}

      {showGatePass && (
        <GatePassModal
          job={job}
          settings={settings}
          issuedBy={inspectorName}
          onClose={() => setShowGatePass(false)}
        />
      )}

      {showDossier && db && (
        <VehicleDossierModal
          plateNo={job.plateNo}
          db={db}
          onClose={() => setShowDossier(false)}
        />
      )}
    </div>
  );
}
