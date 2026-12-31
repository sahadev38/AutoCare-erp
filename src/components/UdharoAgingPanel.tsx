import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Banknote, FileSpreadsheet, MessageCircle } from 'lucide-react';
import { ErpDatabase, UdharoAccount } from '../types/erp';
import { exportSingleSheetXlsx } from '../utils/excelEngine';
import { formatNpr, todayIso } from '../utils/format';
import { formatBsDate } from '../utils/nepalDate';

interface UdharoAgingPanelProps {
  db: ErpDatabase;
  canEdit: boolean;
  onCollectOrPay: (account: UdharoAccount) => void;
  onWhatsAppUdharo: (account: UdharoAccount) => void;
}

type BucketKey = 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90_plus';

const BUCKET_META: Array<{ key: BucketKey; label: string; color: string }> = [
  { key: 'current', label: 'Current / Not Due', color: '#15803D' },
  { key: 'd1_30', label: '1–30 Days', color: '#2563EB' },
  { key: 'd31_60', label: '31–60 Days', color: '#D97706' },
  { key: 'd61_90', label: '61–90 Days', color: '#EA580C' },
  { key: 'd90_plus', label: '90+ Days Overdue', color: '#DC2626' },
];

function getDaysOverdue(refDateStr: string, todayStr: string): number {
  const ref = new Date(refDateStr);
  const today = new Date(todayStr);
  if (Number.isNaN(ref.getTime()) || Number.isNaN(today.getTime())) return 0;
  return Math.floor((today.getTime() - ref.getTime()) / (1000 * 60 * 60 * 24));
}

function getBucket(days: number): BucketKey {
  if (days <= 0) return 'current';
  if (days <= 30) return 'd1_30';
  if (days <= 60) return 'd31_60';
  if (days <= 90) return 'd61_90';
  return 'd90_plus';
}

export function UdharoAgingPanel({
  db,
  canEdit,
  onCollectOrPay,
  onWhatsAppUdharo,
}: UdharoAgingPanelProps) {
  const sym = db.settings.currencySymbol;
  const today = todayIso();
  const [partyFilter, setPartyFilter] = useState<'All' | 'Customer' | 'Supplier'>('Customer');
  const [bucketFilter, setBucketFilter] = useState<'All' | BucketKey>('All');

  const agedRows = useMemo(() => {
    return db.udharo
      .filter((u) => u.totalAmount - u.paidAmount > 0 && u.status !== 'Settled')
      .filter((u) => partyFilter === 'All' || u.partyType === partyFilter)
      .map((u) => {
        const balance = Math.max(0, u.totalAmount - u.paidAmount);
        const refDate = u.dueDate || u.date;
        const daysOverdue = getDaysOverdue(refDate, today);
        const bucket = getBucket(daysOverdue);
        return { ...u, balance, refDate, daysOverdue, bucket };
      })
      .sort((a, b) => b.daysOverdue - a.daysOverdue);
  }, [db.udharo, partyFilter, today]);

  const bucketTotals = useMemo(() => {
    const map: Record<BucketKey, number> = {
      current: 0,
      d1_30: 0,
      d31_60: 0,
      d61_90: 0,
      d90_plus: 0,
    };
    agedRows.forEach((r) => {
      map[r.bucket] += r.balance;
    });
    return BUCKET_META.map((b) => ({ ...b, value: map[b.key] }));
  }, [agedRows]);

  const displayedRows = useMemo(
    () => agedRows.filter((r) => bucketFilter === 'All' || r.bucket === bucketFilter),
    [agedRows, bucketFilter],
  );

  const totalOutstanding = agedRows.reduce((s, r) => s + r.balance, 0);

  const handleExport = () => {
    const headers = ['PartyType', 'PartyName', 'Phone', 'RefNo', 'Date', 'DueDate', 'DaysOverdue', 'Bucket', 'BalanceDue'];
    const data = agedRows.map((r) => [
      r.partyType,
      r.partyName,
      r.phone,
      r.refNo,
      r.date,
      r.dueDate || '—',
      Math.max(0, r.daysOverdue),
      BUCKET_META.find((b) => b.key === r.bucket)?.label ?? r.bucket,
      r.balance,
    ]);
    exportSingleSheetXlsx('Udharo_Aging_Report', headers, data, 'xlsx');
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-slate-200/70 rounded-md text-xs font-medium">
          {([
            ['Customer', 'Customer Receivables'],
            ['Supplier', 'Supplier Payables'],
            ['All', 'All Parties'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setPartyFilter(key);
                setBucketFilter('All');
              }}
              className={`px-3 py-1.5 rounded whitespace-nowrap ${
                partyFilter === key ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          Export Aging (.xlsx)
        </button>
      </div>

      {/* Bucket Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {bucketTotals.map((b) => {
          const active = bucketFilter === b.key;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setBucketFilter(active ? 'All' : b.key)}
              className={`text-left p-3.5 rounded-md border transition-colors ${
                active ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`text-[11px] font-medium ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                {b.label}
              </div>
              <div className={`text-lg font-bold font-mono tabular-nums mt-1 ${active ? 'text-white' : 'text-slate-900'}`}>
                {formatNpr(b.value, sym)}
              </div>
              <div className={`text-[10px] font-mono mt-0.5 ${active ? 'text-emerald-300' : 'text-slate-400'}`}>
                {totalOutstanding > 0 ? `${((b.value / totalOutstanding) * 100).toFixed(0)}% of due` : '0%'}
              </div>
            </button>
          );
        })}
      </div>

      {/* Chart */}
      <div className="bg-white border border-slate-200 rounded-md p-4">
        <div className="text-xs font-semibold text-slate-900 mb-3">
          Overdue Aging Distribution — Total Open: <span className="font-mono text-emerald-800">{formatNpr(totalOutstanding, sym)}</span>
        </div>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={bucketTotals} margin={{ top: 8, right: 16, left: 10, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
              <Tooltip formatter={(v) => formatNpr(Number(v ?? 0), sym)} contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="value" name="Balance Due" radius={[3, 3, 0, 0]}>
                {bucketTotals.map((entry) => (
                  <Cell key={entry.key} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Aged Party Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-800">
            Detailed Overdue Accounts ({displayedRows.length})
          </span>
          {bucketFilter !== 'All' && (
            <button type="button" onClick={() => setBucketFilter('All')} className="text-emerald-700 font-medium hover:underline">
              Clear Bucket Filter
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Party</th>
                <th className="px-4 py-2 text-left font-medium">Ref Bill</th>
                <th className="px-4 py-2 text-left font-medium">Due / Ref Date (BS)</th>
                <th className="px-4 py-2 text-right font-medium">Age (Days)</th>
                <th className="px-4 py-2 text-right font-medium">Balance Due</th>
                <th className="px-4 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No overdue balances in this bucket.
                  </td>
                </tr>
              ) : (
                displayedRows.map((row) => {
                  const meta = BUCKET_META.find((b) => b.key === row.bucket);
                  return (
                    <tr key={row.id}>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-slate-900">{row.partyName}</div>
                        <div className="text-[11px] text-slate-500">{row.partyType} {row.phone ? `· ${row.phone}` : ''}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{row.refNo}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">
                        {row.refDate} · {formatBsDate(row.refDate)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold" style={{ color: meta?.color }}>
                        {row.daysOverdue > 0 ? `${row.daysOverdue}d` : 'Current'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-slate-900">
                        {formatNpr(row.balance, sym)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onCollectOrPay(row)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                            >
                              <Banknote className="w-3 h-3" />
                              {row.partyType === 'Customer' ? 'Collect' : 'Pay'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onWhatsAppUdharo(row)}
                            className="p-1 text-emerald-700 bg-white border border-emerald-200 rounded hover:bg-emerald-50"
                            title="Send WhatsApp Reminder"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
