import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BellRing,
  BookOpen,
  Building2,
  CalendarClock,
  Droplets,
  FileSpreadsheet,
  FileText,
  Globe,
  Hammer,
  Languages,
  LayoutGrid,
  Lock,
  Menu,
  Package,
  PackagePlus,
  Receipt,
  RotateCcw,
  Settings,
  ShieldCheck,
  Truck,
  Tv,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  INITIAL_CUSTOMERS,
  INITIAL_ERP_DATA,
  INITIAL_PURCHASES,
  INITIAL_STOREFRONT_CONFIG,
  INITIAL_UDHARO_ACCOUNTS,
  ROLE_DEFINITIONS,
} from './data/seedData';
import {
  AuditActionType,
  AuditLogEntry,
  ComponentHealthRecord,
  CustomerRecord,
  EquipmentItem,
  ErpDatabase,
  FleetContract,
  HeldPosBill,
  LedgerEntry,
  OnlineBooking,
  PartItem,
  PaymentMode,
  PdcChequeRecord,
  PosInvoice,
  PosLineItem,
  PurchaseOrder,
  QuotationRecord,
  RecurringExpense,
  ReturnRmaRecord,
  RoadsideJob,
  ScrapDisposalRecord,
  ServicePackagePlan,
  SheetId,
  StaffAdvanceRecord,
  StaffAttendanceRecord,
  StaffMember,
  StockAuditRecord,
  SupplierRecord,
  UdharoAccount,
  UdharoPayment,
  UserRole,
  WashTicket,
  WorkshopJob,
  WorkshopSettings,
  ZReportRecord,
} from './types/erp';
import {
  exportFullJsonBackup,
  exportFullWorkbook,
  importExcelFile,
  importFullJsonBackup,
} from './utils/excelEngine';
import { genId, nowTimeLabel, todayIso } from './utils/format';
import { todayBsLabel } from './utils/nepalDate';
import { clearUrlMode, getUrlState, UrlViewMode } from './utils/urlModes';
import {
  buildBookingWhatsApp,
  buildInvoiceWhatsApp,
  buildJobWhatsApp,
  buildPackageWhatsApp,
  buildQuotationWhatsApp,
  buildReturnRmaWhatsApp,
  buildRoadsideWhatsApp,
  buildServiceDueWhatsApp,
  buildUdharoWhatsApp,
  buildWashWhatsApp,
  buildZReportWhatsApp,
} from './utils/whatsapp';
import { navLabel, t } from './utils/i18n';
import { SummaryView } from './components/SummaryView';
import { BookingsView } from './components/BookingsView';
import { RoadsideView } from './components/RoadsideView';
import { WorkshopJobsView } from './components/WorkshopJobsView';
import { WashCenterView } from './components/WashCenterView';
import { PartsInventoryView } from './components/PartsInventoryView';
import { PosView } from './components/PosView';
import { AccountingView } from './components/AccountingView';
import { StaffRolesView } from './components/StaffRolesView';
import { SettingsSyncView } from './components/SettingsSyncView';
import { PublicDisplayView } from './components/PublicDisplayView';
import { WebsiteBuilderView } from './components/WebsiteBuilderView';
import { CustomersCrmView } from './components/CustomersCrmView';
import { PurchasesView } from './components/PurchasesView';
import { InvoiceModal } from './components/InvoiceModal';
import { WhatsAppModal, WhatsAppModalData } from './components/WhatsAppModal';
import { JobTrackerView } from './components/JobTrackerView';
import { QuotationsView } from './components/QuotationsView';
import { PackagesAmcView } from './components/PackagesAmcView';
import { PinLockModal } from './components/PinLockModal';
import { ReturnsRmaView } from './components/ReturnsRmaView';
import { ServiceRemindersView } from './components/ServiceRemindersView';
import { EquipmentView } from './components/EquipmentView';
import { FleetAndLogsView } from './components/FleetAndLogsView';

const STORAGE_KEY = 'gadicare_erp_workbook_v1';

interface NavMeta {
  id: SheetId;
  label: string;
  sheetTabName: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavMeta[] = [
  { id: 'summary', label: 'Overview', sheetTabName: 'Summary', icon: LayoutGrid },
  { id: 'bookings', label: 'Online Bookings', sheetTabName: 'Online_Bookings', icon: CalendarClock },
  { id: 'roadside', label: 'Roadside SOS', sheetTabName: 'Roadside_SOS', icon: Truck },
  { id: 'jobs', label: 'Workshop Jobs', sheetTabName: 'Workshop_Jobs', icon: Wrench },
  { id: 'quotations', label: 'Quotations & Est.', sheetTabName: 'Quotations_Est', icon: FileText },
  { id: 'wash', label: 'Wash Center', sheetTabName: 'Wash_Queue', icon: Droplets },
  { id: 'packages', label: 'Packages & AMC', sheetTabName: 'Packages_AMC', icon: Award },
  { id: 'parts', label: 'Parts Inventory', sheetTabName: 'Parts_Inventory', icon: Package },
  { id: 'purchases', label: 'Purchases & PO', sheetTabName: 'Purchases_PO', icon: PackagePlus },
  { id: 'returns', label: 'Returns & RMA', sheetTabName: 'Returns_RMA', icon: RotateCcw },
  { id: 'pos', label: 'POS & Billing', sheetTabName: 'POS_Invoices', icon: Receipt },
  { id: 'ledger', label: 'Accounting', sheetTabName: 'Accounting_Ledger', icon: BookOpen },
  { id: 'crm', label: 'Customers CRM', sheetTabName: 'Customers_CRM', icon: Users },
  { id: 'reminders', label: 'Service Reminders', sheetTabName: 'Service_Reminders', icon: BellRing },
  { id: 'equipment', label: 'Tools & Equipment', sheetTabName: 'Equipment_Log', icon: Hammer },
  { id: 'fleet', label: 'Fleet, EV & Scrap', sheetTabName: 'Fleet_And_Logs', icon: Building2 },
  { id: 'staff', label: 'Staff & Roles', sheetTabName: 'Staff_Roles', icon: ShieldCheck },
  { id: 'display', label: 'Public TV Display', sheetTabName: 'Status_Display', icon: Tv },
  { id: 'website', label: 'Website Builder', sheetTabName: 'Frontstore', icon: Globe },
  { id: 'settings', label: 'Excel Sync', sheetTabName: 'Workbook_Sync', icon: Settings },
];

function loadInitialDb(): ErpDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_ERP_DATA;
    const parsed = JSON.parse(raw) as ErpDatabase;
    if (parsed && parsed.settings && Array.isArray(parsed.parts)) {
      return {
        ...parsed,
        storefront: {
          ...INITIAL_STOREFRONT_CONFIG,
          ...(parsed.storefront ?? {}),
          gallery: parsed.storefront?.gallery ?? INITIAL_STOREFRONT_CONFIG.gallery,
          customSections: parsed.storefront?.customSections ?? [],
        },
        customers: Array.isArray(parsed.customers) ? parsed.customers : INITIAL_CUSTOMERS,
        udharo: Array.isArray(parsed.udharo) ? parsed.udharo : INITIAL_UDHARO_ACCOUNTS,
        purchases: Array.isArray(parsed.purchases) ? parsed.purchases : INITIAL_PURCHASES,
        zReports: Array.isArray(parsed.zReports) ? parsed.zReports : [],
        quotations: Array.isArray(parsed.quotations) ? parsed.quotations : (INITIAL_ERP_DATA.quotations ?? []),
        packages: Array.isArray(parsed.packages) ? parsed.packages : (INITIAL_ERP_DATA.packages ?? []),
        heldBills: Array.isArray(parsed.heldBills) ? parsed.heldBills : [],
        stockAudits: Array.isArray(parsed.stockAudits) ? parsed.stockAudits : [],
        returns: Array.isArray(parsed.returns) ? parsed.returns : (INITIAL_ERP_DATA.returns ?? []),
        cheques: Array.isArray(parsed.cheques) ? parsed.cheques : (INITIAL_ERP_DATA.cheques ?? []),
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : (INITIAL_ERP_DATA.auditLogs ?? []),
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : (INITIAL_ERP_DATA.suppliers ?? []),
        recurringExpenses: Array.isArray(parsed.recurringExpenses)
          ? parsed.recurringExpenses
          : (INITIAL_ERP_DATA.recurringExpenses ?? []),
        equipment: Array.isArray(parsed.equipment) ? parsed.equipment : (INITIAL_ERP_DATA.equipment ?? []),
        attendance: Array.isArray(parsed.attendance) ? parsed.attendance : (INITIAL_ERP_DATA.attendance ?? []),
        staffAdvances: Array.isArray(parsed.staffAdvances) ? parsed.staffAdvances : (INITIAL_ERP_DATA.staffAdvances ?? []),
        fleetContracts: Array.isArray(parsed.fleetContracts) ? parsed.fleetContracts : (INITIAL_ERP_DATA.fleetContracts ?? []),
        componentHealth: Array.isArray(parsed.componentHealth) ? parsed.componentHealth : (INITIAL_ERP_DATA.componentHealth ?? []),
        scrapLogs: Array.isArray(parsed.scrapLogs) ? parsed.scrapLogs : (INITIAL_ERP_DATA.scrapLogs ?? []),
      };
    }
  } catch {
    // Fallback to initial seed data
  }
  return INITIAL_ERP_DATA;
}

export default function App() {
  const initialUrl = useMemo(() => getUrlState(), []);
  const [urlMode, setUrlMode] = useState<UrlViewMode>(initialUrl.mode);
  const [trackInitialQuery] = useState<string>(initialUrl.jobId || initialUrl.plateNo);

  const [db, setDb] = useState<ErpDatabase>(() => loadInitialDb());
  const [activeRole, setActiveRole] = useState<UserRole>('owner');
  const [activeSheet, setActiveSheet] = useState<SheetId>('summary');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeInvoice, setActiveInvoice] = useState<PosInvoice | null>(null);
  const [waModalData, setWaModalData] = useState<WhatsAppModalData | null>(null);
  const [pendingRoleSwitch, setPendingRoleSwitch] = useState<UserRole | null>(null);
  const [screenLocked, setScreenLocked] = useState(false);
  const [backupBannerDismissed, setBackupBannerDismissed] = useState(false);
  const [posDraftCart, setPosDraftCart] = useState<{
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  } | null>(null);
  const [posKey, setPosKey] = useState(0);
  const globalImportRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota issues in restricted browsers
    }
  }, [db]);

  const roleDef = ROLE_DEFINITIONS[activeRole];

  const allowedNavItems = useMemo(
    () => NAV_ITEMS.filter((item) => roleDef.allowedSheets.includes(item.id)),
    [roleDef],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const appendAudit = (
    action: AuditActionType,
    sheet: string,
    refId: string,
    summary: string,
    roleOverride?: UserRole,
  ) => {
    const r = roleOverride ?? activeRole;
    const entry: AuditLogEntry = {
      id: genId('AUD'),
      timestamp: nowTimeLabel(),
      date: todayIso(),
      role: r,
      roleLabel: ROLE_DEFINITIONS[r].label,
      action,
      sheet,
      refId,
      summary,
    };
    setDb((prev) => ({
      ...prev,
      auditLogs: [entry, ...(prev.auditLogs ?? [])].slice(0, 250),
    }));
  };

  const applyRoleSwitch = (role: UserRole) => {
    const nextDef = ROLE_DEFINITIONS[role];
    setActiveRole(role);
    if (!nextDef.allowedSheets.includes(activeSheet)) {
      setActiveSheet(nextDef.defaultSheet);
    }
    appendAudit('Security', 'Staff_Roles', role, `Switched active workspace role to ${nextDef.label}.`, role);
    showToast(`Switched workspace role to ${nextDef.label}`);
  };

  const handleSwitchRole = (role: UserRole) => {
    const expectedPin = db.settings.rolePins?.[role] ?? '';
    if (db.settings.pinLockEnabled && expectedPin.length === 4 && role !== activeRole) {
      setPendingRoleSwitch(role);
      return;
    }
    applyRoleSwitch(role);
  };

  const handleExportWorkbook = () => {
    const filename = exportFullWorkbook(db);
    setDb((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        lastExcelExport: `${todayIso()} ${nowTimeLabel()}`,
      },
    }));
    appendAudit('Backup', 'Workbook_Sync', filename, `Exported formatted Excel workbook (${filename}).`);
    showToast(`Exported ${filename} with live Excel formulas.`);
  };

  const handleImportFile = async (
    file: File,
    targetHint?: 'parts' | 'ledger' | 'bookings' | 'roadside' | 'jobs' | 'wash',
  ) => {
    try {
      const result = await importExcelFile(file, targetHint);
      if (result.totalRows === 0) {
        showToast('No matching rows found in that spreadsheet file.');
        return;
      }
      setDb((prev) => ({
        ...prev,
        ...result.partialDb,
      }));
      appendAudit('Import', result.importedSheets.join(', '), file.name, `Imported ${result.totalRows} row(s) from ${file.name}.`);
      showToast(`Imported ${result.totalRows} rows: ${result.importedSheets.join(', ')}`);
    } catch {
      showToast('Could not read file. Upload a valid .xlsx, .xls, or .csv sheet.');
    }
  };

  const handleSendToPos = (payload: {
    customerName: string;
    phone: string;
    plateNo: string;
    sourceRef: string;
    items: PosLineItem[];
  }) => {
    if (!roleDef.allowedSheets.includes('pos')) {
      showToast('Switch to Owner, Advisor, or Cashier role to open POS Billing.');
      return;
    }
    setPosDraftCart(payload);
    setPosKey((k) => k + 1);
    setActiveSheet('pos');
    showToast(`Loaded ${payload.sourceRef} into POS counter.`);
  };

  const handleCompletePosSale = (invoice: PosInvoice) => {
    setDb((prev) => {
      // 1. Deduct parts quantities sold
      const updatedParts = prev.parts.map((part) => {
        const usedQty = invoice.items
          .filter((i) => i.sourceType === 'part' && (i.refId === part.id || (i.sku && i.sku === part.sku)))
          .reduce((s, i) => s + i.qty, 0);
        if (usedQty === 0) return part;
        return { ...part, stockQty: Math.max(0, part.stockQty - usedQty) };
      });

      // 2. Mark source job/wash/roadside paid
      const updatedJobs = prev.jobs.map((j) =>
        j.id === invoice.sourceRef ? { ...j, paymentStatus: 'Paid' as const, status: 'Completed' as const } : j,
      );
      const updatedWash = prev.wash.map((w) =>
        w.id === invoice.sourceRef ? { ...w, status: 'Paid' as const } : w,
      );
      const updatedRoadside = prev.roadside.map((r) =>
        r.id === invoice.sourceRef ? { ...r, paid: true, status: 'Resolved' as const } : r,
      );

      // 3. Auto-post income voucher(s) into Accounting Ledger OR Udharo receivable for Credit legs
      const legs =
        invoice.splitPayments && invoice.splitPayments.length > 0
          ? invoice.splitPayments
          : [{ mode: invoice.paymentMode, amount: invoice.grandTotal }];

      const baseCategory = invoice.sourceRef.startsWith('SOS')
        ? 'Roadside Recovery'
        : invoice.sourceRef.startsWith('WSH')
          ? 'Wash Bay Revenue'
          : invoice.sourceRef.startsWith('JC')
            ? 'Workshop & Parts Sales'
            : 'POS Counter Sales';

      const newLedgerEntries: LedgerEntry[] = [];
      const newUdharoEntries: UdharoAccount[] = [];

      legs.forEach((leg, idx) => {
        if (leg.amount <= 0) return;
        const suffix = legs.length > 1 ? ` (${idx + 1}/${legs.length} · ${leg.mode})` : '';
        if (leg.mode === 'Credit (Udharo)') {
          newUdharoEntries.push({
            id: genId('UDH'),
            partyType: 'Customer',
            partyName: invoice.customerName,
            phone: invoice.phone,
            refNo: invoice.invoiceNo,
            date: invoice.date,
            dueDate: '',
            totalAmount: leg.amount,
            paidAmount: 0,
            status: 'Open',
            notes: `Credit POS Invoice (${invoice.plateNo || 'Counter'})${suffix}`,
            payments: [],
          });
        } else {
          newLedgerEntries.push({
            id: genId('LDG'),
            date: invoice.date,
            refNo: invoice.invoiceNo,
            type: 'Income',
            category: baseCategory,
            description: `POS Invoice ${invoice.invoiceNo}${invoice.plateNo ? ` (${invoice.plateNo})` : ''}${suffix}`,
            paymentMode: leg.mode,
            debit: 0,
            credit: leg.amount,
            party: invoice.customerName,
          });
        }
      });

      return {
        ...prev,
        parts: updatedParts,
        jobs: updatedJobs,
        wash: updatedWash,
        roadside: updatedRoadside,
        invoices: [invoice, ...prev.invoices],
        ledger: [...prev.ledger, ...newLedgerEntries],
        udharo: [...newUdharoEntries, ...prev.udharo],
      };
    });

    setActiveInvoice(invoice);
    showToast(
      invoice.paymentMode === 'Credit (Udharo)'
        ? `Bill ${invoice.invoiceNo} saved to Customer Udharo Tracker.`
        : `Bill ${invoice.invoiceNo} saved, stock updated & posted to Ledger.`,
    );
  };

  const handleRecordUdharoPayment = (accountId: string, payment: UdharoPayment) => {
    setDb((prev) => {
      const target = prev.udharo.find((u) => u.id === accountId);
      if (!target) return prev;
      const newPaid = Math.min(target.totalAmount, target.paidAmount + payment.amount);
      const newStatus: UdharoAccount['status'] =
        newPaid >= target.totalAmount ? 'Settled' : newPaid > 0 ? 'Partial' : 'Open';
      const isCustomer = target.partyType === 'Customer';

      const voucher: LedgerEntry = {
        id: genId('LDG'),
        date: payment.date,
        refNo: `${target.refNo}-PAY`,
        type: isCustomer ? 'Income' : 'Expense',
        category: isCustomer ? 'Udharo Recovery' : 'Supplier Payment',
        description: `${isCustomer ? 'Collected from' : 'Paid to'} ${target.partyName} (${payment.note})`,
        paymentMode: payment.paymentMode,
        debit: isCustomer ? 0 : payment.amount,
        credit: isCustomer ? payment.amount : 0,
        party: target.partyName,
      };

      return {
        ...prev,
        udharo: prev.udharo.map((u) =>
          u.id === accountId
            ? { ...u, paidAmount: newPaid, status: newStatus, payments: [...u.payments, payment] }
            : u,
        ),
        ledger: [...prev.ledger, voucher],
      };
    });
    showToast(`Recorded installment of Rs. ${payment.amount.toLocaleString('en-IN')} & posted to Ledger.`);
  };

  const handleReceivePurchase = (poId: string) => {
    setDb((prev) => {
      const po = prev.purchases.find((p) => p.id === poId);
      if (!po || po.status === 'Received') return prev;

      const updatedParts = prev.parts.map((part) => {
        const matched = po.items.find((it) => it.partId === part.id || it.sku === part.sku);
        if (!matched) return part;
        return { ...part, stockQty: part.stockQty + matched.qty, unitCost: matched.unitCost };
      });

      const isCredit = po.paymentStatus === 'Credit (Baki)';
      const nextUdharo: UdharoAccount[] = isCredit
        ? [
            {
              id: genId('UDH'),
              partyType: 'Supplier',
              partyName: po.supplier,
              phone: po.phone,
              refNo: po.billNo,
              date: po.date,
              dueDate: '',
              totalAmount: po.grandTotal,
              paidAmount: 0,
              status: 'Open',
              notes: `Supplier PO ${po.id}`,
              payments: [],
            },
            ...prev.udharo,
          ]
        : prev.udharo;

      const nextLedger: LedgerEntry[] = isCredit
        ? prev.ledger
        : [
            ...prev.ledger,
            {
              id: genId('LDG'),
              date: po.date,
              refNo: po.billNo,
              type: 'Expense',
              category: 'Parts Purchase',
              description: `Received PO ${po.id} from ${po.supplier}`,
              paymentMode: po.paymentMode,
              debit: po.grandTotal,
              credit: 0,
              party: po.supplier,
            },
          ];

      return {
        ...prev,
        parts: updatedParts,
        purchases: prev.purchases.map((p) => (p.id === poId ? { ...p, status: 'Received' } : p)),
        udharo: nextUdharo,
        ledger: nextLedger,
      };
    });
    showToast('Purchase stock received into Parts Inventory & supplier account updated.');
  };

  const handleConvertBookingToJob = (booking: OnlineBooking) => {
    const newJob: WorkshopJob = {
      id: genId('JC'),
      date: todayIso(),
      plateNo: booking.plateNo,
      vehicleModel: booking.vehicleModel,
      vehicleType: booking.vehicleType,
      customerName: booking.customerName,
      phone: booking.phone,
      odometerKm: 0,
      complaint: `${booking.serviceType}: ${booking.notes || 'Booked online'}`,
      mechanic: 'Bikash Tamang',
      bay: 'Lift Bay 1',
      laborCost: 1500,
      partsCost: Math.max(0, booking.estimatedCost - 1500),
      status: 'Intake',
      paymentStatus: 'Unpaid',
      partsUsed: [],
    };
    setDb((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      bookings: prev.bookings.map((b) => (b.id === booking.id ? { ...b, status: 'Converted' } : b)),
    }));
    showToast(`Booking ${booking.id} converted to Job Card ${newJob.id}.`);
    if (roleDef.allowedSheets.includes('jobs')) {
      setActiveSheet('jobs');
    }
  };

  const handleConvertBookingToWash = (booking: OnlineBooking) => {
    const newWash: WashTicket = {
      id: genId('WSH'),
      date: todayIso(),
      time: nowTimeLabel(),
      plateNo: booking.plateNo,
      vehicleModel: booking.vehicleModel,
      vehicleType: booking.vehicleType,
      customerName: booking.customerName,
      phone: booking.phone,
      bay: 'Bay 1 (Foam)',
      packageName: 'Full Wash + Vacuum',
      operator: 'Prakash Magar',
      price: booking.estimatedCost || 1100,
      status: 'Queued',
    };
    setDb((prev) => ({
      ...prev,
      wash: [newWash, ...prev.wash],
      bookings: prev.bookings.map((b) => (b.id === booking.id ? { ...b, status: 'Converted' } : b)),
    }));
    showToast(`Booking ${booking.id} sent to Wash Bay (${newWash.id}).`);
    if (roleDef.allowedSheets.includes('wash')) {
      setActiveSheet('wash');
    }
  };

  const handleExportJsonBackup = () => {
    const filename = exportFullJsonBackup(db);
    const stamp = `${todayIso()} ${nowTimeLabel()}`;
    setDb((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastExcelExport: stamp, lastJsonBackup: stamp },
    }));
    appendAudit('Backup', 'Workbook_Sync', filename, `Saved complete JSON backup (${filename}).`);
    showToast(`Saved complete JSON backup: ${filename}`);
  };

  const handleAddSupplier = (supplier: SupplierRecord) => {
    setDb((prev) => ({ ...prev, suppliers: [supplier, ...(prev.suppliers ?? [])] }));
    appendAudit('Create', 'Suppliers', supplier.id, `Added supplier ${supplier.name}.`);
    showToast(`Added supplier ${supplier.name}.`);
  };

  const handleDeleteSupplier = (id: string) => {
    setDb((prev) => ({ ...prev, suppliers: (prev.suppliers ?? []).filter((s) => s.id !== id) }));
    appendAudit('Delete', 'Suppliers', id, `Removed supplier ${id}.`);
  };

  const handleAddRecurring = (expense: RecurringExpense) => {
    setDb((prev) => ({ ...prev, recurringExpenses: [expense, ...(prev.recurringExpenses ?? [])] }));
    appendAudit('Create', 'Recurring_Expenses', expense.id, `Added recurring bill ${expense.title} (Rs. ${expense.amount}/mo).`);
    showToast(`Added recurring bill ${expense.title}.`);
  };

  const handlePayRecurring = (expense: RecurringExpense, monthKey: string) => {
    setDb((prev) => ({
      ...prev,
      recurringExpenses: (prev.recurringExpenses ?? []).map((r) =>
        r.id === expense.id ? { ...r, lastPaidMonth: monthKey } : r,
      ),
      ledger: [
        ...prev.ledger,
        {
          id: genId('LDG'),
          date: todayIso(),
          refNo: `${expense.id}-${monthKey}`,
          type: 'Expense',
          category: expense.category,
          description: `${expense.title} (${monthKey})`,
          paymentMode: expense.paymentMode,
          debit: expense.amount,
          credit: 0,
          party: expense.vendor,
        },
      ],
    }));
    appendAudit('Finance', 'Recurring_Expenses', expense.id, `Paid ${expense.title} for ${monthKey} (Rs. ${expense.amount}) & posted to ledger.`);
    showToast(`Paid ${expense.title} (${monthKey}) & posted to Accounting_Ledger.`);
  };

  const handleDeleteRecurring = (id: string) => {
    setDb((prev) => ({ ...prev, recurringExpenses: (prev.recurringExpenses ?? []).filter((r) => r.id !== id) }));
    appendAudit('Delete', 'Recurring_Expenses', id, `Deleted recurring expense ${id}.`);
  };

  const handleTransferFunds = (fromMode: PaymentMode, toMode: PaymentMode, amount: number, note: string) => {
    if (amount <= 0 || fromMode === toMode) return;
    const refNo = genId('TRF');
    const date = todayIso();
    const descBase = note ? ` — ${note}` : '';
    setDb((prev) => ({
      ...prev,
      ledger: [
        ...prev.ledger,
        {
          id: genId('LDG'),
          date,
          refNo,
          type: 'Expense',
          category: 'Contra Transfer',
          description: `Transfer out to ${toMode}${descBase}`,
          paymentMode: fromMode,
          debit: amount,
          credit: 0,
          party: `${fromMode} → ${toMode}`,
        },
        {
          id: genId('LDG'),
          date,
          refNo,
          type: 'Income',
          category: 'Contra Transfer',
          description: `Transfer in from ${fromMode}${descBase}`,
          paymentMode: toMode,
          debit: 0,
          credit: amount,
          party: `${fromMode} → ${toMode}`,
        },
      ],
    }));
    appendAudit('Finance', 'Accounting_Ledger', refNo, `Contra transfer Rs. ${amount} from ${fromMode} to ${toMode}.`);
    showToast(`Transferred Rs. ${amount.toLocaleString('en-IN')} from ${fromMode} to ${toMode}.`);
  };

  const handleAddEquipment = (item: EquipmentItem) => {
    setDb((prev) => ({ ...prev, equipment: [item, ...(prev.equipment ?? [])] }));
    appendAudit('Create', 'Equipment_Log', item.id, `Added equipment ${item.name}.`);
    showToast(`Added ${item.name} to Equipment_Log.`);
  };

  const handleUpdateEquipment = (item: EquipmentItem) => {
    setDb((prev) => ({
      ...prev,
      equipment: (prev.equipment ?? []).map((e) => (e.id === item.id ? item : e)),
    }));
    appendAudit('Update', 'Equipment_Log', item.id, `Updated equipment ${item.name} (${item.status}).`);
  };

  const handleDeleteEquipment = (id: string) => {
    setDb((prev) => ({ ...prev, equipment: (prev.equipment ?? []).filter((e) => e.id !== id) }));
    appendAudit('Delete', 'Equipment_Log', id, `Deleted equipment ${id}.`);
  };

  const handleLogEquipmentService = (item: EquipmentItem, cost: number, postToLedger: boolean) => {
    const today = todayIso();
    const nextDateObj = new Date(`${today}T00:00:00`);
    nextDateObj.setDate(nextDateObj.getDate() + 90);
    const nextServiceDate = nextDateObj.toISOString().slice(0, 10);
    setDb((prev) => ({
      ...prev,
      equipment: (prev.equipment ?? []).map((e) =>
        e.id === item.id
          ? {
              ...e,
              status: 'Operational',
              lastServiceDate: today,
              nextServiceDate,
              maintenanceCostTotal: e.maintenanceCostTotal + (cost > 0 ? cost : 0),
            }
          : e,
      ),
      ledger:
        postToLedger && cost > 0
          ? [
              ...prev.ledger,
              {
                id: genId('LDG'),
                date: today,
                refNo: item.id,
                type: 'Expense',
                category: 'Tools & Consumables',
                description: `Equipment service / calibration — ${item.name}`,
                paymentMode: 'Cash',
                debit: cost,
                credit: 0,
                party: item.name,
              },
            ]
          : prev.ledger,
    }));
    appendAudit(
      'Update',
      'Equipment_Log',
      item.id,
      `Serviced ${item.name} (Rs. ${cost})${postToLedger && cost > 0 ? ' & posted to ledger' : ''}.`,
    );
    showToast(
      `Marked ${item.name} serviced. Next due ${nextServiceDate}${postToLedger && cost > 0 ? ' & posted expense.' : '.'}`,
    );
  };

  const handleSaveAttendance = (record: StaffAttendanceRecord) => {
    setDb((prev) => {
      const list = prev.attendance ?? [];
      const exists = list.findIndex((a) => a.date === record.date && a.staffId === record.staffId);
      const next = exists >= 0 ? list.map((a, idx) => (idx === exists ? record : a)) : [record, ...list];
      return { ...prev, attendance: next };
    });
  };

  const handleAddAdvance = (advance: StaffAdvanceRecord, postToLedger: boolean) => {
    setDb((prev) => ({
      ...prev,
      staffAdvances: [advance, ...(prev.staffAdvances ?? [])],
      ledger: postToLedger
        ? [
            ...prev.ledger,
            {
              id: genId('LDG'),
              date: advance.date,
              refNo: advance.id,
              type: 'Expense',
              category: 'Staff Salary',
              description: `Salary advance — ${advance.staffName} (${advance.reason})`,
              paymentMode: 'Cash',
              debit: advance.amount,
              credit: 0,
              party: advance.staffName,
            },
          ]
        : prev.ledger,
    }));
    appendAudit('Finance', 'Staff_Advances', advance.id, `Recorded Rs. ${advance.amount} advance for ${advance.staffName}.`);
    showToast(`Recorded advance Rs. ${advance.amount.toLocaleString('en-IN')} for ${advance.staffName}.`);
  };

  const handleDeleteAdvance = (id: string) => {
    setDb((prev) => ({ ...prev, staffAdvances: (prev.staffAdvances ?? []).filter((a) => a.id !== id) }));
  };

  const handlePayPayroll = (payload: {
    staff: StaffMember;
    monthKey: string;
    baseSalary: number;
    deductionDays: number;
    commission: number;
    advanceDeducted: number;
    netPay: number;
  }) => {
    const refNo = `PAY-${payload.staff.id}-${payload.monthKey}`;
    setDb((prev) => ({
      ...prev,
      staffAdvances: (prev.staffAdvances ?? []).map((a) =>
        a.staffId === payload.staff.id && !a.settled ? { ...a, settled: true } : a,
      ),
      ledger: [
        ...prev.ledger,
        {
          id: genId('LDG'),
          date: todayIso(),
          refNo,
          type: 'Expense',
          category: 'Staff Salary',
          description: `Payroll ${payload.monthKey} — ${payload.staff.name} (Comm: Rs.${payload.commission}, Adv Ded: Rs.${payload.advanceDeducted})`,
          paymentMode: 'Bank Transfer',
          debit: payload.netPay,
          credit: 0,
          party: payload.staff.name,
        },
      ],
    }));
    appendAudit('Finance', 'Staff_Roles', refNo, `Paid net salary Rs. ${payload.netPay} to ${payload.staff.name} for ${payload.monthKey}.`);
    showToast(`Paid Rs. ${payload.netPay.toLocaleString('en-IN')} to ${payload.staff.name} & settled open advances.`);
  };

  const handleAddFleet = (contract: FleetContract) => {
    setDb((prev) => ({ ...prev, fleetContracts: [contract, ...(prev.fleetContracts ?? [])] }));
    appendAudit('Create', 'Fleet_Contracts', contract.id, `Added fleet contract ${contract.companyName}.`);
    showToast(`Added fleet contract: ${contract.companyName}.`);
  };

  const handleBillFleet = (contract: FleetContract, monthKey: string) => {
    setDb((prev) => ({
      ...prev,
      fleetContracts: (prev.fleetContracts ?? []).map((f) =>
        f.id === contract.id ? { ...f, lastBilledMonth: monthKey } : f,
      ),
      ledger: [
        ...prev.ledger,
        {
          id: genId('LDG'),
          date: todayIso(),
          refNo: `${contract.id}-${monthKey}`,
          type: 'Income',
          category: 'Workshop & Parts Sales',
          description: `Monthly Fleet Retainer — ${contract.companyName} (${monthKey})`,
          paymentMode: 'Bank Transfer',
          debit: 0,
          credit: contract.monthlyRetainer,
          party: contract.companyName,
        },
      ],
    }));
    appendAudit('Finance', 'Fleet_Contracts', contract.id, `Billed fleet retainer Rs. ${contract.monthlyRetainer} for ${monthKey}.`);
    showToast(`Billed ${contract.companyName} (${monthKey}) & posted to Accounting_Ledger.`);
  };

  const handleDeleteFleet = (id: string) => {
    setDb((prev) => ({ ...prev, fleetContracts: (prev.fleetContracts ?? []).filter((f) => f.id !== id) }));
  };

  const handleAddHealth = (record: ComponentHealthRecord) => {
    setDb((prev) => ({ ...prev, componentHealth: [record, ...(prev.componentHealth ?? [])] }));
    appendAudit('Create', 'Component_Health', record.id, `Logged ${record.componentType} health for ${record.plateNo}.`);
    showToast(`Saved ${record.componentType} health check for ${record.plateNo}.`);
  };

  const handleDeleteHealth = (id: string) => {
    setDb((prev) => ({ ...prev, componentHealth: (prev.componentHealth ?? []).filter((h) => h.id !== id) }));
  };

  const handleAddScrap = (record: ScrapDisposalRecord, postToLedger: boolean) => {
    setDb((prev) => ({
      ...prev,
      scrapLogs: [record, ...(prev.scrapLogs ?? [])],
      ledger:
        postToLedger && record.amount > 0
          ? [
              ...prev.ledger,
              {
                id: genId('LDG'),
                date: record.date,
                refNo: record.id,
                type: 'Income',
                category: 'Other Income',
                description: `Scrap / Waste sale: ${record.itemType} (${record.qty} ${record.unit})`,
                paymentMode: 'Cash',
                debit: 0,
                credit: record.amount,
                party: record.buyerName,
              },
            ]
          : prev.ledger,
    }));
    appendAudit('Create', 'Scrap_Log', record.id, `Logged disposal ${record.itemType} (${record.qty} ${record.unit}).`);
    showToast(`Saved scrap/oil log (${record.itemType})${postToLedger ? ' & posted income.' : '.'}`);
  };

  const handlePostScrapToLedger = (record: ScrapDisposalRecord) => {
    setDb((prev) => ({
      ...prev,
      scrapLogs: (prev.scrapLogs ?? []).map((s) => (s.id === record.id ? { ...s, postedToLedger: true } : s)),
      ledger: [
        ...prev.ledger,
        {
          id: genId('LDG'),
          date: todayIso(),
          refNo: record.id,
          type: 'Income',
          category: 'Other Income',
          description: `Scrap / Waste sale: ${record.itemType} (${record.qty} ${record.unit})`,
          paymentMode: 'Cash',
          debit: 0,
          credit: record.amount,
          party: record.buyerName,
        },
      ],
    }));
    showToast(`Posted ${record.itemType} sale income to Accounting_Ledger.`);
  };

  const handleDeleteScrap = (id: string) => {
    setDb((prev) => ({ ...prev, scrapLogs: (prev.scrapLogs ?? []).filter((s) => s.id !== id) }));
  };

  const handleImportJsonBackup = async (file: File) => {
    try {
      const res = await importFullJsonBackup(file);
      setDb({
        ...res.db,
        storefront: {
          ...INITIAL_STOREFRONT_CONFIG,
          ...(res.db.storefront ?? {}),
          gallery: res.db.storefront?.gallery ?? INITIAL_STOREFRONT_CONFIG.gallery,
          customSections: res.db.storefront?.customSections ?? [],
        },
        customers: Array.isArray(res.db.customers) ? res.db.customers : INITIAL_CUSTOMERS,
        udharo: Array.isArray(res.db.udharo) ? res.db.udharo : INITIAL_UDHARO_ACCOUNTS,
        purchases: Array.isArray(res.db.purchases) ? res.db.purchases : INITIAL_PURCHASES,
        zReports: Array.isArray(res.db.zReports) ? res.db.zReports : [],
        quotations: Array.isArray(res.db.quotations) ? res.db.quotations : (INITIAL_ERP_DATA.quotations ?? []),
        packages: Array.isArray(res.db.packages) ? res.db.packages : (INITIAL_ERP_DATA.packages ?? []),
        heldBills: Array.isArray(res.db.heldBills) ? res.db.heldBills : [],
        stockAudits: Array.isArray(res.db.stockAudits) ? res.db.stockAudits : [],
        returns: Array.isArray(res.db.returns) ? res.db.returns : (INITIAL_ERP_DATA.returns ?? []),
        cheques: Array.isArray(res.db.cheques) ? res.db.cheques : (INITIAL_ERP_DATA.cheques ?? []),
        auditLogs: Array.isArray(res.db.auditLogs) ? res.db.auditLogs : (INITIAL_ERP_DATA.auditLogs ?? []),
        suppliers: Array.isArray(res.db.suppliers) ? res.db.suppliers : (INITIAL_ERP_DATA.suppliers ?? []),
        recurringExpenses: Array.isArray(res.db.recurringExpenses)
          ? res.db.recurringExpenses
          : (INITIAL_ERP_DATA.recurringExpenses ?? []),
        equipment: Array.isArray(res.db.equipment) ? res.db.equipment : (INITIAL_ERP_DATA.equipment ?? []),
        attendance: Array.isArray(res.db.attendance) ? res.db.attendance : (INITIAL_ERP_DATA.attendance ?? []),
        staffAdvances: Array.isArray(res.db.staffAdvances) ? res.db.staffAdvances : (INITIAL_ERP_DATA.staffAdvances ?? []),
        fleetContracts: Array.isArray(res.db.fleetContracts) ? res.db.fleetContracts : (INITIAL_ERP_DATA.fleetContracts ?? []),
        componentHealth: Array.isArray(res.db.componentHealth) ? res.db.componentHealth : (INITIAL_ERP_DATA.componentHealth ?? []),
        scrapLogs: Array.isArray(res.db.scrapLogs) ? res.db.scrapLogs : (INITIAL_ERP_DATA.scrapLogs ?? []),
      });
      showToast(
        `Restored full JSON backup${res.restoredFormulaSheets ? ` + ${res.restoredFormulaSheets} formula sheets` : ''}.`,
      );
    } catch {
      showToast('Invalid backup file. Please upload a GadiCare .json snapshot.');
    }
  };

  const handleToggleLanguage = () => {
    const nextLang = db.settings.uiLanguage === 'ne' ? 'en' : 'ne';
    setDb((prev) => ({ ...prev, settings: { ...prev.settings, uiLanguage: nextLang } }));
    showToast(nextLang === 'ne' ? 'भाषा नेपालीमा परिवर्तन भयो।' : 'Interface language switched to English.');
  };

  const handleApplyStockAudit = (record: StockAuditRecord, postToLedger: boolean) => {
    setDb((prev) => {
      const updatedParts = prev.parts.map((part) => {
        const line = record.lines.find((l) => l.partId === part.id);
        return line ? { ...part, stockQty: line.physicalQty } : part;
      });
      const nextLedger = [...prev.ledger];
      if (postToLedger && record.netValue !== 0) {
        const isSurplus = record.netValue > 0;
        nextLedger.push({
          id: genId('LDG'),
          date: record.date,
          refNo: record.id,
          type: isSurplus ? 'Income' : 'Expense',
          category: 'Inventory Adjustment',
          description: `Stock Audit ${record.id} (${record.lines.length} SKUs reconciled)`,
          paymentMode: 'Cash',
          debit: isSurplus ? 0 : Math.abs(record.netValue),
          credit: isSurplus ? Math.abs(record.netValue) : 0,
          party: record.auditor,
        });
      }
      return {
        ...prev,
        parts: updatedParts,
        ledger: nextLedger,
        stockAudits: [record, ...(prev.stockAudits ?? [])],
      };
    });
    showToast(`Stock Audit ${record.id} applied (${record.lines.length} SKUs updated).`);
  };

  const handleAddPurchasesBulk = (orders: PurchaseOrder[]) => {
    if (orders.length === 0) return;
    setDb((prev) => ({
      ...prev,
      purchases: [...orders, ...prev.purchases],
    }));
    showToast(`Drafted ${orders.length} Purchase Order(s) from low stock.`);
    if (roleDef.allowedSheets.includes('purchases')) {
      setActiveSheet('purchases');
    }
  };

  const handleAddReturn = (record: ReturnRmaRecord) => {
    setDb((prev) => {
      const nextParts =
        record.restockPart && record.partId
          ? prev.parts.map((p) =>
              p.id === record.partId ? { ...p, stockQty: p.stockQty + record.qty } : p,
            )
          : prev.parts;
      const nextLedger = [...prev.ledger];
      if (record.refundToLedger && record.totalAmount > 0) {
        nextLedger.push({
          id: genId('LDG'),
          date: record.date,
          refNo: record.id,
          type: 'Expense',
          category: 'Sales Return / Refund',
          description: `${record.kind} — ${record.itemName} × ${record.qty} (${record.reason})`,
          paymentMode: 'Cash',
          debit: record.totalAmount,
          credit: 0,
          party: record.partyName,
        });
      }
      return {
        ...prev,
        parts: nextParts,
        ledger: nextLedger,
        returns: [record, ...(prev.returns ?? [])],
      };
    });
    const extras: string[] = [];
    if (record.restockPart && record.partId) extras.push(`restocked +${record.qty}`);
    if (record.refundToLedger && record.totalAmount > 0) extras.push('posted refund voucher');
    appendAudit('Create', 'Returns_RMA', record.id, `Logged ${record.kind} for ${record.partyName} — ${record.itemName} (Rs. ${record.totalAmount}).`);
    showToast(`Logged ${record.kind} ${record.id}${extras.length ? ` (${extras.join(', ')})` : ''}.`);
  };

  const handleAddCheque = (cheque: PdcChequeRecord) => {
    setDb((prev) => ({
      ...prev,
      cheques: [cheque, ...(prev.cheques ?? [])],
    }));
    appendAudit('Finance', 'Cheque_Register', cheque.id, `Logged ${cheque.type} PDC #${cheque.chequeNo} (${cheque.bankName}, Rs. ${cheque.amount}).`);
    showToast(`Logged ${cheque.type} PDC cheque #${cheque.chequeNo}.`);
  };

  const handleUpdateCheque = (cheque: PdcChequeRecord, postToLedger?: boolean) => {
    setDb((prev) => {
      const nextLedger = [...prev.ledger];
      if (postToLedger && cheque.status === 'Cleared') {
        const isIncoming = cheque.type === 'Received';
        nextLedger.push({
          id: genId('LDG'),
          date: todayIso(),
          refNo: cheque.chequeNo,
          type: isIncoming ? 'Income' : 'Expense',
          category: isIncoming ? 'Udharo Recovery' : 'Supplier Payment',
          description: `PDC Cheque #${cheque.chequeNo} cleared (${cheque.bankName})`,
          paymentMode: 'Bank Transfer',
          debit: isIncoming ? 0 : cheque.amount,
          credit: isIncoming ? cheque.amount : 0,
          party: cheque.partyName,
        });
      }
      return {
        ...prev,
        cheques: (prev.cheques ?? []).map((c) => (c.id === cheque.id ? cheque : c)),
        ledger: nextLedger,
      };
    });
    appendAudit('Finance', 'Cheque_Register', cheque.id, `Updated PDC #${cheque.chequeNo} status to ${cheque.status}${postToLedger ? ' & posted to ledger' : ''}.`);
    showToast(`Cheque #${cheque.chequeNo} marked ${cheque.status}${postToLedger ? ' & posted to ledger.' : '.'}`);
  };

  const handleDeleteCheque = (id: string) => {
    setDb((prev) => ({ ...prev, cheques: (prev.cheques ?? []).filter((c) => c.id !== id) }));
    appendAudit('Delete', 'Cheque_Register', id, `Deleted PDC cheque record ${id}.`);
  };

  const handleMarkServicedToday = (customerId: string, plateNo: string) => {
    const today = todayIso();
    const nextDateObj = new Date(`${today}T00:00:00`);
    nextDateObj.setDate(nextDateObj.getDate() + 90);
    const nextIso = nextDateObj.toISOString().slice(0, 10);
    setDb((prev) => ({
      ...prev,
      customers: prev.customers.map((c) => {
        if (c.id !== customerId) return c;
        const norm = plateNo.trim().toUpperCase();
        const updatedVehicles = c.vehicles?.map((v) =>
          v.plateNo.trim().toUpperCase() === norm
            ? { ...v, lastServiceDate: today, nextServiceDate: nextIso }
            : v,
        );
        const matchesPrimary = c.plateNo.trim().toUpperCase() === norm;
        return {
          ...c,
          ...(matchesPrimary ? { lastServiceDate: today, nextServiceDate: nextIso } : {}),
          ...(updatedVehicles ? { vehicles: updatedVehicles } : {}),
        };
      }),
    }));
    appendAudit('Update', 'Service_Reminders', plateNo, `Marked ${plateNo} serviced today; next service due ${nextIso}.`);
    showToast(`Marked ${plateNo} serviced today. Next due: ${nextIso}.`);
  };

  const handleCreateJobFromReminder = (
    customer: CustomerRecord,
    plateNo: string,
    vehicleModel: string,
    vehicleType: WorkshopJob['vehicleType'],
  ) => {
    const newJob: WorkshopJob = {
      id: genId('JC'),
      date: todayIso(),
      plateNo,
      vehicleModel,
      vehicleType,
      customerName: customer.name,
      phone: customer.phone,
      odometerKm: 0,
      complaint: 'Scheduled Periodic Service (from Reminder Queue)',
      mechanic: 'Bikash Tamang',
      bay: 'Lift Bay 1',
      laborCost: 1500,
      partsCost: 0,
      status: 'Intake',
      paymentStatus: 'Unpaid',
      partsUsed: [],
    };
    setDb((prev) => ({ ...prev, jobs: [newJob, ...prev.jobs] }));
    appendAudit('Create', 'Workshop_Jobs', newJob.id, `Created job card ${newJob.id} from service reminder (${plateNo}).`);
    showToast(`Opened Job Card ${newJob.id} for ${plateNo}.`);
    if (roleDef.allowedSheets.includes('jobs')) setActiveSheet('jobs');
  };

  const handleRedeemPackageVisit = (pkg: ServicePackagePlan, note: string, createWashTicket: boolean) => {
    setDb((prev) => {
      const nextPackages = (prev.packages ?? []).map((p) => {
        if (p.id !== pkg.id) return p;
        const usedCredits = Math.min(p.totalCredits, p.usedCredits + 1);
        return {
          ...p,
          usedCredits,
          status: (usedCredits >= p.totalCredits ? 'Exhausted' : 'Active') as ServicePackagePlan['status'],
          redemptions: [...p.redemptions, { id: genId('RDM'), date: todayIso(), note }],
        };
      });
      const nextWash = createWashTicket
        ? [
            {
              id: genId('WSH'),
              date: todayIso(),
              time: nowTimeLabel(),
              plateNo: pkg.plateNo,
              vehicleModel: pkg.vehicleModel,
              vehicleType: pkg.vehicleType,
              customerName: `${pkg.customerName} (${pkg.id})`,
              phone: pkg.phone,
              bay: 'Bay 1 (Foam)' as const,
              packageName: 'Foam Wash' as const,
              operator: 'Prakash Magar',
              price: 0,
              status: 'Queued' as const,
            },
            ...prev.wash,
          ]
        : prev.wash;
      return { ...prev, packages: nextPackages, wash: nextWash };
    });
    showToast(`Redeemed 1 visit from ${pkg.id}${createWashTicket ? ' & queued prepaid wash ticket.' : '.'}`);
  };

  const handleSaveZReport = (report: ZReportRecord, postVarianceVoucher: boolean) => {
    setDb((prev) => {
      const nextLedger = [...prev.ledger];
      if (postVarianceVoucher && report.variance !== 0) {
        const isOver = report.variance > 0;
        nextLedger.push({
          id: genId('LDG'),
          date: report.date,
          refNo: report.id,
          type: isOver ? 'Income' : 'Expense',
          category: 'Cash Drawer Variance',
          description: `Day close ${isOver ? 'cash overage' : 'cash shortage'} (${report.bsDate})`,
          paymentMode: 'Cash',
          debit: isOver ? 0 : Math.abs(report.variance),
          credit: isOver ? Math.abs(report.variance) : 0,
          party: report.closedBy,
        });
      }
      return {
        ...prev,
        zReports: [report, ...(prev.zReports ?? [])],
        ledger: nextLedger,
      };
    });
    showToast(`Saved Day-Close Z-Report ${report.id}${postVarianceVoucher && report.variance !== 0 ? ' & posted variance voucher.' : '.'}`);
  };

  const handleExitStandalone = () => {
    clearUrlMode();
    setUrlMode('erp');
  };

  const handleConvertQuoteToJob = (quote: QuotationRecord) => {
    const partsUsed = quote.items
      .filter((it) => it.category === 'Part')
      .map((it) => {
        const matched = it.partId ? db.parts.find((p) => p.id === it.partId) : undefined;
        return {
          partId: it.partId ?? it.id,
          sku: matched?.sku ?? 'EST-PART',
          name: it.name,
          qty: it.qty,
          unitPrice: it.rate,
        };
      });
    const partsCost = quote.items
      .filter((it) => it.category === 'Part')
      .reduce((s, it) => s + it.qty * it.rate, 0);
    const laborCost = quote.items
      .filter((it) => it.category !== 'Part')
      .reduce((s, it) => s + it.qty * it.rate, 0);

    const newJob: WorkshopJob = {
      id: genId('JC'),
      date: todayIso(),
      plateNo: quote.plateNo,
      vehicleModel: quote.vehicleModel,
      vehicleType: quote.vehicleType,
      customerName: quote.customerName,
      phone: quote.phone,
      odometerKm: quote.odometerKm ?? 0,
      complaint: quote.notes || `${quote.quoteType} (${quote.id})`,
      mechanic: 'Bikash Tamang',
      bay: 'Lift Bay 1',
      laborCost,
      partsCost,
      status: 'Intake',
      paymentStatus: 'Unpaid',
      partsUsed,
    };

    setDb((prev) => ({
      ...prev,
      jobs: [newJob, ...prev.jobs],
      quotations: (prev.quotations ?? []).map((q) =>
        q.id === quote.id ? { ...q, status: 'Converted', convertedJobId: newJob.id } : q,
      ),
    }));
    showToast(`Converted ${quote.id} into Job Card ${newJob.id}.`);
    if (roleDef.allowedSheets.includes('jobs')) {
      setActiveSheet('jobs');
    }
  };

  const handlePostCommissionPayout = (mechanicName: string, amount: number, periodLabel: string) => {
    if (amount <= 0) return;
    const entry: LedgerEntry = {
      id: genId('LDG'),
      date: todayIso(),
      refNo: genId('COM'),
      type: 'Expense',
      category: 'Mechanic Commission',
      description: `Commission payout to ${mechanicName} (${periodLabel})`,
      paymentMode: 'Cash',
      debit: amount,
      credit: 0,
      party: mechanicName,
    };
    setDb((prev) => ({ ...prev, ledger: [...prev.ledger, entry] }));
    showToast(`Posted commission payout of Rs. ${amount.toLocaleString('en-IN')} to ${mechanicName}.`);
  };

  const handleResetDemo = () => {
    setDb(INITIAL_ERP_DATA);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Workspace reset to default sample automotive ERP workbook.');
  };

  // Standalone direct URL modes (?view=tv | ?view=store | ?view=track)
  if (urlMode === 'tv') {
    return (
      <div className="min-h-screen bg-slate-950">
        <PublicDisplayView db={db} defaultTvMode={true} standaloneMode={true} onExitToErp={handleExitStandalone} />
      </div>
    );
  }

  if (urlMode === 'store') {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-[1440px] mx-auto p-3 sm:p-5">
          <WebsiteBuilderView
            db={db}
            isCustomerMode={true}
            onUpdateStorefront={(next) => setDb((prev) => ({ ...prev, storefront: next }))}
            onPublishStorefront={(next) => setDb((prev) => ({ ...prev, storefront: next }))}
            onAddBooking={(booking) => {
              setDb((prev) => ({ ...prev, bookings: [booking, ...prev.bookings] }));
              showToast(`Booking ${booking.id} saved.`);
            }}
            onAddRoadside={(sos) => {
              setDb((prev) => ({ ...prev, roadside: [sos, ...prev.roadside] }));
              showToast(`Roadside SOS ${sos.id} requested.`);
            }}
            onOpenDisplayBoard={() => setUrlMode('tv')}
          />
        </div>
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 border border-slate-700 rounded-md shadow-lg">
            {toast}
          </div>
        )}
      </div>
    );
  }

  if (urlMode === 'track') {
    return (
      <JobTrackerView
        db={db}
        initialQuery={trackInitialQuery}
        onExitToErp={handleExitStandalone}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeSheet) ?? NAV_ITEMS[0];
  const openRoadsideCount = db.roadside.filter((r) => r.status !== 'Resolved' && r.status !== 'Cancelled').length;

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-slate-200 w-60 select-none">
      {/* Brand */}
      <div className="px-4 py-4 border-b border-slate-800 flex items-center justify-between">
        <div>
          <div className="text-base font-bold tracking-tight text-white whitespace-nowrap">
            GadiCare ERP
          </div>
          <div className="text-[11px] font-mono text-emerald-400 mt-0.5">
            {t(db.settings.uiLanguage, 'brandSubtitle')}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {allowedNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSheet === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveSheet(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-emerald-700 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{navLabel(item.id, item.label, db.settings.uiLanguage)}</span>
              </span>
              {item.id === 'roadside' && openRoadsideCount > 0 && (
                <span className="font-mono text-[11px] text-red-300 font-semibold tabular-nums">
                  {openRoadsideCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Multi-Role Switcher Footer */}
      <div className="p-3 border-t border-slate-800 space-y-2 bg-slate-950/40">
        <label className="block space-y-1">
          <span className="text-[11px] text-slate-400">{t(db.settings.uiLanguage, 'activeRole')}</span>
          <select
            value={activeRole}
            onChange={(e) => handleSwitchRole(e.target.value as UserRole)}
            className="w-full px-2.5 py-1.5 text-xs font-medium bg-slate-800 text-white border border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-emerald-500"
          >
            {(Object.keys(ROLE_DEFINITIONS) as UserRole[]).map((roleId) => (
              <option key={roleId} value={roleId}>
                {ROLE_DEFINITIONS[roleId].label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500 leading-snug truncate">
            {roleDef.nepaliLabel}
          </span>
          {db.settings.pinLockEnabled && (db.settings.rolePins?.[activeRole]?.length ?? 0) === 4 && (
            <button
              type="button"
              onClick={() => {
                setScreenLocked(true);
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-300 bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 whitespace-nowrap shrink-0"
              title="Lock Screen with Role PIN"
            >
              <Lock className="w-3 h-3" />
              {t(db.settings.uiLanguage, 'lock')}
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block shrink-0 no-print">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar (Clean 3-Zone Contract) */}
        <header className="h-14 px-4 sm:px-6 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="font-semibold text-slate-500 hidden sm:inline whitespace-nowrap">
                {db.settings.businessName}
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-bold text-slate-900 truncate whitespace-nowrap">
                {navLabel(currentNav.id, currentNav.label, db.settings.uiLanguage)}
              </h1>
              <span className="hidden xl:inline text-[11px] font-mono text-slate-400 pl-2 whitespace-nowrap">
                {todayBsLabel()} {t(db.settings.uiLanguage, 'bsSuffix')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={globalImportRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImportFile(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={handleToggleLanguage}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200 transition-colors whitespace-nowrap shrink-0"
              title="Switch Interface Language (English / Nepali)"
            >
              <Languages className="w-3.5 h-3.5" />
              {db.settings.uiLanguage === 'ne' ? 'EN' : 'ने'}
            </button>
            {roleDef.id !== 'customer' && (
              <>
                <button
                  type="button"
                  onClick={() => globalImportRef.current?.click()}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {t(db.settings.uiLanguage, 'importXlsx')}
                </button>
                <button
                  type="button"
                  onClick={handleExportWorkbook}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  {t(db.settings.uiLanguage, 'exportWorkbook')}
                </button>
              </>
            )}
          </div>
        </header>

        {/* Daily Local JSON Backup Reminder Banner */}
        {(() => {
          if (backupBannerDismissed || roleDef.id === 'customer') return null;
          const lastJson = db.settings.lastJsonBackup;
          const today = todayIso();
          const isDailyDue = !lastJson || !lastJson.startsWith(today);
          if (!isDailyDue) return null;
          return (
            <div className="px-4 sm:px-6 py-2 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 no-print shrink-0">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                <span>
                  {lastJson
                    ? `Daily JSON backup due (last saved: ${lastJson}). Save today's local snapshot to protect workshop data.`
                    : 'No daily JSON backup saved yet today. Save a full local .json snapshot to protect all workshop records.'}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportJsonBackup}
                  className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
                >
                  Save Daily .json Backup
                </button>
                <button
                  type="button"
                  onClick={handleExportWorkbook}
                  className="px-2.5 py-1 text-[11px] font-semibold text-amber-900 bg-white border border-amber-300 rounded hover:bg-amber-100"
                >
                  Export .xlsx
                </button>
                <button
                  type="button"
                  onClick={() => setBackupBannerDismissed(true)}
                  className="p-1 text-amber-700 hover:text-amber-950"
                  title="Dismiss for this session"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* Scrollable Sheet Canvas */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 sheet-scroll">
          <div className="max-w-[1440px] mx-auto">
            {activeSheet === 'summary' && (
              <SummaryView
                db={db}
                allowedSheets={roleDef.allowedSheets}
                onNavigate={setActiveSheet}
                onExportWorkbook={handleExportWorkbook}
              />
            )}

            {activeSheet === 'bookings' && (
              <BookingsView
                db={db}
                isCustomerMode={activeRole === 'customer'}
                canDelete={roleDef.canDeleteRows}
                onAddBooking={(booking) => {
                  setDb((prev) => ({ ...prev, bookings: [booking, ...prev.bookings] }));
                  showToast(`Booking ${booking.id} added to Online_Bookings sheet.`);
                }}
                onUpdateBooking={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    bookings: prev.bookings.map((b) => (b.id === updated.id ? updated : b)),
                  }))
                }
                onDeleteBooking={(id) =>
                  setDb((prev) => ({ ...prev, bookings: prev.bookings.filter((b) => b.id !== id) }))
                }
                onAddRoadside={(sos) => {
                  setDb((prev) => ({ ...prev, roadside: [sos, ...prev.roadside] }));
                  showToast(`Roadside SOS ${sos.id} logged to Roadside_SOS sheet.`);
                }}
                onConvertToJob={handleConvertBookingToJob}
                onConvertToWash={handleConvertBookingToWash}
                onWhatsAppBooking={(booking) =>
                  setWaModalData({
                    title: 'Booking Confirmation (WhatsApp)',
                    recipientName: `${booking.customerName} (${booking.plateNo})`,
                    phone: booking.phone,
                    getMessage: (lang) => buildBookingWhatsApp(booking, db.settings, lang),
                  })
                }
                onImportFile={(file) => void handleImportFile(file, 'bookings')}
              />
            )}

            {activeSheet === 'roadside' && (
              <RoadsideView
                db={db}
                canDelete={roleDef.canDeleteRows}
                onAddRoadside={(sos: RoadsideJob) => {
                  setDb((prev) => ({ ...prev, roadside: [sos, ...prev.roadside] }));
                  showToast(`Dispatched ${sos.id} (${sos.issue}).`);
                }}
                onUpdateRoadside={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    roadside: prev.roadside.map((r) => (r.id === updated.id ? updated : r)),
                  }))
                }
                onDeleteRoadside={(id) =>
                  setDb((prev) => ({ ...prev, roadside: prev.roadside.filter((r) => r.id !== id) }))
                }
                onImportFile={(file) => void handleImportFile(file, 'roadside')}
                onWhatsAppRoadside={(sos) =>
                  setWaModalData({
                    title: 'Roadside Rescue ETA Alert (WhatsApp)',
                    recipientName: `${sos.customerName} (${sos.id})`,
                    phone: sos.phone,
                    getMessage: (lang) => buildRoadsideWhatsApp(sos, db.settings, lang),
                  })
                }
                onSendToPos={handleSendToPos}
              />
            )}

            {activeSheet === 'jobs' && (
              <WorkshopJobsView
                db={db}
                canDelete={roleDef.canDeleteRows}
                advisorName={roleDef.label}
                onAddJob={(job: WorkshopJob) => {
                  setDb((prev) => ({ ...prev, jobs: [job, ...prev.jobs] }));
                  showToast(`Job Card ${job.id} created.`);
                }}
                onUpdateJob={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    jobs: prev.jobs.map((j) => (j.id === updated.id ? updated : j)),
                  }))
                }
                onDeleteJob={(id) =>
                  setDb((prev) => ({ ...prev, jobs: prev.jobs.filter((j) => j.id !== id) }))
                }
                onImportFile={(file) => void handleImportFile(file, 'jobs')}
                onWhatsAppJob={(job) =>
                  setWaModalData({
                    title: `Job Status Update — ${job.id}`,
                    recipientName: `${job.customerName} (${job.plateNo})`,
                    phone: job.phone,
                    getMessage: (lang) => buildJobWhatsApp(job, db.settings, lang),
                  })
                }
                onSendToPos={handleSendToPos}
              />
            )}

            {activeSheet === 'quotations' && (
              <QuotationsView
                db={db}
                canDelete={roleDef.canDeleteRows}
                onAddQuotation={(quote: QuotationRecord) => {
                  setDb((prev) => ({ ...prev, quotations: [quote, ...(prev.quotations ?? [])] }));
                  showToast(`Saved ${quote.quoteType} ${quote.id}.`);
                }}
                onUpdateQuotation={(updated: QuotationRecord) =>
                  setDb((prev) => ({
                    ...prev,
                    quotations: (prev.quotations ?? []).map((q) => (q.id === updated.id ? updated : q)),
                  }))
                }
                onDeleteQuotation={(id: string) =>
                  setDb((prev) => ({
                    ...prev,
                    quotations: (prev.quotations ?? []).filter((q) => q.id !== id),
                  }))
                }
                onConvertToJob={handleConvertQuoteToJob}
                onWhatsAppQuotation={(quote) =>
                  setWaModalData({
                    title: `${quote.quoteType} — ${quote.id}`,
                    recipientName: `${quote.customerName} (${quote.plateNo})`,
                    phone: quote.phone,
                    getMessage: (lang) => buildQuotationWhatsApp(quote, db.settings, lang),
                  })
                }
              />
            )}

            {activeSheet === 'wash' && (
              <WashCenterView
                db={db}
                canDelete={roleDef.canDeleteRows}
                onAddWash={(ticket: WashTicket) => {
                  setDb((prev) => ({ ...prev, wash: [ticket, ...prev.wash] }));
                  showToast(`Wash token ${ticket.id} queued on ${ticket.bay}.`);
                }}
                onUpdateWash={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    wash: prev.wash.map((w) => (w.id === updated.id ? updated : w)),
                  }))
                }
                onDeleteWash={(id) =>
                  setDb((prev) => ({ ...prev, wash: prev.wash.filter((w) => w.id !== id) }))
                }
                onImportFile={(file) => void handleImportFile(file, 'wash')}
                onWhatsAppWash={(wash) =>
                  setWaModalData({
                    title: `Wash Center Alert — ${wash.id}`,
                    recipientName: `${wash.customerName} (${wash.plateNo})`,
                    phone: wash.phone,
                    getMessage: (lang) => buildWashWhatsApp(wash, db.settings, lang),
                  })
                }
                onSendToPos={handleSendToPos}
              />
            )}

            {activeSheet === 'packages' && (
              <PackagesAmcView
                db={db}
                canDelete={roleDef.canDeleteRows}
                onAddPackage={(pkg) => {
                  setDb((prev) => ({ ...prev, packages: [pkg, ...(prev.packages ?? [])] }));
                  showToast(`Saved ${pkg.planType} ${pkg.id}.`);
                }}
                onUpdatePackage={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    packages: (prev.packages ?? []).map((p) => (p.id === updated.id ? updated : p)),
                  }))
                }
                onDeletePackage={(id) =>
                  setDb((prev) => ({
                    ...prev,
                    packages: (prev.packages ?? []).filter((p) => p.id !== id),
                  }))
                }
                onRedeemVisit={handleRedeemPackageVisit}
                onSendToPos={handleSendToPos}
                onWhatsAppPackage={(pkg) =>
                  setWaModalData({
                    title: `${pkg.planType} Balance — ${pkg.id}`,
                    recipientName: `${pkg.customerName} (${pkg.plateNo || pkg.id})`,
                    phone: pkg.phone,
                    getMessage: (lang) => buildPackageWhatsApp(pkg, db.settings, lang),
                  })
                }
              />
            )}

            {activeSheet === 'parts' && (
              <PartsInventoryView
                db={db}
                canEdit={roleDef.canEditInventory}
                canDelete={roleDef.canDeleteRows}
                auditorName={roleDef.label}
                onAddPart={(part: PartItem) => {
                  setDb((prev) => ({ ...prev, parts: [part, ...prev.parts] }));
                  showToast(`Added ${part.sku} to Parts_Inventory.`);
                }}
                onAddPartsBulk={(parts: PartItem[]) => {
                  setDb((prev) => ({ ...prev, parts: [...parts, ...prev.parts] }));
                  showToast(`Pasted ${parts.length} parts directly from Excel.`);
                }}
                onUpdatePart={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    parts: prev.parts.map((p) => (p.id === updated.id ? updated : p)),
                  }))
                }
                onDeletePart={(id) =>
                  setDb((prev) => ({ ...prev, parts: prev.parts.filter((p) => p.id !== id) }))
                }
                onApplyStockAudit={handleApplyStockAudit}
                onAddPurchasesBulk={handleAddPurchasesBulk}
                onImportFile={(file) => void handleImportFile(file, 'parts')}
              />
            )}

            {activeSheet === 'pos' && (
              <PosView
                key={posKey}
                db={db}
                cashierName={roleDef.label}
                initialCart={posDraftCart}
                onClearInitialCart={() => setPosDraftCart(null)}
                onCompleteSale={handleCompletePosSale}
                onHoldBill={(bill: HeldPosBill) => {
                  setDb((prev) => ({ ...prev, heldBills: [bill, ...(prev.heldBills ?? [])] }));
                  showToast(`Bill ${bill.id} parked for ${bill.customerName}.`);
                }}
                onDeleteHeldBill={(id: string) =>
                  setDb((prev) => ({
                    ...prev,
                    heldBills: (prev.heldBills ?? []).filter((b) => b.id !== id),
                  }))
                }
                onViewInvoice={setActiveInvoice}
                onDeleteInvoice={(id) =>
                  setDb((prev) => ({ ...prev, invoices: prev.invoices.filter((i) => i.id !== id) }))
                }
                canDelete={roleDef.canDeleteRows}
              />
            )}

            {activeSheet === 'purchases' && (
              <PurchasesView
                db={db}
                canEdit={roleDef.canEditInventory}
                canDelete={roleDef.canDeleteRows}
                onAddPurchase={(po: PurchaseOrder) => {
                  setDb((prev) => ({ ...prev, purchases: [po, ...prev.purchases] }));
                  showToast(`Created Purchase Order ${po.id} (${po.supplier}).`);
                }}
                onAddPurchasesBulk={handleAddPurchasesBulk}
                onReceivePurchase={handleReceivePurchase}
                onDeletePurchase={(id) =>
                  setDb((prev) => ({ ...prev, purchases: prev.purchases.filter((p) => p.id !== id) }))
                }
                onAddSupplier={handleAddSupplier}
                onDeleteSupplier={handleDeleteSupplier}
              />
            )}

            {activeSheet === 'returns' && (
              <ReturnsRmaView
                db={db}
                canDelete={roleDef.canDeleteRows}
                onAddReturn={handleAddReturn}
                onUpdateReturn={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    returns: (prev.returns ?? []).map((r) => (r.id === updated.id ? updated : r)),
                  }))
                }
                onDeleteReturn={(id) =>
                  setDb((prev) => ({
                    ...prev,
                    returns: (prev.returns ?? []).filter((r) => r.id !== id),
                  }))
                }
                onWhatsAppReturn={(record) =>
                  setWaModalData({
                    title: `${record.kind} — ${record.id}`,
                    recipientName: `${record.partyName} (${record.refNo || record.id})`,
                    phone: record.phone,
                    getMessage: (lang) => buildReturnRmaWhatsApp(record, db.settings, lang),
                  })
                }
              />
            )}

            {activeSheet === 'ledger' && (
              <AccountingView
                db={db}
                canEdit={roleDef.canEditLedger}
                canDelete={roleDef.canDeleteRows}
                closedByName={roleDef.label}
                onAddEntry={(entry: LedgerEntry) => {
                  setDb((prev) => ({ ...prev, ledger: [...prev.ledger, entry] }));
                  showToast(`Posted ${entry.type} voucher ${entry.refNo}.`);
                }}
                onUpdateEntry={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    ledger: prev.ledger.map((l) => (l.id === updated.id ? updated : l)),
                  }))
                }
                onDeleteEntry={(id) =>
                  setDb((prev) => ({ ...prev, ledger: prev.ledger.filter((l) => l.id !== id) }))
                }
                onAddUdharo={(account: UdharoAccount) => {
                  setDb((prev) => ({ ...prev, udharo: [account, ...prev.udharo] }));
                  showToast(`Added ${account.partyType} Udharo for ${account.partyName}.`);
                }}
                onRecordUdharoPayment={handleRecordUdharoPayment}
                onDeleteUdharo={(id) =>
                  setDb((prev) => ({ ...prev, udharo: prev.udharo.filter((u) => u.id !== id) }))
                }
                onSaveZReport={handleSaveZReport}
                onWhatsAppUdharo={(account) =>
                  setWaModalData({
                    title: 'Udharo Payment Reminder (WhatsApp)',
                    recipientName: `${account.partyName} (${account.refNo})`,
                    phone: account.phone,
                    getMessage: (lang) => buildUdharoWhatsApp(account, db.settings, lang),
                  })
                }
                onWhatsAppZReport={(report) =>
                  setWaModalData({
                    title: `Daily Z-Report Summary (${report.id})`,
                    recipientName: `Owner / Hotline`,
                    phone: db.storefront.whatsappNo || db.settings.phone,
                    getMessage: (lang) => buildZReportWhatsApp(report, db.settings, lang),
                  })
                }
                onAddCheque={handleAddCheque}
                onUpdateCheque={handleUpdateCheque}
                onDeleteCheque={handleDeleteCheque}
                onAddRecurring={handleAddRecurring}
                onPayRecurring={handlePayRecurring}
                onDeleteRecurring={handleDeleteRecurring}
                onTransferFunds={handleTransferFunds}
                onImportFile={(file) => void handleImportFile(file, 'ledger')}
              />
            )}

            {activeSheet === 'crm' && (
              <CustomersCrmView
                db={db}
                canDelete={roleDef.canDeleteRows}
                onAddCustomer={(customer: CustomerRecord) => {
                  setDb((prev) => ({ ...prev, customers: [customer, ...prev.customers] }));
                  showToast(`Added customer ${customer.name} (${customer.plateNo}).`);
                }}
                onUpdateCustomer={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    customers: prev.customers.map((c) => (c.id === updated.id ? updated : c)),
                  }))
                }
                onDeleteCustomer={(id) =>
                  setDb((prev) => ({ ...prev, customers: prev.customers.filter((c) => c.id !== id) }))
                }
                onWhatsAppCustomer={(customer) =>
                  setWaModalData({
                    title: 'Next Service Reminder (WhatsApp)',
                    recipientName: `${customer.name} (${customer.plateNo})`,
                    phone: customer.phone,
                    getMessage: (lang) => buildServiceDueWhatsApp(customer, db.settings, lang),
                  })
                }
                onImportFile={(file) => void handleImportFile(file)}
              />
            )}

            {activeSheet === 'reminders' && (
              <ServiceRemindersView
                db={db}
                onWhatsAppReminder={(customer, plateNo, vehicleModel, nextServiceDate, nextServiceKm) =>
                  setWaModalData({
                    title: `Service Due Reminder — ${plateNo}`,
                    recipientName: `${customer.name} (${plateNo})`,
                    phone: customer.phone,
                    getMessage: (lang) =>
                      buildServiceDueWhatsApp(
                        { ...customer, plateNo, vehicleModel, nextServiceDate, nextServiceKm },
                        db.settings,
                        lang,
                      ),
                  })
                }
                onMarkServicedToday={handleMarkServicedToday}
                onCreateJobFromReminder={handleCreateJobFromReminder}
              />
            )}

            {activeSheet === 'equipment' && (
              <EquipmentView
                db={db}
                canEdit={roleDef.canEditInventory || activeRole === 'advisor' || activeRole === 'mechanic'}
                canDelete={roleDef.canDeleteRows}
                onAddEquipment={handleAddEquipment}
                onUpdateEquipment={handleUpdateEquipment}
                onLogService={handleLogEquipmentService}
                onDeleteEquipment={handleDeleteEquipment}
              />
            )}

            {activeSheet === 'fleet' && (
              <FleetAndLogsView
                db={db}
                canEdit={roleDef.canEditInventory || activeRole === 'advisor' || activeRole === 'owner' || activeRole === 'cashier'}
                canDelete={roleDef.canDeleteRows}
                onAddFleet={handleAddFleet}
                onBillFleet={handleBillFleet}
                onDeleteFleet={handleDeleteFleet}
                onAddHealth={handleAddHealth}
                onDeleteHealth={handleDeleteHealth}
                onAddScrap={handleAddScrap}
                onPostScrapToLedger={handlePostScrapToLedger}
                onDeleteScrap={handleDeleteScrap}
              />
            )}

            {activeSheet === 'staff' && (
              <StaffRolesView
                db={db}
                activeRole={activeRole}
                canManage={roleDef.canManageRoles}
                onSwitchRole={handleSwitchRole}
                onAddStaff={(member: StaffMember) => {
                  setDb((prev) => ({ ...prev, staff: [...prev.staff, member] }));
                  showToast(`Added ${member.name} (${ROLE_DEFINITIONS[member.role].label}).`);
                }}
                onUpdateStaff={(updated) =>
                  setDb((prev) => ({
                    ...prev,
                    staff: prev.staff.map((s) => (s.id === updated.id ? updated : s)),
                  }))
                }
                onDeleteStaff={(id) =>
                  setDb((prev) => ({ ...prev, staff: prev.staff.filter((s) => s.id !== id) }))
                }
                onPostCommissionPayout={handlePostCommissionPayout}
                onSaveAttendance={handleSaveAttendance}
                onAddAdvance={handleAddAdvance}
                onDeleteAdvance={handleDeleteAdvance}
                onPayPayroll={handlePayPayroll}
              />
            )}

            {activeSheet === 'display' && (
              <PublicDisplayView db={db} />
            )}

            {activeSheet === 'website' && (
              <WebsiteBuilderView
                db={db}
                isCustomerMode={activeRole === 'customer'}
                onUpdateStorefront={(next) => setDb((prev) => ({ ...prev, storefront: next }))}
                onPublishStorefront={(next) => {
                  setDb((prev) => ({ ...prev, storefront: next }));
                  showToast('Storefront website published and saved.');
                }}
                onAddBooking={(booking) => {
                  setDb((prev) => ({ ...prev, bookings: [booking, ...prev.bookings] }));
                  showToast(`Order/Booking ${booking.id} synced to Online_Bookings sheet.`);
                }}
                onAddRoadside={(sos) => {
                  setDb((prev) => ({ ...prev, roadside: [sos, ...prev.roadside] }));
                  showToast(`Roadside SOS ${sos.id} added from storefront.`);
                }}
                onSendPartsToPos={handleSendToPos}
                onOpenDisplayBoard={() => setActiveSheet('display')}
              />
            )}

            {activeSheet === 'settings' && (
              <SettingsSyncView
                db={db}
                onUpdateSettings={(next: WorkshopSettings) =>
                  setDb((prev) => ({ ...prev, settings: next }))
                }
                onExportWorkbook={handleExportWorkbook}
                onImportWorkbook={(file) => void handleImportFile(file)}
                onExportJsonBackup={handleExportJsonBackup}
                onImportJsonBackup={(file) => void handleImportJsonBackup(file)}
                onClearAuditLogs={() => {
                  setDb((prev) => ({ ...prev, auditLogs: [] }));
                  showToast('Audit log cleared.');
                }}
                onResetDemo={handleResetDemo}
              />
            )}
          </div>
        </main>

        {/* Classic Excel Bottom Sheet Tabs Bar */}
        {allowedNavItems.length > 1 && (
          <footer className="h-9 bg-slate-100 border-t border-slate-300 flex items-end overflow-x-auto px-2 gap-0.5 shrink-0 no-print sheet-scroll">
            {allowedNavItems.map((item) => {
              const isActive = activeSheet === item.id;
              return (
                <button
                  key={`tab-${item.id}`}
                  type="button"
                  onClick={() => setActiveSheet(item.id)}
                  className={`px-3 py-1.5 text-[11px] font-mono whitespace-nowrap shrink-0 border-x border-t transition-colors ${
                    isActive
                      ? 'bg-white text-emerald-800 font-semibold border-slate-300 -mb-px pb-[7px] border-t-2 border-t-emerald-700'
                      : 'bg-slate-200/70 text-slate-600 border-slate-300/70 hover:bg-slate-50'
                  }`}
                >
                  {item.sheetTabName}
                </button>
              );
            })}
          </footer>
        )}
      </div>

      {/* Printable VAT Invoice Modal */}
      <InvoiceModal
        invoice={activeInvoice}
        settings={db.settings}
        onWhatsAppInvoice={(invoice) =>
          setWaModalData({
            title: `Send Invoice Summary — ${invoice.invoiceNo}`,
            recipientName: invoice.customerName,
            phone: invoice.phone,
            getMessage: (lang) => buildInvoiceWhatsApp(invoice, db.settings, lang),
          })
        }
        onClose={() => setActiveInvoice(null)}
      />

      {/* Bilingual WhatsApp Message Preview Modal */}
      <WhatsAppModal data={waModalData} onClose={() => setWaModalData(null)} />

      {/* Role Switch PIN Unlock Modal */}
      <PinLockModal
        open={pendingRoleSwitch !== null}
        targetRole={pendingRoleSwitch ?? activeRole}
        expectedPin={pendingRoleSwitch ? (db.settings.rolePins?.[pendingRoleSwitch] ?? '') : ''}
        title="Enter Role PIN"
        allowCancel={true}
        onCancel={() => setPendingRoleSwitch(null)}
        onSuccess={() => {
          if (pendingRoleSwitch) {
            applyRoleSwitch(pendingRoleSwitch);
          }
          setPendingRoleSwitch(null);
        }}
      />

      {/* Screen Lock PIN Unlock Modal */}
      <PinLockModal
        open={screenLocked}
        targetRole={activeRole}
        expectedPin={db.settings.rolePins?.[activeRole] ?? ''}
        title="Workspace Locked"
        allowCancel={false}
        onSuccess={() => {
          setScreenLocked(false);
          showToast('Workspace unlocked.');
        }}
      />

      {/* Non-intrusive Action Toast */}
      {toast && (
        <div className="fixed bottom-12 right-5 z-50 px-4 py-2.5 text-xs font-medium text-white bg-slate-900 border border-slate-700 rounded-md shadow-lg no-print">
          {toast}
        </div>
      )}
    </div>
  );
}
