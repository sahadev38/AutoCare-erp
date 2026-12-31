/**
 * Nepal Bikram Sambat (BS) date converter for operational ERP records.
 * Covers BS 2080–2086 (2023–2030 AD) with exact Nepali month day counts.
 */

const BS_MONTH_NAMES = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

// Days in each BS month [Baisakh..Chaitra]
const BS_MONTH_DAYS: Record<number, number[]> = {
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2082: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2083: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2084: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
  2085: [31, 32, 31, 32, 30, 31, 30, 30, 29, 30, 30, 30],
  2086: [31, 31, 32, 31, 31, 30, 30, 30, 29, 30, 30, 30],
};

// Anchor: 2080-01-01 BS === 2023-04-14 AD (UTC midnight)
const ANCHOR_AD_UTC = Date.UTC(2023, 3, 14);
const ANCHOR_BS_YEAR = 2080;

export function adToBs(isoDate: string): { year: number; month: number; day: number; monthName: string } | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  let diffDays = Math.floor((targetUtc - ANCHOR_AD_UTC) / 86_400_000);
  if (diffDays < 0) return null;

  let year = ANCHOR_BS_YEAR;
  let month = 0;

  while (year <= 2086) {
    const months = BS_MONTH_DAYS[year];
    if (!months) return null;
    for (month = 0; month < 12; month++) {
      const daysInMonth = months[month];
      if (diffDays < daysInMonth) {
        return {
          year,
          month: month + 1,
          day: diffDays + 1,
          monthName: BS_MONTH_NAMES[month],
        };
      }
      diffDays -= daysInMonth;
    }
    year++;
  }
  return null;
}

export function formatBsDate(isoDate: string, style: 'short' | 'named' = 'short'): string {
  const bs = adToBs(isoDate);
  if (!bs) return '—';
  if (style === 'named') {
    return `${bs.year} ${bs.monthName} ${bs.day}`;
  }
  return `${bs.year}-${String(bs.month).padStart(2, '0')}-${String(bs.day).padStart(2, '0')}`;
}

export function todayBsLabel(): string {
  return formatBsDate(new Date().toISOString().slice(0, 10), 'named');
}

export function bsToAdIso(bsYear: number, bsMonth: number, bsDay: number): string | null {
  if (bsYear < ANCHOR_BS_YEAR || bsYear > 2086 || bsMonth < 1 || bsMonth > 12 || bsDay < 1) return null;
  let totalDays = 0;
  for (let y = ANCHOR_BS_YEAR; y < bsYear; y++) {
    const days = BS_MONTH_DAYS[y];
    if (!days) return null;
    totalDays += days.reduce((s, d) => s + d, 0);
  }
  const curMonths = BS_MONTH_DAYS[bsYear];
  if (!curMonths) return null;
  for (let m = 0; m < bsMonth - 1; m++) {
    totalDays += curMonths[m];
  }
  totalDays += bsDay - 1;
  const d = new Date(ANCHOR_AD_UTC + totalDays * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Nepal fiscal year runs Shrawan 1 (month 4) to end of Ashadh (month 3 next year).
 * Example: '2083/84' covers 2083-04-01 BS to 2084-03-31 BS.
 */
export function getFiscalYearForAdDate(isoDate: string): string | null {
  const bs = adToBs(isoDate);
  if (!bs) return null;
  const startYear = bs.month >= 4 ? bs.year : bs.year - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `${startYear}/${endShort}`;
}

export function getFiscalYearBounds(fy: string): { startIso: string; endIso: string } | null {
  const startYear = Number(fy.split('/')[0]);
  if (!Number.isFinite(startYear) || !BS_MONTH_DAYS[startYear] || !BS_MONTH_DAYS[startYear + 1]) return null;
  const endYear = startYear + 1;
  const lastAshadhDay = BS_MONTH_DAYS[endYear][2];
  const startIso = bsToAdIso(startYear, 4, 1);
  const endIso = bsToAdIso(endYear, 3, lastAshadhDay);
  if (!startIso || !endIso) return null;
  return { startIso, endIso };
}

export function isDateInFiscalYear(isoDate: string, fy: string): boolean {
  if (!fy || fy === 'ALL') return true;
  const bounds = getFiscalYearBounds(fy);
  if (!bounds) return true;
  return isoDate >= bounds.startIso && isoDate <= bounds.endIso;
}

export function getFiscalYearOptions(): string[] {
  return ['2083/84', '2082/83', '2081/82', '2080/81'];
}

export function getBsMonthKey(isoDate: string): { key: string; label: string } {
  const bs = adToBs(isoDate);
  if (!bs) return { key: isoDate.slice(0, 7), label: isoDate.slice(0, 7) };
  return {
    key: `${bs.year}-${String(bs.month).padStart(2, '0')}`,
    label: `${bs.monthName} ${bs.year}`,
  };
}

