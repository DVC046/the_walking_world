// How the interface writes numbers (docs/game/13-ui-ux.md#the-design-system): signed amounts with a
// true minus sign, so "+4" and "−1" are the same width in tabular figures.

export function signed(amount: number): string {
  if (amount > 0) return `+${amount}`;
  if (amount < 0) return `−${Math.abs(amount)}`;
  return '0';
}

/** A plain amount: negative ones with the true minus, positive ones without a sign. */
export function amount(value: number): string {
  return value < 0 ? signed(value) : String(value);
}

/** A share of a whole as a CSS percentage, clamped to 0–100. */
export function percent(value: number, max: number): string {
  if (max <= 0) return '0%';
  return `${Math.min(100, Math.max(0, Math.round((value / max) * 100)))}%`;
}

export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ');
}
