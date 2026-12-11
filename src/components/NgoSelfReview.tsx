// NGO Self-Review: one NGO or district against itself, before and after, as three
// full-width bands of paired bars. Bars start at zero; every value is also written.

import React, { useId, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  type Comparison,
  type Programme,
  type Series,
  type SubMetric,
  type Source,
  type Unit,
  type Vertical,
  VERTICALS,
  centresFor,
  reviewUnit,
  formatDelta,
  formatValue,
  gain,
  latestOf,
  netLift,
} from '../data/ngoComparisonData';
import { useCompactLayout } from './useCompactLayout';
import { BUTTON, OnePicker } from './NgoFilterBar';
import { Segmented } from './NgoSegmented';
import { CARD, PRESS } from './ngoStyles';

export type TimeLens = 'pair' | 'checkpoints';
export type Reference = 'control' | 'portfolio';

const BEFORE = '#C3CDD2';
const BEATS = '#0B4A7D';
const LOW = '#A86414';
const TRAILS = '#B42318';
const AVERAGE = '#46565E';
const MUTE = 'text-[#46565E]';

const lowFollowUp = (unit: Unit) => unit.followUp !== null && unit.followUp < 80;

/**
 * Crimson where it ends below the reference; ochre where it gains no faster than the
 * reference, follow-up is under 80%, or an audit holds a payment; else blue.
 */
function toneOf(unit: Unit, net: number | null, gap: number | null) {
  if (gap !== null && gap <= 0) return TRAILS;
  return (net !== null && net <= 0) || lowFollowUp(unit) || unit.onHold ? LOW : BEATS;
}

const share = (value: number, max: number) => `${Math.max(0, Math.min(100, (value / max) * 100))}%`;

interface BarRow {
  label: string;
  value: number | null;
  color: string;
}

/**
 * The figure at the tip of a bar. Where the dashed reference line would cross it, it moves
 * just inside the bar, or past the line when the bar is too short to hold it.
 */
const BarValue: React.FC<{
  value: number | null;
  line: number | null;
  max: number;
  dark: boolean;
  thick?: boolean;
  children: React.ReactNode;
}> = ({ value, line, max, dark, thick, children }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [place, setPlace] = useState<'tip' | 'inside' | 'past'>('tip');

  useLayoutEffect(() => {
    const label = ref.current!;
    const track = label.parentElement!;
    const fit = () => {
      const tip = ((value ?? 0) / max) * track.clientWidth;
      const at = line === null ? null : (line / max) * track.clientWidth;
      const size = label.offsetWidth;
      const crosses = at !== null && at > tip - 2 && at < tip + 12 + size;
      setPlace(!crosses ? 'tip' : tip >= size + 8 ? 'inside' : 'past');
    };
    const observer = new ResizeObserver(fit);
    observer.observe(track);
    return () => observer.disconnect();
  }, [value, line, max]);

  return (
    <span
      ref={ref}
      data-testid="bar-value"
      className={`absolute top-1/2 z-10 -translate-y-1/2 whitespace-nowrap font-semibold ${thick ? 'text-sm leading-5' : 'text-xs leading-3'} ${
        place === 'inside' ? `-ml-1.5 -translate-x-full ${dark ? '' : 'text-white'}` : place === 'past' ? 'ml-1.5' : 'ml-2.5'
      }`}
      style={{ left: share(place === 'past' ? line! : (value ?? 0), max) }}
    >
      {children}
    </span>
  );
};

/** Bars on one scale from zero, each value written at the tip of its bar. */
const Bars: React.FC<{
  rows: BarRow[];
  max: number;
  text: (value: number | null) => string;
  mark?: { value: number | null; label?: string };
  thick?: boolean;
}> = ({ rows, max, text, mark, thick }) => {
  const line = mark && mark.value !== null ? mark.value : null;
  const columns = thick ? 'grid-cols-[5.5rem_minmax(0,1fr)] sm:grid-cols-[7.5rem_minmax(0,1fr)]' : 'grid-cols-[3.25rem_minmax(0,1fr)]';
  // Room on the right so a full bar still has space for its figure
  const room = thick ? 'mr-20' : 'mr-14';
  return (
    <div className="tabular-nums">
      {line !== null && mark!.label && (
        <div className={`grid gap-x-2 ${columns}`}>
          <span />
          <span className={`relative h-[18px] ${room}`}>
            <span
              className="absolute top-0 whitespace-nowrap rounded-full border border-[#DCE3E7] bg-[#FFFFFF] px-1.5 text-xs font-semibold leading-4 text-[#46565E]"
              style={{ left: share(line, max), transform: `translateX(-${Math.min(100, (line / max) * 100)}%)` }}
            >
              {mark!.label}
            </span>
          </span>
        </div>
      )}
      {rows.map((row) => (
        <div key={row.label} className={`grid items-center gap-x-2 ${columns} ${thick ? 'py-1' : 'py-0.5'}`}>
          <span className={`${thick ? 'text-xs font-medium' : 'text-xs'} ${MUTE}`}>{row.label}</span>
          <span className={`relative block ${room} ${thick ? 'h-5' : 'h-3'}`}>
            <span aria-hidden="true" className="absolute inset-0 rounded-sm bg-[#F7F9FA]" />
            {row.value !== null && (
              <span aria-hidden="true" className="absolute inset-y-0 left-0 rounded-sm" style={{ width: share(row.value, max), background: row.color }} />
            )}
            {line !== null && (
              <span
                aria-hidden="true"
                className={`absolute border-l-[1.5px] border-dashed border-[#1F3038] ${thick ? '-inset-y-1' : '-inset-y-0.5'}`}
                style={{ left: share(line, max) }}
              />
            )}
            <BarValue value={row.value} line={line} max={max} dark={row.color === BEFORE} thick={thick}>
              {text(row.value)}
            </BarValue>
          </span>
        </div>
      ))}
    </div>
  );
};

/** Pooled benchmark computed from all eligible women, never averages of percentages. */
function averageOf(benchmark: SubMetric[][], index: number, id: string): number | null {
  return benchmark[index].find((m) => m.id === id)?.m6 ?? null;
}

const Support: React.FC<{
  title: string;
  subtitle?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, subtitle, aside, children }) => (
  <div data-testid="support-card" className="flex min-h-[84px] min-w-0 flex-col justify-between gap-1">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <h3 className="text-xs font-semibold leading-4" style={{ fontFamily: 'var(--font-sans)' }}>
          {title}
        </h3>
        <p className={`min-h-4 text-xs leading-4 ${MUTE}`}>{subtitle}</p>
      </div>
      <div className="shrink-0 text-right">{aside}</div>
    </div>
    {children}
  </div>
);

const percent = (value: number | null) => formatValue(value, 'pct');

type Kind = 'pair' | 'average' | 'risk' | 'classes';

const MICRO_SUPPORT: { id: string; title: string; kind: Kind }[][] = [
  [
    { id: 'sm-emerg', title: 'Can handle a ₹3,000 emergency', kind: 'pair' },
    { id: 'sm-10pct', title: 'Women earning ≥10% more', kind: 'average' },
    { id: 'sm-declined', title: 'Women who declined below M0', kind: 'risk' },
  ],
  [
    { id: 'sm-1y', title: 'Still open from 3 to 6 months', kind: 'average' },
    { id: 'sm-gap', title: 'Finished classes vs. still open', kind: 'classes' },
    { id: 'sm-closed', title: 'Finished training, no business', kind: 'risk' },
  ],
  [
    { id: 'sm-bank', title: 'Own bank account', kind: 'pair' },
    { id: 'sm-loan', title: 'Formal credit', kind: 'pair' },
    { id: 'sm-book', title: 'Keeps sales and cost records', kind: 'pair' },
  ],
];

const SupportGrid: React.FC<{ programme: Programme; unit: Unit; index: number; benchmark: SubMetric[][]; tone: string }> = ({
  programme,
  unit,
  index,
  benchmark,
  tone,
}) => {
  const subs = unit.subs[index];
  if (subs.length === 0) {
    return <p className={`text-xs ${MUTE}`}>Supporting measures are recorded for whole NGOs only, not for districts, trades or income bands.</p>;
  }
  const items =
    programme === 'micro-skilling' ? MICRO_SUPPORT[index] : subs.map((m) => ({ id: m.id, title: m.label, kind: 'pair' as Kind }));

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {items.map(({ id, title, kind }) => {
        // The drop-off pair is drawn from the unit's own two shares
        const m = subs.find((x) => x.id === id) ?? (kind === 'classes' ? { id, label: title, unit: '%' as const, m0: null, m6: null } : null);
        if (!m) return null;
        const average = averageOf(benchmark, index, id);
        // The average is named in the subtitle; the line alone marks it on the bar
        const tick = { value: average };

        if (kind === 'pair') {
          const delta = m.m0 === null || m.m6 === null ? null : m.m6 - m.m0;
          return (
            <Support key={id} title={title} aside={<span className="text-xs font-bold" style={{ color: tone }}>{formatDelta(delta, 'pct')}</span>}>
              <Bars
                max={100}
                text={percent}
                rows={[
                  { label: 'Before', value: m.m0, color: BEFORE },
                  { label: 'After', value: m.m6, color: tone },
                ]}
              />
            </Support>
          );
        }
        if (kind === 'classes') {
          const [finished, open] = [unit.classes?.completed ?? null, unit.classes?.open ?? null];
          const drop = finished === null || open === null ? null : finished - open;
          return (
            <Support
              key={id}
              title={title}
              subtitle="Among women surveyed at 6 months"
              aside={drop !== null && <span className="rounded-full bg-[#FCECEB] px-2 text-xs font-bold text-[#B42318]">{formatDelta(-drop, 'pct')}</span>}
            >
              <Bars
                max={100}
                text={percent}
                rows={[
                  { label: 'Finished', value: finished, color: BEFORE },
                  { label: 'Open M6', value: open, color: tone },
                ]}
              />
            </Support>
          );
        }
        const worse = kind === 'risk' && m.m6 !== null && average !== null && m.m6 > average;
        return (
          <Support
            key={id}
            title={title}
            subtitle={`All-NGO avg ${percent(average)}${kind === 'risk' ? ' · lower is better' : ''}`}
            aside={worse && <span className="text-xs font-bold text-[#B42318]">▲ above avg</span>}
          >
            <Bars max={100} text={percent} mark={tick} rows={[{ label: 'Now', value: m.m6, color: kind === 'risk' ? (worse ? TRAILS : AVERAGE) : tone }]} />
          </Support>
        );
      })}
    </div>
  );
};

const Band: React.FC<{
  programme: Programme;
  unit: Unit;
  index: number;
  vertical: Vertical;
  lens: TimeLens;
  reference: Series;
  referenceName: string;
  benchmark: SubMetric[][];
  earningsScaleMax: number;
}> = ({ programme, unit, index, vertical, lens, reference, referenceName, benchmark, earningsScaleMax }) => {
  const series = unit.series[index];
  const at = latestOf(series);
  const value = (v: number | null) => formatValue(v, vertical.format);
  const net = netLift(series, reference);
  const gap = series[at] === null || reference[at] === null ? null : series[at]! - reference[at]!;
  // Without the reference's starting figure, compare levels instead
  const tone = toneOf(unit, net, gap);
  const below = gap !== null && gap <= 0;
  const everything = [series.m0, series.m3, series.m6, reference[at]].filter((v): v is number => v !== null);
  const max = vertical.format === 'inr' ? Math.max(earningsScaleMax, Math.ceil(Math.max(...everything, 1) * 1.12 / 500) * 500) : 100;
  const midline: BarRow = { label: 'Midline (M3)', value: series.m3, color: `${tone}99` };
  const rows: BarRow[] = [
    { label: 'Before (M0)', value: series.m0, color: BEFORE },
    ...(at === 'm3' || (lens === 'checkpoints' && series.m3 !== null) ? [midline] : []),
    ...(at === 'm6' ? [{ label: 'After (M6)', value: series.m6, color: tone }] : []),
  ];
  const legs =
    lens === 'checkpoints' && series.m0 !== null && series.m3 !== null && series.m6 !== null
      ? `M0 → M3 ${formatDelta(series.m3 - series.m0, vertical.format)} · M3 → M6 ${formatDelta(series.m6 - series.m3, vertical.format)}`
      : null;

  return (
    <section className={`${CARD} space-y-5 p-5`} aria-label={vertical.title}>
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h2 className="font-narrative! text-xl">{vertical.title}</h2>
          <span className="text-xl font-semibold tabular-nums">
            {value(series.m0)} → {value(series[at])}
            {at === 'm3' && <span className={`ml-1 text-xs font-normal ${MUTE}`}>at M3</span>}
          </span>
          <span className="text-sm font-bold tabular-nums">Gross {formatDelta(gain(series), vertical.format)}</span>
          {(below || net !== null) && (
            <span data-testid="band-pill" className="rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums" style={{ color: tone, borderColor: tone }}>
              {below ? (
                <>
                  <span aria-hidden="true">▼ </span>Below {referenceName} {at.toUpperCase()}
                </>
              ) : (
                <>
                  Net {formatDelta(net, vertical.format)} vs. {referenceName}
                </>
              )}
            </span>
          )}
        </div>
        <div>
          <p className={`text-xs font-semibold ${MUTE}`}>{vertical.measure}</p>
          {rows.every((r) => r.value === null) ? (
            <p className={`py-4 text-sm ${MUTE}`}>No women match these filters.</p>
          ) : (
            <Bars
              thick
              rows={rows}
              max={max}
              text={value}
              mark={{ value: reference[at], label: `${referenceName === 'control' ? 'Control' : 'All-NGO avg'}: ${value(reference[at])}` }}
            />
          )}
          <p className={`mt-2 flex justify-between text-xs tabular-nums ${MUTE}`}><span>{value(0)}</span><span>{value(max)}</span></p>
          {legs && <p className={`mt-1 text-xs tabular-nums ${MUTE}`}>{legs}</p>}
          {lens === 'checkpoints' && series.m3 === null && <p className={`mt-1 text-xs ${MUTE}`}>No 3-month figure is recorded here.</p>}
        </div>
      </div>
      <div className="border-t border-[#ECF0F2] pt-3">
        <SupportGrid programme={programme} unit={unit} index={index} benchmark={benchmark} tone={tone} />
      </div>
    </section>
  );
};

export const SelfReview: React.FC<{
  source: Source;
  programme: Programme;
  /** Every NGO of the programme, under the cohort and slice filters. */
  data: Comparison;
  unitId: string;
  onUnit: (id: string) => void;
  lens: TimeLens;
  onLens: (lens: TimeLens) => void;
  reference: Reference;
  onReference: (reference: Reference) => void;
}> = ({ source, programme, data, unitId, onUnit, lens, onLens, reference, onReference }) => {
  const compact = useCompactLayout();
  const [controlsOpen, setControlsOpen] = useState(false);
  const controlsId = useId();
  const [centresOpen, setCentresOpen] = useState(false);
  const centresId = useId();
  const branchesOf = (org: Unit) => data.branches.filter((b) => b.ngoId === org.ngoId);
  const unit = reviewUnit(data, unitId);
  if (!unit) return <p role="status">No women match these filters.</p>;
  const position = data.orgs.findIndex((o) => o.ngoId === unit.ngoId);
  const step = (by: number) => onUnit(data.orgs[(position + by + data.orgs.length) % data.orgs.length].id);
  const nameOf = (u: Unit) => (u.branchId ? u.short : branchesOf(u).length ? `${u.name} · All` : u.name);

  const options = data.orgs.flatMap((org) => [
    { id: org.id, name: nameOf(org), area: org.area, flagged: org.onHold, search: org.name },
    ...branchesOf(org).map((b) => ({
      id: b.id,
      name: `↳ ${b.place} (${b.women.toLocaleString('en-IN')})`,
      area: b.area,
      flagged: b.onHold,
      search: `${org.name} ${b.place}`,
      indent: true,
    })),
  ]);

  const referenceSeries = reference === 'control' ? unit.control : data.portfolio;
  const verticals = VERTICALS[programme];
  const centres = centresFor(source, programme, unit);
  const low = lowFollowUp(unit);
  const heads =
    programme === 'micro-skilling'
      ? ['M0 → M6 earnings', 'Running a business %', 'Active UPI %']
      : ['M0 → M6 reading', 'UPI on her own %', 'Money control %'];

  const stats: [string, React.ReactNode][] = [
    ['Area difficulty', unit.area],
    ['Women tracked', unit.women.toLocaleString('en-IN')],
    ['Cost / success', formatValue(unit.costPerSuccess, 'inr')],
    [
      'Survey follow-up',
      unit.followUp === null ? (
        '—'
      ) : low ? (
        <span key="follow-up-warning" className="rounded bg-[#FCECEB] px-1.5 py-0.5 text-[#B42318]">
          <span aria-hidden="true">▲ </span>
          {unit.followUp.toFixed(1)}%<span className="sr-only">, below 80%</span>
        </span>
      ) : (
        `${unit.followUp.toFixed(1)}%`
      ),
    ],
  ];

  return (
    <div className="space-y-3">
      <div data-testid="screening-card" className={`${CARD} space-y-2 p-3`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <OnePicker options={options} value={unit.id} label={nameOf(unit)} onChange={onUnit} />
            <button type="button" onClick={() => step(-1)} disabled={data.orgs.length < 2} className={`${BUTTON} disabled:opacity-40 disabled:cursor-default`}>
              <ChevronLeft size={14} aria-hidden="true" />
              Prev
            </button>
            <button type="button" onClick={() => step(1)} disabled={data.orgs.length < 2} className={`${BUTTON} disabled:opacity-40 disabled:cursor-default`}>
              Next
              <ChevronRight size={14} aria-hidden="true" />
            </button>
            <span role="status" className={`text-xs tabular-nums ${MUTE}`}>
              {position + 1} of {data.orgs.length}
            </span>
          </div>
          {compact && <button type="button" aria-controls={controlsId} aria-expanded={controlsOpen} onClick={() => setControlsOpen((v) => !v)} className={BUTTON}>Time & reference</button>}
          <div id={controlsId} hidden={compact && !controlsOpen} className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Segmented
              shape="two"
              label="Time lens"
              value={lens}
              onChange={onLens}
              options={[
                { id: 'pair', label: 'Before vs. After (M0 vs. M6)', short: 'M0 vs. M6' },
                { id: 'checkpoints', label: 'M0 · M3 · M6', short: 'M0·M3·M6' },
              ]}
            />
            <Segmented
              shape="two"
              label="Reference line"
              value={reference}
              onChange={onReference}
              options={[
                { id: 'control', label: 'vs. Control Group', short: 'vs. Control' },
                { id: 'portfolio', label: 'vs. All-NGO Avg', short: 'vs. All-NGO' },
              ]}
            />
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 border-t border-[#DCE3E7] pt-2 text-xs sm:flex sm:flex-wrap">
          {stats.map(([label, value]) => (
            <div key={label} className="flex items-baseline gap-1.5">
              <dt className={MUTE}>{label}</dt>
              <dd className="font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
          {unit.onHold && (
            <div className="rounded-full bg-[#FDF4E3] px-2 font-semibold text-[#92540B]">
              <dt className="sr-only">Payment</dt>
              <dd>Audit hold</dd>
            </div>
          )}
        </dl>
      </div>

      <p className={`text-xs ${MUTE}`}>Control: matched non-programme women. All-NGO reference: women in the same place, cohort and slices, across partners. UPI activity excludes missing activity records.</p>
      {verticals.map((vertical, index) => (
        <Band
          key={vertical.title}
          programme={programme}
          unit={unit}
          index={index}
          vertical={vertical}
          lens={lens}
          reference={referenceSeries[index]}
          referenceName={reference === 'control' ? 'control' : 'all-NGO avg'}
          benchmark={data.portfolioSubs}
          earningsScaleMax={data.earningsScaleMax}
        />
      ))}

      <section className={CARD} aria-label="Centres behind these numbers">
        <h2>
          <button
            type="button"
            aria-expanded={centresOpen}
            aria-controls={centresId}
            onClick={() => setCentresOpen((v) => !v)}
            className={`${PRESS} flex min-h-12 w-full items-center gap-2 rounded-2xl px-4 text-left font-narrative! text-lg active:scale-100`}
          >
            <ChevronRight size={17} aria-hidden="true" className={`transition-transform duration-150 motion-reduce:transition-none ${centresOpen ? 'rotate-90' : ''}`} />
            Centres &amp; Cohorts Behind These Numbers ({centres.length} centre{centres.length === 1 ? '' : 's'})
          </button>
        </h2>
        <div id={centresId} className={`grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none ${centresOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="min-h-0 overflow-hidden" inert={!centresOpen}>
            <div className="px-4 pb-3">
              <p className={`mb-1 text-xs ${MUTE}`}>Business and UPI figures are women followed up at 6 months; completion covers finished training.</p>
              <table className="w-full text-[13px] tabular-nums">
                <caption className="sr-only">Centres for {nameOf(unit)}</caption>
                <thead className="hidden lg:table-header-group">
                  <tr className={`text-xs ${MUTE}`}>
                    {['Centre', 'Field officer', 'Women', ...heads, 'Follow-up %', 'Completion %'].map((h, i) => (
                      <th key={h} scope="col" className={`py-1 font-medium ${i < 2 ? 'text-left' : 'text-right'}`}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {centres.map((c) => {
                    const share = (v: number | null) => formatValue(v, 'pct');
                    const cells: [string, string][] = [
                      ['Field officer', c.fieldOfficer],
                      ['Women', c.womenCount.toLocaleString('en-IN')],
                      [heads[0], `${formatValue(c.v1M0, verticals[0].format)} → ${formatValue(c.v1M6, verticals[0].format)}`],
                      [heads[1], share(c.v2M6)],
                      [heads[2], share(c.v3M6)],
                      ['Follow-up %', share(c.followUpPct)],
                      ['Completion %', share(c.completionPct)],
                    ];
                    return (
                      <tr key={c.id} className="grid grid-cols-2 gap-x-3 border-t border-[#DCE3E7] py-2 lg:table-row lg:py-0">
                        <th scope="row" className="col-span-2 py-1 text-left font-semibold">
                          {c.centreName}
                          {c.openFlags > 0 && (
                            <span className="ml-1.5 text-xs font-semibold text-[#B42318]">
                              <span aria-hidden="true">▲ </span>
                              {c.openFlags} open flag{c.openFlags === 1 ? '' : 's'}
                            </span>
                          )}
                        </th>
                        {cells.map(([label, text], i) => (
                          <td key={label} className={`py-1 ${i === 0 ? 'lg:text-left' : 'lg:text-right'}`}>
                            <span className={`block text-xs lg:hidden ${MUTE}`}>{label}</span>
                            {text}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
