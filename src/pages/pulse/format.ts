import { INR_PER_CR } from '../../data/config';
import type { MetricResult } from '../../data/metrics';

export const STATE_LABELS = {
  notTracked: 'Not tracked at this level',
  tooFew: 'Too few to compare',
  notDue: 'Follow-up not due',
  noProgramme: 'No programme here',
  noWomenMatch: 'No women match',
  simulatedData: 'Simulated data',
} as const;

export function formatInrShort(amountInr: number): string {
  if (amountInr === 0) return '₹0';
  const abs = Math.abs(amountInr);
  if (abs >= INR_PER_CR) {
    const cr = amountInr / INR_PER_CR;
    const decimals = Math.round(cr * 100) % 10 === 0 ? 1 : 2;
    return `₹${cr.toFixed(decimals)} Cr`;
  }
  if (abs >= 100_000) {
    const lakhs = amountInr / 100_000;
    const decimals = Math.round(lakhs * 10) % 10 === 0 ? 0 : 1;
    return `₹${lakhs.toFixed(decimals)} L`;
  }
  return `₹${Math.round(amountInr).toLocaleString('en-IN')}`;
}

export function formatInrExact(amountInr: number): string {
  return `₹${Math.round(amountInr).toLocaleString('en-IN')}`;
}

export function formatPct(ratio: number, digits = 1): string {
  return `${(ratio * 100).toFixed(digits)}%`;
}

export function formatPtsDelta(deltaRatio: number): string {
  const pts = deltaRatio * 100;
  const sign = pts > 0.05 ? '+' : '';
  return `${sign}${pts.toFixed(1)} pts`;
}

export function formatCount(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString('en-IN');
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (!y || !m || !d) return isoDate;
  return `${d} ${months[(m - 1) % 12]} ${y}`;
}

export function formatMetricResult(
  res: MetricResult,
  formatter: (value: number) => string,
  emptyLabel: string = STATE_LABELS.noProgramme
): string {
  switch (res.status) {
    case 'ok':
      return res.value !== null ? formatter(res.value) : '—';
    case 'not_tracked':
      return STATE_LABELS.notTracked;
    case 'too_few':
      return STATE_LABELS.tooFew;
    case 'not_due':
      return STATE_LABELS.notDue;
    case 'none':
      return emptyLabel;
  }
}
