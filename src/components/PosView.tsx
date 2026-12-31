import React, { useMemo, useState } from 'react';
import { Minus, PauseCircle, PlayCircle, Plus, Printer, Search, ShoppingCart, Split, Trash2 } from 'lucide-react';
import {
  ErpDatabase,
  HeldPosBill,
  PaymentMode,
  PosInvoice,
  PosLineItem,
  SplitPaymentLeg,
} from '../types/erp';
import { WASH_PACKAGES } from '../data/seedData';
import { formatNpr, genId, nowTimeLabel, todayIso } from '../utils/format';
import { t } from '../utils/i18n';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';

interface PosViewProps {
  db: ErpDatabase;
  cashierName: string;
  initialCart?: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  } | null;
  onClearInitialCart?: () => void;
  onCompleteSale: (invoice: PosInvoice) => void;
  onHoldBill: (bill: HeldPosBill) => void;
  onDeleteHeldBill: (id: string) => void;
  onViewInvoice: (invoice: PosInvoice) => void;
  onDeleteInvoice?: (id: string) => void;
  canDelete: boolean;
}

const PAYMENT_MODES: PaymentMode[] = [
  'Cash',
  'Fonepay QR',
  'eSewa / Khalti',
  'Bank Transfer',
  'Credit (Udharo)',
];

export function PosView({
  db,
  cashierName,
  initialCart,
  onClearInitialCart,
  onCompleteSale,
  onHoldBill,
  onDeleteHeldBill,
  onViewInvoice,
  onDeleteInvoice,
  canDelete,
}: PosViewProps) {
  const lang = db.settings.uiLanguage;
  const heldBills = db.heldBills ?? [];
  const [tab, setTab] = useState<'terminal' | 'parked' | 'history'>('terminal');
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'part' | 'wash' | 'labor' | 'roadside'>('all');
  const [search, setSearch] = useState('');

  const [customerName, setCustomerName] = useState(initialCart?.customerName ?? 'Walk-in Customer');
  const [phone, setPhone] = useState(initialCart?.phone ?? '');
  const [plateNo, setPlateNo] = useState(initialCart?.plateNo ?? '');
  const [customerPan, setCustomerPan] = useState('');
  const [sourceRef, setSourceRef] = useState(initialCart?.sourceRef ?? 'Counter POS');
  const [cart, setCart] = useState<PosLineItem[]>(initialCart?.items ?? []);
  const [discount, setDiscount] = useState(0);
  const [vatEnabled, setVatEnabled] = useState(db.settings.defaultVatEnabled);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Fonepay QR');
  const [splitEnabled, setSplitEnabled] = useState(false);
  const [splitMode1, setSplitMode1] = useState<PaymentMode>('Cash');
  const [splitAmt1, setSplitAmt1] = useState('');
  const [splitMode2, setSplitMode2] = useState<PaymentMode>('Fonepay QR');
  const [customName, setCustomName] = useState('');
  const [customRate, setCustomRate] = useState('');

  const catalog = useMemo(() => {
    const items: Array<PosLineItem & { subLabel: string; stock?: number }> = [];

    db.parts.forEach((p) => {
      items.push({
        id: `cat-part-${p.id}`,
        sourceType: 'part',
        refId: p.id,
        sku: p.sku,
        name: p.name,
        qty: 1,
        rate: p.sellPrice,
        stock: p.stockQty,
        subLabel: `${p.sku} · Stock: ${p.stockQty} · ${p.rackLocation}`,
      });
    });

    WASH_PACKAGES.forEach((pkg) => {
      items.push({
        id: `cat-wash-${pkg.name}-car`,
        sourceType: 'wash',
        name: `${pkg.name} (Car)`,
        qty: 1,
        rate: pkg.prices.Car,
        subLabel: 'Wash Bay · Sedan/Hatchback',
      });
      items.push({
        id: `cat-wash-${pkg.name}-suv`,
        sourceType: 'wash',
        name: `${pkg.name} (SUV/Pickup)`,
        qty: 1,
        rate: pkg.prices.SUV,
        subLabel: 'Wash Bay · SUV/Pickup',
      });
    });

    const laborPresets = [
      { id: 'lab-1', name: 'Periodic Service Labor (Car/SUV)', rate: 1800 },
      { id: 'lab-2', name: 'Bike General Servicing Labor', rate: 650 },
      { id: 'lab-3', name: 'Brake Pad / Shoe Replacement Labor', rate: 800 },
      { id: 'lab-4', name: 'Engine Diagnostics & OBD Scan', rate: 1200 },
      { id: 'lab-5', name: 'AC Gas Top-up & Leak Check', rate: 2500 },
      { id: 'lab-6', name: 'Wheel Alignment & Balancing', rate: 1100 },
    ];
    laborPresets.forEach((l) => {
      items.push({
        id: l.id,
        sourceType: 'labor',
        name: l.name,
        qty: 1,
        rate: l.rate,
        subLabel: 'Workshop Labor Charge',
      });
    });

    const sosPresets = [
      { id: 'sos-1', name: 'Roadside Jumpstart Call-out', rate: 1500 },
      { id: 'sos-2', name: 'Roadside Flat Tire / Puncture Rescue', rate: 950 },
      { id: 'sos-3', name: 'Recovery Van Towing (Inside Ring Road)', rate: 3500 },
      { id: 'sos-4', name: 'Highway Towing (Base + Distance)', rate: 5500 },
    ];
    sosPresets.forEach((s) => {
      items.push({
        id: s.id,
        sourceType: 'roadside',
        name: s.name,
        qty: 1,
        rate: s.rate,
        subLabel: 'Bato ma Bigreko Service',
      });
    });

    return items.filter((item) => {
      if (catalogFilter !== 'all' && item.sourceType !== catalogFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        (item.sku ?? '').toLowerCase().includes(q) ||
        item.subLabel.toLowerCase().includes(q)
      );
    });
  }, [db.parts, catalogFilter, search]);

  const addToCart = (item: PosLineItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.name === item.name && i.sourceType === item.sourceType);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [...prev, { ...item, id: genId('LN') }];
    });
  };

  const addCustomLine = (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(customRate);
    if (!customName.trim() || !Number.isFinite(rate) || rate <= 0) return;
    addToCart({
      id: genId('CST'),
      sourceType: 'custom',
      name: customName.trim(),
      qty: 1,
      rate,
    });
    setCustomName('');
    setCustomRate('');
  };

  const subtotal = cart.reduce((s, i) => s + i.qty * i.rate, 0);
  const clampedDiscount = Math.min(Math.max(0, discount), subtotal);
  const taxable = subtotal - clampedDiscount;
  const vatAmount = vatEnabled ? Math.round((taxable * db.settings.defaultVatRate) / 100) : 0;
  const grandTotal = taxable + vatAmount;

  const parsedSplit1 = Math.min(Math.max(0, Number(splitAmt1) || 0), grandTotal);
  const computedSplit2 = Math.max(0, grandTotal - parsedSplit1);

  const resetCartForm = () => {
    setCart([]);
    setDiscount(0);
    setPlateNo('');
    setPhone('');
    setCustomerPan('');
    setCustomerName('Walk-in Customer');
    setSourceRef('Counter POS');
    setSplitEnabled(false);
    setSplitAmt1('');
  };

  const handleParkBill = () => {
    if (cart.length === 0) return;
    onHoldBill({
      id: genId('HLD'),
      savedAt: nowTimeLabel(),
      customerName: customerName.trim() || 'Walk-in Customer',
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      customerPan: customerPan.trim(),
      sourceRef: sourceRef || 'Counter POS',
      discount: clampedDiscount,
      vatEnabled,
      items: cart,
    });
    onClearInitialCart?.();
    resetCartForm();
  };

  const handleResumeBill = (bill: HeldPosBill) => {
    setCustomerName(bill.customerName);
    setPhone(bill.phone);
    setPlateNo(bill.plateNo);
    setCustomerPan(bill.customerPan);
    setSourceRef(bill.sourceRef);
    setDiscount(bill.discount);
    setVatEnabled(bill.vatEnabled);
    setCart(bill.items);
    onDeleteHeldBill(bill.id);
    setTab('terminal');
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    let splitPayments: SplitPaymentLeg[] | undefined;
    let resolvedMode: PaymentMode = paymentMode;
    if (splitEnabled && parsedSplit1 > 0 && computedSplit2 > 0) {
      splitPayments = [
        { mode: splitMode1, amount: parsedSplit1 },
        { mode: splitMode2, amount: computedSplit2 },
      ];
      resolvedMode = splitMode1;
    }

    const seq = 101 + db.invoices.length;
    const invoice: PosInvoice = {
      id: genId('INV'),
      invoiceNo: `${db.settings.invoicePrefix}-2083-${String(seq).padStart(4, '0')}`,
      date: todayIso(),
      time: nowTimeLabel(),
      customerName: customerName.trim() || 'Walk-in Customer',
      phone: phone.trim(),
      plateNo: plateNo.trim().toUpperCase(),
      customerPan: customerPan.trim(),
      subtotal,
      discount: clampedDiscount,
      vatEnabled,
      vatAmount,
      grandTotal,
      paymentMode: resolvedMode,
      splitPayments,
      cashier: cashierName,
      sourceRef: sourceRef || 'Counter POS',
      items: cart,
    };
    onCompleteSale(invoice);
    onClearInitialCart?.();
    resetCartForm();
  };

  const invoiceColumns: SheetColumn<PosInvoice>[] = [
    { key: 'invoiceNo', label: 'Invoice No', width: 135, getValue: (r) => r.invoiceNo },
    { key: 'date', label: 'Date', width: 100, getValue: (r) => r.date },
    { key: 'time', label: 'Time', width: 85, getValue: (r) => r.time },
    { key: 'customerName', label: 'Customer', width: 150, getValue: (r) => r.customerName },
    { key: 'plateNo', label: 'Plate No', width: 130, getValue: (r) => r.plateNo || 'Counter' },
    {
      key: 'subtotal',
      label: 'Subtotal',
      width: 105,
      align: 'right',
      type: 'currency',
      sumFooter: true,
      getValue: (r) => r.subtotal,
    },
    {
      key: 'discount',
      label: 'Discount',
      width: 90,
      align: 'right',
      type: 'currency',
      sumFooter: true,
      getValue: (r) => r.discount,
    },
    {
      key: 'vatAmount',
      label: 'VAT (13%)',
      width: 95,
      align: 'right',
      type: 'currency',
      sumFooter: true,
      getValue: (r) => r.vatAmount,
    },
    {
      key: 'grandTotal',
      label: 'Grand Total',
      width: 120,
      align: 'right',
      type: 'computed',
      sumFooter: true,
      formulaLabel: (row) => `=F${row}-G${row}+H${row}`,
      getValue: (r) => r.grandTotal,
      renderCell: (_r, v) => (
        <span className="font-semibold text-emerald-800">{formatNpr(Number(v), db.settings.currencySymbol)}</span>
      ),
    },
    { key: 'paymentMode', label: 'Payment', width: 120, getValue: (r) => r.paymentMode },
    { key: 'sourceRef', label: 'Ref', width: 110, getValue: (r) => r.sourceRef },
  ];

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setTab('terminal')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tab === 'terminal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            POS Billing Counter
          </button>
          <button
            type="button"
            onClick={() => setTab('parked')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tab === 'parked' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(lang, 'parkedBills')} ({heldBills.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
              tab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Invoices Sheet ({db.invoices.length})
          </button>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Total Sales: <span className="font-semibold text-slate-900">{formatNpr(db.invoices.reduce((a, b) => a + b.grandTotal, 0), db.settings.currencySymbol)}</span>
        </div>
      </div>

      {tab === 'parked' ? (
        <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
            {t(lang, 'parkedBills')} ({heldBills.length})
          </div>
          {heldBills.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              No parked bills. Use "Hold / Park Bill" on the POS counter to pause an open cart while serving another customer.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {heldBills.map((bill) => {
                const sub = bill.items.reduce((s, i) => s + i.qty * i.rate, 0);
                const tax = bill.vatEnabled ? Math.round(((sub - bill.discount) * db.settings.defaultVatRate) / 100) : 0;
                const estTotal = sub - bill.discount + tax;
                return (
                  <div key={bill.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {bill.customerName} {bill.plateNo ? <span className="font-mono text-slate-500">· {bill.plateNo}</span> : null}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono">
                        {bill.id} · Parked {bill.savedAt} · {bill.items.length} line(s)
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-emerald-800 tabular-nums">
                        {formatNpr(estTotal, db.settings.currencySymbol)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleResumeBill(bill)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHeldBill(bill.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                        title="Discard parked bill"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'terminal' ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left: Searchable Service & Parts Catalog */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
            <div className="p-3 border-b border-slate-200 bg-slate-50 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search parts, SKU, labor, wash package, or roadside service..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'All Items'],
                    ['part', 'Parts'],
                    ['labor', 'Labor'],
                    ['wash', 'Wash Bays'],
                    ['roadside', 'Roadside'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setCatalogFilter(key)}
                    className={`px-3 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                      catalogFilter === key
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="sheet-scroll max-h-[52vh] overflow-y-auto divide-y divide-slate-100">
              {catalog.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addToCart(item)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-emerald-50/50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-900 truncate">{item.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {item.subLabel}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatNpr(item.rate, db.settings.currencySymbol)}
                    </span>
                    <span className="p-1 text-emerald-700 bg-emerald-50 rounded">
                      <Plus className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {/* Custom Charge Line */}
            <form onSubmit={addCustomLine} className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-3 border-t border-slate-200 bg-slate-50">
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Add custom item or miscellaneous work..."
                className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
              <input
                type="number"
                value={customRate}
                onChange={(e) => setCustomRate(e.target.value)}
                placeholder="Rate (Rs.)"
                className="w-28 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                + Add Line
              </button>
            </form>
          </div>

          {/* Right: Active Bill Cart & Checkout */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-400" />
                <span className="text-sm font-semibold">Current Bill</span>
              </div>
              <span className="text-xs font-mono text-slate-300">{sourceRef}</span>
            </div>

            <div className="p-4 space-y-3 border-b border-slate-200">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name"
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Phone (98...)"
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
                <input
                  type="text"
                  value={plateNo}
                  onChange={(e) => setPlateNo(e.target.value)}
                  placeholder="Plate No. (BA 21 CHA...)"
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
                <input
                  type="text"
                  value={customerPan}
                  onChange={(e) => setCustomerPan(e.target.value)}
                  placeholder="Customer PAN (Optional)"
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                />
              </div>
            </div>

            <div className="sheet-scroll max-h-60 overflow-y-auto divide-y divide-slate-100 px-4">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  Select parts, wash packages, labor, or roadside services from the left list to build a bill.
                </div>
              ) : (
                cart.map((line) => (
                  <div key={line.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-slate-900 truncate">{line.name}</div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {formatNpr(line.rate, db.settings.currencySymbol)} each
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((p) => (p.id === line.id ? { ...p, qty: p.qty - 1 } : p))
                              .filter((p) => p.qty > 0),
                          )
                        }
                        className="p-1 text-slate-500 border border-slate-200 rounded hover:bg-slate-100"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-mono font-semibold tabular-nums">
                        {line.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((p) => (p.id === line.id ? { ...p, qty: p.qty + 1 } : p)),
                          )
                        }
                        className="p-1 text-slate-500 border border-slate-200 rounded hover:bg-slate-100"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="w-20 text-right text-xs font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                      {formatNpr(line.qty * line.rate, db.settings.currencySymbol)}
                    </div>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((p) => p.id !== line.id))}
                      className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="flex flex-col gap-1 text-slate-600">
                  <span>Discount (Rs.)</span>
                  <input
                    type="number"
                    min={0}
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                    className="px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                  />
                </label>
                {!splitEnabled ? (
                  <label className="flex flex-col gap-1 text-slate-600">
                    <span>Payment Mode</span>
                    <select
                      value={paymentMode}
                      onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
                      className="px-2 py-1.5 bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
                    >
                      {PAYMENT_MODES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <div className="flex flex-col justify-end text-[11px] font-medium text-emerald-800 pb-1.5">
                    Split active (2 legs)
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={splitEnabled}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setSplitEnabled(next);
                      if (next && !splitAmt1 && grandTotal > 0) {
                        setSplitAmt1(String(Math.round(grandTotal / 2)));
                      }
                    }}
                    className="w-3.5 h-3.5 accent-emerald-700"
                  />
                  <Split className="w-3.5 h-3.5 text-slate-500" />
                  {t(lang, 'splitPayment')}
                </label>
                <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vatEnabled}
                    onChange={(e) => setVatEnabled(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-700"
                  />
                  VAT ({db.settings.defaultVatRate}%)
                </label>
              </div>

              {splitEnabled && (
                <div className="p-2.5 bg-white border border-slate-200 rounded space-y-2 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={splitMode1}
                      onChange={(e) => setSplitMode1(e.target.value as PaymentMode)}
                      className="px-2 py-1 border border-slate-300 rounded bg-white"
                    >
                      {PAYMENT_MODES.map((m) => <option key={`s1-${m}`} value={m}>{m}</option>)}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={grandTotal}
                      value={splitAmt1}
                      onChange={(e) => setSplitAmt1(e.target.value)}
                      placeholder="First amount"
                      className="px-2 py-1 font-mono text-right border border-slate-300 rounded"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 items-center">
                    <select
                      value={splitMode2}
                      onChange={(e) => setSplitMode2(e.target.value as PaymentMode)}
                      className="px-2 py-1 border border-slate-300 rounded bg-white"
                    >
                      {PAYMENT_MODES.map((m) => <option key={`s2-${m}`} value={m}>{m}</option>)}
                    </select>
                    <div className="px-2 py-1 font-mono text-right font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded tabular-nums">
                      {formatNpr(computedSplit2, db.settings.currencySymbol)}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-1 pt-2 border-t border-slate-200 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatNpr(subtotal, db.settings.currencySymbol)}</span>
                </div>
                {clampedDiscount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span>-{formatNpr(clampedDiscount, db.settings.currencySymbol)}</span>
                  </div>
                )}
                {vatEnabled && (
                  <div className="flex justify-between text-slate-600">
                    <span>VAT ({db.settings.defaultVatRate}%)</span>
                    <span>{formatNpr(vatAmount, db.settings.currencySymbol)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-slate-900 pt-1">
                  <span>Grand Total</span>
                  <span>{formatNpr(grandTotal, db.settings.currencySymbol)}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={handleParkBill}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                >
                  <PauseCircle className="w-3.5 h-3.5" />
                  {t(lang, 'holdBill')}
                </button>
                <button
                  type="button"
                  disabled={cart.length === 0}
                  onClick={handleCheckout}
                  className="flex-1 py-2.5 px-3 text-xs sm:text-sm font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                >
                  {t(lang, 'completeBill')}
                </button>
              </div>
              <p className="text-[11px] text-center text-slate-500">
                Auto-deducts spare parts stock & posts income legs into Accounting Ledger.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <ExcelSheetGrid
          sheetName="POS_Invoices"
          rows={db.invoices}
          columns={invoiceColumns}
          currencySymbol={db.settings.currencySymbol}
          canEdit={false}
          canDelete={canDelete}
          onDeleteRow={onDeleteInvoice}
          renderRowActions={(inv) => (
            <button
              type="button"
              onClick={() => onViewInvoice(inv)}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
            >
              <Printer className="w-3 h-3" />
              Invoice
            </button>
          )}
        />
      )}
    </div>
  );
}
