// The dot-and-line marks shared by the NGO Partners blocks.

import React from 'react';
import type { MetricResult } from '../../data/metrics';
import { STATE_LABELS, formatMetricResult } from '../../pages/pulse/format';
import { SECONDARY } from './shared';

export const DOT = {
  before: 'h-3 w-3 rounded-full border-2 border-[var(--text-secondary)] bg-[var(--surface-card)]',
  after: 'h-2.5 w-2.5 rounded-full bg-[var(--accent)]',
} as const;
export const TICK = 'h-3 w-0.5 bg-[var(--text-secondary)]';

/** Intake (open) to 6 months (filled) from zero to `max`, with where all NGOs end. */
export const ChangeMark: React.FC<{ from?: number; to: number; all: number | null; max: number }> = ({
  from,
  to,
  all,
  max,
}) => {
  const at = (v: number) => Math.max(0, Math.min(100, (v / max) * 100));
  return (
    <span aria-hidden="true" className="relative mx-1.5 my-0.5 block h-3">
      <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--border-visible)]" />
      {from !== undefined && (
        <span
          className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-[var(--accent)] opacity-40"
          style={{ left: `${Math.min(at(from), at(to))}%`, width: `${Math.abs(at(to) - at(from))}%` }}
        />
      )}
      {all !== null && <span className={`absolute top-0 -translate-x-1/2 ${TICK}`} style={{ left: `${at(all)}%` }} />}
      {from !== undefined && (
        <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${DOT.before}`} style={{ left: `${at(from)}%` }} />
      )}
      <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${DOT.after}`} style={{ left: `${at(to)}%` }} />
    </span>
  );
};

export const unavailable = (result: MetricResult) => (
  <span className={SECONDARY}>{formatMetricResult(result, String, STATE_LABELS.noWomenMatch)}</span>
);
