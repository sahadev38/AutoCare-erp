import {
  CustomerRecord,
  OnlineBooking,
  PosInvoice,
  QuotationRecord,
  ReturnRmaRecord,
  RoadsideJob,
  ServicePackagePlan,
  UdharoAccount,
  WashTicket,
  WorkshopJob,
  WorkshopSettings,
  ZReportRecord,
} from '../types/erp';
import { formatNpr } from './format';
import { formatBsDate } from './nepalDate';
import { buildShareUrl } from './urlModes';

export type WaLang = 'ne' | 'en';

export function normalizeNepalPhone(phone: string): string {
  const digits = phone.replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('977') && digits.length >= 12) return digits;
  if (digits.length === 10 && (digits.startsWith('98') || digits.startsWith('97') || digits.startsWith('96'))) {
    return `977${digits}`;
  }
  if (digits.startsWith('0') && digits.length >= 9) {
    return `977${digits.slice(1)}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = normalizeNepalPhone(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export function buildJobWhatsApp(job: WorkshopJob, settings: WorkshopSettings, lang: WaLang): string {
  const total = job.laborCost + job.partsCost;
  const trackUrl = buildShareUrl('track', { job: job.id });
  const sym = settings.currencySymbol;

  if (lang === 'ne') {
    const statusLine =
      job.status === 'Ready'
        ? `Tapai ko gadi (${job.plateNo}) ready bhayeko chha! Pickup ko lagi aauna saknuhunchha.`
        : job.status === 'Completed'
          ? `Tapai ko gadi (${job.plateNo}) ko service complete bhayeko chha. Dhanyabad!`
          : job.status === 'Waiting Parts'
            ? `Tapai ko gadi (${job.plateNo}) ko spare parts wait gardai chhau. Chhittai update garne chhau.`
            : job.status === 'In Repair'
              ? `Tapai ko gadi (${job.plateNo}) ma kaam chalirakheko chha (${job.bay}).`
              : `Tapai ko gadi (${job.plateNo}) hamro workshop ma dartha bhayeko chha.`;
    return [
      `Namaste ${job.customerName} ji,`,
      `${settings.businessName} bata update:`,
      statusLine,
      `Job ID: ${job.id} | Model: ${job.vehicleModel}`,
      `Estimated Total: ${formatNpr(total, sym)}`,
      `Live Status Herne Link: ${trackUrl}`,
      `Samparka: ${settings.phone}`,
    ].join('\n');
  }

  const statusLine =
    job.status === 'Ready'
      ? `Your vehicle (${job.plateNo}) is READY for pickup!`
      : job.status === 'Completed'
        ? `Service for ${job.plateNo} is complete. Thank you for visiting us!`
        : job.status === 'Waiting Parts'
          ? `Your vehicle (${job.plateNo}) is currently waiting for spare parts. We will update you shortly.`
          : job.status === 'In Repair'
            ? `Your vehicle (${job.plateNo}) is currently in service at ${job.bay}.`
            : `Your vehicle (${job.plateNo}) has been checked in at our workshop.`;

  return [
    `Hello ${job.customerName},`,
    `Update from ${settings.businessName}:`,
    statusLine,
    `Job ID: ${job.id} | Vehicle: ${job.vehicleModel}`,
    `Estimated Total: ${formatNpr(total, sym)}`,
    `Track Live Status: ${trackUrl}`,
    `Call us: ${settings.phone}`,
  ].join('\n');
}

export function buildBookingWhatsApp(booking: OnlineBooking, settings: WorkshopSettings, lang: WaLang): string {
  if (lang === 'ne') {
    return [
      `Namaste ${booking.customerName} ji,`,
      `${settings.businessName} ma tapai ko online booking confirm bhayeko chha.`,
      `Booking ID: ${booking.id}`,
      `Miti: ${formatBsDate(booking.date)} (${booking.date}) | Samaya: ${booking.timeSlot}`,
      `Gadi: ${booking.plateNo} (${booking.vehicleModel})`,
      `Service: ${booking.serviceType}`,
      `Sthaan: ${settings.address} | Phone: ${settings.phone}`,
    ].join('\n');
  }
  return [
    `Hello ${booking.customerName},`,
    `Your online booking at ${settings.businessName} is confirmed.`,
    `Booking ID: ${booking.id}`,
    `Date: ${booking.date} (BS: ${formatBsDate(booking.date)}) at ${booking.timeSlot}`,
    `Vehicle: ${booking.plateNo} (${booking.vehicleModel})`,
    `Service: ${booking.serviceType}`,
    `Address: ${settings.address} | Phone: ${settings.phone}`,
  ].join('\n');
}

export function buildRoadsideWhatsApp(sos: RoadsideJob, settings: WorkshopSettings, lang: WaLang): string {
  if (lang === 'ne') {
    return [
      `Namaste ${sos.customerName} ji,`,
      `${settings.businessName} Roadside Rescue update (Bato ma Bigreko):`,
      `SOS ID: ${sos.id} | Status: ${sos.status}`,
      `Samasya: ${sos.issue}`,
      `Location: ${sos.location}`,
      `Technician: ${sos.assignedTech} (${sos.recoveryVan})`,
      `Andaaji Samaya (ETA): ${sos.etaMin} minute`,
      `Hotline: ${settings.roadsideHotline}`,
    ].join('\n');
  }
  return [
    `Hello ${sos.customerName},`,
    `${settings.businessName} Roadside Rescue Update:`,
    `SOS ID: ${sos.id} | Status: ${sos.status}`,
    `Issue: ${sos.issue}`,
    `Location: ${sos.location}`,
    `Assigned Crew: ${sos.assignedTech} (${sos.recoveryVan})`,
    `Estimated Arrival (ETA): ${sos.etaMin} mins`,
    `24/7 Hotline: ${settings.roadsideHotline}`,
  ].join('\n');
}

export function buildWashWhatsApp(wash: WashTicket, settings: WorkshopSettings, lang: WaLang): string {
  if (lang === 'ne') {
    return [
      `Namaste ${wash.customerName} ji,`,
      `Tapai ko gadi (${wash.plateNo}) ko ${wash.packageName} ko status: ${wash.status}.`,
      wash.status === 'Ready'
        ? `Gadi safa bhayera ready chha. Pickup garnu hola!`
        : `Bay: ${wash.bay} | Token: ${wash.id}`,
      `Bill Amount: ${formatNpr(wash.price, settings.currencySymbol)}`,
      `${settings.businessName} · ${settings.phone}`,
    ].join('\n');
  }
  return [
    `Hello ${wash.customerName},`,
    `Wash update for ${wash.plateNo} (${wash.packageName}): ${wash.status}.`,
    wash.status === 'Ready'
      ? `Your vehicle is clean and READY for pickup!`
      : `Bay: ${wash.bay} | Token: ${wash.id}`,
    `Amount: ${formatNpr(wash.price, settings.currencySymbol)}`,
    `${settings.businessName} · ${settings.phone}`,
  ].join('\n');
}

export function buildUdharoWhatsApp(account: UdharoAccount, settings: WorkshopSettings, lang: WaLang): string {
  const balance = Math.max(0, account.totalAmount - account.paidAmount);
  const sym = settings.currencySymbol;
  if (lang === 'ne') {
    return [
      `Namaste ${account.partyName} ji,`,
      `${settings.businessName} bata namaskar.`,
      `Bill No: ${account.refNo} ko baki (Udharo) rakam ${formatNpr(balance, sym)} chha.`,
      `Kul Rakam: ${formatNpr(account.totalAmount, sym)} | Tireko: ${formatNpr(account.paidAmount, sym)}`,
      account.dueDate ? `Antim Miti: ${formatBsDate(account.dueDate)} (${account.dueDate})` : '',
      `Kripaya samaya ma bhuktani garidinu hola. Fonepay/eSewa/Cash accept hunchha.`,
      `Samparka: ${settings.phone}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `Hello ${account.partyName},`,
    `Friendly payment reminder from ${settings.businessName}.`,
    `Ref Bill: ${account.refNo}`,
    `Balance Due: ${formatNpr(balance, sym)} (Total: ${formatNpr(account.totalAmount, sym)}, Paid: ${formatNpr(account.paidAmount, sym)})`,
    account.dueDate ? `Due Date: ${account.dueDate} (BS: ${formatBsDate(account.dueDate)})` : '',
    `We accept Cash, Fonepay QR, eSewa/Khalti, and Bank Transfer.`,
    `Phone: ${settings.phone}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildServiceDueWhatsApp(customer: CustomerRecord, settings: WorkshopSettings, lang: WaLang): string {
  const storeUrl = buildShareUrl('store');
  if (lang === 'ne') {
    return [
      `Namaste ${customer.name} ji,`,
      `Tapai ko gadi ${customer.plateNo} (${customer.vehicleModel}) ko arko periodic service garne samaya bhayeko chha.`,
      customer.nextServiceDate ? `Due Miti: ${formatBsDate(customer.nextServiceDate)} (${customer.nextServiceDate})` : '',
      customer.nextServiceKm ? `Due Odometer: ${customer.nextServiceKm.toLocaleString('en-IN')} km` : '',
      `Online booking link: ${storeUrl}`,
      `${settings.businessName} · ${settings.phone}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `Hello ${customer.name},`,
    `Reminder: Your ${customer.vehicleModel} (${customer.plateNo}) is due for periodic service.`,
    customer.nextServiceDate ? `Due Date: ${customer.nextServiceDate} (BS: ${formatBsDate(customer.nextServiceDate)})` : '',
    customer.nextServiceKm ? `Due KM: ${customer.nextServiceKm.toLocaleString('en-IN')} km` : '',
    `Book online: ${storeUrl}`,
    `${settings.businessName} · ${settings.phone}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildInvoiceWhatsApp(invoice: PosInvoice, settings: WorkshopSettings, lang: WaLang): string {
  const sym = settings.currencySymbol;
  if (lang === 'ne') {
    return [
      `Namaste ${invoice.customerName} ji,`,
      `${settings.businessName} bata bil ko bibaran:`,
      `Bill No: ${invoice.invoiceNo} | Miti: ${formatBsDate(invoice.date)} (${invoice.date})`,
      invoice.plateNo ? `Gadi: ${invoice.plateNo}` : '',
      `Total Amount: ${formatNpr(invoice.grandTotal, sym)} (${invoice.paymentMode})`,
      `PAN/VAT: ${settings.panVatNo}`,
      `Dhanyabad! Surakshit yatra ko subhakamana.`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `Hello ${invoice.customerName},`,
    `Receipt summary from ${settings.businessName}:`,
    `Invoice No: ${invoice.invoiceNo} | Date: ${invoice.date} (BS: ${formatBsDate(invoice.date)})`,
    invoice.plateNo ? `Vehicle: ${invoice.plateNo}` : '',
    `Grand Total: ${formatNpr(invoice.grandTotal, sym)} (${invoice.paymentMode})`,
    `PAN/VAT: ${settings.panVatNo}`,
    `Thank you! Safe travels.`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildZReportWhatsApp(report: ZReportRecord, settings: WorkshopSettings, lang: WaLang): string {
  const sym = settings.currencySymbol;
  if (lang === 'ne') {
    return [
      `${settings.businessName} — Din Closing Z-Report`,
      `Miti: ${report.bsDate} (${report.date}) | Closed: ${report.closedAt}`,
      `Kul Bills: ${report.invoiceCount} | Total Sales: ${formatNpr(report.grandTotalSales, sym)}`,
      `Cash Sales: ${formatNpr(report.cashSales, sym)}`,
      `Fonepay QR: ${formatNpr(report.qrSales, sym)} | Wallet: ${formatNpr(report.walletSales, sym)}`,
      `Udharo Sale: ${formatNpr(report.creditSales, sym)}`,
      `Udharo Utheko (Cash): ${formatNpr(report.cashUdharoCollected, sym)} | Kharcha: ${formatNpr(report.cashExpenses, sym)}`,
      `Expected Cash: ${formatNpr(report.expectedCash, sym)}`,
      `Actual Cash: ${formatNpr(report.actualCash, sym)}`,
      `Difference: ${report.variance >= 0 ? '+' : ''}${formatNpr(report.variance, sym)}`,
      `Closed by: ${report.closedBy}`,
    ].join('\n');
  }
  return [
    `${settings.businessName} — Daily Z-Report`,
    `Date: ${report.date} (BS: ${report.bsDate}) | Closed: ${report.closedAt}`,
    `Invoices: ${report.invoiceCount} | Total Sales: ${formatNpr(report.grandTotalSales, sym)}`,
    `Cash: ${formatNpr(report.cashSales, sym)} | QR: ${formatNpr(report.qrSales, sym)} | Wallet: ${formatNpr(report.walletSales, sym)}`,
    `Credit (Udharo): ${formatNpr(report.creditSales, sym)}`,
    `Cash Udharo In: ${formatNpr(report.cashUdharoCollected, sym)} | Cash Out: ${formatNpr(report.cashExpenses, sym)}`,
    `Expected Drawer: ${formatNpr(report.expectedCash, sym)}`,
    `Actual Counted: ${formatNpr(report.actualCash, sym)}`,
    `Variance: ${report.variance >= 0 ? '+' : ''}${formatNpr(report.variance, sym)}`,
    `Closed by: ${report.closedBy}`,
  ].join('\n');
}

export function buildQuotationWhatsApp(quote: QuotationRecord, settings: WorkshopSettings, lang: WaLang): string {
  const sym = settings.currencySymbol;
  const netAfterDed = Math.max(0, quote.grandTotal - quote.deductibleAmount);
  if (lang === 'ne') {
    return [
      `Namaste ${quote.customerName} ji,`,
      `${settings.businessName} bata ${quote.quoteType} (${quote.id}):`,
      `Gadi: ${quote.plateNo} (${quote.vehicleModel})`,
      quote.insuranceCompany ? `Insurance: ${quote.insuranceCompany} | Claim: ${quote.claimNo || '—'}` : '',
      `Subtotal: ${formatNpr(quote.subtotal, sym)}${quote.vatEnabled ? ` + VAT ${formatNpr(quote.vatAmount, sym)}` : ''}`,
      `Kul Estimate: ${formatNpr(quote.grandTotal, sym)}`,
      quote.deductibleAmount > 0 ? `Insurance Deductible (Customer): ${formatNpr(quote.deductibleAmount, sym)} | Claimable: ${formatNpr(netAfterDed, sym)}` : '',
      quote.validUntil ? `Valid Until: ${formatBsDate(quote.validUntil)} (${quote.validUntil})` : '',
      `Kaam suru garna approve garnu hola. Samparka: ${settings.phone}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `Hello ${quote.customerName},`,
    `${quote.quoteType} (${quote.id}) from ${settings.businessName}:`,
    `Vehicle: ${quote.plateNo} (${quote.vehicleModel})`,
    quote.insuranceCompany ? `Insurer: ${quote.insuranceCompany} | Claim: ${quote.claimNo || '—'}` : '',
    `Subtotal: ${formatNpr(quote.subtotal, sym)}${quote.vatEnabled ? ` + VAT ${formatNpr(quote.vatAmount, sym)}` : ''}`,
    `Grand Total Estimate: ${formatNpr(quote.grandTotal, sym)}`,
    quote.deductibleAmount > 0 ? `Deductible: ${formatNpr(quote.deductibleAmount, sym)} | Est. Insurance Claim: ${formatNpr(netAfterDed, sym)}` : '',
    quote.validUntil ? `Valid Until: ${quote.validUntil} (BS: ${formatBsDate(quote.validUntil)})` : '',
    `Reply to approve work. Phone: ${settings.phone}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildPackageWhatsApp(pkg: ServicePackagePlan, settings: WorkshopSettings, lang: WaLang): string {
  const left = Math.max(0, pkg.totalCredits - pkg.usedCredits);
  if (lang === 'ne') {
    return [
      `Namaste ${pkg.customerName} ji,`,
      `${settings.businessName} bata tapai ko ${pkg.planType} update:`,
      `Plan: ${pkg.name} (${pkg.plateNo || pkg.id})`,
      `Pragati: ${pkg.usedCredits} प्रयोग / ${left} बाँकी (कुल ${pkg.totalCredits} visits)`,
      pkg.expiryDate ? `Expiry Miti: ${formatBsDate(pkg.expiryDate)} (${pkg.expiryDate})` : '',
      `Samparka: ${settings.phone}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `Hello ${pkg.customerName},`,
    `${pkg.planType} balance update from ${settings.businessName}:`,
    `Plan: ${pkg.name} (${pkg.plateNo || pkg.id})`,
    `Visits Used: ${pkg.usedCredits} | Remaining: ${left} of ${pkg.totalCredits}`,
    pkg.expiryDate ? `Valid Until: ${pkg.expiryDate} (BS: ${formatBsDate(pkg.expiryDate)})` : '',
    `Call us: ${settings.phone}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildReturnRmaWhatsApp(rma: ReturnRmaRecord, settings: WorkshopSettings, lang: WaLang): string {
  const sym = settings.currencySymbol;
  if (lang === 'ne') {
    return [
      `Namaste ${rma.partyName} ji,`,
      `${settings.businessName} bata ${rma.kind} (${rma.id}) update:`,
      `Item: ${rma.itemName} (${rma.sku}) × ${rma.qty}`,
      `Rakam: ${formatNpr(rma.totalAmount, sym)} | Status: ${rma.status}`,
      rma.reason ? `Karan: ${rma.reason}` : '',
      rma.notes ? `Note: ${rma.notes}` : '',
      `Samparka: ${settings.phone}`,
    ]
      .filter(Boolean)
      .join('\n');
  }
  return [
    `Hello ${rma.partyName},`,
    `${rma.kind} update (${rma.id}) from ${settings.businessName}:`,
    `Item: ${rma.itemName} (${rma.sku}) × ${rma.qty}`,
    `Amount: ${formatNpr(rma.totalAmount, sym)} | Status: ${rma.status}`,
    rma.reason ? `Reason: ${rma.reason}` : '',
    rma.notes ? `Notes: ${rma.notes}` : '',
    `Phone: ${settings.phone}`,
  ]
    .filter(Boolean)
    .join('\n');
}
