import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Droplets,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Search,
  Truck,
  Wrench,
} from 'lucide-react';
import { ErpDatabase } from '../types/erp';
import { buildShareUrl } from '../utils/urlModes';

interface PublicDisplayViewProps {
  db: ErpDatabase;
  defaultTvMode?: boolean;
  standaloneMode?: boolean;
  onExitToErp?: () => void;
}

interface UnifiedBoardItem {
  id: string;
  source: 'Workshop' | 'Wash Bay' | 'Roadside SOS';
  plateNo: string;
  vehicleLabel: string;
  customerName: string;
  bayOrLocation: string;
  stage: 'Waiting' | 'In Progress' | 'Ready';
  rawStatus: string;
  detail: string;
  tech: string;
}

function maskCustomerName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return 'Guest';
  const first = parts[0];
  const lastInitial = parts.length > 1 ? ` ${parts[parts.length - 1][0]}.` : '';
  return `${first}${lastInitial}`;
}

export function PublicDisplayView({
  db,
  defaultTvMode = false,
  standaloneMode = false,
  onExitToErp,
}: PublicDisplayViewProps) {
  const [tvMode, setTvMode] = useState(defaultTvMode);
  const [hideFullNames, setHideFullNames] = useState(true);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [filterSource, setFilterSource] = useState<'All' | 'Workshop' | 'Wash Bay' | 'Roadside SOS'>('All');
  const [query, setQuery] = useState('');
  const [nowText, setNowText] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  );

  const handleCopyTvUrl = async () => {
    try {
      await navigator.clipboard.writeText(buildShareUrl('tv'));
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setNowText(
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const unifiedItems = useMemo<UnifiedBoardItem[]>(() => {
    const items: UnifiedBoardItem[] = [];

    db.jobs
      .filter((j) => j.status !== 'Completed')
      .forEach((j) => {
        const stage: UnifiedBoardItem['stage'] =
          j.status === 'Ready'
            ? 'Ready'
            : j.status === 'In Repair'
              ? 'In Progress'
              : 'Waiting';
        items.push({
          id: j.id,
          source: 'Workshop',
          plateNo: j.plateNo,
          vehicleLabel: j.vehicleModel,
          customerName: j.customerName,
          bayOrLocation: j.bay,
          stage,
          rawStatus: j.status,
          detail: j.complaint,
          tech: j.mechanic,
        });
      });

    db.wash
      .filter((w) => w.status !== 'Paid')
      .forEach((w) => {
        const stage: UnifiedBoardItem['stage'] =
          w.status === 'Ready'
            ? 'Ready'
            : w.status === 'Washing' || w.status === 'Drying'
              ? 'In Progress'
              : 'Waiting';
        items.push({
          id: w.id,
          source: 'Wash Bay',
          plateNo: w.plateNo,
          vehicleLabel: w.vehicleModel,
          customerName: w.customerName,
          bayOrLocation: w.bay,
          stage,
          rawStatus: w.status,
          detail: w.packageName,
          tech: w.operator,
        });
      });

    db.roadside
      .filter((r) => r.status !== 'Resolved' && r.status !== 'Cancelled')
      .forEach((r) => {
        const stage: UnifiedBoardItem['stage'] =
          r.status === 'On Site' || r.status === 'En Route' ? 'In Progress' : 'Waiting';
        items.push({
          id: r.id,
          source: 'Roadside SOS',
          plateNo: r.plateNo || 'Pending Plate',
          vehicleLabel: r.vehicleType,
          customerName: r.customerName,
          bayOrLocation: r.location,
          stage,
          rawStatus: `${r.status} · ETA ${r.etaMin}m`,
          detail: r.issue,
          tech: r.assignedTech,
        });
      });

    return items.filter((item) => {
      if (filterSource !== 'All' && item.source !== filterSource) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        item.plateNo.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.vehicleLabel.toLowerCase().includes(q) ||
        item.bayOrLocation.toLowerCase().includes(q)
      );
    });
  }, [db.jobs, db.wash, db.roadside, filterSource, query]);

  const waiting = unifiedItems.filter((i) => i.stage === 'Waiting');
  const inProgress = unifiedItems.filter((i) => i.stage === 'In Progress');
  const ready = unifiedItems.filter((i) => i.stage === 'Ready');

  const boardClass = tvMode
    ? 'fixed inset-0 z-50 bg-slate-950 text-white p-5 sm:p-8 flex flex-col gap-6 overflow-y-auto'
    : 'space-y-5';

  const cardSurface = tvMode
    ? 'bg-slate-900 border border-slate-800 rounded-lg p-4'
    : 'bg-white border border-slate-200 rounded-md p-4';

  const columnSurface = tvMode
    ? 'bg-slate-900/60 border border-slate-800 rounded-lg overflow-hidden flex flex-col min-h-[380px]'
    : 'bg-slate-100/70 border border-slate-200 rounded-md overflow-hidden flex flex-col min-h-[380px]';

  return (
    <div className={boardClass}>
      {/* Display Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 pb-4 border-b ${
          tvMode ? 'border-slate-800' : 'border-slate-200'
        }`}
      >
        <div>
          <h2 className={`text-xl sm:text-2xl font-bold tracking-tight ${tvMode ? 'text-white' : 'text-slate-900'}`}>
            {db.settings.businessName} — Live Job Status Board
          </h2>
          <p className={`text-xs mt-1 ${tvMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Real-time waiting lounge display synced with Workshop Jobs, Wash Bays & Roadside Dispatch
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`px-3.5 py-2 font-mono text-sm font-semibold tabular-nums rounded border ${
              tvMode
                ? 'bg-slate-900 border-slate-700 text-emerald-400'
                : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            {nowText}
          </div>

          <button
            type="button"
            onClick={() => setHideFullNames((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border transition-colors ${
              tvMode
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {hideFullNames ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {hideFullNames ? 'Privacy On' : 'Full Names'}
          </button>

          <button
            type="button"
            onClick={() => void handleCopyTvUrl()}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded border transition-colors ${
              tvMode
                ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
            title="Copy direct TV URL (?view=tv)"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedUrl ? 'TV Link Copied' : 'Copy TV URL'}
          </button>

          {standaloneMode && onExitToErp ? (
            <button
              type="button"
              onClick={onExitToErp}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded hover:bg-slate-700 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to ERP
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setTvMode((m) => !m)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 rounded hover:bg-emerald-600 transition-colors"
            >
              {tvMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {tvMode ? 'Exit TV Display' : 'Open Fullscreen TV'}
            </button>
          )}
        </div>
      </div>

      {/* Filter & Instant Plate Lookup Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className={`inline-flex flex-wrap p-1 rounded-md ${
            tvMode ? 'bg-slate-900 border border-slate-800' : 'bg-slate-200/70'
          }`}
        >
          {(['All', 'Workshop', 'Wash Bay', 'Roadside SOS'] as const).map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => setFilterSource(src)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                filterSource === src
                  ? tvMode
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white text-slate-900 shadow-xs'
                  : tvMode
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {src}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Lookup by plate number or Job ID..."
            className={`w-full pl-9 pr-3 py-2 text-xs rounded border focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
              tvMode
                ? 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-500'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          />
        </div>
      </div>

      {/* 3-Column Waiting Lounge Kanban Display */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 flex-1">
        {/* Column 1: Waiting / Queued */}
        <section className={columnSurface}>
          <header
            className={`px-4 py-3 flex items-center justify-between border-b ${
              tvMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-200/60'
            }`}
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-amber-600">
              <Clock className="w-4 h-4" />
              Queued / Waiting Parts
            </span>
            <span className={`font-mono text-sm font-bold tabular-nums ${tvMode ? 'text-white' : 'text-slate-800'}`}>
              {waiting.length}
            </span>
          </header>
          <div className="p-3 space-y-3 flex-1 overflow-y-auto">
            {waiting.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No vehicles waiting in queue.</div>
            ) : (
              waiting.map((item) => (
                <BoardCard key={item.id} item={item} tvMode={tvMode} hideFullNames={hideFullNames} cardSurface={cardSurface} />
              ))
            )}
          </div>
        </section>

        {/* Column 2: In Service / Washing / En Route */}
        <section className={columnSurface}>
          <header
            className={`px-4 py-3 flex items-center justify-between border-b ${
              tvMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-blue-50/70'
            }`}
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold text-blue-600">
              <Wrench className="w-4 h-4" />
              In Service / Active Bay
            </span>
            <span className={`font-mono text-sm font-bold tabular-nums ${tvMode ? 'text-white' : 'text-slate-800'}`}>
              {inProgress.length}
            </span>
          </header>
          <div className="p-3 space-y-3 flex-1 overflow-y-auto">
            {inProgress.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No jobs actively in bays.</div>
            ) : (
              inProgress.map((item) => (
                <BoardCard key={item.id} item={item} tvMode={tvMode} hideFullNames={hideFullNames} cardSurface={cardSurface} />
              ))
            )}
          </div>
        </section>

        {/* Column 3: Ready for Pickup */}
        <section className={columnSurface}>
          <header
            className={`px-4 py-3 flex items-center justify-between border-b ${
              tvMode ? 'border-emerald-900/60 bg-emerald-950/60' : 'border-emerald-200 bg-emerald-50'
            }`}
          >
            <span className={`inline-flex items-center gap-2 text-sm font-bold ${tvMode ? 'text-emerald-400' : 'text-emerald-800'}`}>
              <CheckCircle2 className="w-4 h-4" />
              Ready for Pickup
            </span>
            <span className={`font-mono text-sm font-bold tabular-nums ${tvMode ? 'text-emerald-300' : 'text-emerald-900'}`}>
              {ready.length}
            </span>
          </header>
          <div className="p-3 space-y-3 flex-1 overflow-y-auto">
            {ready.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">No vehicles waiting for pickup yet.</div>
            ) : (
              ready.map((item) => (
                <BoardCard key={item.id} item={item} tvMode={tvMode} hideFullNames={hideFullNames} cardSurface={cardSurface} ready />
              ))
            )}
          </div>
        </section>
      </div>

      {/* Clean Public Lounge Contact Footer */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 pt-3 border-t text-xs ${
          tvMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'
        }`}
      >
        <span>{db.settings.address} · Tel: {db.settings.phone}</span>
        <span className="font-mono">24/7 Roadside Helpline: {db.settings.roadsideHotline}</span>
      </div>
    </div>
  );
}

function BoardCard({
  item,
  tvMode,
  hideFullNames,
  cardSurface,
  ready = false,
}: {
  item: UnifiedBoardItem;
  tvMode: boolean;
  hideFullNames: boolean;
  cardSurface: string;
  ready?: boolean;
}) {
  const Icon = item.source === 'Wash Bay' ? Droplets : item.source === 'Roadside SOS' ? Truck : Wrench;
  return (
    <div
      className={`${cardSurface} ${
        ready ? (tvMode ? 'ring-1 ring-emerald-700' : 'ring-1 ring-emerald-300') : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`font-mono text-lg font-bold tracking-tight ${tvMode ? 'text-white' : 'text-slate-900'}`}>
            {item.plateNo}
          </div>
          <div className={`text-xs mt-0.5 truncate ${tvMode ? 'text-slate-300' : 'text-slate-600'}`}>
            {item.vehicleLabel} · {hideFullNames ? maskCustomerName(item.customerName) : item.customerName}
          </div>
        </div>
        <span className={`font-mono text-[11px] shrink-0 ${tvMode ? 'text-slate-400' : 'text-slate-500'}`}>
          {item.id}
        </span>
      </div>

      <div
        className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 text-xs ${
          tvMode ? 'border-slate-800 text-slate-300' : 'border-slate-100 text-slate-600'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 truncate">
          <Icon className="w-3.5 h-3.5 shrink-0 opacity-75" />
          <span className="truncate">
            {item.source} · {item.bayOrLocation}
          </span>
        </span>
        <span
          className={`font-semibold whitespace-nowrap shrink-0 ${
            ready
              ? tvMode
                ? 'text-emerald-400'
                : 'text-emerald-700'
              : item.source === 'Roadside SOS'
                ? 'text-amber-500'
                : tvMode
                  ? 'text-blue-400'
                  : 'text-blue-700'
          }`}
        >
          {item.rawStatus}
        </span>
      </div>
    </div>
  );
}
