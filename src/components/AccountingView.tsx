import React, { useMemo, useRef, useState } from 'react';
import { Banknote, Camera, Image as ImageIcon, MessageCircle, Plus, Trash2, X } from 'lucide-react';
import {
  ErpDatabase,
  LedgerEntry,
  LedgerType,
  PaymentMode,
  PdcChequeRecord,
  RecurringExpense,
  UdharoAccount,
  UdharoPayment,
  ZReportRecord,
} from '../types/erp';
import { formatNpr, genId, todayIso } from '../utils/format';
import { formatBsDate, getFiscalYearOptions, isDateInFiscalYear } from '../utils/nepalDate';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { ZReportPanel } from './ZReportPanel';
import { PnlChartsPanel } from './PnlChartsPanel';
import { UdharoAgingPanel } from './UdharoAgingPanel';
import { ChequeRegisterPanel } from './ChequeRegisterPanel';
import { RecurringExpensesPanel } from './RecurringExpensesPanel';
import { AccountBalancesPanel } from './AccountBalancesPanel';
import { VatRegisterPanel } from './VatRegisterPanel';
import { t } from '../utils/i18n';

async function compressReceiptToDataUrl(file: File, maxWidth = 720, quality = 0.65): Promise<string> {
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
      img.onerror = () => reject(new Error('Invalid receipt image'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Read failed'));
    reader.readAsDataURL(file);
  });
}

interface AccountingViewProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  closedByName: string;
  onAddEntry: (entry: LedgerEntry) => void;
  onUpdateEntry: (entry: LedgerEntry) => void;
  onDeleteEntry: (id: string) => void;
  onAddUdharo: (account: UdharoAccount) => void;
  onRecordUdharoPayment: (accountId: string, payment: UdharoPayment) => void;
  onDeleteUdharo: (id: string) => void;
  onSaveZReport: (report: ZReportRecord, postVarianceVoucher: boolean) => void;
  onWhatsAppUdharo: (account: UdharoAccount) => void;
  onWhatsAppZReport: (report: ZReportRecord) => void;
  onAddCheque: (cheque: PdcChequeRecord) => void;
  onUpdateCheque: (cheque: PdcChequeRecord, postToLedger?: boolean) => void;
  onDeleteCheque: (id: string) => void;
  onAddRecurring: (expense: RecurringExpense) => void;
  onPayRecurring: (expense: RecurringExpense, monthKey: string) => void;
  onDeleteRecurring: (id: string) => void;
  onTransferFunds: (fromMode: PaymentMode, toMode: PaymentMode, amount: number, note: string) => void;
  onImportFile: (file: File) => void;
}

const CATEGORIES_INCOME = ['Workshop & Parts Sales', 'POS Counter Sales', 'Wash Bay Revenue', 'Roadside Recovery', 'Udharo Recovery', 'Opening Balance', 'Other Income'];
const CATEGORIES_EXPENSE = ['Parts Purchase', 'Supplier Payment', 'Staff Salary', 'Workshop Utilities', 'Rent & Lease', 'Tools & Consumables', 'Fuel & Recovery Van', 'Tax / VAT Payment', 'Other Expense'];

export function AccountingView({
  db,
  canEdit,
  canDelete,
  closedByName,
  onAddEntry,
  onUpdateEntry,
  onDeleteEntry,
  onAddUdharo,
  onRecordUdharoPayment,
  onDeleteUdharo,
  onSaveZReport,
  onWhatsAppUdharo,
  onWhatsAppZReport,
  onAddCheque,
  onUpdateCheque,
  onDeleteCheque,
  onAddRecurring,
  onPayRecurring,
  onDeleteRecurring,
  onTransferFunds,
  onImportFile,
}: AccountingViewProps) {
  const [subTab, setSubTab] = useState<'ledger' | 'balances' | 'pnl' | 'udharo' | 'aging' | 'cheques' | 'recurring' | 'vatSummary' | 'salesVat' | 'purchaseVat' | 'zreport'>('ledger');
  const [fiscalYear, setFiscalYear] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<'All' | LedgerType>('All');
  const [udharoFilter, setUdharoFilter] = useState<'All' | 'Customer' | 'Supplier'>('All');

  const [showNewVoucher, setShowNewVoucher] = useState(false);
  const [showNewUdharo, setShowNewUdharo] = useState(false);
  const [payTarget, setPayTarget] = useState<UdharoAccount | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<LedgerEntry | null>(null);
  const [attachTargetId, setAttachTargetId] = useState<string | null>(null);
  const voucherReceiptRef = useRef<HTMLInputElement | null>(null);
  const rowReceiptRef = useRef<HTMLInputElement | null>(null);

  // Voucher form
  const [entryType, setEntryType] = useState<LedgerType>('Expense');
  const [date, setDate] = useState(todayIso());
  const [refNo, setRefNo] = useState('');
  const [category, setCategory] = useState(CATEGORIES_EXPENSE[0]);
  const [description, setDescription] = useState('');
  const [party, setParty] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('Cash');
  const [receiptPhoto, setReceiptPhoto] = useState<string>('');

  // Udharo form
  const [uPartyType, setUPartyType] = useState<'Customer' | 'Supplier'>('Customer');
  const [uPartyName, setUPartyName] = useState('');
  const [uPhone, setUPhone] = useState('');
  const [uRefNo, setURefNo] = useState('');
  const [uDueDate, setUDueDate] = useState('');
  const [uTotal, setUTotal] = useState('');
  const [uPaid, setUPaid] = useState('0');
  const [uNotes, setUNotes] = useState('');

  // Partial payment form
  const [payAmount, setPayAmount] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('Fonepay QR');
  const [payNote, setPayNote] = useState('');

  const filteredByFyLedger = useMemo(
    () => db.ledger.filter((l) => isDateInFiscalYear(l.date, fiscalYear)),
    [db.ledger, fiscalYear],
  );

  const withRunningBalance = useMemo(() => {
    let bal = 0;
    return filteredByFyLedger.map((row) => {
      bal = bal + row.credit - row.debit;
      return { ...row, balance: bal };
    });
  }, [filteredByFyLedger]);

  const filteredLedger = useMemo(
    () => withRunningBalance.filter((r) => typeFilter === 'All' || r.type === typeFilter),
    [withRunningBalance, typeFilter],
  );

  const filteredUdharo = useMemo(
    () =>
      db.udharo
        .filter((u) => udharoFilter === 'All' || u.partyType === udharoFilter)
        .map((u) => ({ ...u, balance: Math.max(0, u.totalAmount - u.paidAmount) })),
    [db.udharo, udharoFilter],
  );

  const totalCredit = filteredByFyLedger.reduce((s, l) => s + l.credit, 0);
  const totalDebit = filteredByFyLedger.reduce((s, l) => s + l.debit, 0);
  const netBalance = totalCredit - totalDebit;
  const custReceivable = db.udharo
    .filter((u) => u.partyType === 'Customer')
    .reduce((s, u) => s + Math.max(0, u.totalAmount - u.paidAmount), 0);
  const suppPayable = db.udharo
    .filter((u) => u.partyType === 'Supplier')
    .reduce((s, u) => s + Math.max(0, u.totalAmount - u.paidAmount), 0);

  const salesVatRows = useMemo(
    () =>
      db.invoices.map((inv) => {
        const taxable = inv.vatEnabled ? inv.subtotal - inv.discount : 0;
        const exempt = inv.vatEnabled ? 0 : inv.subtotal - inv.discount;
        return {
          id: inv.id,
          bsDate: formatBsDate(inv.date),
          adDate: inv.date,
          invoiceNo: inv.invoiceNo,
          buyerName: inv.customerName,
          buyerPan: inv.customerPan || '—',
          totalSales: inv.grandTotal,
          exemptSales: exempt,
          taxableSales: taxable,
          vatAmount: inv.vatAmount,
        };
      }),
    [db.invoices],
  );

  const purchaseVatRows = useMemo(
    () =>
      db.purchases.map((po) => ({
        id: po.id,
        bsDate: formatBsDate(po.date),
        adDate: po.date,
        billNo: po.billNo,
        supplierName: po.supplier,
        supplierPan: po.supplierPan || '—',
        totalPurchase: po.grandTotal,
        exemptPurchase: po.vatEnabled ? 0 : po.subtotal,
        taxablePurchase: po.vatEnabled ? po.subtotal : 0,
        vatAmount: po.vatAmount,
      })),
    [db.purchases],
  );

  const handleVoucherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0 || !description.trim()) return;
    onAddEntry({
      id: genId('LDG'),
      date,
      refNo: refNo.trim() || `${entryType === 'Income' ? 'INC' : 'EXP'}-${String(Date.now()).slice(-4)}`,
      type: entryType,
      category,
      description: description.trim(),
      paymentMode,
      debit: entryType === 'Expense' ? amt : 0,
      credit: entryType === 'Income' ? amt : 0,
      party: party.trim(),
      ...(receiptPhoto ? { receiptPhoto } : {}),
    });
    setRefNo('');
    setDescription('');
    setParty('');
    setAmount('');
    setReceiptPhoto('');
    setShowNewVoucher(false);
  };

  const handleUdharoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Number(uTotal);
    const paid = Math.min(Math.max(0, Number(uPaid) || 0), total);
    if (!uPartyName.trim() || !Number.isFinite(total) || total <= 0) return;
    onAddUdharo({
      id: genId('UDH'),
      partyType: uPartyType,
      partyName: uPartyName.trim(),
      phone: uPhone.trim(),
      refNo: uRefNo.trim() || `CR-${String(Date.now()).slice(-4)}`,
      date: todayIso(),
      dueDate: uDueDate,
      totalAmount: total,
      paidAmount: paid,
      status: paid >= total ? 'Settled' : paid > 0 ? 'Partial' : 'Open',
      notes: uNotes.trim(),
      payments: paid > 0 ? [{ id: genId('PAY'), date: todayIso(), amount: paid, paymentMode: 'Cash', note: 'Initial payment' }] : [],
    });
    setUPartyName('');
    setUPhone('');
    setURefNo('');
    setUDueDate('');
    setUTotal('');
    setUPaid('0');
    setUNotes('');
    setShowNewUdharo(false);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmount);
    const remaining = Math.max(0, payTarget.totalAmount - payTarget.paidAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onRecordUdharoPayment(payTarget.id, {
      id: genId('PAY'),
      date: todayIso(),
      amount: Math.min(amt, remaining),
      paymentMode: payMode,
      note: payNote.trim() || 'Partial installment payment',
    });
    setPayTarget(null);
    setPayAmount('');
    setPayNote('');
  };

  type LedgerRowWithBal = LedgerEntry & { balance: number };
  type UdharoRowWithBal = UdharoAccount & { balance: number };

  const ledgerColumns: SheetColumn<LedgerRowWithBal>[] = [
    {
      key: 'date',
      label: 'Date (AD / BS)',
      width: 165,
      editable: true,
      type: 'date',
      getValue: (r) => r.date,
      setValue: (r, v) => ({ ...r, date: v }),
      renderCell: (r) => <span className="font-mono text-slate-700">{r.date} · {formatBsDate(r.date)}</span>,
    },
    { key: 'refNo', label: 'Voucher / Ref', width: 120, editable: true, getValue: (r) => r.refNo, setValue: (r, v) => ({ ...r, refNo: v }) },
    {
      key: 'type',
      label: 'Type',
      width: 75,
      getValue: (r) => r.type,
      renderCell: (r) => (
        <span className={r.type === 'Income' ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
          {r.type}
        </span>
      ),
    },
    { key: 'category', label: 'Account Head', width: 150, editable: true, getValue: (r) => r.category, setValue: (r, v) => ({ ...r, category: v }) },
    { key: 'description', label: 'Particulars', width: 220, editable: true, getValue: (r) => r.description, setValue: (r, v) => ({ ...r, description: v }) },
    { key: 'party', label: 'Party', width: 145, editable: true, getValue: (r) => r.party, setValue: (r, v) => ({ ...r, party: v }) },
    { key: 'paymentMode', label: 'Mode', width: 115, editable: true, type: 'select', options: ['Cash', 'Fonepay QR', 'eSewa / Khalti', 'Bank Transfer', 'Credit (Udharo)'], getValue: (r) => r.paymentMode, setValue: (r, v) => ({ ...r, paymentMode: v as PaymentMode }) },
    {
      key: 'debit',
      label: 'Debit (Expense)',
      width: 115,
      align: 'right',
      type: 'currency',
      editable: true,
      sumFooter: true,
      getValue: (r) => r.debit,
      setValue: (r, v) => ({ ...r, debit: Math.max(0, Number(v) || 0), type: Number(v) > 0 ? 'Expense' : r.type }),
      renderCell: (r) => (r.debit > 0 ? <span className="text-red-700 font-medium">{formatNpr(r.debit, db.settings.currencySymbol)}</span> : <span className="text-slate-300">—</span>),
    },
    {
      key: 'credit',
      label: 'Credit (Income)',
      width: 115,
      align: 'right',
      type: 'currency',
      editable: true,
      sumFooter: true,
      getValue: (r) => r.credit,
      setValue: (r, v) => ({ ...r, credit: Math.max(0, Number(v) || 0), type: Number(v) > 0 ? 'Income' : r.type }),
      renderCell: (r) => (r.credit > 0 ? <span className="text-emerald-700 font-medium">{formatNpr(r.credit, db.settings.currencySymbol)}</span> : <span className="text-slate-300">—</span>),
    },
    {
      key: 'balance',
      label: 'Balance',
      width: 125,
      align: 'right',
      type: 'computed',
      formulaLabel: (row) => (row === 2 ? '=I2-H2' : `=J${row - 1}+I${row}-H${row}`),
      getValue: (r) => r.balance,
      renderCell: (r) => <span className="font-semibold text-slate-900">{formatNpr(r.balance, db.settings.currencySymbol)}</span>,
    },
  ];

  const udharoColumns: SheetColumn<UdharoRowWithBal>[] = [
    { key: 'id', label: 'ID', width: 85, getValue: (r) => r.id },
    {
      key: 'partyType',
      label: 'Type',
      width: 90,
      getValue: (r) => r.partyType,
      renderCell: (r) => (
        <span className={r.partyType === 'Customer' ? 'text-blue-700 font-semibold' : 'text-amber-700 font-semibold'}>
          {r.partyType === 'Customer' ? 'Receivable' : 'Payable'}
        </span>
      ),
    },
    { key: 'partyName', label: 'Party Name', width: 165, getValue: (r) => r.partyName },
    { key: 'phone', label: 'Phone', width: 110, getValue: (r) => r.phone },
    { key: 'refNo', label: 'Ref Bill', width: 105, getValue: (r) => r.refNo },
    { key: 'dueDate', label: 'Due Date (BS)', width: 115, getValue: (r) => (r.dueDate ? formatBsDate(r.dueDate) : '—') },
    { key: 'totalAmount', label: 'Total Amount', width: 115, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.totalAmount },
    { key: 'paidAmount', label: 'Paid', width: 110, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.paidAmount },
    {
      key: 'balance',
      label: 'Balance Due',
      width: 120,
      align: 'right',
      type: 'computed',
      sumFooter: true,
      formulaLabel: (row) => `=G${row}-H${row}`,
      getValue: (r) => r.balance,
      renderCell: (r) => (
        <span className={r.balance > 0 ? 'font-bold text-red-700' : 'text-emerald-700 font-semibold'}>
          {r.balance > 0 ? formatNpr(r.balance, db.settings.currencySymbol) : 'Settled'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      width: 85,
      getValue: (r) => r.status,
      renderCell: (r) => (
        <span className={r.status === 'Settled' ? 'text-emerald-700 font-semibold' : r.status === 'Partial' ? 'text-amber-700 font-semibold' : 'text-red-700 font-semibold'}>
          {r.status}
        </span>
      ),
    },
    { key: 'paymentsCount', label: 'Installments', width: 90, align: 'center', getValue: (r) => `${r.payments.length} tx` },
  ];

  const salesVatCols: SheetColumn<(typeof salesVatRows)[number]>[] = [
    { key: 'bsDate', label: 'Miti (BS)', width: 100, getValue: (r) => r.bsDate },
    { key: 'adDate', label: 'Date (AD)', width: 100, getValue: (r) => r.adDate },
    { key: 'invoiceNo', label: 'Invoice No', width: 130, getValue: (r) => r.invoiceNo },
    { key: 'buyerName', label: 'Buyer Name', width: 165, getValue: (r) => r.buyerName },
    { key: 'buyerPan', label: 'Buyer PAN', width: 110, getValue: (r) => r.buyerPan },
    { key: 'totalSales', label: 'Total Sales', width: 115, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.totalSales },
    { key: 'exemptSales', label: 'Non-Taxable', width: 110, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.exemptSales },
    { key: 'taxableSales', label: 'Taxable Sales', width: 115, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.taxableSales },
    { key: 'vatAmount', label: 'VAT (13%)', width: 105, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.vatAmount },
  ];

  const purchaseVatCols: SheetColumn<(typeof purchaseVatRows)[number]>[] = [
    { key: 'bsDate', label: 'Miti (BS)', width: 100, getValue: (r) => r.bsDate },
    { key: 'adDate', label: 'Date (AD)', width: 100, getValue: (r) => r.adDate },
    { key: 'billNo', label: 'Bill No', width: 125, getValue: (r) => r.billNo },
    { key: 'supplierName', label: 'Supplier Name', width: 175, getValue: (r) => r.supplierName },
    { key: 'supplierPan', label: 'Supplier PAN', width: 115, getValue: (r) => r.supplierPan },
    { key: 'totalPurchase', label: 'Total Purchase', width: 120, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.totalPurchase },
    { key: 'exemptPurchase', label: 'Exempt', width: 100, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.exemptPurchase },
    { key: 'taxablePurchase', label: 'Taxable Amt', width: 115, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.taxablePurchase },
    { key: 'vatAmount', label: 'Input VAT (13%)', width: 115, align: 'right', type: 'currency', sumFooter: true, getValue: (r) => r.vatAmount },
  ];

  const outputVat = salesVatRows.reduce((s, r) => s + r.vatAmount, 0);
  const inputVat = purchaseVatRows.reduce((s, r) => s + r.vatAmount, 0);

  return (
    <div className="space-y-4">
      {/* P&L KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Net Cashbook Balance</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {formatNpr(netBalance, db.settings.currencySymbol)}
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            In: {formatNpr(totalCredit, db.settings.currencySymbol)} · Out: {formatNpr(totalDebit, db.settings.currencySymbol)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Customer Udharo (Receivable)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-blue-700 mt-0.5">
            {formatNpr(custReceivable, db.settings.currencySymbol)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Supplier Baki (Payable)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-0.5">
            {formatNpr(suppPayable, db.settings.currencySymbol)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Net VAT Liability (Out - In)</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-800 mt-0.5">
            {formatNpr(outputVat - inputVat, db.settings.currencySymbol)}
          </div>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1 bg-slate-200/70 rounded-md">
          {([
            ['ledger', 'Cashbook Ledger'],
            ['balances', t(db.settings.uiLanguage, 'balancesTab')],
            ['pnl', t(db.settings.uiLanguage, 'pnlChartsTab')],
            ['udharo', `Udharo & Payables (${db.udharo.filter((u) => u.status !== 'Settled').length})`],
            ['aging', t(db.settings.uiLanguage, 'udharoAgingTab')],
            ['cheques', `${t(db.settings.uiLanguage, 'chequeRegisterTab')} (${(db.cheques ?? []).filter((c) => c.status === 'Pending' || c.status === 'Deposited').length})`],
            ['recurring', t(db.settings.uiLanguage, 'recurringTab')],
            ['vatSummary', t(db.settings.uiLanguage, 'vatSummaryTab')],
            ['salesVat', 'Sales VAT Register'],
            ['purchaseVat', 'Purchase VAT Register'],
            ['zreport', 'Z-Report (Day Close)'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                subTab === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-mono font-medium bg-white border border-slate-300 rounded text-slate-700"
            title="Filter by Nepali Fiscal Year (Shrawan–Ashadh)"
          >
            <option value="ALL">All Fiscal Years</option>
            {getFiscalYearOptions().map((fy) => (
              <option key={fy} value={fy}>
                FY {fy} BS
              </option>
            ))}
          </select>
          {subTab === 'ledger' && canEdit && (
            <button type="button" onClick={() => setShowNewVoucher(true)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
              <Plus className="w-3.5 h-3.5" /> Add Journal Entry
            </button>
          )}
          {subTab === 'udharo' && canEdit && (
            <button type="button" onClick={() => setShowNewUdharo(true)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
              <Plus className="w-3.5 h-3.5" /> New Credit / Baki
            </button>
          )}
        </div>
      </div>

      {subTab === 'ledger' && (
        <ExcelSheetGrid
          sheetName="Accounting_Ledger"
          rows={filteredLedger}
          columns={ledgerColumns}
          currencySymbol={db.settings.currencySymbol}
          onUpdateRow={(updated) => {
            const { balance: _ignored, ...pure } = updated;
            void _ignored;
            onUpdateEntry(pure);
          }}
          onDeleteRow={onDeleteEntry}
          onImportFile={onImportFile}
          canEdit={canEdit}
          canDelete={canDelete}
          toolbarExtra={
            <div className="inline-flex items-center gap-1">
              {(['All', 'Income', 'Expense'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border ${
                    typeFilter === t ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          }
          renderRowActions={(row) =>
            row.receiptPhoto ? (
              <button
                type="button"
                onClick={() => setReceiptPreview(row)}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                title="View Attached Receipt Photo"
              >
                <ImageIcon className="w-3 h-3" />
                Receipt
              </button>
            ) : canEdit ? (
              <button
                type="button"
                onClick={() => {
                  setAttachTargetId(row.id);
                  rowReceiptRef.current?.click();
                }}
                className="p-1 text-slate-400 bg-white border border-slate-200 rounded hover:text-emerald-700 hover:border-emerald-300"
                title="Attach Receipt Photo"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            ) : null
          }
        />
      )}

      {subTab === 'balances' && (
        <AccountBalancesPanel
          db={db}
          canEdit={canEdit}
          onTransferFunds={onTransferFunds}
        />
      )}

      {subTab === 'udharo' && (
        <ExcelSheetGrid
          sheetName="Udharo_Tracker"
          rows={filteredUdharo}
          columns={udharoColumns}
          currencySymbol={db.settings.currencySymbol}
          canEdit={false}
          canDelete={canDelete}
          onDeleteRow={onDeleteUdharo}
          highlightRow={(r) => (r.balance > 0 && r.partyType === 'Supplier' ? 'warn' : null)}
          toolbarExtra={
            <div className="inline-flex items-center gap-1">
              {(['All', 'Customer', 'Supplier'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setUdharoFilter(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded border ${
                    udharoFilter === t ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white text-slate-600 border-slate-200'
                  }`}
                >
                  {t === 'All' ? 'All Parties' : t === 'Customer' ? 'Receivables' : 'Payables'}
                </button>
              ))}
            </div>
          }
          renderRowActions={(u) =>
            u.balance > 0 ? (
              <div className="inline-flex items-center gap-1">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayTarget(u);
                      setPayAmount(String(u.balance));
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                  >
                    <Banknote className="w-3 h-3" />
                    Pay / Collect
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onWhatsAppUdharo(u)}
                  className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
                  title="Send WhatsApp Reminder"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : null
          }
        />
      )}

      {subTab === 'vatSummary' && (
        <VatRegisterPanel db={db} fiscalYear={fiscalYear} />
      )}

      {subTab === 'salesVat' && (
        <ExcelSheetGrid
          sheetName="IRD_Sales_VAT_Register"
          rows={salesVatRows}
          columns={salesVatCols}
          currencySymbol={db.settings.currencySymbol}
          canEdit={false}
          canDelete={false}
        />
      )}

      {subTab === 'purchaseVat' && (
        <ExcelSheetGrid
          sheetName="IRD_Purchase_VAT_Register"
          rows={purchaseVatRows}
          columns={purchaseVatCols}
          currencySymbol={db.settings.currencySymbol}
          canEdit={false}
          canDelete={false}
        />
      )}

      {subTab === 'pnl' && <PnlChartsPanel db={db} />}

      {subTab === 'aging' && (
        <UdharoAgingPanel
          db={db}
          canEdit={canEdit}
          onCollectOrPay={(account) => {
            setPayTarget(account);
            setPayAmount(String(Math.max(0, account.totalAmount - account.paidAmount)));
          }}
          onWhatsAppUdharo={onWhatsAppUdharo}
        />
      )}

      {subTab === 'cheques' && (
        <ChequeRegisterPanel
          db={db}
          canEdit={canEdit}
          canDelete={canDelete}
          onAddCheque={onAddCheque}
          onUpdateCheque={onUpdateCheque}
          onDeleteCheque={onDeleteCheque}
        />
      )}

      {subTab === 'recurring' && (
        <RecurringExpensesPanel
          db={db}
          canEdit={canEdit}
          canDelete={canDelete}
          onAddRecurring={onAddRecurring}
          onPayRecurring={onPayRecurring}
          onDeleteRecurring={onDeleteRecurring}
        />
      )}

      {subTab === 'zreport' && (
        <ZReportPanel
          db={db}
          closedByName={closedByName}
          canEdit={canEdit}
          onSaveZReport={onSaveZReport}
          onOpenWhatsAppReport={onWhatsAppZReport}
        />
      )}

      {/* New Journal Voucher Modal */}
      {showNewVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleVoucherSubmit} className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Record Accounting Voucher</h3>
              <button type="button" onClick={() => setShowNewVoucher(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3.5">
              <div className="col-span-2 grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded">
                <button type="button" onClick={() => { setEntryType('Income'); setCategory(CATEGORIES_INCOME[0]); }} className={`py-2 font-semibold rounded ${entryType === 'Income' ? 'bg-emerald-700 text-white' : 'text-slate-600'}`}>Credit (Income)</button>
                <button type="button" onClick={() => { setEntryType('Expense'); setCategory(CATEGORIES_EXPENSE[0]); }} className={`py-2 font-semibold rounded ${entryType === 'Expense' ? 'bg-red-700 text-white' : 'text-slate-600'}`}>Debit (Expense)</button>
              </div>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Date (BS: {formatBsDate(date)})</span>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Voucher / Ref</span>
                <input value={refNo} onChange={(e) => setRefNo(e.target.value)} placeholder="EXP-205" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {(entryType === 'Income' ? CATEGORIES_INCOME : CATEGORIES_EXPENSE).map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Payment Mode</span>
                <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value as PaymentMode)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Cash', 'Fonepay QR', 'eSewa / Khalti', 'Bank Transfer', 'Credit (Udharo)'].map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Description *</span>
                <input required value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Party</span>
                <input value={party} onChange={(e) => setParty(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Amount (Rs.) *</span>
                <input required type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <div className="col-span-2 pt-1 flex items-center justify-between gap-2 border-t border-slate-200">
                <input
                  ref={voucherReceiptRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      try {
                        const dataUrl = await compressReceiptToDataUrl(f);
                        setReceiptPhoto(dataUrl);
                      } catch {
                        // ignore unreadable image
                      }
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => voucherReceiptRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                >
                  <Camera className="w-3.5 h-3.5" />
                  {receiptPhoto ? 'Replace Receipt Photo' : 'Attach Receipt Photo'}
                </button>
                {receiptPhoto && (
                  <div className="flex items-center gap-2">
                    <img src={receiptPhoto} alt="Receipt preview" className="w-10 h-10 object-cover rounded border border-slate-300" />
                    <button type="button" onClick={() => setReceiptPhoto('')} className="text-red-600 hover:underline text-[11px]">Remove</button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNewVoucher(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Post Voucher</button>
            </div>
          </form>
        </div>
      )}

      {/* Hidden input for retroactive row receipt photo attachment */}
      <input
        ref={rowReceiptRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          const targetId = attachTargetId;
          if (f && targetId) {
            try {
              const dataUrl = await compressReceiptToDataUrl(f);
              const existing = db.ledger.find((l) => l.id === targetId);
              if (existing) onUpdateEntry({ ...existing, receiptPhoto: dataUrl });
            } catch {
              // ignore
            }
          }
          setAttachTargetId(null);
          e.target.value = '';
        }}
      />

      {/* Receipt Photo Lightbox Modal */}
      {receiptPreview && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setReceiptPreview(null)}
        >
          <div className="bg-white rounded-lg overflow-hidden max-w-xl w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <div>
                <div className="font-semibold text-slate-900">Receipt — {receiptPreview.refNo}</div>
                <div className="text-[11px] text-slate-500">{receiptPreview.description} · {receiptPreview.date}</div>
              </div>
              <div className="flex items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateEntry({ ...receiptPreview, receiptPhoto: undefined });
                      setReceiptPreview(null);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-red-700 bg-white border border-red-200 rounded hover:bg-red-50"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                )}
                <button type="button" onClick={() => setReceiptPreview(null)} className="p-1 text-slate-500 hover:text-slate-900">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <img src={receiptPreview.receiptPhoto} alt={`Receipt ${receiptPreview.refNo}`} className="w-full max-h-[75vh] object-contain bg-slate-900" />
          </div>
        </div>
      )}

      {/* New Udharo / Supplier Baki Modal */}
      {showNewUdharo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleUdharoSubmit} className="w-full max-w-lg bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Add Customer Udharo / Supplier Payable</h3>
              <button type="button" onClick={() => setShowNewUdharo(false)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3.5">
              <div className="col-span-2 grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded">
                <button type="button" onClick={() => setUPartyType('Customer')} className={`py-2 font-semibold rounded ${uPartyType === 'Customer' ? 'bg-blue-700 text-white' : 'text-slate-600'}`}>Customer Receivable</button>
                <button type="button" onClick={() => setUPartyType('Supplier')} className={`py-2 font-semibold rounded ${uPartyType === 'Supplier' ? 'bg-amber-700 text-white' : 'text-slate-600'}`}>Supplier Payable</button>
              </div>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Party Name *</span>
                <input required value={uPartyName} onChange={(e) => setUPartyName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Phone</span>
                <input value={uPhone} onChange={(e) => setUPhone(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Ref Bill / Job</span>
                <input value={uRefNo} onChange={(e) => setURefNo(e.target.value)} placeholder="JC-104 / BILL-99" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Due Date</span>
                <input type="date" value={uDueDate} onChange={(e) => setUDueDate(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Total Amount *</span>
                <input required type="number" min={1} value={uTotal} onChange={(e) => setUTotal(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Advance Paid</span>
                <input type="number" min={0} value={uPaid} onChange={(e) => setUPaid(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Notes</span>
                <input value={uNotes} onChange={(e) => setUNotes(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNewUdharo(false)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Save Record</button>
            </div>
          </form>
        </div>
      )}

      {/* Record Partial / Full Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleRecordPayment} className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden text-xs">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">
                {payTarget.partyType === 'Customer' ? 'Collect Customer Payment' : 'Pay Supplier Installment'}
              </h3>
              <button type="button" onClick={() => setPayTarget(null)} className="p-1 text-slate-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-1 font-mono">
                <div className="font-sans font-semibold text-slate-900">{payTarget.partyName} ({payTarget.refNo})</div>
                <div className="text-slate-600">
                  Total: {formatNpr(payTarget.totalAmount)} · Paid: {formatNpr(payTarget.paidAmount)}
                </div>
                <div className="font-bold text-red-700">
                  Remaining Balance: {formatNpr(Math.max(0, payTarget.totalAmount - payTarget.paidAmount))}
                </div>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Payment Amount (Rs.) *</span>
                <input
                  required
                  type="number"
                  min={1}
                  max={Math.max(1, payTarget.totalAmount - payTarget.paidAmount)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Payment Mode</span>
                <select value={payMode} onChange={(e) => setPayMode(e.target.value as PaymentMode)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Fonepay QR', 'Cash', 'eSewa / Khalti', 'Bank Transfer'].map((m) => <option key={m}>{m}</option>)}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-slate-700">Note</span>
                <input value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="Installment receipt reference..." className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <p className="text-[11px] text-slate-500">
                Auto-posts {payTarget.partyType === 'Customer' ? 'Income (Credit)' : 'Expense (Debit)'} directly into Accounting Ledger.
              </p>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setPayTarget(null)} className="px-4 py-2 border border-slate-300 bg-white rounded">Cancel</button>
              <button type="submit" className="px-4 py-2 font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">Record Payment</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
