export function formatNpr(amount: number, symbol = 'Rs.'): string {
  const rounded = Math.round(amount * 100) / 100;
  const isNegative = rounded < 0;
  const abs = Math.abs(rounded);
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Number.isInteger(abs) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(abs);
  return `${isNegative ? '-' : ''}${symbol} ${formatted}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function genId(prefix: string): string {
  const num = Math.floor(100 + Math.random() * 900);
  const tail = String(Date.now()).slice(-3);
  return `${prefix}-${num}${tail}`;
}
