// Building blocks for the Programmes screens: plain titles, figure rows, panels and charts.

import React, { useEffect, useRef, useState } from 'react';
import { Info } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { BeforeAfter, MetricResult, RoundKey } from '../../data/metrics';
import { STATE_LABELS, formatCount, formatInrExact, formatPct } from '../../pages/pulse/format';
import { type ValueKind, formatChange, formatValue } from './values';
import type { ProgrammeData } from './useProgrammeData';

const ROUNDS: { key: RoundKey; label: string }[] = [
  { key: 'm0', label: 'Intake' },
  { key: 'm3', label: '3 months' },
  { key: 'm6', label: '6 months' },
];

export const DEFINITIONS = {
  compared:
    'Before and after figures compare the same women: those whose 6-month survey is due and was collected. Follow-up coverage shows how many of the women due that is.',
  successMicro:
    'Business active at 6 months and own monthly income at least 10% above intake after price rises, divided by all women due, surveyed or not.',
  successLiteracy:
    'Passes the reading and numbers test and does a money task unaided (UPI payment or reading her passbook), divided by all women due. Women who already met both at intake are left out.',
  coverage: '6-month surveys collected divided by women due, including those who dropped out.',
  business: 'Own business with sales in the last 30 days.',
  survival: 'Of women with an active business at 3 months, the share still active at 6 months.',
  netNew: 'Women who started a business since intake, minus women whose business closed.',
  incomeBands:
    "Change in each woman's own monthly income from intake to 6 months, not adjusted for price rises.",
} as const;

export const InfoButton: React.FC<{ label: string; lines: readonly string[] }> = ({ label, lines }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span ref={ref} className="relative inline-flex flex-shrink-0">
      <button
        type="button"
        aria-label={`${label}: definition`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="relative before:absolute before:-inset-1 pointer-coarse:before:-inset-3.5 w-4 h-4 rounded-full border border-[#D5CEC0] text-[#646058] hover:text-[#0B4A7D] hover:border-[#0B4A7D] flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
      >
        <Info size={10} aria-hidden="true" />
      </button>
      {open && (
        <span
          role="dialog"
          aria-label={label}
          className="absolute right-0 top-full mt-1 w-64 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-3 z-40 text-[11px] normal-case tracking-normal font-normal text-left text-[#48443D] space-y-1.5"
        >
          {lines.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </span>
      )}
    </span>
  );
};

export interface Figure {
  label: string;
  value: React.ReactNode;
  note?: React.ReactNode;
  info?: readonly string[];
}

export const FigureRow: React.FC<{ figures: Figure[] }> = ({ figures }) => (
  <section
    aria-label="Figures"
    data-testid="figure-row"
    className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-none lg:grid-flow-col lg:auto-cols-fr border-y border-[#E5DFD3]"
  >
    {figures.map((figure) => (
      <div
        key={figure.label}
        data-figure={figure.label}
        className="min-w-0 px-3 py-3 lg:border-l lg:border-[#E5DFD3] lg:first:border-l-0 lg:first:pl-0 space-y-1"
      >
        <div className="flex items-start justify-between gap-1">
          <span className="text-[11px] font-medium text-[#646058]">{figure.label}</span>
          {figure.info && <InfoButton label={figure.label} lines={figure.info} />}
        </div>
        <div className="text-lg font-semibold tabular-nums text-[#181D24] leading-tight">
          {figure.value}
        </div>
        {figure.note && <div className="text-[11px] tabular-nums text-[#646058]">{figure.note}</div>}
      </div>
    ))}
  </section>
);

/** A before/after figure: the 6-month value, with the intake value and change beneath. */
export function beforeAfterFigure(
  label: string,
  value: BeforeAfter,
  kind: ValueKind,
  info?: readonly string[]
): Figure {
  const ok = value.m6.status === 'ok';
  return {
    label: `${label} · 6 months`,
    value: ok ? (
      formatValue(value.m6, kind)
    ) : (
      <span className="text-sm text-[#646058]">{formatValue(value.m6, kind)}</span>
    ),
    note: ok
      ? `Intake ${formatValue(value.m0, kind)} · ${formatChange(value.change, kind)}`
      : undefined,
    info,
  };
}

export const Panel: React.FC<{
  title: string;
  note?: React.ReactNode;
  info?: readonly string[];
  className?: string;
  children: React.ReactNode;
}> = ({ title, note, info, className = '', children }) => (
  <div className={`rounded-2xl bg-[#FCFBF8] border border-[#E5DFD3] p-4 sm:p-5 space-y-3 shadow-2xs min-w-0 ${className}`}>
    <div className="flex items-baseline justify-between gap-2 border-b border-[#E5DFD3] pb-2">
      <h2 className="font-narrative text-lg font-normal text-[#1C1917]">{title}</h2>
      <span className="flex flex-shrink-0 items-center gap-2 whitespace-nowrap text-[11px] text-[#646058] tabular-nums">
        {note}
        {info && <InfoButton label={title} lines={info} />}
      </span>
    </div>
    {children}
  </div>
);

/** Title, loading and empty states shared by the four screens. */
export const OutcomeScreen: React.FC<{
  title: string;
  data: ProgrammeData;
  children: React.ReactNode;
}> = ({ title, data, children }) => {
  if (data.isLoading) {
    return (
      <div aria-busy="true" aria-label="Loading" className="space-y-3">
        <div className="h-7 w-48 rounded bg-[#EFECE3] animate-pulse" />
        <div className="h-20 rounded bg-[#EFECE3] animate-pulse" />
        <div className="h-64 rounded-2xl bg-[#EFECE3] animate-pulse" />
      </div>
    );
  }

  const programmeLabel = data.isMicro ? 'Micro-skilling' : 'Literacy';

  return (
    <div className="space-y-5 pb-12 text-[#1C1917]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-narrative text-2xl font-normal tracking-tight">{title}</h1>
        <span className="text-xs text-[#646058] tabular-nums" data-testid="programme-scope">
          {programmeLabel} · {formatCount(data.scoped.length)} women
        </span>
      </div>
      {data.scoped.length === 0 ? (
        <div className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] py-12 px-6 text-center space-y-3">
          <div className="text-base font-medium">{STATE_LABELS.noWomenMatch}</div>
          <button
            type="button"
            onClick={data.resetFilters}
            className="px-4 py-1.5 rounded-lg bg-[#0B4A7D] text-white text-xs font-semibold hover:bg-[#083A63] cursor-pointer"
          >
            Reset
          </button>
        </div>
      ) : (
        children
      )}
    </div>
  );
};

export interface TrendSeries {
  name: string;
  value: BeforeAfter;
}

const SERIES_STYLE = [
  { stroke: '#0B4A7D', dash: undefined },
  { stroke: '#78716C', dash: '5 4' },
];

/** Intake, 3 months and 6 months for the same women. At most two series. */
export const TrendChart: React.FC<{ series: TrendSeries[]; kind: ValueKind }> = ({ series, kind }) => {
  const reportable = series.some((s) => ROUNDS.some((r) => s.value[r.key].status === 'ok'));
  if (!reportable) {
    return <div className="py-10 text-center text-xs text-[#646058]">{formatValue(series[0].value.m6, kind)}</div>;
  }
  const rows = ROUNDS.map(({ key, label }) => ({
    label,
    ...Object.fromEntries(series.map((s) => [s.name, s.value[key].value])),
  }));
  const tick = (v: number) => (kind === 'pct' ? `${Math.round(v * 100)}%` : formatInrExact(v));

  return (
    <div className="space-y-2">
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 22, right: 28, left: 12, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5DFD3" vertical={false} />
            <XAxis dataKey="label" padding={{ left: 36, right: 24 }} tick={{ fontSize: 11, fill: '#646058' }} axisLine={{ stroke: '#E5DFD3' }} tickLine={false} />
            <YAxis
              domain={kind === 'pct' ? [0, 1] : [0, 'auto']}
              tick={{ fontSize: 11, fill: '#646058' }}
              axisLine={{ stroke: '#E5DFD3' }}
              tickLine={false}
              tickFormatter={tick}
              width={56}
            />
            <Tooltip
              formatter={(v) => (typeof v === 'number' ? (kind === 'pct' ? formatPct(v) : formatInrExact(v)) : '—')}
              contentStyle={{ background: '#FCFBF8', border: '1px solid #D5CEC0', borderRadius: 10, fontSize: 12 }}
            />
            {series.map((s, i) => (
              <Line
                key={s.name}
                type="linear"
                dataKey={s.name}
                stroke={SERIES_STYLE[i].stroke}
                strokeDasharray={SERIES_STYLE[i].dash}
                strokeWidth={2}
                isAnimationActive={false}
                dot={{ r: 4, fill: SERIES_STYLE[i].stroke, stroke: '#FCFBF8', strokeWidth: 2, strokeDasharray: '0' }}
                label={
                  series.length === 1
                    ? {
                        position: 'top',
                        fontSize: 11,
                        fill: '#181D24',
                        formatter: (v: unknown) => (typeof v === 'number' ? (kind === 'pct' ? formatPct(v) : formatInrExact(v)) : ''),
                      }
                    : false
                }
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#48443D]">
          {series.map((s, i) => (
            <span key={s.name} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block w-5 border-t-2"
                style={{ borderColor: SERIES_STYLE[i].stroke, borderStyle: SERIES_STYLE[i].dash ? 'dashed' : 'solid' }}
              />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

/** Intake (hollow) to 6 months (solid) on a shared scale from zero to `max`. */
export const Dumbbell: React.FC<{ before: MetricResult; after: MetricResult; max: number }> = ({
  before,
  after,
  max,
}) => {
  if (before.value === null || after.value === null || max <= 0) return null;
  const at = (v: number) => Math.max(0, Math.min(100, (v / max) * 100));
  const from = at(before.value);
  const to = at(after.value);
  return (
    <div aria-hidden="true" className="relative h-4 w-full min-w-[80px]">
      <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#E5DFD3]" />
      <span
        className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-[#0B4A7D]/45"
        style={{ left: `${Math.min(from, to)}%`, width: `${Math.abs(to - from)}%` }}
      />
      <span
        className="absolute top-1/2 w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#78716C] bg-[#FCFBF8]"
        style={{ left: `${from}%` }}
      />
      <span
        className="absolute top-1/2 w-3 h-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FCFBF8] bg-[#0B4A7D]"
        style={{ left: `${to}%` }}
      />
    </div>
  );
};

/** Labelled counts with a bar for the share. One neutral colour: no verdict. */
export const ShareBars: React.FC<{
  items: { key: string; label: string; count: number; share: number | null }[];
  testId?: string;
}> = ({ items, testId }) => (
  <ul data-testid={testId} className="space-y-2.5">
    {items.map((item) => (
      <li key={item.key} className="space-y-1">
        <div className="flex justify-between gap-2 text-xs">
          <span className="font-medium">{item.label}</span>
          <span className="tabular-nums">
            <span className="font-semibold">{item.share === null ? '—' : formatPct(item.share)}</span>
            <span className="ml-1.5 text-[11px] text-[#646058]">{formatCount(item.count)} women</span>
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-[#EFECE3] overflow-hidden">
          <div className="h-full rounded-full bg-[#0B4A7D]" style={{ width: `${(item.share ?? 0) * 100}%` }} />
        </div>
      </li>
    ))}
  </ul>
);
