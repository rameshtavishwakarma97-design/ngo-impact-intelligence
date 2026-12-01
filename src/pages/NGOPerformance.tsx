// NGO Partners: one control bar and two modes. All figures are simulated.

import React, { useMemo, useState } from 'react';
import { useFilters } from '../state/filters';
import { useLedger } from '../state/ledger';
import { motion, useReducedMotion } from 'framer-motion';
import { Download } from 'lucide-react';
import { Segmented } from '../components/NgoSegmented';
import { type Reference, SelfReview, type TimeLens } from '../components/NgoSelfReview';
import { CARD, PRESS } from '../components/ngoStyles';
import { BUTTON, FIELD, NgoPicker, Popover } from '../components/NgoFilterBar';
import { CostScatter, type Lens, Matrix, MatrixLegend, type Sort } from '../components/NgoMatrix';
import { Simulator } from '../components/NgoSimulator';
import {
  AREA_TYPES,
  BANDS,
  type Filters,
  NO_FILTERS,
  PROGRAMMES,
  type Programme,
  TRADES,
  VERTICALS,
  type Wave,
  formatCrore,
  formatValue,
  gain,
  geographyOptions,
  getComparison,
  type Source,
  netLift,
  ngoOptions,
  toCsv,
} from '../data/ngoComparisonData';

type Mode = 'across' | 'self';
type View = 'matrix' | 'cost' | 'simulator';

// `rest` is dropped on a phone so neither mode wraps
const MODES: { id: Mode; label: string; rest: string }[] = [
  { id: 'across', label: 'Compare', rest: ' Across NGOs' },
  { id: 'self', label: 'NGO Self-Review', rest: ' (Before vs. After)' },
];

const ModeSwitch: React.FC<{ mode: Mode; onMode: (mode: Mode) => void }> = ({ mode, onMode }) => {
  const reduced = useReducedMotion();
  return (
    <div role="group" aria-label="Mode" className="grid w-full grid-cols-2 gap-1 rounded-xl bg-[#F6F3EC] p-1 sm:inline-flex sm:w-auto">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={mode === m.id}
          onClick={() => onMode(m.id)}
          className={`${PRESS} relative min-h-9 pointer-coarse:min-h-11 rounded-[10px] px-2 text-xs font-semibold leading-tight sm:px-3.5 ${mode === m.id ? 'text-[#FCFBF8]' : 'text-[#5C574E]'}`}
        >
          {mode === m.id && (
            <motion.span
              layoutId="ngo-mode-pill"
              className="absolute inset-0 rounded-[10px] bg-[#181D24]"
              transition={reduced ? { duration: 0 } : { type: 'spring', duration: 0.4, bounce: 0 }}
            />
          )}
          <span className="relative whitespace-nowrap">
            {m.label}
            <span className="hidden sm:inline">{m.rest}</span>
          </span>
        </button>
      ))}
    </div>
  );
};

const Kpi: React.FC<{ label: string; value: string; note: string }> = ({ label, value, note }) => (
  <div className={`${CARD} px-4 py-3`}>
    <div className="text-xs font-medium text-[#5C574E]">{label}</div>
    <div className="mt-1 text-2xl font-semibold leading-tight tabular-nums">{value}</div>
    <div className="text-xs tabular-nums text-[#5C574E]">{note}</div>
  </div>
);

/** Waits for the shared rows, then shows the page. */
export const NGOPerformance: React.FC = () => {
  const { women } = useFilters();
  const ledger = useLedger();
  const source = useMemo<Source | null>(
    () => (women ? { women, grants: ledger.grants, tranches: ledger.tranches, issues: ledger.issues } : null),
    [women, ledger]
  );
  if (!source) {
    return <div aria-busy="true" aria-label="Loading" className="h-64 animate-pulse rounded-2xl bg-[#EFECE3] motion-reduce:animate-none" />;
  }
  return <NgoPartners source={source} />;
};

const NgoPartners: React.FC<{ source: Source }> = ({ source }) => {
  const [mode, setMode] = useState<Mode>('across');
  const [programme, setProgramme] = useState<Programme>('micro-skilling');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [view, setView] = useState<View>('matrix');
  const [lens, setLens] = useState<Lens>('range');
  const [sort, setSort] = useState<Sort | null>(null);
  const [unitId, setUnitId] = useState('');
  const [reference, setReference] = useState<Reference>('control');
  const [timeLens, setTimeLens] = useState<TimeLens>('pair');

  const data = useMemo(() => getComparison(source, programme, filters), [source, programme, filters]);
  const totals = data.totals;
  // Self-review reaches every NGO and district, whatever Mode 1 is narrowed to
  const everyNgo = useMemo(
    () => getComparison(source, programme, { ...filters, ngos: null, area: 'all' }),
    [source, programme, filters]
  );
  const options = useMemo(() => ngoOptions(source, programme), [source, programme]);
  const geography = geographyOptions(source, programme);
  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));
  const active = (Object.keys(NO_FILTERS) as (keyof Filters)[]).filter((k) => filters[k] !== NO_FILTERS[k]).length;
  const slices = Number(filters.band !== 'all') + Number(filters.trade !== 'all');
  const shownNgos = new Set(data.orgs.map((u) => u.ngoId)).size;
  const empty = data.orgs.every((u) => u.women === 0);

  const changeLens = (next: Lens) => {
    setLens(next);
    // The net lens is read as a ranking: largest first vertical gain on top
    setSort(next === 'net' ? { key: 'v0', down: true } : null);
  };
  const review = (id: string) => {
    setUnitId(id);
    setMode('self');
  };

  /** The matrix rows as filtered, districts included. */
  const exportCsv = () => {
    const verticals = VERTICALS[programme];
    const units = data.orgs.flatMap((org) => [org, ...data.branches.filter((b) => b.ngoId === org.ngoId)]);
    const rows = [
      ['Simulated data', programme],
      [
        'Partner',
        'Area',
        'Women',
        ...verticals.flatMap((v) => ['M0', 'M3', 'M6', 'Gross gain', 'Net of control'].map((h) => `${v.title} ${h}`)),
        'Success % of due',
        'Cost per successful woman',
        'Follow-up %',
      ],
      ...units.map((u) => [
        u.name,
        u.area,
        u.women,
        ...u.series.flatMap((s, i) => [s.m0, s.m3, s.m6, gain(s), netLift(s, u.control[i])]),
        u.success,
        u.costPerSuccess && Math.round(u.costPerSuccess),
        u.followUp,
      ]),
    ];
    const url = URL.createObjectURL(new Blob([`﻿${toCsv(rows)}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `ngo-comparison-${programme}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 font-sans text-[#181D24]">
      <h1 className="sr-only">NGO Partners</h1>
      <div className={`${CARD} space-y-2.5 p-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ModeSwitch mode={mode} onMode={setMode} />
          <div className="flex items-center gap-3">
            <button type="button" onClick={exportCsv} className={BUTTON}>
              <Download size={14} aria-hidden="true" />
              Export CSV
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[#E3DDD0] pt-2.5">
          <select
            aria-label="Programme"
            value={programme}
            onChange={(e) => {
              setProgramme(e.target.value as Programme);
              setFilters(NO_FILTERS);
              setUnitId('');
            }}
            className={FIELD}
          >
            {PROGRAMMES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          {/* Self-review picks its own NGO, so the cross-NGO pickers are not shown there */}
          {mode === 'across' && (
            <>
          <NgoPicker options={options} value={filters.ngos} onChange={(ngos) => set({ ngos })} />
          <select aria-label="Area or geography" value={filters.area} onChange={(e) => set({ area: e.target.value })} className={FIELD}>
            <option value="all">All Areas</option>
            <optgroup label="Area difficulty">
              {AREA_TYPES.map((a) => (
                <option key={a} value={`area:${a}`}>
                  {a}
                </option>
              ))}
            </optgroup>
            <optgroup label="State">
              {geography.states.map((v) => (
                <option key={v} value={`state:${v}`}>
                  {v}
                </option>
              ))}
            </optgroup>
            <optgroup label="District">
              {geography.districts.map((v) => (
                <option key={v} value={`district:${v}`}>
                  {v}
                </option>
              ))}
            </optgroup>
          </select>
            </>
          )}
          <select aria-label="Cohort" value={filters.wave} onChange={(e) => set({ wave: e.target.value as Wave })} className={FIELD}>
            <option value="all">All Cohorts</option>
            <option value="c1">Cohort 1 (M6 Complete)</option>
            <option value="c2">Cohort 2 (At M3 Midline)</option>
          </select>
          <Popover alignRight name="Screening slices" label={<span>+ Slice{slices ? ` (${slices})` : ''}</span>}>
            {() => (
              <>
                <label className="block space-y-1 text-xs font-semibold">
                  <span>Starting income (M0)</span>
                  <select className={`${FIELD} w-full`} value={filters.band} onChange={(e) => set({ band: e.target.value as Filters['band'] })}>
                    <option value="all">All</option>
                    {BANDS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
                {programme === 'micro-skilling' && (
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Trade</span>
                    <select className={`${FIELD} w-full`} value={filters.trade} onChange={(e) => set({ trade: e.target.value as Filters['trade'] })}>
                      <option value="all">All</option>
                      {TRADES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
          </Popover>
          {active > 0 && (
            <button
              type="button"
              onClick={() => setFilters(NO_FILTERS)}
              className="min-h-9 cursor-pointer rounded text-xs font-semibold text-[#0B4A7D] underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {empty && mode === 'across' ? (
        <div className={`${CARD} space-y-3 p-10 text-center`}>
          <p className="text-sm font-medium">{filters.ngos?.length === 0 ? 'No NGO is selected.' : 'No women match these filters.'}</p>
          <button type="button" onClick={() => setFilters(NO_FILTERS)} className={BUTTON}>
            Reset filters
          </button>
        </div>
      ) : mode === 'self' ? (
        <SelfReview
          source={source}
          programme={programme}
          data={everyNgo}
          unitId={unitId}
          onUnit={setUnitId}
          lens={timeLens}
          onLens={setTimeLens}
          reference={reference}
          onReference={setReference}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi
              label="Money released"
              value={totals.released === null ? '—' : formatCrore(totals.released)}
              note={totals.grant === null ? 'Money is not recorded by slice' : `of ${formatCrore(totals.grant)} committed`}
            />
            <Kpi label="Women reached" value={totals.women.toLocaleString('en-IN')} note={`${shownNgos} NGO${shownNgos === 1 ? '' : 's'}`} />
            <Kpi
              label="Cost per successful woman"
              value={totals.costPerSuccess === null ? '—' : formatValue(totals.costPerSuccess, 'inr')}
              note={totals.costPerSuccess === null ? 'Not available for this selection' : 'Cohort 1'}
            />
            <Kpi
              label="Follow-up coverage"
              value={totals.followUp === null ? '—' : `${totals.followUp.toFixed(1)}%`}
              note="6-month surveys of women due"
            />
          </div>

          <section className={`${CARD} space-y-2 p-3.5`} aria-labelledby="ngo-card-title">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="ngo-card-title" className="font-narrative! text-lg">
                {view === 'matrix' ? 'Cross-NGO 3-Vertical Comparison' : view === 'cost' ? 'Cost vs. Result' : 'FY26 Simulator'}
                <span className="ml-2 font-sans text-xs text-[#5C574E]">
                  {view === 'simulator' ? 'All NGOs in the programme' : `Showing ${shownNgos} of ${options.length} NGOs`}
                </span>
              </h2>
              <Segmented
                shape="three"
                label="View"
                value={view}
                onChange={setView}
                options={[
                  { id: 'matrix', label: '3-Vertical Matrix', short: 'Matrix' },
                  { id: 'cost', label: 'Cost vs. Result' },
                  { id: 'simulator', label: 'FY26 Simulator', short: 'Simulator' },
                ]}
              />
            </div>
            {view === 'matrix' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Segmented
                    shape="three"
                    label="Math lens"
                    value={lens}
                    onChange={changeLens}
                    options={[
                      { id: 'range', label: 'M0 → M6 Range', short: 'M0→M6' },
                      { id: 'net', label: 'Net Gain vs. Control (Δ)', short: 'Net (Δ)' },
                      { id: 'checkpoints', label: 'M0 · M3 · M6 Checkpoints', short: 'M0·M3·M6' },
                    ]}
                  />
                  <MatrixLegend lens={lens} />
                </div>
                <Matrix programme={programme} data={data} lens={lens} sort={sort} onSort={setSort} onReview={review} />
              </>
            ) : view === 'cost' ? (
              <CostScatter programme={programme} data={data} onReview={review} />
            ) : (
              <Simulator key={programme} source={source} programme={programme} />
            )}
          </section>
        </>
      )}
    </div>
  );
};
