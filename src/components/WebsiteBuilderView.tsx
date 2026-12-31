import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  ImagePlus,
  LocateFixed,
  Monitor,
  PencilLine,
  Plus,
  Search,
  ShoppingBag,
  Smartphone,
  Tablet,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CustomWebsiteSection,
  ErpDatabase,
  GalleryPhoto,
  OnlineBooking,
  PartItem,
  PosLineItem,
  RoadsideJob,
  StorefrontConfig,
  StorefrontSectionId,
  VehicleType,
} from '../types/erp';
import { ROADSIDE_ISSUES, WASH_PACKAGES } from '../data/seedData';
import { formatNpr, genId, nowTimeLabel, todayIso } from '../utils/format';
import { buildShareUrl } from '../utils/urlModes';

interface WebsiteBuilderViewProps {
  db: ErpDatabase;
  isCustomerMode: boolean;
  onUpdateStorefront: (next: StorefrontConfig) => void;
  onPublishStorefront: (next: StorefrontConfig) => void;
  onAddBooking: (booking: OnlineBooking) => void;
  onAddRoadside: (sos: RoadsideJob) => void;
  onSendPartsToPos?: (payload: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  }) => void;
  onOpenDisplayBoard: () => void;
}

const SECTION_LABELS: Record<string, string> = {
  hero: 'Hero Banner',
  tracker: 'Live Job Status Lookup',
  services: 'Workshop Services',
  parts: 'Genuine Parts Store',
  wash: 'Wash Center Rates',
  gallery: 'Photo Gallery',
  roadside: 'Roadside SOS Banner',
  testimonials: 'Customer Reviews',
  contact: 'Hours & Location Footer',
};

const ACCENT_PRESETS = [
  { label: 'Forest Green', hex: '#15803D' },
  { label: 'Workshop Slate', hex: '#0F172A' },
  { label: 'Deep Navy', hex: '#1D4ED8' },
  { label: 'Burnt Amber', hex: '#B45309' },
  { label: 'Rescue Red', hex: '#B91C1C' },
];

export function WebsiteBuilderView({
  db,
  isCustomerMode,
  onUpdateStorefront,
  onPublishStorefront,
  onAddBooking,
  onAddRoadside,
  onSendPartsToPos,
  onOpenDisplayBoard,
}: WebsiteBuilderViewProps) {
  const [builderTab, setBuilderTab] = useState<'sections' | 'design' | 'content' | 'gallery'>('sections');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [fullPreview, setFullPreview] = useState(isCustomerMode);
  const [publishedFlash, setPublishedFlash] = useState(false);
  const [copiedStoreUrl, setCopiedStoreUrl] = useState(false);

  const [plateSearch, setPlateSearch] = useState('');
  const [partsSearch, setPartsSearch] = useState('');
  const [cart, setCart] = useState<Array<{ part: PartItem; qty: number }>>([]);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<GalleryPhoto | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Customer form inputs
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custPlate, setCustPlate] = useState('');
  const [custVehicle, setCustVehicle] = useState('');
  const [custType, setCustType] = useState<VehicleType>('Car');
  const [custService, setCustService] = useState<OnlineBooking['serviceType']>('Periodic Service');
  const [custDate, setCustDate] = useState(todayIso());
  const [sosIssue, setSosIssue] = useState(ROADSIDE_ISSUES[0]);
  const [sosLoc, setSosLoc] = useState('');
  const [sosCoords, setSosCoords] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);

  const heroUploadRef = useRef<HTMLInputElement | null>(null);
  const galleryUploadRef = useRef<HTMLInputElement | null>(null);

  const sf = db.storefront;
  const gallery = sf.gallery ?? [];
  const customSections = sf.customSections ?? [];

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((prev) => (prev === msg ? null : prev)), 4000);
  };

  const updateField = <K extends keyof StorefrontConfig>(key: K, val: StorefrontConfig[K]) => {
    onUpdateStorefront({ ...sf, [key]: val });
  };

  const moveSection = (id: StorefrontSectionId, dir: -1 | 1) => {
    const idx = sf.sectionOrder.indexOf(id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= sf.sectionOrder.length) return;
    const nextOrder = [...sf.sectionOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(nextIdx, 0, moved);
    updateField('sectionOrder', nextOrder);
  };

  const toggleSection = (id: StorefrontSectionId) => {
    updateField('enabledSections', {
      ...sf.enabledSections,
      [id]: !sf.enabledSections[id],
    });
  };

  const handleAddCustomSection = () => {
    const newSec: CustomWebsiteSection = {
      id: `custom-${genId('SEC')}`,
      title: 'Featured Workshop Promise',
      subtitle: 'Custom Section',
      body: 'Add your warranty details, fleet maintenance offers, seasonal monsoon checkup promos, or EV charging announcements.',
      ctaLabel: 'Book Appointment',
      ctaAction: 'book',
      align: 'left',
      theme: 'muted',
    };
    const nextCustom = [...customSections, newSec];
    const contactIdx = sf.sectionOrder.indexOf('contact');
    const nextOrder = [...sf.sectionOrder];
    if (contactIdx >= 0) nextOrder.splice(contactIdx, 0, newSec.id);
    else nextOrder.push(newSec.id);
    onUpdateStorefront({
      ...sf,
      customSections: nextCustom,
      sectionOrder: nextOrder,
      enabledSections: { ...sf.enabledSections, [newSec.id]: true },
    });
    setBuilderTab('content');
  };

  const removeCustomSection = (id: string) => {
    onUpdateStorefront({
      ...sf,
      customSections: customSections.filter((s) => s.id !== id),
      sectionOrder: sf.sectionOrder.filter((s) => s !== id),
    });
  };

  const handleHeroImageUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') updateField('heroImage', reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleGalleryUpload = (files: FileList) => {
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const item: GalleryPhoto = {
            id: genId('GAL'),
            url: reader.result,
            title: file.name.replace(/\.[^.]+$/, ''),
            caption: 'Workshop & service showcase',
          };
          onUpdateStorefront({
            ...sf,
            gallery: [...(sf.gallery ?? []), item],
            sectionOrder: sf.sectionOrder.includes('gallery') ? sf.sectionOrder : [...sf.sectionOrder, 'gallery'],
            enabledSections: { ...sf.enabledSections, gallery: true },
          });
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handlePublish = () => {
    onPublishStorefront({
      ...sf,
      published: true,
      lastPublished: `${todayIso()} ${nowTimeLabel()}`,
    });
    setPublishedFlash(true);
    setTimeout(() => setPublishedFlash(false), 2500);
  };

  const addServiceCard = () => {
    updateField('services', [
      ...sf.services,
      {
        id: genId('SRV'),
        title: 'New Workshop Service',
        subtitle: 'Category · Tagline',
        priceLabel: 'From Rs. 1,500',
        description: 'Describe what this package includes for customers.',
      },
    ]);
  };

  const trackedResults = useMemo(() => {
    const q = plateSearch.trim().toLowerCase();
    if (!q) return [];
    const out: Array<{ id: string; plateNo: string; vehicle: string; source: string; status: string; bay: string }> = [];
    db.jobs.forEach((j) => {
      if (j.plateNo.toLowerCase().includes(q) || j.id.toLowerCase().includes(q)) {
        out.push({ id: j.id, plateNo: j.plateNo, vehicle: j.vehicleModel, source: 'Workshop', status: j.status, bay: j.bay });
      }
    });
    db.wash.forEach((w) => {
      if (w.plateNo.toLowerCase().includes(q) || w.id.toLowerCase().includes(q)) {
        out.push({ id: w.id, plateNo: w.plateNo, vehicle: w.vehicleModel, source: 'Wash Bay', status: w.status, bay: w.bay });
      }
    });
    db.roadside.forEach((r) => {
      if (r.plateNo.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)) {
        out.push({ id: r.id, plateNo: r.plateNo, vehicle: r.vehicleType, source: 'Roadside SOS', status: r.status, bay: r.location });
      }
    });
    return out;
  }, [plateSearch, db.jobs, db.wash, db.roadside]);

  const frontstoreParts = useMemo(() => {
    const q = partsSearch.trim().toLowerCase();
    return db.parts
      .filter((p) => p.stockQty > 0)
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q))
      .slice(0, 8);
  }, [db.parts, partsSearch]);

  const addToCart = (part: PartItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.part.id === part.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: Math.min(part.stockQty, next[idx].qty + 1) };
        return next;
      }
      return [...prev, { part, qty: 1 }];
    });
  };

  const cartTotal = cart.reduce((s, c) => s + c.part.sellPrice * c.qty, 0);
  const cartCount = cart.reduce((s, c) => s + c.qty, 0);

  const submitPartOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim() || cart.length === 0) return;
    const summary = cart.map((c) => `${c.part.name} × ${c.qty}`).join(', ');
    onAddBooking({
      id: genId('ORD'),
      date: todayIso(),
      timeSlot: 'Storefront Order',
      customerName: custName.trim(),
      phone: custPhone.trim(),
      plateNo: custPlate.trim().toUpperCase() || 'PARTS PICKUP',
      vehicleModel: custVehicle.trim() || 'Online Parts Order',
      vehicleType: 'Car',
      serviceType: 'Parts Fitment',
      estimatedCost: cartTotal,
      status: 'Pending',
      notes: `Frontstore Order: ${summary}`,
    });
    void onSendPartsToPos;
    setCart([]);
    setOrderModalOpen(false);
    setCustName('');
    setCustPhone('');
    setCustPlate('');
    showFeedback('Parts order received and logged directly into the Online_Bookings Excel sheet.');
  };

  const submitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim() || !custPlate.trim()) return;
    onAddBooking({
      id: genId('BK'),
      date: custDate,
      timeSlot: '10:30 AM',
      customerName: custName.trim(),
      phone: custPhone.trim(),
      plateNo: custPlate.trim().toUpperCase(),
      vehicleModel: custVehicle.trim() || custType,
      vehicleType: custType,
      serviceType: custService,
      estimatedCost: custService === 'Foam / Full Wash' ? 1100 : 4500,
      status: 'Pending',
      notes: 'Booked from GadiCare Frontstore Website',
    });
    setBookModalOpen(false);
    setCustName('');
    setCustPhone('');
    setCustPlate('');
    setCustVehicle('');
    showFeedback('Service booking confirmed! Added directly to Online_Bookings sheet.');
  };

  const submitSos = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim() || !sosLoc.trim()) return;
    onAddRoadside({
      id: genId('SOS'),
      date: todayIso(),
      time: nowTimeLabel(),
      customerName: custName.trim(),
      phone: custPhone.trim(),
      plateNo: custPlate.trim().toUpperCase(),
      vehicleType: custType,
      issue: sosIssue,
      location: sosLoc.trim(),
      coordinates: sosCoords.trim(),
      assignedTech: 'Ramesh Lama',
      recoveryVan: 'Van-01 (BA 2 KHA 419)',
      etaMin: 20,
      charge: sosIssue.includes('Towing') ? 3500 : 1500,
      status: 'Requested',
      paid: false,
      notes: 'Requested via Public Frontstore Website',
    });
    setSosModalOpen(false);
    setCustName('');
    setCustPhone('');
    setCustPlate('');
    setSosLoc('');
    setSosCoords('');
    showFeedback('Emergency Roadside SOS dispatched!');
  };

  const grabGps = () => {
    if (!navigator.geolocation) return;
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setSosCoords(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        setGpsBusy(false);
      },
      () => setGpsBusy(false),
      { timeout: 6000 },
    );
  };

  const showPreviewFull = isCustomerMode || fullPreview;
  const previewMaxWidth =
    showPreviewFull || viewport === 'desktop'
      ? 'w-full'
      : viewport === 'tablet'
        ? 'max-w-[768px] mx-auto'
        : 'max-w-[390px] mx-auto';

  const getSectionLabel = (id: string) => {
    if (SECTION_LABELS[id]) return SECTION_LABELS[id];
    const custom = customSections.find((c) => c.id === id);
    return custom ? `Custom: ${custom.title}` : id;
  };

  const renderSection = (id: StorefrontSectionId) => {
    if (sf.enabledSections[id] === false) return null;

    if (id.startsWith('custom-')) {
      const custom = customSections.find((c) => c.id === id);
      if (!custom) return null;
      const bg =
        custom.theme === 'dark'
          ? 'bg-slate-900 text-white'
          : custom.theme === 'muted'
            ? 'bg-slate-50 text-slate-900 border-b border-slate-200'
            : 'bg-white text-slate-900 border-b border-slate-200';
      return (
        <section key={custom.id} className={`px-6 sm:px-10 py-12 ${bg}`}>
          <div className={`max-w-3xl space-y-3 ${custom.align === 'center' ? 'mx-auto text-center' : ''}`}>
            {custom.subtitle && (
              <div className={`text-xs font-medium ${custom.theme === 'dark' ? 'text-emerald-400' : 'text-slate-500'}`}>
                {custom.subtitle}
              </div>
            )}
            <h3 className="text-2xl font-bold tracking-tight text-balance">{custom.title}</h3>
            <p className={`text-sm leading-relaxed ${custom.theme === 'dark' ? 'text-slate-300' : 'text-slate-600'}`}>
              {custom.body}
            </p>
            {custom.ctaAction !== 'none' && custom.ctaLabel && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => {
                    if (custom.ctaAction === 'book') setBookModalOpen(true);
                    else if (custom.ctaAction === 'sos') setSosModalOpen(true);
                    else if (custom.ctaAction === 'display') onOpenDisplayBoard();
                  }}
                  style={{ backgroundColor: sf.accentColor }}
                  className="px-5 py-2 text-xs font-semibold text-white rounded hover:opacity-95"
                >
                  {custom.ctaLabel}
                </button>
              </div>
            )}
          </div>
        </section>
      );
    }

    switch (id) {
      case 'hero':
        return (
          <section key="hero" className="relative bg-slate-900 text-white overflow-hidden">
            <img src={sf.heroImage} alt={sf.brandTitle} referrerPolicy="no-referrer" className="absolute inset-0 w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/70 to-slate-950/35" />
            <div className="relative px-6 sm:px-10 py-14 sm:py-20 max-w-3xl space-y-4">
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.12] text-balance">{sf.heroHeadline}</h2>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">{sf.heroSubheadline}</p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => setBookModalOpen(true)} style={{ backgroundColor: sf.accentColor }} className="px-5 py-2.5 text-sm font-semibold text-white rounded hover:opacity-95 whitespace-nowrap">
                  {sf.heroCtaLabel}
                </button>
                <button type="button" onClick={onOpenDisplayBoard} className="px-5 py-2.5 text-sm font-medium text-white bg-white/10 border border-white/30 rounded hover:bg-white/20 whitespace-nowrap">
                  {sf.heroSecondaryCta}
                </button>
              </div>
            </div>
          </section>
        );

      case 'tracker':
        return (
          <section key="tracker" className="px-6 sm:px-10 py-10 bg-slate-50 border-b border-slate-200">
            <div className="max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-slate-900">Live Vehicle Job Status Lookup</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Enter your plate number (e.g. <span className="font-mono">BA 17 CHA 2219</span>) or Job ID to check live progress.
                  </p>
                </div>
                <button type="button" onClick={onOpenDisplayBoard} className="inline-flex items-center gap-1 text-xs font-medium hover:underline" style={{ color: sf.accentColor }}>
                  Waiting Lounge TV Board <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input type="text" value={plateSearch} onChange={(e) => setPlateSearch(e.target.value)} placeholder="Type plate number or Job ID (JC-101, WSH-401, SOS-301)..." className="w-full pl-9 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded" />
              </div>
              {plateSearch.trim() !== '' && (
                <div className="bg-white border border-slate-200 rounded divide-y divide-slate-100">
                  {trackedResults.length === 0 ? (
                    <div className="px-4 py-5 text-xs text-slate-500">No active job matched &ldquo;{plateSearch}&rdquo;.</div>
                  ) : (
                    trackedResults.map((res) => (
                      <div key={res.id} className="px-4 py-3 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="font-mono font-bold text-slate-900">{res.plateNo} · {res.id}</div>
                          <div className="text-slate-500 mt-0.5">{res.source} · {res.vehicle} · {res.bay}</div>
                        </div>
                        <span className="font-semibold" style={{ color: res.status === 'Ready' || res.status === 'Resolved' ? sf.accentColor : '#B45309' }}>
                          {res.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </section>
        );

      case 'services':
        return (
          <section key="services" className="px-6 sm:px-10 py-12 bg-white border-b border-slate-200 space-y-6">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Workshop & Servicing Packages</h3>
              <p className="text-xs text-slate-500 mt-1">Transparent rates billed directly from our workshop job cards.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {sf.services.map((srv) => (
                <div key={srv.id} className="border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3 bg-white">
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-slate-500">{srv.subtitle}</div>
                    <h4 className="text-sm font-bold text-slate-900">{srv.title}</h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{srv.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="font-mono text-xs font-bold" style={{ color: sf.accentColor }}>{srv.priceLabel}</span>
                    <button type="button" onClick={() => setBookModalOpen(true)} className="text-xs font-medium text-slate-700 hover:text-slate-950 underline underline-offset-2">Book</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );

      case 'parts':
        return (
          <section key="parts" className="px-6 sm:px-10 py-12 bg-slate-50 border-b border-slate-200 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold text-slate-900">Genuine Spare Parts Frontstore</h3>
                <p className="text-xs text-slate-500 mt-1">Live inventory synced directly from Parts_Inventory.</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input type="text" value={partsSearch} onChange={(e) => setPartsSearch(e.target.value)} placeholder="Filter oil, brakes..." className="w-44 pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded" />
                </div>
                {cartCount > 0 && (
                  <button type="button" onClick={() => setOrderModalOpen(true)} style={{ backgroundColor: sf.accentColor }} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white rounded whitespace-nowrap">
                    <ShoppingBag className="w-3.5 h-3.5" /> Cart ({cartCount}) · {formatNpr(cartTotal)}
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {frontstoreParts.map((part) => (
                <div key={part.id} className="bg-white border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-[11px] text-slate-500 font-mono">{part.brand} · {part.category}</div>
                    <div className="text-sm font-semibold text-slate-900 mt-1 leading-snug">{part.name}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{part.compatibleModel}</div>
                  </div>
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div>
                      <div className="font-mono text-sm font-bold text-slate-900 tabular-nums">{formatNpr(part.sellPrice, db.settings.currencySymbol)}</div>
                      <div className="text-[11px] text-slate-400">{part.stockQty} in stock</div>
                    </div>
                    <button type="button" onClick={() => addToCart(part)} className="px-3 py-1.5 text-xs font-semibold border border-slate-300 text-slate-800 rounded hover:bg-slate-100">+ Add</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );

      case 'wash':
        return (
          <section key="wash" className="px-6 sm:px-10 py-12 bg-white border-b border-slate-200 space-y-4">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Foam Wash & Detailing Rate Card</h3>
              <p className="text-xs text-slate-500 mt-1">3 dedicated wash bays for bikes, sedans, SUVs, and pickups.</p>
            </div>
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Package</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Bike / Scooter</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Car / Hatchback</th>
                    <th className="px-4 py-2.5 font-semibold text-right">SUV / Pickup</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {WASH_PACKAGES.map((pkg) => (
                    <tr key={pkg.name}>
                      <td className="px-4 py-2.5 font-sans font-medium text-slate-900">{pkg.name}</td>
                      <td className="px-4 py-2.5 text-right text-slate-700">{formatNpr(pkg.prices.Bike)}</td>
                      <td className="px-4 py-2.5 text-right text-slate-700">{formatNpr(pkg.prices.Car)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-900">{formatNpr(pkg.prices.SUV)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );

      case 'gallery':
        return (
          <section key="gallery" className="px-6 sm:px-10 py-12 bg-slate-50 border-b border-slate-200 space-y-5">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Workshop & Detailing Gallery</h3>
              <p className="text-xs text-slate-500 mt-1">Before/after wash bays, lift stations, and genuine parts stockroom.</p>
            </div>
            {gallery.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 bg-white border border-dashed border-slate-300 rounded">
                Upload photos inside the Gallery tab of the builder to showcase your facility.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {gallery.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightboxPhoto(photo)}
                    className="group text-left bg-white border border-slate-200 rounded-md overflow-hidden hover:border-slate-400 transition-colors"
                  >
                    <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                      <img src={photo.url} alt={photo.title} referrerPolicy="no-referrer" className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform" />
                    </div>
                    <div className="p-3">
                      <div className="text-xs font-semibold text-slate-900 truncate">{photo.title}</div>
                      {photo.caption && <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{photo.caption}</div>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        );

      case 'roadside':
        return (
          <section key="roadside" className="px-6 sm:px-10 py-10 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h3 className="text-xl font-bold tracking-tight">Stuck on the road? (Bato ma Bigreko Service)</h3>
              <p className="text-xs text-slate-300">24/7 rapid rescue van for dead batteries, flat tires, overheating, and highway towing.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-lg font-bold text-amber-400 tabular-nums">{db.settings.roadsideHotline}</span>
              <button type="button" onClick={() => setSosModalOpen(true)} className="px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded hover:bg-red-600 whitespace-nowrap">
                Request Roadside Rescue
              </button>
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section key="testimonials" className="px-6 sm:px-10 py-12 bg-white border-b border-slate-200 space-y-5">
            <h3 className="text-xl font-bold text-slate-900">Verified Driver Feedback</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {sf.testimonials.map((t) => (
                <blockquote key={t.id} className="border border-slate-200 rounded-md p-5 space-y-3 bg-slate-50/50">
                  <p className="text-xs text-slate-700 leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                  <footer className="text-xs">
                    <div className="font-semibold text-slate-900">{t.author}</div>
                    <div className="text-slate-500 text-[11px]">{t.vehicle}</div>
                  </footer>
                </blockquote>
              ))}
            </div>
          </section>
        );

      case 'contact':
        return (
          <footer key="contact" className="px-6 sm:px-10 py-10 bg-slate-50 text-xs text-slate-600 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="space-y-1">
              <div className="font-bold text-slate-900 text-sm">{sf.brandTitle}</div>
              <div>{db.settings.address}</div>
              <div className="font-mono">PAN/VAT: {db.settings.panVatNo}</div>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-slate-900">Hours</div>
              <div>{sf.openingHours}</div>
              <div className="font-mono">Tel: {db.settings.phone}</div>
            </div>
            <div className="space-y-1 sm:text-right">
              <div className="font-semibold text-slate-900">Emergency & Booking</div>
              <div className="font-mono">WhatsApp / SOS: {sf.whatsappNo}</div>
              <div className="text-slate-400">Powered by live ERP inventory & status sync</div>
            </div>
          </footer>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {!isCustomerMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-md px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded">
              <button type="button" onClick={() => setFullPreview(false)} className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${!fullPreview ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
                <PencilLine className="w-3.5 h-3.5" /> Visual Builder
              </button>
              <button type="button" onClick={() => setFullPreview(true)} className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded ${fullPreview ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'}`}>
                <Globe className="w-3.5 h-3.5" /> Full Storefront
              </button>
            </div>
            {!fullPreview && (
              <div className="inline-flex items-center p-1 bg-slate-100 rounded">
                <button type="button" onClick={() => setViewport('desktop')} className={`p-1.5 rounded ${viewport === 'desktop' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}><Monitor className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setViewport('tablet')} className={`p-1.5 rounded ${viewport === 'tablet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}><Tablet className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setViewport('mobile')} className={`p-1.5 rounded ${viewport === 'mobile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}><Smartphone className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            {sf.lastPublished && <span className="hidden sm:inline text-[11px] font-mono text-slate-500">Published {sf.lastPublished}</span>}
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(buildShareUrl('store'));
                  setCopiedStoreUrl(true);
                  setTimeout(() => setCopiedStoreUrl(false), 2000);
                } catch {
                  // Ignore
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
              title="Copy direct public storefront URL (?view=store)"
            >
              {copiedStoreUrl ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedStoreUrl ? 'Link Copied' : 'Copy Store URL'}
            </button>
            <button type="button" onClick={handlePublish} className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap">
              {publishedFlash ? <Check className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
              {publishedFlash ? 'Site Published!' : 'Publish Changes'}
            </button>
          </div>
        </div>
      )}

      {feedback && (
        <div className="px-4 py-2.5 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md">{feedback}</div>
      )}

      <div className={showPreviewFull ? 'block' : 'grid grid-cols-1 xl:grid-cols-12 gap-5 items-start'}>
        {!showPreviewFull && (
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-md overflow-hidden sticky top-0">
            <div className="grid grid-cols-4 border-b border-slate-200 bg-slate-50 text-[11px] font-medium">
              {([
                ['sections', 'Sections'],
                ['content', 'Content'],
                ['gallery', 'Gallery'],
                ['design', 'Theme'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setBuilderTab(key)}
                  className={`py-2.5 border-b-2 transition-colors ${
                    builderTab === key ? 'border-emerald-700 text-emerald-800 bg-white font-semibold' : 'border-transparent text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="p-4 space-y-4 text-xs max-h-[68vh] overflow-y-auto sheet-scroll">
              {builderTab === 'sections' && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleAddCustomSection}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Custom Page Section
                  </button>
                  {sf.sectionOrder.map((secId, idx) => {
                    const enabled = sf.enabledSections[secId] !== false;
                    const isCustom = secId.startsWith('custom-');
                    return (
                      <div key={secId} className={`flex items-center justify-between gap-2 px-3 py-2 border rounded ${enabled ? 'bg-white border-slate-200' : 'bg-slate-50 border-slate-200 opacity-60'}`}>
                        <button type="button" onClick={() => toggleSection(secId)} className="inline-flex items-center gap-2 text-left flex-1 min-w-0 font-medium text-slate-800">
                          {enabled ? <Eye className="w-3.5 h-3.5 text-emerald-700 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                          <span className="truncate">{getSectionLabel(secId)}</span>
                        </button>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button type="button" disabled={idx === 0} onClick={() => moveSection(secId, -1)} className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                          <button type="button" disabled={idx === sf.sectionOrder.length - 1} onClick={() => moveSection(secId, 1)} className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
                          {isCustom && (
                            <button type="button" onClick={() => removeCustomSection(secId)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {builderTab === 'gallery' && (
                <div className="space-y-3">
                  <input
                    ref={galleryUploadRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files) handleGalleryUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => galleryUploadRef.current?.click()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 font-semibold text-emerald-800 bg-emerald-50 border border-dashed border-emerald-300 rounded hover:bg-emerald-100"
                  >
                    <ImagePlus className="w-4 h-4" /> Upload Gallery Photos
                  </button>
                  <div className="space-y-3">
                    {gallery.map((photo) => (
                      <div key={photo.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-2">
                        <div className="flex gap-2.5">
                          <img src={photo.url} alt={photo.title} className="w-16 h-12 object-cover rounded border border-slate-200 shrink-0" />
                          <div className="flex-1 space-y-1 min-w-0">
                            <input
                              value={photo.title}
                              onChange={(e) =>
                                updateField(
                                  'gallery',
                                  gallery.map((g) => (g.id === photo.id ? { ...g, title: e.target.value } : g)),
                                )
                              }
                              className="w-full px-2 py-1 text-xs font-medium bg-white border border-slate-300 rounded"
                            />
                            <input
                              value={photo.caption}
                              onChange={(e) =>
                                updateField(
                                  'gallery',
                                  gallery.map((g) => (g.id === photo.id ? { ...g, caption: e.target.value } : g)),
                                )
                              }
                              placeholder="Caption..."
                              className="w-full px-2 py-1 text-[11px] bg-white border border-slate-300 rounded"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => updateField('gallery', gallery.filter((g) => g.id !== photo.id))}
                            className="p-1 text-slate-400 hover:text-red-600 self-start"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {builderTab === 'design' && (
                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">Brand Wordmark</span>
                    <input value={sf.brandTitle} onChange={(e) => updateField('brandTitle', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                  </label>
                  <div className="space-y-2">
                    <span className="font-semibold text-slate-700 block">Primary Accent Color</span>
                    <div className="flex flex-wrap gap-2">
                      {ACCENT_PRESETS.map((preset) => (
                        <button key={preset.hex} type="button" onClick={() => updateField('accentColor', preset.hex)} className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border rounded text-[11px] font-medium ${sf.accentColor === preset.hex ? 'border-slate-900 bg-slate-50' : 'border-slate-200'}`}>
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: preset.hex }} />
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <span className="font-semibold text-slate-700 block">Hero Background Photo</span>
                    <input ref={heroUploadRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleHeroImageUpload(f); e.target.value = ''; }} />
                    <button type="button" onClick={() => heroUploadRef.current?.click()} className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 font-medium text-slate-700 bg-slate-50 border border-dashed border-slate-300 rounded hover:bg-slate-100">
                      <Upload className="w-3.5 h-3.5" /> Upload Custom Hero Photo
                    </button>
                  </div>
                  <label className="flex items-center justify-between pt-2 border-t border-slate-200 cursor-pointer">
                    <span className="font-medium text-slate-700">Show Announcement Bar</span>
                    <input type="checkbox" checked={sf.showAnnouncement} onChange={(e) => updateField('showAnnouncement', e.target.checked)} className="w-4 h-4 accent-emerald-700" />
                  </label>
                  <input value={sf.announcementBar} onChange={(e) => updateField('announcementBar', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                </div>
              )}

              {builderTab === 'content' && (
                <div className="space-y-4">
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">Hero Headline</span>
                    <textarea rows={2} value={sf.heroHeadline} onChange={(e) => updateField('heroHeadline', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-slate-700">Hero Subheadline</span>
                    <textarea rows={2} value={sf.heroSubheadline} onChange={(e) => updateField('heroSubheadline', e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
                  </label>

                  {/* Custom Page Sections Editor */}
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">Custom Sections ({customSections.length})</span>
                      <button type="button" onClick={handleAddCustomSection} className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline">
                        <Plus className="w-3 h-3" /> Add Section
                      </button>
                    </div>
                    {customSections.map((sec) => (
                      <div key={sec.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            value={sec.title}
                            onChange={(e) =>
                              updateField(
                                'customSections',
                                customSections.map((c) => (c.id === sec.id ? { ...c, title: e.target.value } : c)),
                              )
                            }
                            className="flex-1 px-2 py-1 font-medium bg-white border border-slate-300 rounded"
                          />
                          <button type="button" onClick={() => removeCustomSection(sec.id)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                        <textarea
                          rows={2}
                          value={sec.body}
                          onChange={(e) =>
                            updateField(
                              'customSections',
                              customSections.map((c) => (c.id === sec.id ? { ...c, body: e.target.value } : c)),
                            )
                          }
                          className="w-full px-2 py-1 bg-white border border-slate-300 rounded"
                        />
                        <div className="grid grid-cols-3 gap-1.5">
                          <select
                            value={sec.theme}
                            onChange={(e) =>
                              updateField(
                                'customSections',
                                customSections.map((c) => (c.id === sec.id ? { ...c, theme: e.target.value as CustomWebsiteSection['theme'] } : c)),
                              )
                            }
                            className="px-1.5 py-1 bg-white border border-slate-300 rounded"
                          >
                            <option value="light">Light</option>
                            <option value="muted">Muted</option>
                            <option value="dark">Dark</option>
                          </select>
                          <select
                            value={sec.align}
                            onChange={(e) =>
                              updateField(
                                'customSections',
                                customSections.map((c) => (c.id === sec.id ? { ...c, align: e.target.value as CustomWebsiteSection['align'] } : c)),
                              )
                            }
                            className="px-1.5 py-1 bg-white border border-slate-300 rounded"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                          </select>
                          <select
                            value={sec.ctaAction}
                            onChange={(e) =>
                              updateField(
                                'customSections',
                                customSections.map((c) => (c.id === sec.id ? { ...c, ctaAction: e.target.value as CustomWebsiteSection['ctaAction'] } : c)),
                              )
                            }
                            className="px-1.5 py-1 bg-white border border-slate-300 rounded"
                          >
                            <option value="book">CTA: Book</option>
                            <option value="sos">CTA: SOS</option>
                            <option value="display">CTA: TV</option>
                            <option value="none">No CTA</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Services Editor */}
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700">Service Cards ({sf.services.length})</span>
                      <button type="button" onClick={addServiceCard} className="inline-flex items-center gap-1 text-emerald-700 font-medium hover:underline">
                        <Plus className="w-3 h-3" /> Add
                      </button>
                    </div>
                    {sf.services.map((srv) => (
                      <div key={srv.id} className="p-2 bg-slate-50 border border-slate-200 rounded flex items-center gap-2">
                        <input
                          value={srv.title}
                          onChange={(e) =>
                            updateField('services', sf.services.map((s) => (s.id === srv.id ? { ...s, title: e.target.value } : s)))
                          }
                          className="flex-1 px-2 py-1 bg-white border border-slate-300 rounded"
                        />
                        <button type="button" onClick={() => updateField('services', sf.services.filter((s) => s.id !== srv.id))} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}

        <div className={showPreviewFull ? 'w-full' : 'xl:col-span-8'}>
          <div className={`${previewMaxWidth} bg-white border border-slate-300 rounded-md overflow-hidden shadow-xs transition-all`}>
            {sf.showAnnouncement && (
              <div className="px-4 py-1.5 text-[11px] font-medium text-center text-white" style={{ backgroundColor: sf.accentColor }}>
                {sf.announcementBar}
              </div>
            )}
            <header className="px-6 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between gap-6">
              <div className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">{sf.brandTitle}</div>
              <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-600">
                <button type="button" onClick={onOpenDisplayBoard} className="hover:text-slate-950 whitespace-nowrap">Job Status</button>
                <button type="button" onClick={() => setBookModalOpen(true)} className="hover:text-slate-950 whitespace-nowrap">Book Service</button>
                <button type="button" onClick={() => setSosModalOpen(true)} className="hover:text-slate-950 whitespace-nowrap">Roadside SOS</button>
                {cartCount > 0 && (
                  <button type="button" onClick={() => setOrderModalOpen(true)} className="font-semibold text-slate-900 whitespace-nowrap">Bag ({cartCount})</button>
                )}
              </nav>
              <button type="button" onClick={() => setBookModalOpen(true)} style={{ backgroundColor: sf.accentColor }} className="px-4 py-2 text-xs font-semibold text-white rounded whitespace-nowrap shrink-0">
                {sf.heroCtaLabel}
              </button>
            </header>
            {sf.sectionOrder.map((secId) => renderSection(secId))}
          </div>
        </div>
      </div>

      {/* Lightbox Modal for Gallery Photo */}
      {lightboxPhoto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" onClick={() => setLightboxPhoto(null)}>
          <div className="max-w-3xl w-full bg-white rounded-lg overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxPhoto.url} alt={lightboxPhoto.title} className="w-full max-h-[70vh] object-contain bg-slate-900" />
            <div className="p-4 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-slate-900">{lightboxPhoto.title}</div>
                <div className="text-xs text-slate-500">{lightboxPhoto.caption}</div>
              </div>
              <button type="button" onClick={() => setLightboxPhoto(null)} className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Booking / SOS / Parts Order Modals */}
      {bookModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitBooking} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-semibold text-sm text-slate-900">Online Service Booking</div>
            <div className="p-5 grid grid-cols-2 gap-3">
              <input required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Full Name *" className="px-3 py-2 border border-slate-300 rounded col-span-2" />
              <input required value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone (98...) *" className="px-3 py-2 font-mono border border-slate-300 rounded" />
              <input required value={custPlate} onChange={(e) => setCustPlate(e.target.value)} placeholder="Plate No *" className="px-3 py-2 font-mono border border-slate-300 rounded" />
              <input value={custVehicle} onChange={(e) => setCustVehicle(e.target.value)} placeholder="Vehicle Model" className="px-3 py-2 border border-slate-300 rounded" />
              <select value={custType} onChange={(e) => setCustType(e.target.value as VehicleType)} className="px-3 py-2 border border-slate-300 rounded bg-white">
                {['Car', 'SUV', 'Pickup', 'Bike', 'Scooter', 'Van'].map((t) => <option key={t}>{t}</option>)}
              </select>
              <select value={custService} onChange={(e) => setCustService(e.target.value as OnlineBooking['serviceType'])} className="px-3 py-2 border border-slate-300 rounded bg-white">
                <option>Periodic Service</option>
                <option>Mechanical Repair</option>
                <option>Foam / Full Wash</option>
                <option>Parts Fitment</option>
                <option>AC / Electrical</option>
              </select>
              <input type="date" value={custDate} onChange={(e) => setCustDate(e.target.value)} className="px-3 py-2 font-mono border border-slate-300 rounded" />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setBookModalOpen(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" style={{ backgroundColor: sf.accentColor }} className="px-4 py-2 font-semibold text-white rounded">Confirm Booking</button>
            </div>
          </form>
        </div>
      )}

      {sosModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitSos} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-red-700 text-white font-semibold text-sm">Emergency Roadside Request (Bato ma Bigreko)</div>
            <div className="p-5 grid grid-cols-2 gap-3">
              <input required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Your Name *" className="px-3 py-2 border border-slate-300 rounded col-span-2" />
              <input required value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Callback Phone *" className="px-3 py-2 font-mono border border-slate-300 rounded" />
              <input value={custPlate} onChange={(e) => setCustPlate(e.target.value)} placeholder="Plate No" className="px-3 py-2 font-mono border border-slate-300 rounded" />
              <select value={sosIssue} onChange={(e) => setSosIssue(e.target.value)} className="px-3 py-2 border border-slate-300 rounded bg-white col-span-2">
                {ROADSIDE_ISSUES.map((i) => <option key={i}>{i}</option>)}
              </select>
              <input required value={sosLoc} onChange={(e) => setSosLoc(e.target.value)} placeholder="Road / Landmark location *" className="px-3 py-2 border border-slate-300 rounded col-span-2" />
              <div className="col-span-2 flex gap-2">
                <input value={sosCoords} onChange={(e) => setSosCoords(e.target.value)} placeholder="GPS Coordinates" className="flex-1 px-3 py-2 font-mono border border-slate-300 rounded" />
                <button type="button" onClick={grabGps} disabled={gpsBusy} className="inline-flex items-center gap-1 px-3 py-2 bg-slate-100 border border-slate-300 rounded"><LocateFixed className="w-3.5 h-3.5" /> {gpsBusy ? '...' : 'GPS'}</button>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setSosModalOpen(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-red-700 rounded">Dispatch Help</button>
            </div>
          </form>
        </div>
      )}

      {orderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={submitPartOrder} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-semibold text-sm text-slate-900">Parts Order Bag ({cartCount} items)</div>
            <div className="p-5 space-y-3">
              <div className="divide-y divide-slate-100 border border-slate-200 rounded max-h-40 overflow-y-auto">
                {cart.map((c) => (
                  <div key={c.part.id} className="flex items-center justify-between px-3 py-2">
                    <span className="truncate">{c.part.name} × {c.qty}</span>
                    <span className="font-mono font-semibold">{formatNpr(c.part.sellPrice * c.qty)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-mono text-sm font-bold text-slate-900">
                <span>Estimated Total</span>
                <span>{formatNpr(cartTotal)}</span>
              </div>
              <input required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Your Name *" className="w-full px-3 py-2 border border-slate-300 rounded" />
              <input required value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone Number *" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              <input value={custPlate} onChange={(e) => setCustPlate(e.target.value)} placeholder="Vehicle Plate No (optional)" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setOrderModalOpen(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Close</button>
              <button type="submit" style={{ backgroundColor: sf.accentColor }} className="px-4 py-2 font-semibold text-white rounded">Place Order</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
