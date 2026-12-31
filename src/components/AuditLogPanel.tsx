import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { FileSpreadsheet, History, Search, Trash2 } from 'lucide-react';
import { AuditActionType, AuditLogEntry } from '../types/erp';
import { todayIso } from '../utils/format';

interface AuditLogPanelProps {
  logs: AuditLogEntry[];
  onClearLogs: () => void;
}

const ACTION_STYLES: Record<AuditActionType, string> = {
  Create: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  Update: 'text-blue-700 bg-blue-50 border-blue-200',
  Delete: 'text-red-700 bg-red-50 border-red-200',
  Finance: 'text-amber-800 bg-amber-50 border-amber-200',
  Security: 'text-purple-700 bg-purple-50 border-purple-200',
  Backup: 'text-slate-700 bg-slate-100 border-slate-200',
  Import: 'text-cyan-800 bg-cyan-50 border-cyan-200',
};

export function AuditLogPanel({ logs, onClearLogs }: AuditLogPanelProps) {
  const [actionFilter, setActionFilter] = useState<'All' | AuditActionType>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((entry) => {
      if (actionFilter !== 'All' && entry.action !== actionFilter) return false;
      if (!q) return true;
      return (
        entry.summary.toLowerCase().includes(q) ||
        entry.sheet.toLowerCase().includes(q) ||
        entry.refId.toLowerCase().includes(q) ||
        entry.roleLabel.toLowerCase().includes(q)
      );
    });
  }, [logs, actionFilter, search]);

  const exportLogsXlsx = () => {
    const headers = ['ID', 'Date', 'Time', 'Role', 'Action', 'Sheet', 'Ref ID', 'Summary'];
    const rows = filtered.map((l) => [l.id, l.date, l.timestamp, l.roleLabel, l.action, l.sheet, l.refId, l.summary]);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Audit_Log');
    XLSX.writeFile(wb, `GadiCare_Audit_Log_${todayIso()}.xlsx`);
  };

  return (
    <div className="lg:col-span-12 bg-white border border-slate-200 rounded-md overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-emerald-700" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Activity Audit Log ({logs.length})</h3>
            <p className="text-xs text-slate-500">
              Chronological trail of creates, edits, deletions, role switches, backups & financial actions.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter log..."
              className="pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded w-44"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value as typeof actionFilter)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
          >
            <option value="All">All Actions</option>
            <option value="Create">Create</option>
            <option value="Update">Update</option>
            <option value="Delete">Delete</option>
            <option value="Finance">Finance</option>
            <option value="Security">Security</option>
            <option value="Backup">Backup</option>
            <option value="Import">Import</option>
          </select>
          <button
            type="button"
            onClick={exportLogsXlsx}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export
          </button>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="max-h-80 overflow-y-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="sticky top-0 bg-slate-100 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="py-2 px-3 font-semibold">Date / Time</th>
              <th className="py-2 px-3 font-semibold">Role</th>
              <th className="py-2 px-3 font-semibold">Action</th>
              <th className="py-2 px-3 font-semibold">Sheet</th>
              <th className="py-2 px-3 font-semibold">Ref ID</th>
              <th className="py-2 px-3 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400">
                  No audit events match your filter.
                </td>
              </tr>
            ) : (
              filtered.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    {entry.date} · {entry.timestamp}
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-800 whitespace-nowrap">{entry.roleLabel}</td>
                  <td className="py-2 px-3">
                    <span className={`inline-block px-2 py-0.5 text-[10px] font-semibold border rounded ${ACTION_STYLES[entry.action]}`}>
                      {entry.action}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{entry.sheet}</td>
                  <td className="py-2 px-3 font-mono text-[11px] text-slate-700">{entry.refId || '—'}</td>
                  <td className="py-2 px-3 text-slate-700">{entry.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
