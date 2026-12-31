import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FileSpreadsheet } from 'lucide-react';
import { ErpDatabase } from '../types/erp';
import { exportSingleSheetXlsx } from '../utils/excelEngine';
import { formatNpr } from '../utils/format';

interface PnlChartsPanelProps {
  db: ErpDatabase;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const INCOME_COLORS = ['#15803D', '#0F766E', '#2563EB', '#4F46E5', '#D97706', '#64748B'];
const EXPENSE_COLORS = ['#DC2626', '#EA580C', '#D97706', '#9333EA', '#475569', '#0EA5E9'];

function monthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  const idx = Number(m) - 1;
  return `${MONTH_NAMES[idx] ?? m} ${y}`;
}

export function PnlChartsPanel({ db }: PnlChartsPanelProps) {
  const sym = db.settings.currencySymbol;

  // Exclude Opening Balance from operating P&L calculations
  const operatingEntries = useMemo(
    () => db.ledger.filter((l) => l.category !== 'Opening Balance'),
    [db.ledger],
  );

  const monthlyData = useMemo(() => {
    const map = new Map<string, { month: string; label: string; income: number; expense: number; profit: number }>();
    for (const entry of operatingEntries) {
      const ym = entry.date.slice(0, 7);
      const curr = map.get(ym) ?? { month: ym, label: monthLabel(ym), income: 0, expense: 0, profit: 0 };
      curr.income += entry.credit;
      curr.expense += entry.debit;
      curr.profit = curr.income - curr.expense;
      map.set(ym, curr);
    }
    return Array.from(map.values()).sort((a, b) => a.month.localeCompare(b.month));
  }, [operatingEntries]);

  const incomeByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of operatingEntries) {
      if (l.credit > 0) map.set(l.category, (map.get(l.category) ?? 0) + l.credit);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [operatingEntries]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of operatingEntries) {
      if (l.debit > 0) map.set(l.category, (map.get(l.category) ?? 0) + l.debit);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [operatingEntries]);

  const totalIncome = operatingEntries.reduce((s, l) => s + l.credit, 0);
  const totalExpense = operatingEntries.reduce((s, l) => s + l.debit, 0);
  const netProfit = totalIncome - totalExpense;
  const marginPct = totalIncome > 0 ? Math.round((netProfit / totalIncome) * 1000) / 10 : 0;

  const handleExportPnl = () => {
    const headers = ['Month', 'OperatingIncome', 'OperatingExpense', 'NetProfit', 'MarginPct'];
    const rows = monthlyData.map((m) => [
      m.label,
      m.income,
      m.expense,
      m.profit,
      m.income > 0 ? `${((m.profit / m.income) * 100).toFixed(1)}%` : '0%',
    ]);
    exportSingleSheetXlsx('Monthly_PnL_Summary', headers, rows, 'xlsx');
  };

  return (
    <div className="space-y-4">
      {/* Operating P&L KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white border border-slate-200 rounded-md p-4">
        <div>
          <div className="text-xs text-slate-500">Operating Revenue</div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
            {formatNpr(totalIncome, sym)}
          </div>
          <div className="text-[11px] text-slate-400">Excl. opening balance</div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Operating Expenses</div>
          <div className="text-xl font-bold font-mono tabular-nums text-red-700 mt-0.5">
            {formatNpr(totalExpense, sym)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Net Profit / (Loss)</div>
          <div className={`text-xl font-bold font-mono tabular-nums mt-0.5 ${netProfit >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>
            {formatNpr(netProfit, sym)}
          </div>
        </div>
        <div className="lg:border-l lg:border-slate-200 lg:pl-4">
          <div className="text-xs text-slate-500">Net Profit Margin</div>
          <div className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
            {marginPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Main Bar Chart */}
      <div className="bg-white border border-slate-200 rounded-md p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Monthly Revenue vs Expenses & Net Profit</h3>
            <p className="text-xs text-slate-500">Computed live from Accounting Ledger entries (excluding Opening Balance).</p>
          </div>
          <button
            type="button"
            onClick={handleExportPnl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export P&L (.xlsx)
          </button>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyData} margin={{ top: 8, right: 16, left: 10, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748B' }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
              <Tooltip
                formatter={(value) => formatNpr(Number(value ?? 0), sym)}
                contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#CBD5E1' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="income" name="Revenue" fill="#15803D" radius={[3, 3, 0, 0]} />
              <Bar dataKey="expense" name="Expense" fill="#DC2626" radius={[3, 3, 0, 0]} />
              <Bar dataKey="profit" name="Net Profit" fill="#2563EB" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Category Breakdown Donut Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-md p-4">
          <h4 className="text-xs font-semibold text-slate-900 mb-3">Revenue Breakdown by Head</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={incomeByCategory} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={2}>
                    {incomeByCategory.map((item, idx) => (
                      <Cell key={item.name} fill={INCOME_COLORS[idx % INCOME_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatNpr(Number(v ?? 0), sym)} contentStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 text-xs">
              {incomeByCategory.map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 truncate text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: INCOME_COLORS[idx % INCOME_COLORS.length] }} />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="font-mono font-medium tabular-nums shrink-0">{formatNpr(item.value, sym)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-md p-4">
          <h4 className="text-xs font-semibold text-slate-900 mb-3">Expense Breakdown by Head</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expenseByCategory} dataKey="value" nameKey="name" innerRadius={42} outerRadius={72} paddingAngle={2}>
                    {expenseByCategory.map((item, idx) => (
                      <Cell key={item.name} fill={EXPENSE_COLORS[idx % EXPENSE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatNpr(Number(v ?? 0), sym)} contentStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 text-xs">
              {expenseByCategory.map((item, idx) => (
                <div key={item.name} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 truncate text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: EXPENSE_COLORS[idx % EXPENSE_COLORS.length] }} />
                    <span className="truncate">{item.name}</span>
                  </span>
                  <span className="font-mono font-medium tabular-nums shrink-0">{formatNpr(item.value, sym)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Summary table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-800">
          Monthly P&L Statement
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Month</th>
                <th className="px-4 py-2 text-right font-medium">Operating Income</th>
                <th className="px-4 py-2 text-right font-medium">Operating Expense</th>
                <th className="px-4 py-2 text-right font-medium">Net Profit</th>
                <th className="px-4 py-2 text-right font-medium">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {monthlyData.map((m) => (
                <tr key={m.month}>
                  <td className="px-4 py-2 font-sans font-medium text-slate-900">{m.label}</td>
                  <td className="px-4 py-2 text-right text-emerald-700">{formatNpr(m.income, sym)}</td>
                  <td className="px-4 py-2 text-right text-red-700">{formatNpr(m.expense, sym)}</td>
                  <td className={`px-4 py-2 text-right font-bold ${m.profit >= 0 ? 'text-emerald-800' : 'text-red-700'}`}>
                    {formatNpr(m.profit, sym)}
                  </td>
                  <td className="px-4 py-2 text-right text-slate-700">
                    {m.income > 0 ? `${((m.profit / m.income) * 100).toFixed(1)}%` : '0.0%'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
