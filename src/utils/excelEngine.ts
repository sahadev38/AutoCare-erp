import * as XLSX from 'xlsx';
import {
  CustomerRecord,
  ErpDatabase,
  LedgerEntry,
  OnlineBooking,
  PartItem,
  PaymentMode,
  PosInvoice,
  PurchaseOrder,
  QuotationRecord,
  ReturnRmaRecord,
  RoadsideJob,
  ServicePackagePlan,
  StaffMember,
  UdharoAccount,
  VehicleType,
  WashTicket,
  WorkshopJob,
  ZReportRecord,
} from '../types/erp';

function setAutoColWidths(ws: XLSX.WorkSheet, headers: string[], rows: unknown[][]) {
  const cols = headers.map((h, i) => {
    let maxLen = h.length;
    for (const row of rows) {
      const val = row[i];
      const str = val == null ? '' : String(val);
      if (str.length > maxLen) maxLen = str.length;
    }
    return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
  });
  ws['!cols'] = cols;
}

/**
 * Exports the entire GadiCare ERP as a real multi-sheet .xlsx Excel workbook
 * with native Excel formulas (SUM, COUNTA, row calculations, and P&L summary).
 */
export function exportFullWorkbook(db: ErpDatabase): string {
  const wb = XLSX.utils.book_new();
  const stamp = new Date().toISOString().slice(0, 10);

  // 1. Summary Sheet (with live Excel formulas referencing other sheets!)
  const summaryRows: Array<(string | number | { f: string })[]> = [
    ['GadiCare ERP — Executive Workbook Summary', '', ''],
    ['Business Name', db.settings.businessName, ''],
    ['PAN / VAT No.', db.settings.panVatNo, ''],
    ['Address', db.settings.address, ''],
    ['Export Date', stamp, ''],
    ['', '', ''],
    ['Key Metric', 'Formula Value', 'Sheet Reference'],
    ['Total Online Bookings', { f: `COUNTA(Online_Bookings!A2:A${Math.max(2, db.bookings.length + 1)})` }, 'Online_Bookings'],
    ['Total Roadside SOS Jobs', { f: `COUNTA(Roadside_SOS!A2:A${Math.max(2, db.roadside.length + 1)})` }, 'Roadside_SOS'],
    ['Active Workshop Job Cards', { f: `COUNTA(Workshop_Jobs!A2:A${Math.max(2, db.jobs.length + 1)})` }, 'Workshop_Jobs'],
    ['Total Workshop Job Value (Rs.)', { f: `SUM(Workshop_Jobs!L2:L${Math.max(2, db.jobs.length + 1)})` }, 'Workshop_Jobs'],
    ['Total Wash Queue Revenue (Rs.)', { f: `SUM(Wash_Queue!J2:J${Math.max(2, db.wash.length + 1)})` }, 'Wash_Queue'],
    ['Total Parts SKUs', { f: `COUNTA(Parts_Inventory!A2:A${Math.max(2, db.parts.length + 1)})` }, 'Parts_Inventory'],
    ['Total Stock Cost Valuation (Rs.)', { f: `SUM(Parts_Inventory!K2:K${Math.max(2, db.parts.length + 1)})` }, 'Parts_Inventory'],
    ['Total POS Billed Sales (Rs.)', { f: `SUM(POS_Invoices!K2:K${Math.max(2, db.invoices.length + 1)})` }, 'POS_Invoices'],
    ['Accounting Total Credits (Income)', { f: `SUM(Accounting_Ledger!H2:H${Math.max(2, db.ledger.length + 1)})` }, 'Accounting_Ledger'],
    ['Accounting Total Debits (Expense)', { f: `SUM(Accounting_Ledger!G2:G${Math.max(2, db.ledger.length + 1)})` }, 'Accounting_Ledger'],
    ['Net Cashbook Balance (Rs.)', { f: 'B16-B17' }, 'Computed'],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // 2. Online Bookings
  const bHeaders = [
    'ID', 'Date', 'TimeSlot', 'CustomerName', 'Phone', 'PlateNo',
    'VehicleModel', 'VehicleType', 'ServiceType', 'EstimatedCost', 'Status', 'Notes',
  ];
  const bRows = db.bookings.map((b) => [
    b.id, b.date, b.timeSlot, b.customerName, b.phone, b.plateNo,
    b.vehicleModel, b.vehicleType, b.serviceType, b.estimatedCost, b.status, b.notes,
  ]);
  const wsBookings = XLSX.utils.aoa_to_sheet([bHeaders, ...bRows]);
  setAutoColWidths(wsBookings, bHeaders, bRows);
  XLSX.utils.book_append_sheet(wb, wsBookings, 'Online_Bookings');

  // 3. Roadside SOS
  const rHeaders = [
    'ID', 'Date', 'Time', 'CustomerName', 'Phone', 'PlateNo', 'VehicleType',
    'Issue', 'Location', 'Coordinates', 'AssignedTech', 'RecoveryVan', 'ETA_Min', 'Charge', 'Status', 'Paid', 'Notes',
  ];
  const rRows = db.roadside.map((r) => [
    r.id, r.date, r.time, r.customerName, r.phone, r.plateNo, r.vehicleType,
    r.issue, r.location, r.coordinates, r.assignedTech, r.recoveryVan, r.etaMin, r.charge, r.status, r.paid ? 'Yes' : 'No', r.notes,
  ]);
  const wsRoadside = XLSX.utils.aoa_to_sheet([rHeaders, ...rRows]);
  setAutoColWidths(wsRoadside, rHeaders, rRows);
  XLSX.utils.book_append_sheet(wb, wsRoadside, 'Roadside_SOS');

  // 4. Workshop Jobs (with live Total = Labor + Parts Excel formula in column L)
  const jHeaders = [
    'ID', 'Date', 'PlateNo', 'VehicleModel', 'VehicleType', 'CustomerName',
    'Phone', 'OdometerKm', 'Mechanic', 'LaborCost', 'PartsCost', 'TotalCost', 'Bay', 'Status', 'PaymentStatus', 'Complaint',
  ];
  const jRows = db.jobs.map((j, idx) => {
    const excelRow = idx + 2;
    return [
      j.id, j.date, j.plateNo, j.vehicleModel, j.vehicleType, j.customerName,
      j.phone, j.odometerKm, j.mechanic, j.laborCost, j.partsCost,
      { f: `J${excelRow}+K${excelRow}` },
      j.bay, j.status, j.paymentStatus, j.complaint,
    ];
  });
  const wsJobs = XLSX.utils.aoa_to_sheet([jHeaders, ...jRows]);
  setAutoColWidths(wsJobs, jHeaders, jRows);
  XLSX.utils.book_append_sheet(wb, wsJobs, 'Workshop_Jobs');

  // 5. Wash Queue
  const wHeaders = [
    'ID', 'Date', 'Time', 'PlateNo', 'VehicleModel', 'VehicleType',
    'CustomerName', 'Bay', 'Package', 'Price', 'Operator', 'Status', 'Phone',
  ];
  const wRows = db.wash.map((w) => [
    w.id, w.date, w.time, w.plateNo, w.vehicleModel, w.vehicleType,
    w.customerName, w.bay, w.packageName, w.price, w.operator, w.status, w.phone,
  ]);
  const wsWash = XLSX.utils.aoa_to_sheet([wHeaders, ...wRows]);
  setAutoColWidths(wsWash, wHeaders, wRows);
  XLSX.utils.book_append_sheet(wb, wsWash, 'Wash_Queue');

  // 6. Parts Inventory (with live StockValue = StockQty * UnitCost and Margin formulas)
  const pHeaders = [
    'ID', 'SKU', 'PartName', 'Category', 'Brand', 'CompatibleModel', 'RackLocation',
    'StockQty', 'ReorderLevel', 'UnitCost', 'StockValue', 'SellPrice', 'MarginPerUnit', 'Supplier',
  ];
  const pRows = db.parts.map((p, idx) => {
    const r = idx + 2;
    return [
      p.id, p.sku, p.name, p.category, p.brand, p.compatibleModel, p.rackLocation,
      p.stockQty, p.reorderLevel, p.unitCost,
      { f: `H${r}*J${r}` },
      p.sellPrice,
      { f: `L${r}-J${r}` },
      p.supplier,
    ];
  });
  const wsParts = XLSX.utils.aoa_to_sheet([pHeaders, ...pRows]);
  setAutoColWidths(wsParts, pHeaders, pRows);
  XLSX.utils.book_append_sheet(wb, wsParts, 'Parts_Inventory');

  // 7. POS Invoices (with live GrandTotal formula)
  const iHeaders = [
    'ID', 'InvoiceNo', 'Date', 'Time', 'CustomerName', 'Phone', 'PlateNo',
    'Subtotal', 'Discount', 'VAT_Amount', 'GrandTotal', 'PaymentMode', 'Cashier', 'SourceRef', 'CustomerPAN', 'VAT_Enabled',
  ];
  const iRows = db.invoices.map((inv, idx) => {
    const r = idx + 2;
    return [
      inv.id, inv.invoiceNo, inv.date, inv.time, inv.customerName, inv.phone, inv.plateNo,
      inv.subtotal, inv.discount, inv.vatAmount,
      { f: `H${r}-I${r}+J${r}` },
      inv.paymentMode, inv.cashier, inv.sourceRef, inv.customerPan, inv.vatEnabled ? 'Yes' : 'No',
    ];
  });
  const wsInvoices = XLSX.utils.aoa_to_sheet([iHeaders, ...iRows]);
  setAutoColWidths(wsInvoices, iHeaders, iRows);
  XLSX.utils.book_append_sheet(wb, wsInvoices, 'POS_Invoices');

  // 8. Accounting Ledger (with running balance formula)
  const lHeaders = [
    'ID', 'Date', 'RefNo', 'Type', 'Category', 'Description', 'Debit_Expense', 'Credit_Income', 'RunningBalance', 'PaymentMode', 'Party',
  ];
  const lRows = db.ledger.map((l, idx) => {
    const r = idx + 2;
    const balanceFormula = r === 2 ? `H${r}-G${r}` : `I${r - 1}+H${r}-G${r}`;
    return [
      l.id, l.date, l.refNo, l.type, l.category, l.description, l.debit, l.credit,
      { f: balanceFormula },
      l.paymentMode, l.party,
    ];
  });
  const wsLedger = XLSX.utils.aoa_to_sheet([lHeaders, ...lRows]);
  setAutoColWidths(wsLedger, lHeaders, lRows);
  XLSX.utils.book_append_sheet(wb, wsLedger, 'Accounting_Ledger');

  // 9. Staff Roles
  const sHeaders = ['ID', 'Name', 'Role', 'Phone', 'Shift', 'SalaryNPR', 'Active', 'Specialty'];
  const sRows = db.staff.map((s) => [
    s.id, s.name, s.role, s.phone, s.shift, s.salaryNpr, s.active ? 'Yes' : 'No', s.specialty,
  ]);
  const wsStaff = XLSX.utils.aoa_to_sheet([sHeaders, ...sRows]);
  setAutoColWidths(wsStaff, sHeaders, sRows);
  XLSX.utils.book_append_sheet(wb, wsStaff, 'Staff_Roles');

  // 10. Customers CRM
  const cHeaders = ['ID', 'Name', 'Phone', 'Email', 'Address', 'PlateNo', 'VehicleModel', 'VehicleType', 'LastServiceDate', 'NextServiceDate', 'NextServiceKM', 'Notes'];
  const cRows = db.customers.map((c) => [
    c.id, c.name, c.phone, c.email, c.address, c.plateNo, c.vehicleModel, c.vehicleType, c.lastServiceDate, c.nextServiceDate, c.nextServiceKm, c.notes,
  ]);
  const wsCustomers = XLSX.utils.aoa_to_sheet([cHeaders, ...cRows]);
  setAutoColWidths(wsCustomers, cHeaders, cRows);
  XLSX.utils.book_append_sheet(wb, wsCustomers, 'Customers_CRM');

  // 11. Purchases & Supplier Bills
  const poHeaders = ['ID', 'BillNo', 'Date', 'Supplier', 'SupplierPAN', 'Subtotal', 'VAT_Amount', 'GrandTotal', 'PaymentStatus', 'Status', 'Notes'];
  const poRows = db.purchases.map((p, idx) => {
    const r = idx + 2;
    return [
      p.id, p.billNo, p.date, p.supplier, p.supplierPan, p.subtotal, p.vatAmount,
      { f: `F${r}+G${r}` },
      p.paymentStatus, p.status, p.notes,
    ];
  });
  const wsPo = XLSX.utils.aoa_to_sheet([poHeaders, ...poRows]);
  setAutoColWidths(wsPo, poHeaders, poRows);
  XLSX.utils.book_append_sheet(wb, wsPo, 'Purchases_PO');

  // 12. Udharo & Supplier Payables (with live BalanceDue = Total - Paid Excel formula)
  const uHeaders = ['ID', 'PartyType', 'PartyName', 'Phone', 'RefNo', 'Date', 'DueDate', 'TotalAmount', 'PaidAmount', 'BalanceDue', 'Status', 'Notes'];
  const uRows = db.udharo.map((u, idx) => {
    const r = idx + 2;
    return [
      u.id, u.partyType, u.partyName, u.phone, u.refNo, u.date, u.dueDate, u.totalAmount, u.paidAmount,
      { f: `H${r}-I${r}` },
      u.status, u.notes,
    ];
  });
  const wsUdharo = XLSX.utils.aoa_to_sheet([uHeaders, ...uRows]);
  setAutoColWidths(wsUdharo, uHeaders, uRows);
  XLSX.utils.book_append_sheet(wb, wsUdharo, 'Udharo_Tracker');

  // Optional Z-Reports sheet if day closes have been saved
  if (db.zReports && db.zReports.length > 0) {
    const zHeaders = [
      'ID', 'Date', 'BS_Date', 'ClosedAt', 'ClosedBy', 'OpeningFloat', 'InvoiceCount',
      'GrossSales', 'Discounts', 'VAT_Collected', 'GrandTotalSales', 'CashSales', 'QRSales',
      'WalletSales', 'BankSales', 'CreditSales', 'CashUdharoIn', 'CashExpenses', 'ExpectedCash',
      'ActualCash', 'Variance', 'Notes',
    ];
    const zRows = db.zReports.map((z) => [
      z.id, z.date, z.bsDate, z.closedAt, z.closedBy, z.openingFloat, z.invoiceCount,
      z.grossSales, z.discounts, z.vatCollected, z.grandTotalSales, z.cashSales, z.qrSales,
      z.walletSales, z.bankSales, z.creditSales, z.cashUdharoCollected, z.cashExpenses, z.expectedCash,
      z.actualCash, z.variance, z.notes,
    ]);
    const wsZ = XLSX.utils.aoa_to_sheet([zHeaders, ...zRows]);
    setAutoColWidths(wsZ, zHeaders, zRows);
    XLSX.utils.book_append_sheet(wb, wsZ, 'Z_Reports');
  }

  // Quotations & Insurance Estimates sheet
  if (db.quotations && db.quotations.length > 0) {
    const qHeaders = [
      'ID', 'Date', 'ValidUntil', 'QuoteType', 'CustomerName', 'Phone', 'PlateNo',
      'VehicleModel', 'InsuranceCompany', 'ClaimNo', 'Deductible', 'Subtotal', 'VAT',
      'GrandTotal', 'Status', 'Notes',
    ];
    const qRows = db.quotations.map((q) => [
      q.id, q.date, q.validUntil, q.quoteType, q.customerName, q.phone, q.plateNo,
      q.vehicleModel, q.insuranceCompany ?? '', q.claimNo ?? '', q.deductibleAmount,
      q.subtotal, q.vatAmount, q.grandTotal, q.status, q.notes,
    ]);
    const wsQ = XLSX.utils.aoa_to_sheet([qHeaders, ...qRows]);
    setAutoColWidths(wsQ, qHeaders, qRows);
    XLSX.utils.book_append_sheet(wb, wsQ, 'Quotations_Est');
  }

  // Packages, Wash Cards & AMC Plans sheet
  if (db.packages && db.packages.length > 0) {
    const pkgHeaders = [
      'ID', 'PlanType', 'Name', 'CustomerName', 'Phone', 'PlateNo', 'VehicleModel',
      'TotalCredits', 'UsedCredits', 'Remaining', 'Price', 'StartDate', 'ExpiryDate', 'Status', 'Notes',
    ];
    const pkgRows = db.packages.map((p, idx) => {
      const r = idx + 2;
      return [
        p.id, p.planType, p.name, p.customerName, p.phone, p.plateNo, p.vehicleModel,
        p.totalCredits, p.usedCredits, { f: `H${r}-I${r}` }, p.price, p.startDate, p.expiryDate, p.status, p.notes,
      ];
    });
    const wsPkg = XLSX.utils.aoa_to_sheet([pkgHeaders, ...pkgRows]);
    setAutoColWidths(wsPkg, pkgHeaders, pkgRows);
    XLSX.utils.book_append_sheet(wb, wsPkg, 'Packages_AMC');
  }

  // Physical Stock Audits sheet
  if (db.stockAudits && db.stockAudits.length > 0) {
    const audHeaders = ['ID', 'Date', 'Auditor', 'CountedSKUs', 'SurplusValue', 'ShortageValue', 'NetValue', 'PostedToLedger', 'Notes'];
    const audRows = db.stockAudits.map((a) => [
      a.id, a.date, a.auditor, a.countedSkus, a.surplusValue, a.shortageValue, a.netValue, a.postedToLedger ? 'Yes' : 'No', a.notes,
    ]);
    const wsAud = XLSX.utils.aoa_to_sheet([audHeaders, ...audRows]);
    setAutoColWidths(wsAud, audHeaders, audRows);
    XLSX.utils.book_append_sheet(wb, wsAud, 'Stock_Audits');
  }

  // Returns, Credit Notes & Warranty Claims (RMA) sheet
  if (db.returns && db.returns.length > 0) {
    const rmaHeaders = [
      'ID', 'Date', 'Kind', 'RefNo', 'PartyName', 'Phone', 'PlateNo',
      'SKU', 'ItemName', 'Qty', 'UnitAmount', 'TotalAmount', 'Reason', 'Status', 'Notes',
    ];
    const rmaRows = db.returns.map((r, idx) => {
      const row = idx + 2;
      return [
        r.id, r.date, r.kind, r.refNo, r.partyName, r.phone, r.plateNo,
        r.sku, r.itemName, r.qty, r.unitAmount, { f: `J${row}*K${row}` }, r.reason, r.status, r.notes,
      ];
    });
    const wsRma = XLSX.utils.aoa_to_sheet([rmaHeaders, ...rmaRows]);
    setAutoColWidths(wsRma, rmaHeaders, rmaRows);
    XLSX.utils.book_append_sheet(wb, wsRma, 'Returns_RMA');
  }

  // PDC Cheque Register sheet
  if (db.cheques && db.cheques.length > 0) {
    const chqHeaders = [
      'ID', 'Type', 'ChequeNo', 'BankName', 'PartyName', 'Phone', 'RefNo',
      'IssueDate', 'ClearanceDate', 'Amount', 'Status', 'PostedToLedger', 'Notes',
    ];
    const chqRows = db.cheques.map((c) => [
      c.id, c.type, c.chequeNo, c.bankName, c.partyName, c.phone, c.refNo,
      c.issueDate, c.clearanceDate, c.amount, c.status, c.postedToLedger ? 'Yes' : 'No', c.notes,
    ]);
    const wsChq = XLSX.utils.aoa_to_sheet([chqHeaders, ...chqRows]);
    setAutoColWidths(wsChq, chqHeaders, chqRows);
    XLSX.utils.book_append_sheet(wb, wsChq, 'Cheque_Register');
  }

  // Activity Audit Log sheet
  if (db.auditLogs && db.auditLogs.length > 0) {
    const logHeaders = ['ID', 'Date', 'Time', 'Role', 'Action', 'Sheet', 'RefID', 'Summary'];
    const logRows = db.auditLogs.map((l) => [
      l.id, l.date, l.timestamp, l.roleLabel, l.action, l.sheet, l.refId, l.summary,
    ]);
    const wsLog = XLSX.utils.aoa_to_sheet([logHeaders, ...logRows]);
    setAutoColWidths(wsLog, logHeaders, logRows);
    XLSX.utils.book_append_sheet(wb, wsLog, 'Audit_Log');
  }

  // Workshop Tools, Lifts & Equipment sheet
  if (db.equipment && db.equipment.length > 0) {
    const eqHeaders = [
      'ID', 'Name', 'Category', 'BrandModel', 'SerialNo', 'LocationBay', 'Custodian',
      'LastServiceDate', 'NextServiceDate', 'MaintenanceCostTotal', 'Status', 'Notes',
    ];
    const eqRows = db.equipment.map((e) => [
      e.id, e.name, e.category, e.brandModel, e.serialNo, e.locationBay, e.custodian,
      e.lastServiceDate, e.nextServiceDate, e.maintenanceCostTotal, e.status, e.notes,
    ]);
    const wsEq = XLSX.utils.aoa_to_sheet([eqHeaders, ...eqRows]);
    setAutoColWidths(wsEq, eqHeaders, eqRows);
    XLSX.utils.book_append_sheet(wb, wsEq, 'Equipment_Log');
  }

  // Fleet & Corporate Contracts sheet
  if (db.fleetContracts && db.fleetContracts.length > 0) {
    const flHeaders = ['ID', 'Company', 'PAN', 'Contact', 'Phone', 'Vehicles', 'MonthlyRetainer', 'DiscountPct', 'LastBilledMonth', 'Status'];
    const flRows = db.fleetContracts.map((f) => [
      f.id, f.companyName, f.panNo, f.contactName, f.phone, f.vehicles.join(', '), f.monthlyRetainer, f.discountPct, f.lastBilledMonth, f.status,
    ]);
    const wsFl = XLSX.utils.aoa_to_sheet([flHeaders, ...flRows]);
    setAutoColWidths(wsFl, flHeaders, flRows);
    XLSX.utils.book_append_sheet(wb, wsFl, 'Fleet_Contracts');
  }

  // Tyre, Battery & EV Health sheet
  if (db.componentHealth && db.componentHealth.length > 0) {
    const chHeaders = ['ID', 'Date', 'PlateNo', 'Model', 'Component', 'BrandSerial', 'Reading', 'Condition', 'WarrantyExpiry'];
    const chRows = db.componentHealth.map((h) => [
      h.id, h.date, h.plateNo, h.vehicleModel, h.componentType, h.brandSerial, h.reading, h.condition, h.warrantyExpiry,
    ]);
    const wsCh = XLSX.utils.aoa_to_sheet([chHeaders, ...chRows]);
    setAutoColWidths(wsCh, chHeaders, chRows);
    XLSX.utils.book_append_sheet(wb, wsCh, 'Component_Health');
  }

  // Scrap & Used Oil Disposal sheet
  if (db.scrapLogs && db.scrapLogs.length > 0) {
    const scHeaders = ['ID', 'Date', 'ItemType', 'Qty', 'Unit', 'Buyer', 'Amount', 'PostedToLedger'];
    const scRows = db.scrapLogs.map((s) => [
      s.id, s.date, s.itemType, s.qty, s.unit, s.buyerName, s.amount, s.postedToLedger ? 'Yes' : 'No',
    ]);
    const wsSc = XLSX.utils.aoa_to_sheet([scHeaders, ...scRows]);
    setAutoColWidths(wsSc, scHeaders, scRows);
    XLSX.utils.book_append_sheet(wb, wsSc, 'Scrap_Log');
  }

  const filename = `GadiCare_ERP_Workbook_${stamp}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportSingleSheetXlsx(sheetName: string, headers: string[], rows: (string | number)[][], format: 'xlsx' | 'csv' = 'xlsx') {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  setAutoColWidths(ws, headers, rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === 'csv') {
    XLSX.writeFile(wb, `GadiCare_${sheetName}_${stamp}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `GadiCare_${sheetName}_${stamp}.xlsx`);
  }
}

export function downloadPartsTemplateXlsx() {
  const headers = [
    'SKU', 'PartName', 'Category', 'Brand', 'CompatibleModel', 'RackLocation',
    'StockQty', 'ReorderLevel', 'UnitCost', 'SellPrice', 'Supplier',
  ];
  const sample = [
    ['OIL-10W40-4L', 'Engine Oil 10W-40 Semi-Synthetic', 'Lubricants', 'Total Quartz', 'Petrol Cars', 'A1-05', 12, 5, 2900, 3800, 'Sample Supplier Pvt Ltd'],
    ['FLT-CAB-TYT', 'Cabin AC Filter', 'Filters', 'Denso', 'Toyota Yaris / Corolla', 'B1-02', 8, 4, 650, 1100, 'Sample Supplier Pvt Ltd'],
  ];
  exportSingleSheetXlsx('Parts_Import_Template', headers, sample, 'xlsx');
}

function str(val: unknown, fallback = ''): string {
  if (val == null) return fallback;
  return String(val).trim();
}

function num(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  const cleaned = String(val ?? '').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parsePartsRows(raw: Record<string, unknown>[]): PartItem[] {
  return raw
    .filter((r) => str(r.PartName ?? r.name ?? r.SKU ?? r.sku) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `PRT-IMP-${Date.now()}-${i}`,
      sku: str(r.SKU ?? r.sku) || `SKU-${1000 + i}`,
      name: str(r.PartName ?? r.Name ?? r.name, 'Unnamed Part'),
      category: str(r.Category ?? r.category, 'General'),
      brand: str(r.Brand ?? r.brand, 'OEM'),
      compatibleModel: str(r.CompatibleModel ?? r.compatibleModel, 'Universal'),
      rackLocation: str(r.RackLocation ?? r.rackLocation, 'A1'),
      stockQty: num(r.StockQty ?? r.Qty ?? r.stockQty, 0),
      reorderLevel: num(r.ReorderLevel ?? r.reorderLevel, 5),
      unitCost: num(r.UnitCost ?? r.Cost ?? r.unitCost, 0),
      sellPrice: num(r.SellPrice ?? r.Price ?? r.sellPrice, 0),
      supplier: str(r.Supplier ?? r.supplier, ''),
    }));
}

function parseBookingsRows(raw: Record<string, unknown>[]): OnlineBooking[] {
  return raw
    .filter((r) => str(r.CustomerName ?? r.PlateNo ?? r.id) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `BK-IMP-${i + 1}`,
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      timeSlot: str(r.TimeSlot ?? r.timeSlot, '10:00 AM'),
      customerName: str(r.CustomerName ?? r.customerName, 'Walk-in'),
      phone: str(r.Phone ?? r.phone, ''),
      plateNo: str(r.PlateNo ?? r.plateNo, ''),
      vehicleModel: str(r.VehicleModel ?? r.vehicleModel, ''),
      vehicleType: (str(r.VehicleType ?? r.vehicleType, 'Car') as VehicleType) || 'Car',
      serviceType: (str(r.ServiceType ?? r.serviceType, 'Periodic Service') as OnlineBooking['serviceType']),
      estimatedCost: num(r.EstimatedCost ?? r.estimatedCost, 0),
      status: (str(r.Status ?? r.status, 'Pending') as OnlineBooking['status']),
      notes: str(r.Notes ?? r.notes, ''),
    }));
}

function parseRoadsideRows(raw: Record<string, unknown>[]): RoadsideJob[] {
  return raw
    .filter((r) => str(r.CustomerName ?? r.Location ?? r.id) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `SOS-IMP-${i + 1}`,
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      time: str(r.Time ?? r.time, '10:00 AM'),
      customerName: str(r.CustomerName ?? r.customerName, 'Caller'),
      phone: str(r.Phone ?? r.phone, ''),
      plateNo: str(r.PlateNo ?? r.plateNo, ''),
      vehicleType: (str(r.VehicleType ?? r.vehicleType, 'Car') as VehicleType),
      issue: str(r.Issue ?? r.issue, 'Roadside Breakdown'),
      location: str(r.Location ?? r.location, ''),
      coordinates: str(r.Coordinates ?? r.coordinates, ''),
      assignedTech: str(r.AssignedTech ?? r.assignedTech, 'Ramesh Lama'),
      recoveryVan: str(r.RecoveryVan ?? r.recoveryVan, 'Van-01'),
      etaMin: num(r.ETA_Min ?? r.etaMin, 20),
      charge: num(r.Charge ?? r.charge, 0),
      status: (str(r.Status ?? r.status, 'Requested') as RoadsideJob['status']),
      paid: str(r.Paid ?? r.paid).toLowerCase() === 'yes' || r.paid === true,
      notes: str(r.Notes ?? r.notes, ''),
    }));
}

function parseJobsRows(raw: Record<string, unknown>[]): WorkshopJob[] {
  return raw
    .filter((r) => str(r.PlateNo ?? r.CustomerName ?? r.id) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `JC-IMP-${i + 1}`,
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      plateNo: str(r.PlateNo ?? r.plateNo, ''),
      vehicleModel: str(r.VehicleModel ?? r.vehicleModel, ''),
      vehicleType: (str(r.VehicleType ?? r.vehicleType, 'Car') as VehicleType),
      customerName: str(r.CustomerName ?? r.customerName, ''),
      phone: str(r.Phone ?? r.phone, ''),
      odometerKm: num(r.OdometerKm ?? r.odometerKm, 0),
      complaint: str(r.Complaint ?? r.complaint, ''),
      mechanic: str(r.Mechanic ?? r.mechanic, ''),
      bay: str(r.Bay ?? r.bay, 'Lift Bay 1'),
      laborCost: num(r.LaborCost ?? r.laborCost, 0),
      partsCost: num(r.PartsCost ?? r.partsCost, 0),
      status: (str(r.Status ?? r.status, 'Intake') as WorkshopJob['status']),
      paymentStatus: (str(r.PaymentStatus ?? r.paymentStatus, 'Unpaid') as WorkshopJob['paymentStatus']),
      partsUsed: [],
    }));
}

function parseWashRows(raw: Record<string, unknown>[]): WashTicket[] {
  return raw
    .filter((r) => str(r.PlateNo ?? r.CustomerName ?? r.id) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `WSH-IMP-${i + 1}`,
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      time: str(r.Time ?? r.time, '10:00 AM'),
      plateNo: str(r.PlateNo ?? r.plateNo, ''),
      vehicleModel: str(r.VehicleModel ?? r.vehicleModel, ''),
      vehicleType: (str(r.VehicleType ?? r.vehicleType, 'Car') as VehicleType),
      customerName: str(r.CustomerName ?? r.customerName, ''),
      phone: str(r.Phone ?? r.phone, ''),
      bay: (str(r.Bay ?? r.bay, 'Bay 1 (Foam)') as WashTicket['bay']),
      packageName: (str(r.Package ?? r.packageName, 'Foam Wash') as WashTicket['packageName']),
      operator: str(r.Operator ?? r.operator, 'Prakash Magar'),
      price: num(r.Price ?? r.price, 700),
      status: (str(r.Status ?? r.status, 'Queued') as WashTicket['status']),
    }));
}

function parseLedgerRows(raw: Record<string, unknown>[]): LedgerEntry[] {
  return raw
    .filter((r) => str(r.Description ?? r.RefNo ?? r.id) !== '')
    .map((r, i) => {
      const debit = num(r.Debit_Expense ?? r.Debit ?? r.debit, 0);
      const credit = num(r.Credit_Income ?? r.Credit ?? r.credit, 0);
      return {
        id: str(r.ID ?? r.id) || `LDG-IMP-${i + 1}`,
        date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
        refNo: str(r.RefNo ?? r.refNo, `REF-${i + 1}`),
        type: (str(r.Type ?? r.type) === 'Expense' || debit > 0 ? 'Expense' : 'Income'),
        category: str(r.Category ?? r.category, 'General'),
        description: str(r.Description ?? r.description, ''),
        paymentMode: (str(r.PaymentMode ?? r.paymentMode, 'Cash') as PaymentMode),
        debit,
        credit,
        party: str(r.Party ?? r.party, ''),
      };
    });
}

function parseInvoicesRows(raw: Record<string, unknown>[]): PosInvoice[] {
  return raw
    .filter((r) => str(r.InvoiceNo ?? r.id) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `INV-IMP-${i + 1}`,
      invoiceNo: str(r.InvoiceNo ?? r.invoiceNo, `IMP-${i + 1}`),
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      time: str(r.Time ?? r.time, '12:00 PM'),
      customerName: str(r.CustomerName ?? r.customerName, 'Customer'),
      phone: str(r.Phone ?? r.phone, ''),
      plateNo: str(r.PlateNo ?? r.plateNo, ''),
      customerPan: str(r.CustomerPAN ?? r.customerPan, ''),
      subtotal: num(r.Subtotal ?? r.subtotal, 0),
      discount: num(r.Discount ?? r.discount, 0),
      vatEnabled: str(r.VAT_Enabled ?? r.vatEnabled).toLowerCase() === 'yes' || num(r.VAT_Amount ?? r.vatAmount) > 0,
      vatAmount: num(r.VAT_Amount ?? r.vatAmount, 0),
      grandTotal: num(r.GrandTotal ?? r.grandTotal, 0),
      paymentMode: (str(r.PaymentMode ?? r.paymentMode, 'Cash') as PaymentMode),
      cashier: str(r.Cashier ?? r.cashier, ''),
      sourceRef: str(r.SourceRef ?? r.sourceRef, 'Excel Import'),
      items: [],
    }));
}

function parseStaffRows(raw: Record<string, unknown>[]): StaffMember[] {
  return raw
    .filter((r) => str(r.Name ?? r.name) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `STF-IMP-${i + 1}`,
      name: str(r.Name ?? r.name, ''),
      role: (str(r.Role ?? r.role, 'mechanic') as StaffMember['role']),
      phone: str(r.Phone ?? r.phone, ''),
      shift: (str(r.Shift ?? r.shift, 'Day (9AM–6PM)') as StaffMember['shift']),
      salaryNpr: num(r.SalaryNPR ?? r.salaryNpr, 0),
      active: str(r.Active ?? r.active, 'Yes').toLowerCase() !== 'no',
      specialty: str(r.Specialty ?? r.specialty, ''),
    }));
}

function parseCustomersRows(raw: Record<string, unknown>[]): CustomerRecord[] {
  return raw
    .filter((r) => str(r.Name ?? r.name ?? r.PlateNo ?? r.plateNo) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `CUS-IMP-${i + 1}`,
      name: str(r.Name ?? r.CustomerName ?? r.name, 'Customer'),
      phone: str(r.Phone ?? r.phone, ''),
      email: str(r.Email ?? r.email, ''),
      address: str(r.Address ?? r.address, ''),
      plateNo: str(r.PlateNo ?? r.plateNo, '').toUpperCase(),
      vehicleModel: str(r.VehicleModel ?? r.vehicleModel, ''),
      vehicleType: (str(r.VehicleType ?? r.vehicleType, 'Car') as VehicleType) || 'Car',
      lastServiceDate: str(r.LastServiceDate ?? r.lastServiceDate, ''),
      nextServiceDate: str(r.NextServiceDate ?? r.nextServiceDate, ''),
      nextServiceKm: num(r.NextServiceKM ?? r.NextServiceKm ?? r.nextServiceKm, 0),
      notes: str(r.Notes ?? r.notes, ''),
    }));
}

function parsePurchasesRows(raw: Record<string, unknown>[]): PurchaseOrder[] {
  return raw
    .filter((r) => str(r.BillNo ?? r.billNo ?? r.Supplier ?? r.supplier) !== '')
    .map((r, i) => {
      const subtotal = num(r.Subtotal ?? r.subtotal, 0);
      const vatAmount = num(r.VAT_Amount ?? r.vatAmount, 0);
      const grandTotal = num(r.GrandTotal ?? r.grandTotal, subtotal + vatAmount);
      const paymentStatusRaw = str(r.PaymentStatus ?? r.paymentStatus, 'Paid');
      const paymentStatus: PurchaseOrder['paymentStatus'] = paymentStatusRaw.toLowerCase().includes('credit') || paymentStatusRaw.toLowerCase().includes('baki')
        ? 'Credit (Baki)'
        : 'Paid';
      const statusRaw = str(r.Status ?? r.status, 'Received');
      const status: PurchaseOrder['status'] = statusRaw === 'Ordered' || statusRaw === 'Cancelled' ? statusRaw : 'Received';
      return {
        id: str(r.ID ?? r.id) || `PO-IMP-${i + 1}`,
        billNo: str(r.BillNo ?? r.billNo, `BILL-IMP-${i + 1}`),
        date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
        supplier: str(r.Supplier ?? r.supplier, 'Supplier'),
        supplierPan: str(r.SupplierPAN ?? r.supplierPan, ''),
        phone: str(r.Phone ?? r.phone, ''),
        vatEnabled: vatAmount > 0,
        subtotal,
        vatAmount,
        grandTotal,
        paymentStatus,
        paymentMode: (str(r.PaymentMode ?? r.paymentMode, 'Bank Transfer') as PaymentMode),
        status,
        notes: str(r.Notes ?? r.notes, ''),
        items: [],
      };
    });
}

function parseUdharoRows(raw: Record<string, unknown>[]): UdharoAccount[] {
  return raw
    .filter((r) => str(r.PartyName ?? r.partyName ?? r.RefNo ?? r.refNo) !== '')
    .map((r, i) => {
      const totalAmount = num(r.TotalAmount ?? r.totalAmount, 0);
      const paidAmount = num(r.PaidAmount ?? r.paidAmount, 0);
      const partyRaw = str(r.PartyType ?? r.partyType, 'Customer');
      const partyType: UdharoAccount['partyType'] = partyRaw.toLowerCase().includes('supp') || partyRaw.toLowerCase().includes('pay')
        ? 'Supplier'
        : 'Customer';
      const status: UdharoAccount['status'] =
        paidAmount >= totalAmount && totalAmount > 0 ? 'Settled' : paidAmount > 0 ? 'Partial' : 'Open';
      return {
        id: str(r.ID ?? r.id) || `UDH-IMP-${i + 1}`,
        partyType,
        partyName: str(r.PartyName ?? r.partyName, 'Party'),
        phone: str(r.Phone ?? r.phone, ''),
        refNo: str(r.RefNo ?? r.refNo, `REF-IMP-${i + 1}`),
        date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
        dueDate: str(r.DueDate ?? r.dueDate, ''),
        totalAmount,
        paidAmount,
        status,
        notes: str(r.Notes ?? r.notes, ''),
        payments: [],
      };
    });
}

function parseZReportsRows(raw: Record<string, unknown>[]): ZReportRecord[] {
  return raw
    .filter((r) => str(r.ID ?? r.id ?? r.Date ?? r.date) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `ZRP-IMP-${i + 1}`,
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      bsDate: str(r.BS_Date ?? r.bsDate, ''),
      closedAt: str(r.ClosedAt ?? r.closedAt, ''),
      closedBy: str(r.ClosedBy ?? r.closedBy, 'Owner'),
      openingFloat: num(r.OpeningFloat ?? r.openingFloat, 0),
      invoiceCount: num(r.InvoiceCount ?? r.invoiceCount, 0),
      grossSales: num(r.GrossSales ?? r.grossSales, 0),
      discounts: num(r.Discounts ?? r.discounts, 0),
      taxableSales: num(r.TaxableSales ?? r.taxableSales, 0),
      vatCollected: num(r.VAT_Collected ?? r.vatCollected, 0),
      grandTotalSales: num(r.GrandTotalSales ?? r.grandTotalSales, 0),
      cashSales: num(r.CashSales ?? r.cashSales, 0),
      qrSales: num(r.QRSales ?? r.qrSales, 0),
      walletSales: num(r.WalletSales ?? r.walletSales, 0),
      bankSales: num(r.BankSales ?? r.bankSales, 0),
      creditSales: num(r.CreditSales ?? r.creditSales, 0),
      cashUdharoCollected: num(r.CashUdharoIn ?? r.cashUdharoCollected, 0),
      cashExpenses: num(r.CashExpenses ?? r.cashExpenses, 0),
      expectedCash: num(r.ExpectedCash ?? r.expectedCash, 0),
      actualCash: num(r.ActualCash ?? r.actualCash, 0),
      variance: num(r.Variance ?? r.variance, 0),
      denominations: {},
      notes: str(r.Notes ?? r.notes, ''),
    }));
}

function parseQuotationsRows(raw: Record<string, unknown>[]): QuotationRecord[] {
  return raw
    .filter((r) => str(r.ID ?? r.id ?? r.CustomerName ?? r.PlateNo) !== '')
    .map((r, i) => ({
      id: str(r.ID ?? r.id) || `EST-IMP-${i + 1}`,
      date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
      validUntil: str(r.ValidUntil ?? r.validUntil, ''),
      quoteType: str(r.QuoteType ?? r.quoteType).toLowerCase().includes('ins')
        ? 'Insurance Estimate'
        : 'Service Quote',
      customerName: str(r.CustomerName ?? r.customerName, 'Customer'),
      phone: str(r.Phone ?? r.phone, ''),
      plateNo: str(r.PlateNo ?? r.plateNo, '').toUpperCase(),
      vehicleModel: str(r.VehicleModel ?? r.vehicleModel, ''),
      vehicleType: 'Car',
      odometerKm: num(r.OdometerKm ?? r.odometerKm, 0),
      insuranceCompany: str(r.InsuranceCompany ?? r.insuranceCompany, ''),
      claimNo: str(r.ClaimNo ?? r.claimNo, ''),
      deductibleAmount: num(r.Deductible ?? r.deductibleAmount, 0),
      vatEnabled: num(r.VAT ?? r.vatAmount, 0) > 0,
      subtotal: num(r.Subtotal ?? r.subtotal, 0),
      vatAmount: num(r.VAT ?? r.vatAmount, 0),
      grandTotal: num(r.GrandTotal ?? r.grandTotal, 0),
      status: (str(r.Status ?? r.status, 'Draft') as QuotationRecord['status']),
      notes: str(r.Notes ?? r.notes, ''),
      items: [],
    }));
}

function parsePackagesRows(raw: Record<string, unknown>[]): ServicePackagePlan[] {
  return raw
    .filter((r) => str(r.Name ?? r.name ?? r.CustomerName) !== '')
    .map((r, i) => {
      const totalCredits = num(r.TotalCredits ?? r.totalCredits, 10);
      const usedCredits = num(r.UsedCredits ?? r.usedCredits, 0);
      const rawType = str(r.PlanType ?? r.planType, 'Wash Card');
      const planType: ServicePackagePlan['planType'] = rawType.toLowerCase().includes('amc')
        ? 'AMC Plan'
        : rawType.toLowerCase().includes('bundle')
          ? 'Service Bundle'
          : 'Wash Card';
      const rawStatus = str(r.Status ?? r.status, 'Active');
      const status: ServicePackagePlan['status'] =
        rawStatus === 'Exhausted' || rawStatus === 'Expired'
          ? rawStatus
          : usedCredits >= totalCredits
            ? 'Exhausted'
            : 'Active';
      return {
        id: str(r.ID ?? r.id) || `PKG-IMP-${i + 1}`,
        planType,
        name: str(r.Name ?? r.name, 'Prepaid Package'),
        customerName: str(r.CustomerName ?? r.customerName, 'Customer'),
        phone: str(r.Phone ?? r.phone, ''),
        plateNo: str(r.PlateNo ?? r.plateNo, '').toUpperCase(),
        vehicleModel: str(r.VehicleModel ?? r.vehicleModel, ''),
        vehicleType: 'Car',
        totalCredits,
        usedCredits,
        price: num(r.Price ?? r.price, 0),
        startDate: str(r.StartDate ?? r.startDate, new Date().toISOString().slice(0, 10)),
        expiryDate: str(r.ExpiryDate ?? r.expiryDate, ''),
        status,
        notes: str(r.Notes ?? r.notes, ''),
        redemptions: [],
      };
    });
}

function parseReturnsRows(raw: Record<string, unknown>[]): ReturnRmaRecord[] {
  return raw
    .filter((r) => str(r.PartyName ?? r.ItemName ?? r.ID) !== '')
    .map((r, i) => {
      const qty = num(r.Qty ?? r.qty, 1);
      const unitAmount = num(r.UnitAmount ?? r.unitAmount, 0);
      const rawKind = str(r.Kind ?? r.kind, 'Customer Return');
      return {
        id: str(r.ID ?? r.id) || `RMA-IMP-${i + 1}`,
        date: str(r.Date ?? r.date, new Date().toISOString().slice(0, 10)),
        kind: rawKind.toLowerCase().includes('warr') || rawKind.toLowerCase().includes('rma')
          ? 'Warranty Claim (RMA)'
          : 'Customer Return',
        refNo: str(r.RefNo ?? r.refNo, ''),
        partyName: str(r.PartyName ?? r.partyName, 'Party'),
        phone: str(r.Phone ?? r.phone, ''),
        plateNo: str(r.PlateNo ?? r.plateNo, ''),
        sku: str(r.SKU ?? r.sku, 'MISC'),
        itemName: str(r.ItemName ?? r.itemName, 'Item'),
        qty,
        unitAmount,
        totalAmount: num(r.TotalAmount ?? r.totalAmount, qty * unitAmount),
        restockPart: false,
        refundToLedger: false,
        reason: str(r.Reason ?? r.reason, 'Return'),
        status: (str(r.Status ?? r.status, 'Pending') as ReturnRmaRecord['status']),
        notes: str(r.Notes ?? r.notes, ''),
      };
    });
}

export interface WorkbookImportResult {
  partialDb: Partial<ErpDatabase>;
  importedSheets: string[];
  totalRows: number;
}

/**
 * Parses an uploaded .xlsx or .csv file.
 * Supports full multi-sheet GadiCare ERP workbooks AND single-sheet parts/ledger/etc. files.
 */
export async function importExcelFile(file: File, targetHint?: 'parts' | 'ledger' | 'bookings' | 'roadside' | 'jobs' | 'wash'): Promise<WorkbookImportResult> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const partialDb: Partial<ErpDatabase> = {};
  const importedSheets: string[] = [];
  let totalRows = 0;

  const sheetNames = wb.SheetNames;

  // Single-sheet targeted import when user uploads from a module toolbar
  if (sheetNames.length === 1 && targetHint) {
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetNames[0]], { defval: '' });
    if (targetHint === 'parts') {
      const parsed = parsePartsRows(raw);
      partialDb.parts = parsed;
      importedSheets.push(`Parts_Inventory (${parsed.length} rows)`);
      totalRows += parsed.length;
    } else if (targetHint === 'ledger') {
      const parsed = parseLedgerRows(raw);
      partialDb.ledger = parsed;
      importedSheets.push(`Accounting_Ledger (${parsed.length} rows)`);
      totalRows += parsed.length;
    } else if (targetHint === 'bookings') {
      const parsed = parseBookingsRows(raw);
      partialDb.bookings = parsed;
      importedSheets.push(`Online_Bookings (${parsed.length} rows)`);
      totalRows += parsed.length;
    } else if (targetHint === 'roadside') {
      const parsed = parseRoadsideRows(raw);
      partialDb.roadside = parsed;
      importedSheets.push(`Roadside_SOS (${parsed.length} rows)`);
      totalRows += parsed.length;
    } else if (targetHint === 'jobs') {
      const parsed = parseJobsRows(raw);
      partialDb.jobs = parsed;
      importedSheets.push(`Workshop_Jobs (${parsed.length} rows)`);
      totalRows += parsed.length;
    } else if (targetHint === 'wash') {
      const parsed = parseWashRows(raw);
      partialDb.wash = parsed;
      importedSheets.push(`Wash_Queue (${parsed.length} rows)`);
      totalRows += parsed.length;
    }
    return { partialDb, importedSheets, totalRows };
  }

  for (const name of sheetNames) {
    const norm = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[name], { defval: '' });
    if (raw.length === 0) continue;

    if (norm.includes('part') || norm.includes('inventory') || norm.includes('stock')) {
      const parsed = parsePartsRows(raw);
      if (parsed.length) {
        partialDb.parts = parsed;
        importedSheets.push(`Parts_Inventory (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('booking')) {
      const parsed = parseBookingsRows(raw);
      if (parsed.length) {
        partialDb.bookings = parsed;
        importedSheets.push(`Online_Bookings (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('roadside') || norm.includes('sos') || norm.includes('breakdown')) {
      const parsed = parseRoadsideRows(raw);
      if (parsed.length) {
        partialDb.roadside = parsed;
        importedSheets.push(`Roadside_SOS (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('job') || norm.includes('workshop')) {
      const parsed = parseJobsRows(raw);
      if (parsed.length) {
        partialDb.jobs = parsed;
        importedSheets.push(`Workshop_Jobs (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('wash')) {
      const parsed = parseWashRows(raw);
      if (parsed.length) {
        partialDb.wash = parsed;
        importedSheets.push(`Wash_Queue (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('customer') || norm.includes('crm')) {
      const parsed = parseCustomersRows(raw);
      if (parsed.length) {
        partialDb.customers = parsed;
        importedSheets.push(`Customers_CRM (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('purchase') || norm.includes('supplierbill') || norm === 'purchasespo') {
      const parsed = parsePurchasesRows(raw);
      if (parsed.length) {
        partialDb.purchases = parsed;
        importedSheets.push(`Purchases_PO (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('udharo') || norm.includes('payable') || norm.includes('receivable')) {
      const parsed = parseUdharoRows(raw);
      if (parsed.length) {
        partialDb.udharo = parsed;
        importedSheets.push(`Udharo_Tracker (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('zreport') || norm.includes('dayclose')) {
      const parsed = parseZReportsRows(raw);
      if (parsed.length) {
        partialDb.zReports = parsed;
        importedSheets.push(`Z_Reports (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('quotation') || norm.includes('estimate')) {
      const parsed = parseQuotationsRows(raw);
      if (parsed.length) {
        partialDb.quotations = parsed;
        importedSheets.push(`Quotations_Est (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('package') || norm.includes('amc') || norm.includes('washcard')) {
      const parsed = parsePackagesRows(raw);
      if (parsed.length) {
        partialDb.packages = parsed;
        importedSheets.push(`Packages_AMC (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('return') || norm.includes('rma') || norm.includes('warranty')) {
      const parsed = parseReturnsRows(raw);
      if (parsed.length) {
        partialDb.returns = parsed;
        importedSheets.push(`Returns_RMA (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('invoice') || norm.includes('pos') || norm.includes('bill')) {
      const parsed = parseInvoicesRows(raw);
      if (parsed.length) {
        partialDb.invoices = parsed;
        importedSheets.push(`POS_Invoices (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('ledger') || norm.includes('account') || norm.includes('cashbook')) {
      const parsed = parseLedgerRows(raw);
      if (parsed.length) {
        partialDb.ledger = parsed;
        importedSheets.push(`Accounting_Ledger (${parsed.length})`);
        totalRows += parsed.length;
      }
    } else if (norm.includes('staff') || norm.includes('role') || norm.includes('employee')) {
      const parsed = parseStaffRows(raw);
      if (parsed.length) {
        partialDb.staff = parsed;
        importedSheets.push(`Staff_Roles (${parsed.length})`);
        totalRows += parsed.length;
      }
    }
  }

  return { partialDb, importedSheets, totalRows };
}

/**
 * Full JSON Snapshot Backup & Restore:
 * Preserves the entire ERP database (including storefront settings, gallery images,
 * custom page sections, Z-Reports, vehicle intake checklists) AND per-sheet Excel formulas.
 */
export interface FullJsonBackup {
  app: 'GadiCare ERP';
  version: 2;
  exportedAt: string;
  db: ErpDatabase;
  formulas: Record<string, string>;
}

export function exportFullJsonBackup(db: ErpDatabase): string {
  const formulas: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('gadicare_formulas_')) {
        const val = localStorage.getItem(key);
        if (val) formulas[key] = val;
      }
    }
  } catch {
    // Ignore storage access errors
  }

  const payload: FullJsonBackup = {
    app: 'GadiCare ERP',
    version: 2,
    exportedAt: new Date().toISOString(),
    db,
    formulas,
  };

  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `GadiCare_Full_Backup_${stamp}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return filename;
}

export async function importFullJsonBackup(file: File): Promise<{
  db: ErpDatabase;
  restoredFormulaSheets: number;
  exportedAt: string;
}> {
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<FullJsonBackup> & Partial<ErpDatabase>;

  const dbCandidate = (parsed.db && parsed.db.settings ? parsed.db : parsed) as ErpDatabase;
  if (!dbCandidate || !dbCandidate.settings || !Array.isArray(dbCandidate.parts)) {
    throw new Error('Invalid GadiCare JSON backup file.');
  }

  let restoredFormulaSheets = 0;
  if (parsed.formulas && typeof parsed.formulas === 'object') {
    for (const [k, v] of Object.entries(parsed.formulas)) {
      if (k.startsWith('gadicare_formulas_') && typeof v === 'string') {
        try {
          localStorage.setItem(k, v);
          restoredFormulaSheets++;
        } catch {
          // Ignore quota issues
        }
      }
    }
  }

  return {
    db: dbCandidate,
    restoredFormulaSheets,
    exportedAt: parsed.exportedAt || new Date().toISOString(),
  };
}

/**
 * Parses tab-separated (TSV) rows pasted straight from Microsoft Excel / Google Sheets.
 */
export function parseExcelTsv(tsvText: string): string[][] {
  return tsvText
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0)
    .map((line) => line.split('\t').map((cell) => cell.trim()));
}
