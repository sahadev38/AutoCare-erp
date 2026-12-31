import React, { useMemo, useState } from 'react';
import { Barcode, FileDown, Plus, Search, Sparkles, X } from 'lucide-react';
import { ErpDatabase, PartItem, PurchaseOrder, StockAuditRecord } from '../types/erp';
import { downloadPartsTemplateXlsx } from '../utils/excelEngine';
import { formatNpr, genId } from '../utils/format';
import { t } from '../utils/i18n';
import { ExcelSheetGrid, SheetColumn } from './ExcelSheetGrid';
import { BarcodeLabelModal } from './BarcodeLabelModal';
import { StockAuditPanel } from './StockAuditPanel';
import { AutoPoModal } from './AutoPoModal';
import { PartsRackFinderPanel } from './PartsRackFinderPanel';
import { WarrantyCertModal } from './WarrantyCertModal';

interface PartsInventoryViewProps {
  db: ErpDatabase;
  canEdit: boolean;
  canDelete: boolean;
  auditorName?: string;
  onAddPart: (part: PartItem) => void;
  onAddPartsBulk: (parts: PartItem[]) => void;
  onAddPurchasesBulk?: (orders: PurchaseOrder[]) => void;
  onUpdatePart: (part: PartItem) => void;
  onDeletePart: (id: string) => void;
  onApplyStockAudit: (record: StockAuditRecord, postToLedger: boolean) => void;
  onImportFile: (file: File) => void;
}

export function PartsInventoryView({
  db,
  canEdit,
  canDelete,
  auditorName = 'Owner / Admin',
  onAddPart,
  onAddPartsBulk,
  onAddPurchasesBulk,
  onUpdatePart,
  onDeletePart,
  onApplyStockAudit,
  onImportFile,
}: PartsInventoryViewProps) {
  const [subTab, setSubTab] = useState<'sheet' | 'rackmap' | 'audit'>('sheet');
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showAutoPo, setShowAutoPo] = useState(false);
  const [labelParts, setLabelParts] = useState<PartItem[] | null>(null);
  const [warrantyPart, setWarrantyPart] = useState<PartItem | null>(null);

  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Filters');
  const [brand, setBrand] = useState('');
  const [compatibleModel, setCompatibleModel] = useState('');
  const [rackLocation, setRackLocation] = useState('');
  const [stockQty, setStockQty] = useState('10');
  const [reorderLevel, setReorderLevel] = useState('5');
  const [unitCost, setUnitCost] = useState('0');
  const [sellPrice, setSellPrice] = useState('0');
  const [supplier, setSupplier] = useState('');

  const lowStockCount = db.parts.filter((p) => p.stockQty <= p.reorderLevel).length;
  const stockValue = db.parts.reduce((s, p) => s + p.stockQty * p.unitCost, 0);

  const filtered = useMemo(() => {
    return db.parts.filter((p) => {
      if (lowStockOnly && p.stockQty > p.reorderLevel) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.compatibleModel.toLowerCase().includes(q) ||
        p.rackLocation.toLowerCase().includes(q)
      );
    });
  }, [db.parts, search, lowStockOnly]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sku.trim() || !name.trim()) return;
    onAddPart({
      id: genId('PRT'),
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      category,
      brand: brand.trim() || 'OEM',
      compatibleModel: compatibleModel.trim() || 'Universal',
      rackLocation: rackLocation.trim() || 'A1',
      stockQty: Math.max(0, Number(stockQty) || 0),
      reorderLevel: Math.max(0, Number(reorderLevel) || 5),
      unitCost: Math.max(0, Number(unitCost) || 0),
      sellPrice: Math.max(0, Number(sellPrice) || 0),
      supplier: supplier.trim(),
    });
    setSku('');
    setName('');
    setBrand('');
    setCompatibleModel('');
    setRackLocation('');
    setUnitCost('0');
    setSellPrice('0');
    setSupplier('');
    setShowNew(false);
  };

  const handlePasteRows = (matrix: string[][]) => {
    const imported: PartItem[] = matrix
      .filter((row) => row.length >= 2 && row[1])
      .map((row) => ({
        id: genId('PRT'),
        sku: (row[0] || `SKU-${Math.floor(Math.random() * 9000)}`).toUpperCase(),
        name: row[1] || 'Part',
        category: row[2] || 'General',
        brand: row[3] || 'OEM',
        compatibleModel: row[4] || 'Universal',
        rackLocation: row[5] || 'A1',
        stockQty: Math.max(0, Number(row[6]) || 0),
        reorderLevel: Math.max(0, Number(row[7]) || 5),
        unitCost: Math.max(0, Number(row[8]) || 0),
        sellPrice: Math.max(0, Number(row[9]) || 0),
        supplier: row[10] || '',
      }));
    if (imported.length > 0) {
      onAddPartsBulk(imported);
    }
  };

  const columns: SheetColumn<PartItem>[] = [
    { key: 'sku', label: 'SKU', width: 120, editable: true, getValue: (r) => r.sku, setValue: (r, v) => ({ ...r, sku: v.toUpperCase() }) },
    { key: 'name', label: 'Part Name', width: 220, editable: true, getValue: (r) => r.name, setValue: (r, v) => ({ ...r, name: v }) },
    { key: 'category', label: 'Category', width: 105, editable: true, getValue: (r) => r.category, setValue: (r, v) => ({ ...r, category: v }) },
    { key: 'brand', label: 'Brand', width: 115, editable: true, getValue: (r) => r.brand, setValue: (r, v) => ({ ...r, brand: v }) },
    { key: 'rackLocation', label: 'Rack', width: 75, align: 'center', editable: true, getValue: (r) => r.rackLocation, setValue: (r, v) => ({ ...r, rackLocation: v }) },
    {
      key: 'stockQty',
      label: 'Stock',
      width: 75,
      align: 'right',
      type: 'number',
      editable: true,
      sumFooter: true,
      getValue: (r) => r.stockQty,
      setValue: (r, v) => ({ ...r, stockQty: Math.max(0, Number(v) || 0) }),
      renderCell: (r) => (
        <span className={r.stockQty <= r.reorderLevel ? 'text-red-700 font-bold' : 'text-slate-900 font-medium'}>
          {r.stockQty}
        </span>
      ),
    },
    { key: 'reorderLevel', label: 'Reorder', width: 75, align: 'right', type: 'number', editable: true, getValue: (r) => r.reorderLevel, setValue: (r, v) => ({ ...r, reorderLevel: Math.max(0, Number(v) || 0) }) },
    { key: 'unitCost', label: 'Cost Price', width: 105, align: 'right', type: 'currency', editable: true, getValue: (r) => r.unitCost, setValue: (r, v) => ({ ...r, unitCost: Math.max(0, Number(v) || 0) }) },
    {
      key: 'stockValue',
      label: 'Stock Value',
      width: 120,
      align: 'right',
      type: 'computed',
      sumFooter: true,
      formulaLabel: (row) => `=F${row}*H${row}`,
      getValue: (r) => r.stockQty * r.unitCost,
      renderCell: (_r, v) => <span className="font-semibold text-emerald-800">{formatNpr(Number(v), db.settings.currencySymbol)}</span>,
    },
    { key: 'sellPrice', label: 'Sell Price', width: 105, align: 'right', type: 'currency', editable: true, getValue: (r) => r.sellPrice, setValue: (r, v) => ({ ...r, sellPrice: Math.max(0, Number(v) || 0) }) },
    {
      key: 'margin',
      label: 'Margin/u',
      width: 95,
      align: 'right',
      type: 'computed',
      formulaLabel: (row) => `=J${row}-H${row}`,
      getValue: (r) => r.sellPrice - r.unitCost,
    },
    { key: 'supplier', label: 'Supplier', width: 165, editable: true, getValue: (r) => r.supplier, setValue: (r, v) => ({ ...r, supplier: v }) },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-md">
          <button
            type="button"
            onClick={() => setSubTab('sheet')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              subTab === 'sheet' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(db.settings.uiLanguage, 'inventoryTab')} ({db.parts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rackmap')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              subTab === 'rackmap' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(db.settings.uiLanguage, 'rackMapTab')}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('audit')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
              subTab === 'audit' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t(db.settings.uiLanguage, 'stockAuditTab')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span>
            Stock Cost Value: <strong className="font-mono text-emerald-800">{formatNpr(stockValue, db.settings.currencySymbol)}</strong>
          </span>
          {subTab === 'sheet' && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setLowStockOnly((v) => !v)}
                className={`font-medium underline-offset-2 ${
                  lowStockOnly ? 'text-red-700 underline font-semibold' : 'text-amber-700 hover:underline'
                }`}
              >
                {lowStockCount} Low Stock {lowStockOnly ? '(Showing Only Low)' : 'Alerts'}
              </button>
            </>
          )}
        </div>
      </div>

      {subTab === 'rackmap' ? (
        <PartsRackFinderPanel
          db={db}
          onIssueWarrantyCert={(part) => setWarrantyPart(part)}
        />
      ) : subTab === 'audit' ? (
        <StockAuditPanel
          db={db}
          canEdit={canEdit}
          auditorName={auditorName}
          onApplyStockAudit={onApplyStockAudit}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {canEdit && onAddPurchasesBulk && lowStockCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAutoPo(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 whitespace-nowrap shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {t(db.settings.uiLanguage, 'autoPoBtn')} ({lowStockCount})
              </button>
            )}
            <button
              type="button"
              onClick={() => setLabelParts(filtered)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap shrink-0"
              title="Print Code128 Barcode & Price Stickers"
            >
              <Barcode className="w-3.5 h-3.5" />
              Barcode Labels
            </button>
            <button
              type="button"
              onClick={downloadPartsTemplateXlsx}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <FileDown className="w-3.5 h-3.5" />
              Supplier Template (.xlsx)
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Part
              </button>
            )}
          </div>

          <ExcelSheetGrid
            sheetName="Parts_Inventory"
            rows={filtered}
        columns={columns}
        currencySymbol={db.settings.currencySymbol}
        onUpdateRow={onUpdatePart}
        onDeleteRow={onDeletePart}
        onImportFile={onImportFile}
        onPasteRows={handlePasteRows}
        pasteHint="SKU | PartName | Category | Brand | CompatibleModel | Rack | Qty | Reorder | UnitCost | SellPrice | Supplier"
        canEdit={canEdit}
        canDelete={canDelete}
        highlightRow={(p) => (p.stockQty <= 2 ? 'danger' : p.stockQty <= p.reorderLevel ? 'warn' : null)}
        toolbarExtra={
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, part, brand, rack..."
              className="w-56 pl-8 pr-2.5 py-1 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:ring-1 focus:ring-emerald-700"
            />
          </div>
        }
        renderRowActions={(part) => (
          <button
            type="button"
            onClick={() => setLabelParts([part])}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
            title={`Print Barcode Sticker for ${part.sku}`}
          >
            <Barcode className="w-3.5 h-3.5" />
            Sticker
          </button>
        )}
      />
        </>
      )}

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form onSubmit={handleAdd} className="w-full max-w-xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-semibold text-slate-900">Add Spare Part to Inventory</h3>
              <button type="button" onClick={() => setShowNew(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3.5 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">SKU Code *</span>
                <input required value={sku} onChange={(e) => setSku(e.target.value)} placeholder="BRK-PAD-HYN" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Category</span>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded bg-white">
                  {['Lubricants', 'Filters', 'Brakes', 'Electrical', 'Transmission', 'Fluids', 'Ignition', 'Suspension', 'Accessories'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Part Name *</span>
                <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Front Brake Pad Set" className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Brand</span>
                <input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Bosch / Mahle" className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Rack / Bin Location</span>
                <input value={rackLocation} onChange={(e) => setRackLocation(e.target.value)} placeholder="B2-04" className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Compatible Models</span>
                <input value={compatibleModel} onChange={(e) => setCompatibleModel(e.target.value)} placeholder="Suzuki Swift / Brezza / Baleno" className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Opening Stock Qty</span>
                <input type="number" value={stockQty} onChange={(e) => setStockQty(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Reorder Level</span>
                <input type="number" value={reorderLevel} onChange={(e) => setReorderLevel(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Cost Price (Rs.)</span>
                <input type="number" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Selling Price (Rs.)</span>
                <input type="number" value={sellPrice} onChange={(e) => setSellPrice(e.target.value)} className="w-full px-3 py-2 font-mono border border-slate-300 rounded" />
              </label>
              <label className="space-y-1 col-span-2">
                <span className="font-medium text-slate-700">Supplier Name</span>
                <input value={supplier} onChange={(e) => setSupplier(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded" />
              </label>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button type="button" onClick={() => setShowNew(false)} className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-800">
                Save Part
              </button>
            </div>
          </form>
        </div>
      )}
      <BarcodeLabelModal
        open={labelParts !== null}
        parts={labelParts ?? []}
        settings={db.settings}
        onClose={() => setLabelParts(null)}
      />
      {onAddPurchasesBulk && (
        <AutoPoModal
          open={showAutoPo}
          db={db}
          onCreatePurchaseOrders={onAddPurchasesBulk}
          onClose={() => setShowAutoPo(false)}
        />
      )}
      {warrantyPart && (
        <WarrantyCertModal
          settings={db.settings}
          initialItemName={warrantyPart.name}
          initialSku={warrantyPart.sku}
          onClose={() => setWarrantyPart(null)}
        />
      )}
    </div>
  );
}
