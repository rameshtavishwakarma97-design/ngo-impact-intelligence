// Formatting and status marks. Status is decided by getMeasureStatus in metrics.ts only.

import React from 'react';
import {
  type BeforeAfter,
  type MeasureKind,
  type MetricResult,
  getMeasureStatus,
} from '../../data/metrics';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatMetricResult,
  formatPct,
} from '../../pages/pulse/format';
import { getStatusBadgeClass } from '../../pages/pulse/statusStyles';

export type ValueKind = 'pct' | 'inr';

export function formatValue(result: MetricResult, kind: ValueKind): string {
  return formatMetricResult(
    result,
    (v) => (kind === 'pct' ? formatPct(v) : formatInrExact(v)),
    STATE_LABELS.noWomenMatch
  );
}

export function formatChange(change: number | null, kind: ValueKind): string {
  if (change === null) return '—';
  // No sign on a change that rounds to nothing, so it never reads "−0.0 pts".
  const shown = kind === 'pct' ? Math.round(change * 1000) : Math.round(change);
  const sign = shown > 0 ? '+' : shown < 0 ? '−' : '';
  const size = Math.abs(change);
  return kind === 'pct'
    ? `${sign}${(size * 100).toFixed(1)} pts`
    : `${sign}${formatInrExact(size)}`;
}

export function countOf(result: MetricResult): string {
  return `${formatCount(result.numerator)} of ${formatCount(result.denominator)}`;
}

export function comparedWomen(value: BeforeAfter): string {
  const n = value.m6.denominator;
  return n ? formatCount(n) : '—';
}

/** A percentage with its red or amber mark, where a rule exists for the measure. */
export const StatusValue: React.FC<{
  measure: Exclude<MeasureKind, 'cost'>;
  result: MetricResult;
  baseline?: MetricResult;
}> = ({ measure, result, baseline }) => {
  const status = getMeasureStatus(measure, result, baseline);
  if (result.status !== 'ok') {
    return <span className="text-[#5D6B72]">{formatValue(result, 'pct')}</span>;
  }
  return (
    <span className={`${getStatusBadgeClass(status.tone)} whitespace-nowrap`} title={countOf(result)}>
      {status.symbol && <span aria-hidden="true">{status.symbol}</span>}
      {status.symbol && <span className="sr-only">{status.label}: </span>}
      <span>{formatValue(result, 'pct')}</span>
    </span>
  );
};
