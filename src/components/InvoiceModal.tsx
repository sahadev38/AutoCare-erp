import React, { useState } from 'react';
import { MessageCircle, Printer, X } from 'lucide-react';
import { PosInvoice, WorkshopSettings } from '../types/erp';
import { formatNpr } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface InvoiceModalProps {
  invoice: PosInvoice | null;
  settings: WorkshopSettings;
  onWhatsAppInvoice?: (invoice: PosInvoice) => void;
  onClose: () => void;
}

export function InvoiceModal({ invoice, settings, onWhatsAppInvoice, onClose }: InvoiceModalProps) {
  const [paperFormat, setPaperFormat] = useState<'a4' | '80mm'>('a4');
  if (!invoice) return null;

  const bsDate = formatBsDate(invoice.date, 'short');
  const isThermal = paperFormat === '80mm';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 print-invoice">
      <div
        className={`w-full ${
          isThermal ? 'max-w-[330px]' : 'max-w-xl'
        } bg-white border border-slate-200 rounded-lg shadow-2xl overflow-hidden print:shadow-none print:border-0 transition-all`}
      >
        {/* Top Modal Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200 no-print">
          <div className="inline-flex p-0.5 bg-slate-200/80 rounded text-[11px] font-medium">
            <button
              type="button"
              onClick={() => setPaperFormat('a4')}
              className={`px-2.5 py-1 rounded ${
                !isThermal ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              A4 Tax Invoice
            </button>
            <button
              type="button"
              onClick={() => setPaperFormat('80mm')}
              className={`px-2.5 py-1 rounded ${
                isThermal ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              80mm Thermal
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {onWhatsAppInvoice && (
              <button
                type="button"
                onClick={() => onWhatsAppInvoice(invoice)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                WhatsApp
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Body */}
        {isThermal ? (
          <div className="p-4 text-slate-900 font-mono text-[11px] leading-snug space-y-2.5">
            <div className="text-center border-b border-dashed border-slate-400 pb-2">
              <div className="text-sm font-bold">{settings.businessName}</div>
              <div>{settings.address}</div>
              <div>Tel: {settings.phone}</div>
              <div className="font-bold mt-0.5">PAN/VAT: {settings.panVatNo}</div>
              <div className="font-bold mt-1 border-t border-dashed border-slate-300 pt-1">
                {invoice.vatEnabled ? 'ABBREVIATED TAX INVOICE' : 'CASH RECEIPT'}
              </div>
            </div>

            <div className="space-y-0.5 border-b border-dashed border-slate-400 pb-2">
              <div className="flex justify-between">
                <span>Bill No:</span>
                <span className="font-bold">{invoice.invoiceNo}</span>
              </div>
              <div className="flex justify-between">
                <span>Date (AD):</span>
                <span>{invoice.date} {invoice.time}</span>
              </div>
              <div className="flex justify-between">
                <span>Miti (BS):</span>
                <span>{bsDate}</span>
              </div>
              <div className="flex justify-between">
                <span>Customer:</span>
                <span className="truncate max-w-[160px] text-right">{invoice.customerName}</span>
              </div>
              {invoice.plateNo && (
                <div className="flex justify-between">
                  <span>Vehicle:</span>
                  <span>{invoice.plateNo}</span>
                </div>
              )}
              {invoice.customerPan && (
                <div className="flex justify-between">
                  <span>Cust PAN:</span>
                  <span>{invoice.customerPan}</span>
                </div>
              )}
            </div>

            <div className="border-b border-dashed border-slate-400 pb-2 space-y-1.5">
              <div className="flex justify-between font-bold border-b border-slate-300 pb-0.5">
                <span>Item</span>
                <span>Qty × Rate</span>
                <span>Amt</span>
              </div>
              {invoice.items.map((item) => (
                <div key={item.id}>
                  <div className="font-sans text-[11px] font-medium truncate">{item.name}</div>
                  <div className="flex justify-between tabular-nums text-slate-700">
                    <span>{item.qty} × {item.rate}</span>
                    <span className="font-bold text-slate-900">{(item.qty * item.rate).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-0.5 tabular-nums border-b border-dashed border-slate-400 pb-2">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatNpr(invoice.subtotal, settings.currencySymbol)}</span>
              </div>
              {invoice.discount > 0 && (
                <div className="flex justify-between">
                  <span>Discount</span>
                  <span>-{formatNpr(invoice.discount, settings.currencySymbol)}</span>
                </div>
              )}
              {invoice.vatEnabled && (
                <div className="flex justify-between">
                  <span>VAT ({settings.defaultVatRate}%)</span>
                  <span>{formatNpr(invoice.vatAmount, settings.currencySymbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs font-bold pt-1 border-t border-slate-300">
                <span>GRAND TOTAL</span>
                <span>{formatNpr(invoice.grandTotal, settings.currencySymbol)}</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-600 pt-0.5">
                <span>
                  Mode:{' '}
                  {invoice.splitPayments && invoice.splitPayments.length > 0
                    ? invoice.splitPayments.map((s) => `${s.mode} ${s.amount}`).join(' + ')
                    : invoice.paymentMode}
                </span>
                <span>Cashier: {invoice.cashier || 'Counter'}</span>
              </div>
            </div>

            <div className="text-center text-[10px] text-slate-500 pt-1">
              <div>SOS Hotline: {settings.roadsideHotline}</div>
              <div>Thank you! Safe travels.</div>
            </div>
          </div>
        ) : (
          <div className="p-6 text-slate-900 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight text-slate-900">{settings.businessName}</h2>
                <p className="text-xs text-slate-600 mt-0.5">{settings.address}</p>
                <p className="text-xs text-slate-600">Tel: {settings.phone} · SOS: {settings.roadsideHotline}</p>
                <p className="text-xs font-mono font-semibold text-slate-800 mt-1">
                  PAN / VAT: {settings.panVatNo}
                </p>
              </div>
              <div className="text-right text-xs">
                <div className="font-semibold text-slate-900 text-sm">
                  {invoice.vatEnabled ? 'TAX INVOICE' : 'CASH / ESTIMATE BILL'}
                </div>
                <div className="font-mono text-slate-700 mt-1">{invoice.invoiceNo}</div>
                <div className="text-slate-600 mt-0.5 font-mono">
                  BS: {bsDate}
                </div>
                <div className="text-slate-500 mt-0.5 font-mono">
                  AD: {invoice.date} · {invoice.time}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs border-b border-slate-200 pb-4">
              <div>
                <div className="text-slate-500">Billed To</div>
                <div className="font-semibold text-slate-900 mt-0.5">{invoice.customerName}</div>
                {invoice.phone && <div className="text-slate-600">{invoice.phone}</div>}
                {invoice.customerPan && (
                  <div className="font-mono text-slate-700 mt-0.5">PAN: {invoice.customerPan}</div>
                )}
              </div>
              <div className="text-right">
                <div className="text-slate-500">Vehicle / Reference</div>
                <div className="font-mono font-semibold text-slate-900 mt-0.5">{invoice.plateNo || 'Counter Sale'}</div>
                <div className="text-slate-600">
                  {invoice.sourceRef} ·{' '}
                  {invoice.splitPayments && invoice.splitPayments.length > 0
                    ? `Split (${invoice.splitPayments.map((s) => `${s.mode}: ${formatNpr(s.amount, settings.currencySymbol)}`).join(' + ')})`
                    : invoice.paymentMode}
                </div>
              </div>
            </div>

            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-300 text-slate-600">
                  <th className="py-2 text-left font-semibold">#</th>
                  <th className="py-2 text-left font-semibold">Description</th>
                  <th className="py-2 text-right font-semibold">Qty</th>
                  <th className="py-2 text-right font-semibold">Rate</th>
                  <th className="py-2 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoice.items.length > 0 ? (
                  invoice.items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="py-2 font-mono text-slate-500">{idx + 1}</td>
                      <td className="py-2 text-slate-900">
                        {item.name}
                        {item.sku ? <span className="ml-1.5 font-mono text-[10px] text-slate-400">{item.sku}</span> : null}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">{item.qty}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        {formatNpr(item.rate, settings.currencySymbol)}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-medium">
                        {formatNpr(item.qty * item.rate, settings.currencySymbol)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-3 text-slate-500 italic">
                      Consolidated invoice imported from Excel ({invoice.sourceRef}).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <div className="w-64 space-y-1.5 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span>{formatNpr(invoice.subtotal, settings.currencySymbol)}</span>
                </div>
                {invoice.discount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span>-{formatNpr(invoice.discount, settings.currencySymbol)}</span>
                  </div>
                )}
                {invoice.vatEnabled && (
                  <div className="flex justify-between text-slate-600">
                    <span>VAT ({settings.defaultVatRate}%)</span>
                    <span>{formatNpr(invoice.vatAmount, settings.currencySymbol)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 border-t border-slate-300 pt-2">
                  <span>Grand Total</span>
                  <span>{formatNpr(invoice.grandTotal, settings.currencySymbol)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-dashed border-slate-300 text-[11px] text-slate-500">
              <span>Cashier: {invoice.cashier || 'Counter'}</span>
              <span>Thank you for choosing {settings.businessName}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
