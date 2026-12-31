export type UrlViewMode = 'erp' | 'tv' | 'store' | 'track';

export interface ParsedUrlState {
  mode: UrlViewMode;
  jobId: string;
  plateNo: string;
}

export function getUrlState(): ParsedUrlState {
  if (typeof window === 'undefined') {
    return { mode: 'erp', jobId: '', plateNo: '' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawView = (params.get('view') || '').toLowerCase();
  const jobId = (params.get('job') || '').trim();
  const plateNo = (params.get('plate') || '').trim();

  if (rawView === 'tv' || rawView === 'display') {
    return { mode: 'tv', jobId: '', plateNo: '' };
  }
  if (rawView === 'store' || rawView === 'frontstore' || rawView === 'website') {
    return { mode: 'store', jobId: '', plateNo: '' };
  }
  if (rawView === 'track' || rawView === 'status' || jobId) {
    return { mode: 'track', jobId, plateNo };
  }
  return { mode: 'erp', jobId: '', plateNo: '' };
}

export function buildShareUrl(
  mode: UrlViewMode,
  extra?: { job?: string; plate?: string },
): string {
  if (typeof window === 'undefined') return '';
  const base = `${window.location.origin}${window.location.pathname}`;
  if (mode === 'erp') return base;
  const params = new URLSearchParams();
  params.set('view', mode);
  if (extra?.job) params.set('job', extra.job);
  if (extra?.plate) params.set('plate', extra.plate);
  return `${base}?${params.toString()}`;
}

export function clearUrlMode() {
  if (typeof window === 'undefined') return;
  const base = `${window.location.origin}${window.location.pathname}`;
  window.history.replaceState({}, '', base);
}
