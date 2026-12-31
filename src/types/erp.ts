export type UserRole =
  | 'owner'
  | 'advisor'
  | 'mechanic'
  | 'cashier'
  | 'washer'
  | 'roadside'
  | 'customer';

export type SheetId =
  | 'summary'
  | 'bookings'
  | 'roadside'
  | 'jobs'
  | 'quotations'
  | 'wash'
  | 'packages'
  | 'parts'
  | 'purchases'
  | 'returns'
  | 'pos'
  | 'ledger'
  | 'crm'
  | 'reminders'
  | 'equipment'
  | 'fleet'
  | 'staff'
  | 'display'
  | 'website'
  | 'settings';

export type UiLanguage = 'en' | 'ne';

export type VehicleType = 'Car' | 'SUV' | 'Pickup' | 'Bike' | 'Scooter' | 'Van';

export type PaymentMode = 'Cash' | 'Fonepay QR' | 'eSewa / Khalti' | 'Bank Transfer' | 'Credit (Udharo)';

export type BookingStatus = 'Pending' | 'Confirmed' | 'Converted' | 'Cancelled';

export interface OnlineBooking {
  id: string;
  date: string;
  timeSlot: string;
  customerName: string;
  phone: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  serviceType: 'Periodic Service' | 'Mechanical Repair' | 'Foam / Full Wash' | 'Parts Fitment' | 'AC / Electrical';
  estimatedCost: number;
  status: BookingStatus;
  notes: string;
}

export type RoadsideStatus = 'Requested' | 'Assigned' | 'En Route' | 'On Site' | 'Resolved' | 'Cancelled';

export interface RoadsideJob {
  id: string;
  date: string;
  time: string;
  customerName: string;
  phone: string;
  plateNo: string;
  vehicleType: VehicleType;
  issue: string;
  location: string;
  coordinates: string;
  assignedTech: string;
  recoveryVan: string;
  etaMin: number;
  charge: number;
  status: RoadsideStatus;
  paid: boolean;
  notes: string;
}

export type JobStatus = 'Intake' | 'In Repair' | 'Waiting Parts' | 'Ready' | 'Completed';

export interface WorkshopJobPart {
  partId: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface IntakePhoto {
  id: string;
  dataUrl: string;
  label: 'Front' | 'Rear' | 'Left' | 'Right' | 'Damage' | 'Odometer' | 'Interior' | 'Other';
  caption: string;
  takenAt: string;
}

export interface VehicleIntakeChecklist {
  fuelLevel: 'E' | '1/4' | '1/2' | '3/4' | 'F';
  damagedZones: string[];
  valuables: string[];
  notes: string;
  inspector: string;
  checkedAt: string;
  photos?: IntakePhoto[];
  customerSignature?: string;
}

export type InspectionTemplateType = 'Car (ICE)' | 'Bike / Scooter' | 'EV (Electric)';
export type InspectionItemStatus = 'Pass' | 'Attention' | 'Fail' | 'N/A';

export interface InspectionChecklistItem {
  id: string;
  group: string;
  label: string;
  status: InspectionItemStatus;
  note: string;
}

export interface VehicleInspection {
  templateType: InspectionTemplateType;
  items: InspectionChecklistItem[];
  updatedAt: string;
  inspector: string;
}

export interface WorkshopJob {
  id: string;
  date: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  customerName: string;
  phone: string;
  odometerKm: number;
  complaint: string;
  mechanic: string;
  bay: string;
  laborCost: number;
  partsCost: number;
  status: JobStatus;
  paymentStatus: 'Unpaid' | 'Partial' | 'Paid';
  partsUsed: WorkshopJobPart[];
  intake?: VehicleIntakeChecklist;
  inspection?: VehicleInspection;
}

export type WashStatus = 'Queued' | 'Washing' | 'Drying' | 'Ready' | 'Paid';

export interface WashTicket {
  id: string;
  date: string;
  time: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  customerName: string;
  phone: string;
  bay: 'Bay 1 (Foam)' | 'Bay 2 (Detail)' | 'Bay 3 (Underbody/Bike)';
  packageName: 'Quick Rinse' | 'Foam Wash' | 'Full Wash + Vacuum' | 'Ceramic Polish' | 'Underbody Degrease';
  operator: string;
  price: number;
  status: WashStatus;
}

export interface PartItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  brand: string;
  compatibleModel: string;
  rackLocation: string;
  stockQty: number;
  reorderLevel: number;
  unitCost: number;
  sellPrice: number;
  supplier: string;
}

export interface PosLineItem {
  id: string;
  sourceType: 'part' | 'labor' | 'wash' | 'roadside' | 'custom';
  refId?: string;
  name: string;
  sku?: string;
  qty: number;
  rate: number;
}

export interface SplitPaymentLeg {
  mode: PaymentMode;
  amount: number;
}

export interface HeldPosBill {
  id: string;
  savedAt: string;
  customerName: string;
  phone: string;
  plateNo: string;
  customerPan: string;
  sourceRef: string;
  discount: number;
  vatEnabled: boolean;
  items: PosLineItem[];
}

export interface PosInvoice {
  id: string;
  invoiceNo: string;
  date: string;
  time: string;
  customerName: string;
  phone: string;
  plateNo: string;
  customerPan: string;
  subtotal: number;
  discount: number;
  vatEnabled: boolean;
  vatAmount: number;
  grandTotal: number;
  paymentMode: PaymentMode;
  splitPayments?: SplitPaymentLeg[];
  cashier: string;
  sourceRef: string;
  items: PosLineItem[];
}

export type LedgerType = 'Income' | 'Expense';

export interface LedgerEntry {
  id: string;
  date: string;
  refNo: string;
  type: LedgerType;
  category: string;
  description: string;
  paymentMode: PaymentMode;
  debit: number;
  credit: number;
  party: string;
  receiptPhoto?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: Exclude<UserRole, 'customer'>;
  phone: string;
  shift: 'Morning (7AM–3PM)' | 'Day (9AM–6PM)' | 'Evening (12PM–8PM)' | 'On-Call 24/7';
  salaryNpr: number;
  commissionRatePct?: number;
  active: boolean;
  specialty: string;
}

export interface WorkshopSettings {
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  panVatNo: string;
  invoicePrefix: string;
  defaultVatRate: number;
  defaultVatEnabled: boolean;
  currencySymbol: string;
  roadsideHotline: string;
  lastExcelExport: string | null;
  lastJsonBackup?: string | null;
  pinLockEnabled?: boolean;
  rolePins?: Partial<Record<UserRole, string>>;
  uiLanguage?: UiLanguage;
}

export interface CustomerVehicle {
  id: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  lastServiceDate: string;
  nextServiceDate: string;
  nextServiceKm: number;
  notes?: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  phone: string;
  email: string;
  address: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  lastServiceDate: string;
  nextServiceDate: string;
  nextServiceKm: number;
  notes: string;
  vehicles?: CustomerVehicle[];
  loyaltyPoints?: number;
  referredBy?: string;
}

export interface UdharoPayment {
  id: string;
  date: string;
  amount: number;
  paymentMode: PaymentMode;
  note: string;
}

export interface UdharoAccount {
  id: string;
  partyType: 'Customer' | 'Supplier';
  partyName: string;
  phone: string;
  refNo: string;
  date: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  status: 'Open' | 'Partial' | 'Settled';
  notes: string;
  payments: UdharoPayment[];
}

export type StorefrontSectionId =
  | 'hero'
  | 'tracker'
  | 'services'
  | 'parts'
  | 'wash'
  | 'gallery'
  | 'roadside'
  | 'testimonials'
  | 'contact'
  | string;

export interface StorefrontServiceCard {
  id: string;
  title: string;
  subtitle: string;
  priceLabel: string;
  description: string;
}

export interface StorefrontTestimonial {
  id: string;
  author: string;
  vehicle: string;
  quote: string;
}

export interface GalleryPhoto {
  id: string;
  url: string;
  title: string;
  caption: string;
}

export interface CustomWebsiteSection {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  ctaLabel: string;
  ctaAction: 'book' | 'sos' | 'display' | 'none';
  align: 'left' | 'center';
  theme: 'light' | 'muted' | 'dark';
}

export interface StorefrontConfig {
  brandTitle: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaLabel: string;
  heroSecondaryCta: string;
  heroImage: string;
  accentColor: string;
  announcementBar: string;
  showAnnouncement: boolean;
  published: boolean;
  lastPublished: string | null;
  sectionOrder: StorefrontSectionId[];
  enabledSections: Record<string, boolean>;
  services: StorefrontServiceCard[];
  testimonials: StorefrontTestimonial[];
  gallery: GalleryPhoto[];
  customSections: CustomWebsiteSection[];
  openingHours: string;
  whatsappNo: string;
}

export interface PurchaseLineItem {
  partId?: string;
  sku: string;
  name: string;
  qty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  billNo: string;
  date: string;
  supplier: string;
  supplierPan: string;
  phone: string;
  vatEnabled: boolean;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  paymentStatus: 'Paid' | 'Credit (Baki)';
  paymentMode: PaymentMode;
  status: 'Ordered' | 'Received' | 'Cancelled';
  notes: string;
  items: PurchaseLineItem[];
}

export interface ZReportRecord {
  id: string;
  date: string;
  bsDate: string;
  closedAt: string;
  closedBy: string;
  openingFloat: number;
  invoiceCount: number;
  grossSales: number;
  discounts: number;
  taxableSales: number;
  vatCollected: number;
  grandTotalSales: number;
  cashSales: number;
  qrSales: number;
  walletSales: number;
  bankSales: number;
  creditSales: number;
  cashUdharoCollected: number;
  cashExpenses: number;
  expectedCash: number;
  actualCash: number;
  variance: number;
  denominations: Record<string, number>;
  notes: string;
}

export type QuotationStatus = 'Draft' | 'Sent' | 'Approved' | 'Converted' | 'Rejected';

export interface QuotationLineItem {
  id: string;
  category: 'Part' | 'Labor' | 'Dent / Paint' | 'Wash' | 'Other';
  partId?: string;
  sku?: string;
  name: string;
  qty: number;
  rate: number;
}

export interface QuotationRecord {
  id: string;
  date: string;
  validUntil: string;
  quoteType: 'Service Quote' | 'Insurance Estimate';
  customerName: string;
  phone: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  odometerKm: number;
  insuranceCompany?: string;
  policyNo?: string;
  claimNo?: string;
  surveyorName?: string;
  deductibleAmount: number;
  vatEnabled: boolean;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  status: QuotationStatus;
  notes: string;
  items: QuotationLineItem[];
  convertedJobId?: string;
}

export type ServicePackageType = 'Wash Card' | 'Service Bundle' | 'AMC Plan';

export interface PackageRedemption {
  id: string;
  date: string;
  note: string;
}

export interface ServicePackagePlan {
  id: string;
  planType: ServicePackageType;
  name: string;
  customerName: string;
  phone: string;
  plateNo: string;
  vehicleModel: string;
  vehicleType: VehicleType;
  totalCredits: number;
  usedCredits: number;
  price: number;
  startDate: string;
  expiryDate: string;
  status: 'Active' | 'Exhausted' | 'Expired';
  notes: string;
  redemptions: PackageRedemption[];
}

export interface StockAuditLine {
  partId: string;
  sku: string;
  name: string;
  systemQty: number;
  physicalQty: number;
  variance: number;
  unitCost: number;
  varianceValue: number;
  reason: string;
}

export interface StockAuditRecord {
  id: string;
  date: string;
  auditor: string;
  countedSkus: number;
  surplusValue: number;
  shortageValue: number;
  netValue: number;
  postedToLedger: boolean;
  notes: string;
  lines: StockAuditLine[];
}

export type ReturnRmaKind = 'Customer Return' | 'Warranty Claim (RMA)';
export type ReturnRmaStatus = 'Pending' | 'Sent to Supplier' | 'Approved' | 'Refunded' | 'Replaced' | 'Rejected';

export interface ReturnRmaRecord {
  id: string;
  date: string;
  kind: ReturnRmaKind;
  refNo: string;
  partyName: string;
  phone: string;
  plateNo: string;
  partId?: string;
  sku: string;
  itemName: string;
  qty: number;
  unitAmount: number;
  totalAmount: number;
  restockPart: boolean;
  refundToLedger: boolean;
  reason: string;
  status: ReturnRmaStatus;
  notes: string;
}

export type ChequeType = 'Received' | 'Issued';
export type ChequeStatus = 'Pending' | 'Deposited' | 'Cleared' | 'Bounced' | 'Cancelled';

export interface PdcChequeRecord {
  id: string;
  type: ChequeType;
  chequeNo: string;
  bankName: string;
  partyName: string;
  phone: string;
  refNo: string;
  issueDate: string;
  clearanceDate: string;
  amount: number;
  status: ChequeStatus;
  postedToLedger: boolean;
  notes: string;
}

export type AuditActionType = 'Create' | 'Update' | 'Delete' | 'Finance' | 'Security' | 'Backup' | 'Import';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  date: string;
  role: UserRole;
  roleLabel: string;
  action: AuditActionType;
  sheet: string;
  refId: string;
  summary: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  panNo: string;
  phone: string;
  address: string;
  paymentTerms: string;
  categories: string;
  notes: string;
}

export interface RecurringExpense {
  id: string;
  title: string;
  category: string;
  vendor: string;
  amount: number;
  dueDay: number;
  paymentMode: PaymentMode;
  lastPaidMonth: string;
  active: boolean;
  notes: string;
}

export type EquipmentStatus = 'Operational' | 'Maintenance Due' | 'Under Repair' | 'Retired';

export interface EquipmentItem {
  id: string;
  name: string;
  category: 'Hydraulic Lift' | 'Compressor' | 'Diagnostic Tool' | 'Wash Equipment' | 'Power Tool' | 'Safety / Misc';
  brandModel: string;
  serialNo: string;
  locationBay: string;
  custodian: string;
  purchaseDate: string;
  lastServiceDate: string;
  nextServiceDate: string;
  maintenanceCostTotal: number;
  status: EquipmentStatus;
  notes: string;
}

export type StaffAttendanceStatus = 'Present' | 'Half Day' | 'Absent' | 'Leave';

export interface StaffAttendanceRecord {
  id: string;
  date: string;
  staffId: string;
  staffName: string;
  status: StaffAttendanceStatus;
  note?: string;
}

export interface StaffAdvanceRecord {
  id: string;
  date: string;
  staffId: string;
  staffName: string;
  amount: number;
  reason: string;
  settled: boolean;
}

export interface FleetContract {
  id: string;
  companyName: string;
  panNo: string;
  contactName: string;
  phone: string;
  vehicles: string[];
  monthlyRetainer: number;
  billingDay: number;
  discountPct: number;
  lastBilledMonth: string;
  status: 'Active' | 'Paused' | 'Expired';
  notes: string;
}

export type ComponentHealthType = 'Tyre' | '12V Battery' | 'EV Battery Pack';

export interface ComponentHealthRecord {
  id: string;
  date: string;
  plateNo: string;
  vehicleModel: string;
  componentType: ComponentHealthType;
  brandSerial: string;
  reading: string;
  condition: 'Good' | 'Monitor' | 'Replace';
  warrantyExpiry: string;
  notes: string;
}

export type ScrapItemType = 'Used Engine Oil' | 'Scrap Metal' | 'Old Batteries' | 'Old Tyres' | 'Filters / Misc';

export interface ScrapDisposalRecord {
  id: string;
  date: string;
  itemType: ScrapItemType;
  qty: number;
  unit: string;
  buyerName: string;
  amount: number;
  postedToLedger: boolean;
  notes: string;
}

export interface ErpDatabase {
  settings: WorkshopSettings;
  storefront: StorefrontConfig;
  customers: CustomerRecord[];
  udharo: UdharoAccount[];
  purchases: PurchaseOrder[];
  bookings: OnlineBooking[];
  roadside: RoadsideJob[];
  jobs: WorkshopJob[];
  wash: WashTicket[];
  parts: PartItem[];
  invoices: PosInvoice[];
  ledger: LedgerEntry[];
  staff: StaffMember[];
  zReports?: ZReportRecord[];
  quotations?: QuotationRecord[];
  packages?: ServicePackagePlan[];
  heldBills?: HeldPosBill[];
  stockAudits?: StockAuditRecord[];
  returns?: ReturnRmaRecord[];
  cheques?: PdcChequeRecord[];
  auditLogs?: AuditLogEntry[];
  suppliers?: SupplierRecord[];
  recurringExpenses?: RecurringExpense[];
  equipment?: EquipmentItem[];
  attendance?: StaffAttendanceRecord[];
  staffAdvances?: StaffAdvanceRecord[];
  fleetContracts?: FleetContract[];
  componentHealth?: ComponentHealthRecord[];
  scrapLogs?: ScrapDisposalRecord[];
}

export interface RoleDefinition {
  id: UserRole;
  label: string;
  nepaliLabel: string;
  description: string;
  allowedSheets: SheetId[];
  canEditInventory: boolean;
  canEditLedger: boolean;
  canDeleteRows: boolean;
  canManageRoles: boolean;
  defaultSheet: SheetId;
}
