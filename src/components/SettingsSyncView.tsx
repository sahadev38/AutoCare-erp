import React, { useRef, useState } from 'react';
import { Check, Copy, Database, ExternalLink, FileDown, FileSpreadsheet, Lock, RotateCcw, Upload } from 'lucide-react';
import { ErpDatabase, UserRole, WorkshopSettings } from '../types/erp';
import { ROLE_DEFINITIONS } from '../data/seedData';
import { downloadPartsTemplateXlsx } from '../utils/excelEngine';
import { buildShareUrl } from '../utils/urlModes';
import { AuditLogPanel } from './AuditLogPanel';

interface SettingsSyncViewProps {
  db: ErpDatabase;
  onUpdateSettings: (next: WorkshopSettings) => void;
  onExportWorkbook: () => void;
  onImportWorkbook: (file: File) => void;
  onExportJsonBackup: () => void;
  onImportJsonBackup: (file: File) => void;
  onClearAuditLogs: () => void;
  onResetDemo: () => void;
}

export function SettingsSyncView({
  db,
  onUpdateSettings,
  onExportWorkbook,
  onImportWorkbook,
  onExportJsonBackup,
  onImportJsonBackup,
  onClearAuditLogs,
  onResetDemo,
}: SettingsSyncViewProps) {
  const [form, setForm] = useState<WorkshopSettings>(db.settings);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const jsonFileRef = useRef<HTMLInputElement | null>(null);

  const copyDirectLink = async (key: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Ignore
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Excel Workbook Sync Hub */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-semibold text-slate-900">Excel Workbook Sync Hub</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Every ERP module maps 1:1 to a worksheet inside a single formatted <span className="font-mono">.xlsx</span> workbook with live Excel formulas.
          </p>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded space-y-1 text-emerald-950">
            <div className="font-semibold">Full Workbook Round-Trip (All Sheets)</div>
            <div className="font-mono text-[11px] text-emerald-800 leading-relaxed">
              Summary · Online_Bookings · Roadside_SOS · Workshop_Jobs · Quotations_Est · Wash_Queue · Parts_Inventory · Purchases_PO · POS_Invoices · Accounting_Ledger · Udharo_Tracker · Customers_CRM · Staff_Roles · Z_Reports
            </div>
            {db.settings.lastExcelExport && (
              <div className="text-[11px] text-emerald-700 pt-1">
                Last exported: {db.settings.lastExcelExport}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onExportWorkbook}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Full Excel Workbook (.xlsx)
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportWorkbook(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors"
          >
            <Upload className="w-4 h-4" />
            Import / Re-Import Full .xlsx Workbook
          </button>

          <button
            type="button"
            onClick={downloadPartsTemplateXlsx}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100 transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" />
            Download Blank Parts Import Template
          </button>

          {/* Complete JSON Snapshot Backup (includes Storefront Gallery + Custom Formulas) */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="font-semibold text-slate-800">Complete JSON Backup (Everything)</div>
            <p className="text-[11px] text-slate-500">
              Saves every sheet plus storefront gallery photos, custom sections, Z-Reports, intake checklists & custom in-cell formulas.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportJsonBackup}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-900 bg-slate-100 border border-slate-300 rounded hover:bg-slate-200"
              >
                <Database className="w-3.5 h-3.5" />
                Save JSON
              </button>
              <input
                ref={jsonFileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportJsonBackup(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => jsonFileRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-50"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore JSON
              </button>
            </div>
          </div>

          {/* Direct Shareable URL Modes */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="font-semibold text-slate-800">Direct Standalone URL Modes</div>
            <div className="space-y-1.5">
              {([
                ['tv', 'Waiting-Room TV Board', buildShareUrl('tv')],
                ['store', 'Public Frontstore Website', buildShareUrl('store')],
                ['track', 'Live QR Job Tracker', buildShareUrl('track')],
              ] as const).map(([key, label, url]) => (
                <div key={key} className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-800 truncate">{label}</div>
                    <div className="font-mono text-[10px] text-slate-500 truncate">{url}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyDirectLink(key, url)}
                      className="p-1.5 text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded"
                      title="Copy URL"
                    >
                      {copiedKey === key ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                    </button>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 text-emerald-700 hover:text-emerald-900 bg-white border border-slate-200 rounded"
                      title="Open in new tab"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onResetDemo}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Sample ERP Data
            </button>
          </div>
        </div>
      </div>

      {/* Business & Invoice Profile */}
      <form onSubmit={handleSave} className="lg:col-span-7 bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50">
          <h3 className="text-sm font-semibold text-slate-900">Workshop Profile & Tax Settings</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Printed on VAT/PAN POS invoices and embedded inside the Summary tab of exported Excel workbooks.
          </p>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-700">Business / Workshop Name</span>
            <input
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-700">Tagline</span>
            <input
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </label>
          <label className="space-y-1 sm:col-span-2">
            <span className="font-medium text-slate-700">Address</span>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Office Phone</span>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">24/7 Roadside Hotline</span>
            <input
              value={form.roadsideHotline}
              onChange={(e) => setForm({ ...form, roadsideHotline: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">PAN / VAT Registration No.</span>
            <input
              value={form.panVatNo}
              onChange={(e) => setForm({ ...form, panVatNo: e.target.value })}
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Invoice Prefix</span>
            <input
              value={form.invoicePrefix}
              onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-700">Default VAT Rate (%)</span>
            <input
              type="number"
              value={form.defaultVatRate}
              onChange={(e) => setForm({ ...form, defaultVatRate: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded"
            />
          </label>
          <label className="flex items-center gap-2 pt-5 text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.defaultVatEnabled}
              onChange={(e) => setForm({ ...form, defaultVatEnabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-700"
            />
            <span>Enable VAT by default on new POS bills</span>
          </label>

          {/* Local 4-Digit PIN Lock Security */}
          <div className="sm:col-span-2 pt-4 mt-1 border-t border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-700" />
                <div>
                  <div className="font-semibold text-slate-900">Local 4-Digit PIN Lock per Staff Role</div>
                  <div className="text-[11px] text-slate-500">Require a 4-digit PIN when switching into protected staff roles on shared counter PCs.</div>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.pinLockEnabled)}
                  onChange={(e) => setForm({ ...form, pinLockEnabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-700"
                />
                Enable PIN Lock
              </label>
            </div>

            {form.pinLockEnabled && (
              <div className="space-y-2.5 p-3 bg-slate-50 border border-slate-200 rounded">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-600">Leave blank for roles that don&apos;t need a PIN (e.g. Customer Portal).</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        rolePins: {
                          owner: '1111',
                          advisor: '2222',
                          cashier: '3333',
                          mechanic: '4444',
                          washer: '5555',
                          roadside: '6666',
                        },
                      })
                    }
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Fill Demo PINs (1111–6666)
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {(['owner', 'advisor', 'cashier', 'mechanic', 'washer', 'roadside'] as UserRole[]).map((roleId) => (
                    <label key={roleId} className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-700">{ROLE_DEFINITIONS[roleId].label}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="No PIN"
                        value={form.rolePins?.[roleId] ?? ''}
                        onChange={(e) => {
                          const cleaned = e.target.value.replace(/[^0-9]/g, '').slice(0, 4);
                          setForm({
                            ...form,
                            rolePins: { ...(form.rolePins ?? {}), [roleId]: cleaned },
                          });
                        }}
                        className="w-full px-2.5 py-1.5 font-mono text-xs bg-white border border-slate-300 rounded tracking-widest"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3 bg-slate-50 border-t border-slate-200">
          <span className="text-xs text-emerald-700 font-medium">
            {savedNotice ? 'Settings saved.' : 'Changes persist automatically in this browser.'}
          </span>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Activity Audit Log */}
      <AuditLogPanel logs={db.auditLogs ?? []} onClearLogs={onClearAuditLogs} />
    </div>
  );
}
