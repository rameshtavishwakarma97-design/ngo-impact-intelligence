// Compare Across NGOs: the three-vertical matrix (each column one shared scale with
// the control group's hairline) and the cost against result scatter.

import React, { useId, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight } from 'lucide-react';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import {
  type Comparison,
  type Programme,
  type Series,
  type Unit,
  type Vertical,
  VERTICALS,
  formatDelta,
  formatValue,
  gain,
  latestOf,
  netLift,
} from '../data/ngoComparisonData';
import { PRESS } from './ngoStyles';

export type Lens = 'range' | 'net' | 'checkpoints';

const STONE = '#5D6B72';
const BEATS = '#0B4A7D';
const LOW = '#A86414';
const TRAILS = '#B42318';
const MUTE = 'text-[#46565E]';

const lowFollowUp = (unit: Unit) => unit.followUp !== null && unit.followUp < 80;

/**
 * Ochre where the gain trails the control group's, follow-up is below 80%, or an audit
 * holds a payment; blue otherwise. The reason is written beside the name or the figure.
 */
function toneOf(unit: Unit, net: number | null) {
  return (net !== null && net <= 0) || lowFollowUp(unit) || unit.onHold ? LOW : BEATS;
}

interface Scale {
  low: number;
  high: number;
}

const percent = (scale: Scale, v: number) => `${Math.max(0, Math.min(100, ((v - scale.low) / (scale.high - scale.low)) * 100))}%`;

const DOT = 'absolute top-1/2 h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full';
const BAR = 'absolute top-1/2 h-[5px] -translate-y-1/2 rounded-full';

const Track: React.FC<{
  lens: Lens;
  scale: Scale;
  series: Series;
  control: Series;
  tone: string;
  net: number | null;
}> = ({ lens, scale, series, control, tone, net }) => {
  const at = (v: number) => percent(scale, v);
  const end = series[latestOf(series)];
  const bar = (from: number, to: number) => ({
    left: at(Math.min(from, to)),
    width: `calc(${at(Math.max(from, to))} - ${at(Math.min(from, to))})`,
  });
  const rail = <span className="absolute inset-x-0 top-1/2 h-px bg-[#DCE3E7]" />;

  if (lens === 'net') {
    return (
      <span aria-hidden="true" className="relative mx-1.5 block h-3">
        {rail}
        <span className="absolute -inset-y-0.5 w-px bg-[#1F3038]" style={{ left: at(0) }} />
        {net !== null && <span className={BAR} style={{ ...bar(0, net), background: tone }} />}
      </span>
    );
  }

  const hair = control[latestOf(series)];
  // The checkpoint lens splits the bar at 3 months: light before it, solid after
  const midway = lens === 'checkpoints' && series.m6 !== null ? series.m3 : null;
  return (
    <span aria-hidden="true" className="relative mx-1.5 block h-3">
      {rail}
      {series.m0 !== null && end !== null && midway === null && (
        <span className={BAR} style={{ ...bar(series.m0, end), background: tone, opacity: lens === 'checkpoints' ? 0.45 : 1 }} />
      )}
      {series.m0 !== null && end !== null && midway !== null && (
        <>
          <span className={BAR} style={{ ...bar(series.m0, midway), background: tone, opacity: 0.45 }} />
          <span className={BAR} style={{ ...bar(midway, end), background: tone }} />
          <span className="absolute inset-y-0 w-0.5 -translate-x-1/2" style={{ left: at(midway), background: tone }} />
        </>
      )}
      {hair !== null && <span className="absolute -inset-y-1 border-l border-dashed border-[#1F3038]/70" style={{ left: at(hair) }} />}
      {series.m0 !== null && <span className={`${DOT} border-2 bg-[#FFFFFF]`} style={{ left: at(series.m0), borderColor: STONE }} />}
      {end !== null && <span className={DOT} style={{ left: at(end), background: tone }} />}
    </span>
  );
};

const Cell: React.FC<{
  lens: Lens;
  unit: Unit;
  index: number;
  vertical: Vertical;
  control: Series;
  scale: Scale;
}> = ({ lens, unit, index, vertical, control, scale }) => {
  const tip = useId();
  const series = unit.series[index];
  const at = latestOf(series);
  const net = netLift(series, unit.control[index]);
  const tone = toneOf(unit, net);
  const value = (v: number | null) => formatValue(v, vertical.format);
  const delta = (v: number | null) => formatDelta(v, vertical.format);
  const trails = net !== null && net <= 0;
  const legs =
    series.m0 !== null && series.m3 !== null && series.m6 !== null
      ? { first: series.m3 - series.m0, second: series.m6 - series.m3, total: series.m6 - series.m0 }
      : null;
  // The second leg has faded: under 30% of the whole gain came after midway
  const faded = legs !== null && legs.total > 0 && legs.second < 0.3 * legs.total;

  return (
    <span tabIndex={0} aria-describedby={tip} className="group relative block rounded tabular-nums focus-visible:ring-2 focus-visible:ring-[#0B4A7D]">
      <span className="mb-1 flex items-baseline justify-between gap-1.5">
        {lens === 'net' ? (
          <>
            <span className="font-bold" style={{ color: tone }}>
              {trails && <span aria-hidden="true">▼ </span>}
              {delta(net)}
              <span className="sr-only"> net of control</span>
            </span>
            <span className={`text-xs ${MUTE}`}>gross {delta(gain(series))}</span>
          </>
        ) : lens === 'checkpoints' ? (
          <>
            <span className={MUTE}>
              <span className="sr-only">Intake to 3 months </span>
              {legs ? delta(legs.first) : '—'}
            </span>
            <span className="font-bold" style={{ color: faded ? TRAILS : undefined }}>
              <span className="sr-only">, 3 to 6 months </span>
              {legs ? delta(legs.second) : value(series[at])}
              {faded && <span className="sr-only"> (most of the gain came before midway)</span>}
            </span>
          </>
        ) : (
          <>
            <span className="font-semibold">
              {value(series[at])}
              {at === 'm3' && series[at] !== null && <span className={`ml-1 text-xs font-normal ${MUTE}`}>at M3</span>}
            </span>
            <span className="font-bold" style={{ color: tone }}>
              {trails && <span aria-hidden="true">▼ </span>}
              {delta(gain(series))}
            </span>
          </>
        )}
      </span>
      <Track lens={lens} scale={scale} series={series} control={control} tone={tone} net={net} />
      <span
        id={tip}
        role="tooltip"
        className="pointer-events-none invisible absolute inset-x-0 bottom-full z-20 mb-1 rounded-lg border border-[#DCE3E7] bg-[#FFFFFF] p-2 text-xs shadow-lg group-hover:visible group-focus-visible:visible"
      >
        {(
          [
            ['M0 Start', series.m0],
            ['M3 Midline', series.m3],
            ['M6 Endline', series.m6],
            ['Matched control M0', control.m0],
            [`Matched control ${at.toUpperCase()}`, control[at]],
          ] as const
        ).map(([label, v]) => (
          <span key={label} className="flex justify-between gap-3">
            <span className={MUTE}>{label}</span>
            <span className="font-semibold">{value(v)}</span>
          </span>
        ))}
      </span>
    </span>
  );
};

type SortKey = 'name' | 'v0' | 'v1' | 'v2' | 'cost' | 'follow';
export interface Sort {
  key: SortKey;
  down: boolean;
}

export const Matrix: React.FC<{
  programme: Programme;
  data: Comparison;
  lens: Lens;
  sort: Sort | null;
  onSort: (sort: Sort) => void;
  onReview: (unitId: string) => void;
}> = ({ programme, data, lens, sort, onSort, onReview }) => {
  const [open, setOpen] = useState<string[]>([]);
  const verticals = VERTICALS[programme];
  const average = data.averageCost;
  const everyone = [...data.orgs, ...data.branches];

  const scales: Scale[] = verticals.map((vertical, i) => {
    if (lens === 'net') {
      const nets = everyone.map((u) => netLift(u.series[i], u.control[i])).filter((v): v is number => v !== null);
      const high = Math.max(1, ...nets) * 1.05;
      return { low: Math.min(-high * 0.25, ...nets), high };
    }
    const values = everyone.flatMap((u) => [...Object.values(u.series[i]), ...Object.values(u.control[i])]).filter((v): v is number => v !== null);
    return vertical.format === 'inr' ? { low: 0, high: Math.max(data.earningsScaleMax, Math.ceil(Math.max(0, ...values) / 500) * 500) } : { low: 0, high: 100 };
  });

  const sortValue = (unit: Unit, key: SortKey): number | string => {
    if (key === 'name') return unit.name;
    if (key === 'cost') return unit.costPerSuccess ?? -Infinity;
    if (key === 'follow') return unit.followUp ?? -Infinity;
    const i = Number(key[1]);
    const series = unit.series[i];
    return (lens === 'net' ? netLift(series, unit.control[i]) : series[latestOf(series)]) ?? -Infinity;
  };
  const ordered = (units: Unit[]) =>
    sort
      ? [...units].sort((a, b) => {
          const [x, y] = [sortValue(a, sort.key), sortValue(b, sort.key)];
          const order = typeof x === 'string' ? x.localeCompare(y as string) : x - (y as number);
          return sort.down ? -order : order;
        })
      : units;

  const rows = ordered(data.orgs).flatMap((org) => {
    const own = data.branches.filter((b) => b.ngoId === org.ngoId);
    return [
      { unit: org, children: own, isBranch: false },
      ...(open.includes(org.id) ? ordered(own).map((unit) => ({ unit, children: [] as Unit[], isBranch: true })) : []),
    ];
  });

  const heads: { key: SortKey; label: string; width: string }[] = [
    { key: 'name', label: 'NGO partner & area', width: '21%' },
    ...verticals.map((v, i) => ({ key: `v${i}` as SortKey, label: v.title, width: '18%' })),
    { key: 'cost', label: 'Cost / success', width: '10%' },
    { key: 'follow', label: 'Follow-up %', width: '9%' },
  ];
  const toggleSort = (key: SortKey) => onSort({ key, down: sort?.key === key ? !sort.down : key !== 'name' && key !== 'cost' });

  const name = (unit: Unit, children: Unit[], isBranch: boolean) => {
    const expanded = open.includes(unit.id);
    return (
      <span className={`flex items-start gap-1.5 ${isBranch ? 'pl-8' : ''}`}>
        {children.length > 0 ? (
          <button
            type="button"
            aria-expanded={expanded}
            aria-label={`${expanded ? 'Hide' : 'Show'} ${unit.name} districts`}
            onClick={() => setOpen((v) => (expanded ? v.filter((x) => x !== unit.id) : [...v, unit.id]))}
            className={`${PRESS} flex h-6 w-6 shrink-0 items-center justify-center rounded-md pointer-coarse:h-11 pointer-coarse:w-11`}
          >
            <ChevronRight size={15} aria-hidden="true" className={`transition-transform duration-150 motion-reduce:transition-none ${expanded ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          !isBranch && <span className="w-6 shrink-0" />
        )}
        <span className="min-w-0">
          <span className="block font-semibold">{isBranch ? unit.place : unit.name}</span>
          <span className={`flex flex-wrap items-center gap-x-1.5 text-xs ${MUTE}`}>
            <span className="rounded-full border border-[#DCE3E7] px-1.5">{unit.area}</span>
            {unit.onHold && <span className="rounded-full bg-[#FDF4E3] px-1.5 font-semibold text-[#92540B]">Audit hold</span>}
            {unit.women.toLocaleString('en-IN')} women
          </span>
        </span>
      </span>
    );
  };

  const cost = (unit: Unit) => {
    const value = unit.costPerSuccess;
    if (value === null) return <span className={MUTE}>—</span>;
    const high = average !== null && value > average * 1.15;
    return high ? (
      <span className="whitespace-nowrap rounded bg-[#FDF4E3] px-1.5 py-0.5 font-semibold text-[#92540B]">
        <span aria-hidden="true">● </span>
        <span className="sr-only">High: </span>
        {formatValue(value, 'inr')}
      </span>
    ) : (
      formatValue(value, 'inr')
    );
  };

  const follow = (unit: Unit) => (
    <span className="flex flex-col items-end gap-1">
      {unit.followUp === null ? (
        <span className={MUTE}>—</span>
      ) : lowFollowUp(unit) ? (
        <span className="rounded bg-[#FCECEB] px-1.5 py-0.5 font-semibold text-[#B42318]">
          <span aria-hidden="true">▲ </span>
          <span className="sr-only">Below 80%: </span>
          {unit.followUp.toFixed(1)}%
        </span>
      ) : (
        <span>{unit.followUp.toFixed(1)}%</span>
      )}
    </span>
  );

  const review = (unit: Unit) => (
    <button
      type="button"
      onClick={() => onReview(unit.id)}
      aria-label={`Review ${unit.name}`}
      className={`${PRESS} min-h-6 whitespace-nowrap rounded text-xs font-semibold text-[#0B4A7D] hover:underline pointer-coarse:min-h-11`}
    >
      Review →
    </button>
  );

  const cell = (unit: Unit, i: number) => (
    <Cell lens={lens} unit={unit} index={i} vertical={verticals[i]} control={unit.control[i]} scale={scales[i]} />
  );

  return (
    <div data-testid="matrix">
      <p className="mb-2 text-xs text-[#46565E]">Control = matched women outside the programme. Net gain subtracts their change over the same months; mock comparisons do not establish causation.</p>
      <p className="mb-2 text-xs tabular-nums text-[#46565E] lg:hidden">{verticals.map((v, i) => `${v.title}: ${formatValue(scales[i].low, v.format)}–${formatValue(scales[i].high, v.format)}`).join(' · ')}</p>
      <table className="hidden w-full table-fixed text-[13px] lg:table">
        <caption className="sr-only">Cross-NGO comparison across three verticals</caption>
        <thead>
          <tr className="border-b border-[#DCE3E7]">
            {heads.map((h, i) => (
              <th
                key={h.key}
                scope="col"
                aria-sort={sort?.key === h.key ? (sort.down ? 'descending' : 'ascending') : 'none'}
                style={{ width: h.width }}
                className={`px-2.5 pb-1 align-bottom ${i >= 4 ? 'text-right' : 'text-left'}`}
              >
                <button type="button" onClick={() => toggleSort(h.key)} className={`${PRESS} inline-flex min-h-7 items-center gap-1 rounded text-xs font-medium ${MUTE}`}>
                  {h.label}
                  {sort?.key === h.key && (sort.down ? <ArrowDown size={12} aria-hidden="true" /> : <ArrowUp size={12} aria-hidden="true" />)}
                </button>
                {i >= 1 && i <= 3 && (
                  <span className={`block text-xs font-normal ${MUTE}`}>
                    {lens === 'net'
                      ? 'gain less control’s gain'
                      : 'matched control per row'}
                    <span className="block tabular-nums">{formatValue(scales[i - 1].low, verticals[i - 1].format)}–{formatValue(scales[i - 1].high, verticals[i - 1].format)}</span>
                  </span>
                )}
              </th>
            ))}
            <th scope="col" style={{ width: '6%' }} className="px-1">
              <span className="sr-only">Review</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ unit, children, isBranch }) => (
            <tr key={unit.id} data-unit={unit.id} className={`border-b border-[#DCE3E7] last:border-b-0 ${isBranch ? 'bg-[#F7F9FA]' : ''}`}>
              <th scope="row" className="px-2.5 py-2 text-left align-top font-normal">
                {name(unit, children, isBranch)}
              </th>
              {[0, 1, 2].map((i) => (
                <td key={i} className="px-2.5 py-2 align-top">
                  {cell(unit, i)}
                </td>
              ))}
              <td className="px-2.5 py-2 text-right align-top tabular-nums">{cost(unit)}</td>
              <td className="px-2.5 py-2 text-right align-top tabular-nums">{follow(unit)}</td>
              <td className="px-1 py-2 text-right align-top">{review(unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="space-y-2 lg:hidden">
        {rows.map(({ unit, children, isBranch }) => (
          <li key={unit.id} className={`space-y-2 rounded-xl border border-[#DCE3E7] p-3 text-[13px] ${isBranch ? 'bg-[#F7F9FA]' : ''}`}>
            {name(unit, children, isBranch)}
            {verticals.map((v, i) => (
              <div key={v.title}>
                <div className={`mb-0.5 text-xs ${MUTE}`}>{v.title}</div>
                {cell(unit, i)}
              </div>
            ))}
            <div className="flex items-center justify-between border-t border-[#DCE3E7] pt-2 tabular-nums">
              <span>
                <span className={`mr-1 text-xs ${MUTE}`}>Cost / success</span>
                {cost(unit)}
              </span>
              {follow(unit)}
              {review(unit)}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

export const MatrixLegend: React.FC<{ lens: Lens }> = ({ lens }) => {
  const item = (mark: React.ReactNode, label: string) => (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true">{mark}</span>
      {label}
    </span>
  );
  const dot = (color: string) => <span className="block h-[9px] w-[9px] rounded-full" style={{ background: color }} />;
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${MUTE}`}>
      {lens !== 'net' && item(<span className="block h-[9px] w-[9px] rounded-full border-2" style={{ borderColor: STONE }} />, 'M0 start')}
      {item(dot(BEATS), 'Beats control')}
      {item(dot(LOW), 'Trails, <80% follow-up or audit hold')}
      {lens !== 'net' && item(<span className="block h-3 border-l border-dashed border-[#1F3038]" />, 'Control')}
      {lens === 'checkpoints' && <span>Light = M0→M3 · Bold = M3→M6</span>}
    </div>
  );
};

export const CostScatter: React.FC<{
  programme: Programme;
  data: Comparison;
  onReview: (unitId: string) => void;
}> = ({ programme, data, onReview }) => {
  const points = data.orgs.flatMap((unit) => {
    return unit.costPerSuccess === null || unit.success === null ? [] : [{ x: Math.round(unit.costPerSuccess), y: unit.success, unit }];
  });
  if (points.length === 0) return <p className={`py-16 text-center text-sm ${MUTE}`}>No cost or 6-month figures for this selection.</p>;
  const xs = points.map((p) => p.x);
  const domain: [number, number] = [Math.floor((Math.min(...xs) - 1500) / 1000) * 1000, Math.ceil((Math.max(...xs) + 1500) / 1000) * 1000];

  return (
    <div>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 16, right: 24, bottom: 18, left: 0 }}>
            <CartesianGrid stroke="#DCE3E7" strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              domain={domain}
              tickFormatter={(v: number) => formatValue(v, 'inr')}
              tick={{ fontSize: 13, fill: '#46565E' }}
              label={{ value: 'Cost per success', position: 'insideBottom', offset: -10, fontSize: 13, fill: '#46565E' }}
            />
            <YAxis type="number" dataKey="y" domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} tick={{ fontSize: 13, fill: '#46565E' }} width={44} />
            <Tooltip
              cursor={false}
              contentStyle={{ background: '#FFFFFF', border: '1px solid #DCE3E7', borderRadius: 10, fontSize: 13 }}
              formatter={(value, key) => [key === 'x' ? formatValue(Number(value), 'inr') : `${value}%`, key === 'x' ? 'Cost per success' : 'Success']}
            />
            <Scatter
              data={points}
              isAnimationActive={false}
              shape={(props: unknown) => {
                const { cx, cy, payload } = props as { cx: number; cy: number; payload: (typeof points)[number] };
                const { unit, x, y } = payload;
                return (
                  <g
                    role="button"
                    tabIndex={0}
                    aria-label={`Review ${unit.name}: cost per success ${formatValue(x, 'inr')}, success ${y}%`}
                    className="cursor-pointer [&:focus-visible>circle]:stroke-[#1F3038]"
                    onClick={() => onReview(unit.id)}
                    onKeyDown={(e) => {
                      if (e.key !== 'Enter' && e.key !== ' ') return;
                      e.preventDefault();
                      onReview(unit.id);
                    }}
                  >
                    <circle cx={cx} cy={cy} r={9} fill={unit.color} stroke="#FFFFFF" strokeWidth={2} />
                    {/* Pratham and Goonj sit close: one goes left and below, the other right and above */}
                    <text
                      {...(unit.ngoId === 'pratham'
                        ? { x: cx - 10, y: cy + 18, textAnchor: 'end' as const }
                        : unit.ngoId === 'goonj'
                          ? { x: cx + 11, y: cy - 9, textAnchor: 'start' as const }
                          : { x: cx, y: cy - 14, textAnchor: 'middle' as const })}
                      fontSize={12}
                      fontWeight={600}
                      fill={unit.color}
                    >
                      {unit.short}
                    </text>
                  </g>
                );
              }}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <p className={`text-xs ${MUTE}`}>
        Success:{' '}
        {programme === 'micro-skilling'
          ? 'running a business at 6 months with income at least 10% up after price rises'
          : 'passes the reading test and does a money task unaided'}
        , out of all women due (unreached women count as not succeeded). Click any dot to review that NGO.
      </p>
    </div>
  );
};
