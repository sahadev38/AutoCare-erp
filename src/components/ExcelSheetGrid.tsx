import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  ClipboardPaste,
  Copy,
  Download,
  FileSpreadsheet,
  Grid3x3,
  Redo2,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { colIndexToLetter, formatNpr } from '../utils/format';
import { exportSingleSheetXlsx, parseExcelTsv } from '../utils/excelEngine';
import { evaluateExcelFormula, isFormulaString } from '../utils/formulaEngine';

export interface SheetColumn<T extends { id: string }> {
  key: string;
  label: string;
  width?: number;
  align?: 'left' | 'right' | 'center';
  type?: 'text' | 'number' | 'currency' | 'select' | 'computed' | 'date';
  options?: string[];
  editable?: boolean;
  sumFooter?: boolean;
  getValue: (row: T, index: number) => string | number;
  formulaLabel?: (rowIndex: number) => string;
  renderCell?: (row: T, value: string | number, isSelected: boolean) => React.ReactNode;
  setValue?: (row: T, nextValue: string) => T;
}

interface EditHistoryEntry<T> {
  rowId: string;
  prevRow: T;
  nextRow: T;
  colKey: string;
  prevFormula?: string;
  nextFormula?: string;
}

interface ExcelSheetGridProps<T extends { id: string }> {
  sheetName: string;
  rows: T[];
  columns: SheetColumn<T>[];
  onUpdateRow?: (updated: T) => void;
  onDeleteRow?: (id: string) => void;
  onImportFile?: (file: File) => void;
  onPasteRows?: (matrix: string[][]) => void;
  pasteHint?: string;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
  toolbarExtra?: React.ReactNode;
  renderRowActions?: (row: T) => React.ReactNode;
  currencySymbol?: string;
  highlightRow?: (row: T) => 'warn' | 'danger' | null;
  canEdit?: boolean;
  canDelete?: boolean;
}

export function ExcelSheetGrid<T extends { id: string }>({
  sheetName,
  rows,
  columns,
  onUpdateRow,
  onDeleteRow,
  onImportFile,
  onPasteRows,
  pasteHint,
  emptyMessage = 'No rows in this sheet yet.',
  emptyAction,
  toolbarExtra,
  renderRowActions,
  currencySymbol = 'Rs.',
  highlightRow,
  canEdit = true,
  canDelete = true,
}: ExcelSheetGridProps<T>) {
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: number }>({ row: 0, col: 0 });
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [showGridlines, setShowGridlines] = useState(true);
  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [copyToast, setCopyToast] = useState<string | null>(null);

  // Per-cell raw Excel formula map (persisted per sheet in localStorage)
  const formulaStorageKey = `gadicare_formulas_${sheetName}`;
  const [cellFormulas, setCellFormulas] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem(formulaStorageKey);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  // Undo / Redo Stacks
  const [undoStack, setUndoStack] = useState<EditHistoryEntry<T>[]>([]);
  const [redoStack, setRedoStack] = useState<EditHistoryEntry<T>[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | HTMLSelectElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(formulaStorageKey, JSON.stringify(cellFormulas));
    } catch {
      // Ignore storage limits
    }
  }, [cellFormulas, formulaStorageKey]);

  const sortedRows = useMemo(() => {
    if (!sortCol) return rows;
    const col = columns.find((c) => c.key === sortCol);
    if (!col) return rows;
    return [...rows].sort((a, b) => {
      const av = col.getValue(a, 0);
      const bv = col.getValue(b, 0);
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [rows, columns, sortCol, sortDir]);

  const getNumericCellValue = (rIdx: number, cIdx: number): number => {
    const r = sortedRows[rIdx];
    const c = columns[cIdx];
    if (!r || !c) return 0;
    const val = c.getValue(r, rIdx);
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  };

  const activeRow = sortedRows[selectedCell.row];
  const activeCol = columns[selectedCell.col];
  const activeCellRef = activeCol ? `${colIndexToLetter(selectedCell.col)}${selectedCell.row + 2}` : 'A1';
  const activeFormulaKey = activeRow && activeCol ? `${activeRow.id}::${activeCol.key}` : '';
  const storedRawFormula = activeFormulaKey ? cellFormulas[activeFormulaKey] : undefined;
  const activeCellRawVal = activeRow && activeCol ? activeCol.getValue(activeRow, selectedCell.row) : '';
  const activeFormulaDisplay =
    storedRawFormula ??
    (activeCol?.formulaLabel && activeRow
      ? activeCol.formulaLabel(selectedCell.row + 2)
      : String(activeCellRawVal ?? ''));

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
      if (inputRef.current instanceof HTMLInputElement) {
        inputRef.current.select();
      }
    }
  }, [editingCell]);

  const flashMsg = (msg: string) => {
    setCopyToast(msg);
    setTimeout(() => setCopyToast((prev) => (prev === msg ? null : prev)), 1800);
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !onUpdateRow) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, last]);
    onUpdateRow(last.prevRow);
    const fKey = `${last.rowId}::${last.colKey}`;
    setCellFormulas((prev) => {
      const next = { ...prev };
      if (last.prevFormula) next[fKey] = last.prevFormula;
      else delete next[fKey];
      return next;
    });
    flashMsg('Undid last cell edit');
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !onUpdateRow) return;
    const last = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, last]);
    onUpdateRow(last.nextRow);
    const fKey = `${last.rowId}::${last.colKey}`;
    setCellFormulas((prev) => {
      const next = { ...prev };
      if (last.nextFormula) next[fKey] = last.nextFormula;
      else delete next[fKey];
      return next;
    });
    flashMsg('Redid cell edit');
  };

  const commitEdit = (rowIndex: number, colIndex: number, rawInput: string) => {
    const row = sortedRows[rowIndex];
    const col = columns[colIndex];
    if (row && col && col.editable && col.setValue && onUpdateRow && canEdit) {
      const fKey = `${row.id}::${col.key}`;
      const prevFormula = cellFormulas[fKey];
      let finalValueStr = rawInput;
      let nextFormula: string | undefined = undefined;

      if (isFormulaString(rawInput)) {
        const evaluated = evaluateExcelFormula(rawInput, getNumericCellValue);
        if (evaluated === '#ERR') {
          flashMsg('Formula error — check cell refs (e.g. =SUM(F2:F5))');
          setEditingCell(null);
          return;
        }
        finalValueStr = String(evaluated);
        nextFormula = rawInput.trim();
      }

      const nextRow = col.setValue(row, finalValueStr);
      const changed =
        String(col.getValue(row, rowIndex)) !== String(col.getValue(nextRow, rowIndex)) ||
        prevFormula !== nextFormula;

      if (changed) {
        setUndoStack((s) => [
          ...s.slice(-29),
          { rowId: row.id, prevRow: row, nextRow, colKey: col.key, prevFormula, nextFormula },
        ]);
        setRedoStack([]);
        setCellFormulas((prev) => {
          const updated = { ...prev };
          if (nextFormula) updated[fKey] = nextFormula;
          else delete updated[fKey];
          return updated;
        });
        onUpdateRow(nextRow);
        if (nextFormula) {
          flashMsg(`${nextFormula} = ${finalValueStr}`);
        }
      }
    }
    setEditingCell(null);
  };

  const startEdit = (rowIndex: number, colIndex: number) => {
    const row = sortedRows[rowIndex];
    const col = columns[colIndex];
    if (!row || !col || !col.editable || !canEdit || !onUpdateRow) return;
    setSelectedCell({ row: rowIndex, col: colIndex });
    const fKey = `${row.id}::${col.key}`;
    setDraftValue(cellFormulas[fKey] ?? String(col.getValue(row, rowIndex)));
    setEditingCell({ row: rowIndex, col: colIndex });
  };

  const copySelectedToClipboard = async (wholeRow = false) => {
    if (!activeRow || !activeCol) return;
    const text = wholeRow
      ? columns.map((c) => String(c.getValue(activeRow, selectedCell.row))).join('\t')
      : String(activeCol.getValue(activeRow, selectedCell.row));
    try {
      await navigator.clipboard.writeText(text);
      flashMsg(wholeRow ? 'Copied row (Excel TSV)' : `Copied ${activeCellRef}`);
    } catch {
      flashMsg('Copy blocked by browser');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editingCell) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) handleRedo();
      else handleUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      handleRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      void copySelectedToClipboard(e.shiftKey);
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v' && canEdit && onUpdateRow) {
      e.preventDefault();
      navigator.clipboard
        ?.readText()
        .then((clip) => {
          if (!clip) return;
          if (clip.includes('\n') && onPasteRows) {
            const matrix = parseExcelTsv(clip);
            if (matrix.length > 0) {
              onPasteRows(matrix);
              flashMsg(`Pasted ${matrix.length} rows from Excel`);
            }
          } else {
            commitEdit(selectedCell.row, selectedCell.col, clip.trim());
            flashMsg(`Pasted into ${activeCellRef}`);
          }
        })
        .catch(() => setShowPasteModal(true));
      return;
    }

    if (sortedRows.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedCell((s) => ({ ...s, row: Math.min(sortedRows.length - 1, s.row + 1) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedCell((s) => ({ ...s, row: Math.max(0, s.row - 1) }));
    } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault();
      setSelectedCell((s) => ({ ...s, col: Math.min(columns.length - 1, s.col + 1) }));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setSelectedCell((s) => ({ ...s, col: Math.max(0, s.col - 1) }));
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      startEdit(selectedCell.row, selectedCell.col);
    } else if (e.key === '=' && activeCol?.editable && canEdit) {
      e.preventDefault();
      setDraftValue('=');
      setEditingCell({ row: selectedCell.row, col: selectedCell.col });
    }
  };

  const handleExport = (format: 'xlsx' | 'csv') => {
    const headers = columns.map((c) => c.label);
    const data = sortedRows.map((row, idx) => columns.map((c) => c.getValue(row, idx)));
    exportSingleSheetXlsx(sheetName, headers, data, format);
  };

  const handleSort = (key: string) => {
    if (sortCol === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(key);
      setSortDir('asc');
    }
  };

  const handleApplyPaste = () => {
    if (!onPasteRows) return;
    const matrix = parseExcelTsv(pasteText);
    if (matrix.length > 0) {
      onPasteRows(matrix);
      flashMsg(`Pasted ${matrix.length} rows`);
    }
    setPasteText('');
    setShowPasteModal(false);
  };

  const totals = useMemo(() => {
    return columns.map((col) => {
      if (!col.sumFooter) return null;
      return sortedRows.reduce((acc, row, idx) => {
        const v = Number(col.getValue(row, idx));
        return acc + (Number.isFinite(v) ? v : 0);
      }, 0);
    });
  }, [columns, sortedRows]);

  const showActionsCol = Boolean(renderRowActions || (onDeleteRow && canDelete));

  return (
    <div className="flex flex-col bg-white border border-slate-200 rounded-md overflow-hidden">
      {/* Sheet Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {toolbarExtra}
          {copyToast && (
            <span className="text-[11px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
              {copyToast}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canEdit && onUpdateRow && (
            <div className="inline-flex items-center border border-slate-300 rounded overflow-hidden bg-white mr-1">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoStack.length === 0}
                title="Undo (Ctrl+Z)"
                className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 border-r border-slate-200"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (Ctrl+Y)"
                className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void copySelectedToClipboard(true)}
            title="Copy active row as Excel TSV (Ctrl+Shift+C)"
            className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy Row
          </button>

          <button
            type="button"
            onClick={() => setShowGridlines((g) => !g)}
            title="Toggle spreadsheet gridlines"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
              showGridlines
                ? 'bg-white text-slate-800 border-slate-300'
                : 'bg-transparent text-slate-500 border-transparent hover:bg-slate-100'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
            Grid
          </button>

          {onPasteRows && canEdit && (
            <button
              type="button"
              onClick={() => setShowPasteModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              Paste Excel
            </button>
          )}

          {onImportFile && canEdit && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportFile(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            .xlsx
          </button>
        </div>
      </div>

      {/* Live Excel Formula Bar */}
      <div className="flex items-center gap-0 border-b border-slate-200 bg-white text-xs">
        <div className="w-16 px-2 py-1.5 font-mono font-semibold text-center text-slate-700 bg-slate-50 border-r border-slate-200 tabular-nums shrink-0">
          {activeCellRef}
        </div>
        <div className="px-2.5 py-1.5 font-serif italic text-slate-400 border-r border-slate-200 select-none shrink-0">
          fx
        </div>
        <input
          type="text"
          readOnly={!activeCol?.editable || !canEdit || !onUpdateRow || !activeRow}
          value={
            editingCell && editingCell.row === selectedCell.row && editingCell.col === selectedCell.col
              ? draftValue
              : activeFormulaDisplay
          }
          onChange={(e) => {
            if (!activeCol?.editable || !canEdit || !onUpdateRow || !activeRow) return;
            setEditingCell({ row: selectedCell.row, col: selectedCell.col });
            setDraftValue(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && editingCell) {
              commitEdit(editingCell.row, editingCell.col, draftValue);
            } else if (e.key === 'Escape') {
              setEditingCell(null);
            }
          }}
          placeholder="Type value or formula e.g. =SUM(F2:F5) or =H2*1.13"
          aria-label="Formula bar"
          className="flex-1 min-w-0 px-3 py-1.5 font-mono text-xs text-slate-800 bg-white focus:outline-none focus:bg-emerald-50/40"
        />
        <div className="hidden md:flex items-center gap-2 px-3 py-1.5 text-[11px] text-slate-400 border-l border-slate-200 whitespace-nowrap shrink-0 tabular-nums">
          <span>{sortedRows.length} rows</span>
          <span aria-hidden="true">·</span>
          <span>{canEdit ? 'Supports =SUM, =AVG, Ctrl+Z/C/V' : 'Read-only role'}</span>
        </div>
      </div>

      {/* Spreadsheet Grid */}
      <div
        className="sheet-scroll overflow-x-auto overflow-y-auto max-h-[58vh] focus:outline-none"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-100">
            <tr className="text-[10px] font-mono text-slate-500 border-b border-slate-200">
              <th className="w-10 px-1 py-1 text-center bg-slate-200/70 border-r border-slate-200 select-none">
                #
              </th>
              {columns.map((col, ci) => (
                <th
                  key={`letter-${col.key}`}
                  className={`px-2 py-0.5 text-center font-medium select-none ${
                    showGridlines ? 'border-r border-slate-200' : ''
                  } ${selectedCell.col === ci ? 'bg-emerald-100 text-emerald-900 font-semibold' : ''}`}
                >
                  {colIndexToLetter(ci)}
                </th>
              ))}
              {showActionsCol && (
                <th className="w-28 px-2 py-0.5 text-center font-medium text-slate-400 select-none">
                  Action
                </th>
              )}
            </tr>
            <tr className="bg-slate-50 border-b border-slate-300 text-slate-700">
              <th className="w-10 px-1 py-2 text-center font-mono text-[10px] text-slate-400 bg-slate-100 border-r border-slate-200">
                1
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={col.width ? { minWidth: `${col.width}px` } : undefined}
                  className={`px-2.5 py-2 font-semibold whitespace-nowrap ${
                    showGridlines ? 'border-r border-slate-200' : ''
                  } ${col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'}`}
                >
                  <button
                    type="button"
                    onClick={() => handleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-emerald-800 transition-colors ${
                      col.align === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span>{col.label}</span>
                    <ArrowUpDown className={`w-3 h-3 ${sortCol === col.key ? 'text-emerald-700' : 'text-slate-300'}`} />
                  </button>
                </th>
              ))}
              {showActionsCol && (
                <th className="px-2.5 py-2 font-semibold text-right whitespace-nowrap text-slate-600">
                  Manage
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (showActionsCol ? 2 : 1)}
                  className="px-6 py-12 text-center text-slate-500"
                >
                  <p className="text-sm mb-3">{emptyMessage}</p>
                  {emptyAction}
                </td>
              </tr>
            ) : (
              sortedRows.map((row, rIdx) => {
                const highlight = highlightRow ? highlightRow(row) : null;
                const rowBg =
                  highlight === 'danger'
                    ? 'bg-red-50/60 hover:bg-red-50'
                    : highlight === 'warn'
                      ? 'bg-amber-50/60 hover:bg-amber-50'
                      : 'bg-white hover:bg-slate-50/80';

                return (
                  <tr key={row.id} className={`${rowBg} transition-colors`}>
                    <td
                      className={`w-10 px-1 py-2 text-center font-mono text-[11px] border-r border-slate-200 select-none tabular-nums ${
                        selectedCell.row === rIdx
                          ? 'bg-emerald-100 text-emerald-900 font-semibold'
                          : 'bg-slate-50 text-slate-400'
                      }`}
                    >
                      {rIdx + 2}
                    </td>

                    {columns.map((col, cIdx) => {
                      const val = col.getValue(row, rIdx);
                      const isSelected = selectedCell.row === rIdx && selectedCell.col === cIdx;
                      const isEditing = editingCell?.row === rIdx && editingCell?.col === cIdx;
                      const hasCustomFormula = Boolean(cellFormulas[`${row.id}::${col.key}`]);

                      const formattedDisplay =
                        col.type === 'currency'
                          ? formatNpr(Number(val) || 0, currencySymbol)
                          : col.type === 'number'
                            ? Number(val || 0).toLocaleString('en-IN')
                            : String(val ?? '');

                      return (
                        <td
                          key={col.key}
                          onClick={() => setSelectedCell({ row: rIdx, col: cIdx })}
                          onDoubleClick={() => startEdit(rIdx, cIdx)}
                          className={`relative px-2.5 py-2 whitespace-nowrap align-middle ${
                            showGridlines ? 'border-r border-slate-200' : ''
                          } ${
                            col.align === 'right'
                              ? 'text-right font-mono tabular-nums'
                              : col.align === 'center'
                                ? 'text-center'
                                : 'text-left'
                          } ${
                            isSelected ? 'ring-2 ring-inset ring-emerald-700 bg-emerald-50/20' : ''
                          } ${col.editable && canEdit ? 'cursor-cell' : 'cursor-default'}`}
                        >
                          {isEditing ? (
                            col.type === 'select' && col.options ? (
                              <select
                                ref={(el) => {
                                  inputRef.current = el;
                                }}
                                value={draftValue}
                                onChange={(e) => {
                                  setDraftValue(e.target.value);
                                  commitEdit(rIdx, cIdx, e.target.value);
                                }}
                                onBlur={() => setEditingCell(null)}
                                className="w-full px-1 py-0.5 text-xs bg-white text-slate-900 border border-emerald-700 rounded focus:outline-none"
                              >
                                {col.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <input
                                ref={(el) => {
                                  inputRef.current = el;
                                }}
                                type={col.type === 'date' ? 'date' : 'text'}
                                value={draftValue}
                                onChange={(e) => setDraftValue(e.target.value)}
                                onBlur={() => commitEdit(rIdx, cIdx, draftValue)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    commitEdit(rIdx, cIdx, draftValue);
                                    setSelectedCell({ row: Math.min(sortedRows.length - 1, rIdx + 1), col: cIdx });
                                  } else if (e.key === 'Escape') {
                                    setEditingCell(null);
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    commitEdit(rIdx, cIdx, draftValue);
                                    setSelectedCell({ row: rIdx, col: Math.min(columns.length - 1, cIdx + 1) });
                                  }
                                }}
                                className="w-full px-1 py-0.5 text-xs bg-white text-slate-900 font-mono border border-emerald-700 rounded focus:outline-none"
                              />
                            )
                          ) : col.renderCell ? (
                            col.renderCell(row, val, isSelected)
                          ) : (
                            <span
                              className={
                                col.type === 'computed' || hasCustomFormula
                                  ? 'text-emerald-800 font-medium'
                                  : 'text-slate-800'
                              }
                            >
                              {formattedDisplay}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    {showActionsCol && (
                      <td className="px-2.5 py-1.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {renderRowActions?.(row)}
                          {onDeleteRow && canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteRow(row.id)}
                              title="Delete row"
                              className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>

          {sortedRows.length > 0 && totals.some((t) => t !== null) && (
            <tfoot className="sticky bottom-0 bg-slate-100 border-t-2 border-slate-300 font-semibold text-slate-900">
              <tr>
                <td className="px-1 py-2 text-center font-mono text-[10px] text-slate-500 border-r border-slate-200">
                  Σ
                </td>
                {columns.map((col, idx) => {
                  const total = totals[idx];
                  return (
                    <td
                      key={`sum-${col.key}`}
                      className={`px-2.5 py-2 whitespace-nowrap ${
                        showGridlines ? 'border-r border-slate-200' : ''
                      } ${col.align === 'right' ? 'text-right font-mono tabular-nums' : 'text-left'}`}
                    >
                      {total !== null
                        ? col.type === 'currency' || col.type === 'computed'
                          ? formatNpr(total, currencySymbol)
                          : total.toLocaleString('en-IN')
                        : idx === 0
                          ? `TOTAL (${sortedRows.length})`
                          : ''}
                    </td>
                  );
                })}
                {showActionsCol && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {showPasteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-slate-50">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Paste Rows from Excel / Google Sheets</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Copy rows in Excel (Ctrl+C) and paste below (Ctrl+V). Columns split automatically by tab.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {pasteHint && (
                <p className="text-xs font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
                  Expected column order: {pasteHint}
                </p>
              )}
              <textarea
                rows={8}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder="Paste tab-separated cells from Excel here..."
                className="w-full p-3 font-mono text-xs text-slate-800 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3 bg-slate-50 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowPasteModal(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyPaste}
                className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800"
              >
                Append Pasted Rows
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
