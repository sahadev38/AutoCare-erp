/**
 * Safe Excel-style formula evaluator (no eval/Function).
 * Supports +, -, *, /, parentheses, cell refs (e.g. H2), ranges (e.g. F2:F8),
 * and functions: SUM, AVG, AVERAGE, MIN, MAX, COUNT, ROUND.
 */

function letterToColIndex(letters: string): number {
  let idx = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    idx = idx * 26 + (upper.charCodeAt(i) - 64);
  }
  return idx - 1;
}

export function isFormulaString(val: string): boolean {
  return typeof val === 'string' && val.trim().startsWith('=');
}

export function evaluateExcelFormula(
  formula: string,
  getCellValue: (rowIndex0Based: number, colIndex0Based: number) => number,
): number | string {
  const trimmed = formula.trim();
  if (!trimmed.startsWith('=')) return trimmed;

  const rawExpr = trimmed.slice(1).trim();
  if (!rawExpr) return 0;

  try {
    // Expand range functions first: SUM(A2:A5), AVG(B2:B4), etc.
    const expanded = rawExpr.replace(
      /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\s*\(\s*([A-Z]+)(\d+)\s*:\s*([A-Z]+)(\d+)\s*\)/gi,
      (_match, fn: string, c1: string, r1: string, c2: string, r2: string) => {
        const colStart = Math.min(letterToColIndex(c1), letterToColIndex(c2));
        const colEnd = Math.max(letterToColIndex(c1), letterToColIndex(c2));
        const rowStart = Math.min(Number(r1), Number(r2)) - 2; // Excel row 2 => index 0
        const rowEnd = Math.max(Number(r1), Number(r2)) - 2;

        const nums: number[] = [];
        for (let r = Math.max(0, rowStart); r <= rowEnd; r++) {
          for (let c = Math.max(0, colStart); c <= colEnd; c++) {
            const v = getCellValue(r, c);
            if (Number.isFinite(v)) nums.push(v);
          }
        }
        const f = fn.toUpperCase();
        if (nums.length === 0) return '0';
        if (f === 'SUM') return String(nums.reduce((a, b) => a + b, 0));
        if (f === 'AVG' || f === 'AVERAGE') return String(nums.reduce((a, b) => a + b, 0) / nums.length);
        if (f === 'MIN') return String(Math.min(...nums));
        if (f === 'MAX') return String(Math.max(...nums));
        if (f === 'COUNT') return String(nums.length);
        return '0';
      },
    );

    // Replace single cell references like H2, AA3
    const withCells = expanded.replace(/\b([A-Z]{1,2})(\d+)\b/gi, (_m, colLetters: string, rowNumStr: string) => {
      const cIdx = letterToColIndex(colLetters);
      const rIdx = Number(rowNumStr) - 2;
      if (rIdx < 0 || cIdx < 0) return '0';
      const val = getCellValue(rIdx, cIdx);
      return Number.isFinite(val) ? String(val) : '0';
    });

    // Support ROUND(expr, digits) safely via recursive call
    const withRound = withCells.replace(/\bROUND\s*\(\s*([^,()]+)\s*,\s*(\d+)\s*\)/gi, (_m, inner: string, digits: string) => {
      const n = safeArithmetic(inner);
      const d = Math.min(Math.max(0, Number(digits) || 0), 6);
      const factor = 10 ** d;
      return String(Math.round(n * factor) / factor);
    });

    const result = safeArithmetic(withRound);
    if (!Number.isFinite(result)) return '#ERR';
    return Math.round(result * 100) / 100;
  } catch {
    return '#ERR';
  }
}

/**
 * Recursive descent parser for arithmetic expressions (+ - * / parentheses).
 */
function safeArithmetic(input: string): number {
  const cleaned = input.replace(/\s+/g, '');
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) {
    throw new Error('Invalid characters');
  }
  let pos = 0;

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === '+' || cleaned[pos] === '-')) {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < cleaned.length && (cleaned[pos] === '*' || cleaned[pos] === '/')) {
      const op = cleaned[pos++];
      const rhs = parseFactor();
      if (op === '/') {
        if (rhs === 0) throw new Error('Divide by zero');
        val /= rhs;
      } else {
        val *= rhs;
      }
    }
    return val;
  }

  function parseFactor(): number {
    if (cleaned[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (cleaned[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (cleaned[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] === ')') pos++;
      return val;
    }
    const start = pos;
    while (pos < cleaned.length && ((cleaned[pos] >= '0' && cleaned[pos] <= '9') || cleaned[pos] === '.')) {
      pos++;
    }
    if (start === pos) throw new Error('Expected number');
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('Bad number');
    return num;
  }

  const out = parseExpression();
  if (pos !== cleaned.length) throw new Error('Unexpected trailing input');
  return out;
}
