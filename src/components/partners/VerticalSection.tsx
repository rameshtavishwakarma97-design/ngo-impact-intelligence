// One vertical: a small line chart per NGO from intake to 6 months against the
// comparison group and all NGOs, then the supporting measures as a table.
// Straight lines between the three surveys, one shared scale starting at zero.

import React from 'react';
import { InfoButton } from '../programmes/parts';
import { Mark, colourOf, shapePath } from './pickMarks';
import { Key, SECONDARY, Section } from './shared';
import {
  type Figures,
  type Measure,
  type Trajectory,
  type Vertical,
  STAGES,
  beyond,
  changeOf,
  formatNumber,
  formatResult,
  numberOf,
  signed,
} from './verticals';

export interface Shown {
  key: string;
  label: string;
  slot: number;
  figures: Figures;
  comparison: Figures;
}

const W = 240;
const H = 132;
const X = [30, 120, 210];

const compact = (value: number, format: Measure['format']) =>
  format === 'inr' ? `₹${value.toLocaleString('en-IN')}` : `${Math.round(value * 100)}%`;

const Panel: React.FC<{
  shown: Shown;
  measure: Measure;
  all: Trajectory;
  max: number;
}> = ({ shown, measure, all, max }) => {
  const own = shown.figures.paths[measure.id];
  const comparison = shown.comparison.paths[measure.id];
  const y = (v: number) => 14 + (1 - v / max) * (H - 36);
  const points = (t: Trajectory) =>
    STAGES.flatMap((s, i) => {
      const v = numberOf(t[s.key]);
      return v === null ? [] : [{ x: X[i], y: y(v), v }];
    });
  const line = (t: Trajectory) => points(t).map((p) => `${p.x},${p.y}`).join(' ');
  const mine = points(own);
  const change = changeOf(own);
  const net = beyond(own, comparison);
  const spoken = (name: string, t: Trajectory) =>
    `${name}: ${STAGES.map((s) => `${s.label} ${formatResult(t[s.key], measure.format)}`).join(', ')}`;

  return (
    <figure className="min-w-0 rounded-lg border border-[var(--border-hairline)] p-2">
      <figcaption className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: colourOf(shown.slot) }}>
        <Mark slot={shown.slot} />
        <span className="truncate">{shown.label}</span>
      </figcaption>
      {mine.length === 0 ? (
        <div className={`py-8 text-center text-xs ${SECONDARY}`}>{formatResult(own.m6, measure.format)}</div>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full"
          role="img"
          aria-label={`${measure.label}. ${spoken(shown.label, own)}. ${spoken('Comparison group', comparison)}.`}
        >
          <line x1={12} x2={W - 12} y1={y(0)} y2={y(0)} stroke="var(--border-visible)" />
          <polyline points={line(all)} fill="none" stroke="var(--text-primary)" strokeWidth={1} opacity={0.55} />
          <polyline
            points={line(comparison)}
            fill="none"
            stroke="var(--text-secondary)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
          <polyline
            points={line(own)}
            fill="none"
            stroke={colourOf(shown.slot)}
            strokeWidth={2.4}
            strokeLinejoin="round"
          />
          {mine.map((p) => (
            <g key={p.x}>
              <path d={shapePath(shown.slot, p.x, p.y, 3.5)} fill={colourOf(shown.slot)} />
              <text
                x={p.x}
                y={Math.max(10, p.y - 8)}
                textAnchor="middle"
                fontSize={12.5}
                fill="var(--text-primary)"
                stroke="var(--surface-card)"
                strokeWidth={3}
                paintOrder="stroke"
              >
                {compact(p.v, measure.format)}
              </text>
            </g>
          ))}
          {STAGES.map((s, i) => (
            <text key={s.key} x={X[i]} y={H - 6} textAnchor="middle" fontSize={11.5} fill="var(--text-secondary)">
              {s.label}
            </text>
          ))}
        </svg>
      )}
      <div className="text-xs tabular-nums">
        {change !== null && <span className="font-semibold">{signed(change, measure.format)}</span>}
        {net !== null && <span className={`block ${SECONDARY}`}>{signed(net, measure.format)} beyond comparison</span>}
      </div>
    </figure>
  );
};

export const VerticalSection: React.FC<{
  vertical: Vertical;
  shown: Shown[];
  all: Figures;
  comparison: Figures;
  startsOpen?: boolean;
}> = ({ vertical, shown, all, comparison, startsOpen }) => {
  const { primary, others } = vertical;
  const everyPath = [all, comparison, ...shown.flatMap((s) => [s.figures, s.comparison])].map(
    (f) => f.paths[primary.id]
  );
  const max =
    primary.format === 'pct'
      ? 1
      : Math.max(1, ...everyPath.flatMap((t) => STAGES.map((s) => numberOf(t[s.key]) ?? 0))) * 1.08;

  const columns = [
    ...shown.map((s) => ({ key: s.key, label: s.label, slot: s.slot as number | null, figures: s.figures })),
    { key: 'all', label: 'All NGOs', slot: null, figures: all },
    { key: 'comparison', label: 'Comparison group', slot: null, figures: comparison },
  ];

  const cell = (m: Measure, f: Figures, key: string) => {
    // The comparison group is not in training, so there is no gap to report.
    if (m.id === 'completionGap' && key === 'comparison') return <span className={SECONDARY}>No training</span>;
    if (m.kind === 'single') return formatResult(f.singles[m.id], m.format);
    const t = f.paths[m.id];
    const [from, mid, to] = STAGES.map((s) => numberOf(t[s.key]));
    if (from === null || to === null) return formatResult(t.m6, m.format);
    return (
      <span className="block">
        <span className="font-medium">{formatNumber(to, m.format)}</span>
        <span className={`block text-xs ${SECONDARY}`}>
          from {compact(from, m.format)}
          {mid !== null && `, ${compact(mid, m.format)} at 3m`}
        </span>
      </span>
    );
  };

  return (
    <Section
      id={vertical.id}
      startsOpen={startsOpen}
      title={vertical.title}
      legend={
        <>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
            {primary.label}
            {primary.info && <InfoButton label={primary.label} lines={[primary.info]} />}
          </span>
          <Key mark={<span className="block h-0.5 w-5 bg-[var(--text-primary)] opacity-60" />} label="All NGOs" />
          <Key
            mark={<span className="block w-5 border-t-2 border-dashed border-[var(--text-secondary)]" />}
            label="Comparison group (mock)"
          />
        </>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((s) => (
          <Panel key={s.key} shown={s} measure={primary} all={all.paths[primary.id]} max={max} />
        ))}
      </div>

      {/* One row per measure; the columns are who. Wraps to a list on a narrow screen. */}
      <div
        role="table"
        aria-label={`${vertical.title}: supporting measures`}
        className="mt-3 text-[13px] tabular-nums"
        style={{ '--cols': `minmax(0,2fr) repeat(${columns.length}, minmax(0,1fr))` } as React.CSSProperties}
      >
        <div
          role="row"
          className={`hidden gap-x-2 pb-1 text-xs font-medium lg:grid lg:[grid-template-columns:var(--cols)] ${SECONDARY}`}
        >
          <span role="columnheader">Supporting measure</span>
          {columns.map((c) => (
            <span
              key={c.key}
              role="columnheader"
              className="self-end text-right"
              style={c.slot === null ? undefined : { color: colourOf(c.slot) }}
            >
              {c.label}
            </span>
          ))}
        </div>
        {others.map((m) => (
          <div
            key={m.id}
            role="row"
            className="grid grid-cols-2 gap-x-2 gap-y-1 border-t border-[var(--border-hairline)] py-1.5 sm:grid-cols-3 lg:[grid-template-columns:var(--cols)]"
          >
            <div role="rowheader" className="col-span-full flex items-start gap-1.5 font-medium lg:col-span-1 lg:font-normal">
              {m.label}
              {m.info && <InfoButton label={m.label} lines={[m.info]} />}
            </div>
            {columns.map((c) => (
              <div key={c.key} role="cell" className="lg:text-right">
                <span
                  className={`block text-xs lg:sr-only ${SECONDARY}`}
                  style={c.slot === null ? undefined : { color: colourOf(c.slot) }}
                >
                  {c.label}
                </span>
                {cell(m, c.figures, c.key)}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Section>
  );
};
