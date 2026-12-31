import React, { useMemo, useState } from 'react';
import { Award, Printer, X } from 'lucide-react';
import { WorkshopSettings } from '../types/erp';
import { todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface WarrantyCertModalProps {
  settings: WorkshopSettings;
  initialItemName: string;
  initialSku?: string;
  initialCustomer?: string;
  initialPhone?: string;
  initialPlate?: string;
  initialRef?: string;
  onClose: () => void;
}

export function WarrantyCertModal({
  settings,
  initialItemName,
  initialSku = '',
  initialCustomer = '',
  initialPhone = '',
  initialPlate = '',
  initialRef = '',
  onClose,
}: WarrantyCertModalProps) {
  const [certNo] = useState(() => `WC-${todayIso().replace(/-/g, '').slice(2)}-${String(Date.now()).slice(-4)}`);
  const [itemName, setItemName] = useState(initialItemName);
  const [sku, setSku] = useState(initialSku);
  const [serialNo, setSerialNo] = useState('');
  const [customerName, setCustomerName] = useState(initialCustomer);
  const [phone, setPhone] = useState(initialPhone);
  const [plateNo, setPlateNo] = useState(initialPlate);
  const [invoiceRef, setInvoiceRef] = useState(initialRef);
  const [issueDate, setIssueDate] = useState(todayIso());
  const [months, setMonths] = useState(12);

  const expiryDate = useMemo(() => {
    const d = new Date(`${issueDate}T00:00:00`);
    if (Number.isNaN(d.getTime())) return issueDate;
    d.setMonth(d.getMonth() + months);
    return d.toISOString().slice(0, 10);
  }, [issueDate, months]);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 p-4 overflow-y-auto print-invoice">
      <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full overflow-hidden shadow-2xl my-auto print:shadow-none print:border-0">
        <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-b border-slate-200 no-print">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <Award className="w-4 h-4 text-emerald-700" />
            Printable Warranty Certificate
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Certificate
            </button>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-500 hover:text-slate-900">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Editable fields hidden when printing */}
        <div className="px-6 pt-4 pb-2 grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-slate-50/70 border-b border-slate-200 no-print">
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Customer Name</span>
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white" />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Phone</span>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Plate No</span>
            <input value={plateNo} onChange={(e) => setPlateNo(e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Serial / Batch No</span>
            <input value={serialNo} onChange={(e) => setSerialNo(e.target.value)} placeholder="BAT-2026-..." className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Invoice Ref</span>
            <input value={invoiceRef} onChange={(e) => setInvoiceRef(e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono" />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Warranty Term</span>
            <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="w-full px-2 py-1 border border-slate-300 rounded bg-white">
              <option value={6}>6 Months</option>
              <option value={12}>12 Months</option>
              <option value={18}>18 Months</option>
              <option value={24}>24 Months</option>
              <option value={36}>36 Months</option>
            </select>
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[10px] font-medium text-slate-600">Product / Battery Name</span>
            <input value={itemName} onChange={(e) => setItemName(e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white" />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-medium text-slate-600">Issue Date</span>
            <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="w-full px-2 py-1 border border-slate-300 rounded bg-white font-mono" />
          </label>
        </div>

        {/* Printable Official Certificate */}
        <div className="p-8">
          <div className="border-2 border-slate-900 rounded p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between border-b border-slate-300 pb-4">
              <div>
                <div className="text-xl font-bold tracking-tight text-slate-900">{settings.businessName}</div>
                <div className="text-slate-600 mt-0.5">{settings.address} · Tel: {settings.phone}</div>
                <div className="text-[11px] font-mono text-slate-500">PAN/VAT: {settings.panVatNo}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-widest text-emerald-700 font-bold">Warranty Certificate</div>
                <div className="font-mono font-bold text-sm text-slate-900 mt-0.5">{certNo}</div>
                <div className="font-mono text-[11px] text-slate-500">Ref: {invoiceRef || '—'}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 bg-slate-50 border border-slate-200 rounded p-4">
              <div>
                <div className="text-[10px] uppercase text-slate-500">Product / Part</div>
                <div className="font-bold text-sm text-slate-900 mt-0.5">{itemName}</div>
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">SKU: {sku || '—'} · Serial: {serialNo || '—'}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-500">Customer &amp; Vehicle</div>
                <div className="font-bold text-sm text-slate-900 mt-0.5">{customerName || 'Walk-in Customer'}</div>
                <div className="font-mono text-[11px] text-slate-600 mt-0.5">{plateNo || '—'}{phone ? ` · ${phone}` : ''}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-slate-500">Install / Purchase Date</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{issueDate} ({formatBsDate(issueDate)})</div>
              </div>
              <div>
                <div className="text-[10px] uppercase text-emerald-700 font-semibold">Valid Until ({months} Months)</div>
                <div className="font-mono font-bold text-emerald-800 text-sm mt-0.5">{expiryDate} ({formatBsDate(expiryDate)})</div>
              </div>
            </div>

            <div className="text-[11px] text-slate-600 leading-relaxed">
              <strong className="text-slate-800">Terms &amp; Conditions:</strong> This warranty covers genuine manufacturing defects only under normal vehicle use. Claims require this certificate (or invoice reference) and matching serial number. Physical impact, water submersion, unauthorized modification, or improper charging voids warranty coverage.
            </div>

            <div className="grid grid-cols-2 gap-8 pt-6 text-[11px]">
              <div className="border-t border-slate-400 pt-2">
                <div className="font-semibold text-slate-900">Customer Signature</div>
              </div>
              <div className="border-t border-slate-400 pt-2 text-right">
                <div className="font-semibold text-slate-900">Authorized Seal &amp; Signature</div>
                <div className="text-slate-500">{settings.businessName}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
