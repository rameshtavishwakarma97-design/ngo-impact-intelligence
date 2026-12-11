// NGO Partners: one control bar and two modes. All figures are simulated.

import React, { useId, useMemo, useState } from 'react';
import { useFilters, type FilterState } from '../state/filters';
import { DISTRICTS, STATES } from '../data/reference';
import type { PartnerId } from '../data/config';
import { filterWomen } from '../data/metrics';
import { useLedger } from '../state/ledger';
import { motion, useReducedMotion } from 'framer-motion';
import { Download, SlidersHorizontal } from 'lucide-react';
import { useCompactLayout } from '../components/useCompactLayout';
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
  PROGRAMMES,
  type Programme,
  TRADES,
  type Wave,
  formatCrore,
  formatValue,
  geographyOptions,
  getComparison,
  type Source,
  ngoOptions,
  comparisonCsv,
  reviewUnit,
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
    <div role="group" aria-label="Mode" className="grid w-full grid-cols-2 gap-1 rounded-xl bg-[#F7F9FA] p-1 sm:inline-flex sm:w-auto">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          aria-pressed={mode === m.id}
          onClick={() => onMode(m.id)}
          className={`${PRESS} relative min-h-9 pointer-coarse:min-h-11 rounded-[10px] px-2 text-xs font-semibold leading-tight sm:px-3.5 ${mode === m.id ? 'text-[#FFFFFF]' : 'text-[#46565E]'}`}
        >
          {mode === m.id && (
            <motion.span
              layoutId="ngo-mode-pill"
              className="absolute inset-0 rounded-lg bg-[#0B4A7D]"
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
  <div className={`${CARD} px-2.5 py-2 sm:px-4 sm:py-3`}>
    <div className="text-xs font-medium text-[#46565E]">{label}</div>
    <div className="mt-1 text-xl sm:text-2xl font-semibold leading-tight tabular-nums">{value}</div>
    <div className="sr-only sm:not-sr-only text-xs tabular-nums text-[#46565E]">{note}</div>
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
    return <div aria-busy="true" aria-label="Loading" className="h-64 animate-pulse rounded-2xl bg-[#ECF0F2] motion-reduce:animate-none" />;
  }
  return <NgoPartners source={source} />;
};

const NgoPartners: React.FC<{ source: Source }> = ({ source }) => {
  const shared = useFilters();
  const compact = useCompactLayout();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreId = useId();
  const inScope = useMemo(() => filterWomen(source.women, shared.pulseFilters), [source.women, shared.pulseFilters]);
  const programme: Programme = shared.filters.programme !== 'all' ? shared.filters.programme
    : inScope.length && inScope.every((w) => w.programme === 'literacy') ? 'literacy' : 'micro-skilling';
  const state = shared.ngoState;
  const mode: Mode = state.mode ?? (shared.ngo ? 'self' : 'across');
  const view: View = state.view ?? 'matrix';
  const lens: Lens = state.lens ?? 'range';
  const unitId = state.unit ?? shared.ngo ?? '';
  const reference: Reference = state.reference ?? 'control';
  const timeLens: TimeLens = state.time ?? 'pair';
  const setMode = (mode: Mode) => shared.updateNgoState({ mode });
  const setView = (view: View) => shared.updateNgoState({ view });
  const setUnitId = (unit: string) => shared.updateNgoState({ unit });
  const setReference = (reference: Reference) => shared.updateNgoState({ reference });
  const setTimeLens = (time: TimeLens) => shared.updateNgoState({ time });
  const area = state.area && state.area !== 'all' ? state.area : shared.resolvedPlace.districtId
    ? `district:${DISTRICTS.find((d) => d.id === shared.resolvedPlace.districtId)!.name}`
    : shared.resolvedPlace.stateId ? `state:${STATES.find((s) => s.id === shared.resolvedPlace.stateId)!.name}` : 'all';
  const band = BANDS.find((_, i) => ['below_4000', '4000_6000', 'above_6000'][i] === shared.filters.incomeBand) ?? 'all';
  const filters: Filters = useMemo(() => ({
    ngos: state.none ? [] : shared.filters.partnerIds.length ? shared.filters.partnerIds : null,
    area, wave: shared.filters.cohorts.length === 1 ? `c${shared.filters.cohorts[0]}` as Wave : shared.filters.cohorts.length ? 'custom' : 'all',
    band, trade: shared.filters.trade ?? 'all', scope: shared.pulseFilters,
  }), [state.none, shared.filters, shared.pulseFilters, area, band]);
  const set = (patch: Partial<Filters>) => {
    const next: Partial<FilterState> = {};
    let place: string | null | undefined;
    if (patch.ngos !== undefined) next.partnerIds = (patch.ngos ?? []) as PartnerId[];
    if (patch.wave !== undefined) next.cohorts = patch.wave === 'all' ? [] : [Number(patch.wave.slice(1)) as 1 | 2 | 3];
    if (patch.band !== undefined) next.incomeBand = (['below_4000', '4000_6000', 'above_6000'] as const)[BANDS.indexOf(patch.band)] ?? null;
    if (patch.trade !== undefined) next.trade = patch.trade === 'all' ? null : patch.trade as FilterState['trade'];
    if (patch.area !== undefined) {
      const [kind, value] = patch.area.split(':');
      if (kind === 'area') next.partnerIds = options.filter((o) => o.area === value).map((o) => o.id);
      place = kind === 'district' ? DISTRICTS.find((d) => d.name === value)?.id ?? null
        : kind === 'state' ? STATES.find((s) => s.name === value)?.id ?? null : null;
    }
    shared.updateNgoState({
      ...(patch.ngos !== undefined ? { none: patch.ngos?.length === 0 } : {}),
      ...(patch.area !== undefined ? { area: patch.area.startsWith('area:') ? patch.area : 'all', unit: '' } : {}),
    }, { filters: next, place });
  };
  const reset = () => shared.updateNgoState({ area: 'all', none: false, unit: '' }, {
    place: null, filters: { partnerIds: [], cohorts: [], incomeBand: null, trade: null, ageBand: null, hasSmartphone: null },
  });
  const [sort, setSort] = useState<Sort | null>(null);

  const data = useMemo(() => getComparison(source, programme, filters), [source, programme, filters]);
  const totals = data.totals;

  const options = useMemo(() => ngoOptions(source, programme), [source, programme]);
  const geography = geographyOptions(source, programme);

  const active = Number(shared.hasActiveFilters || shared.place !== null || state.none || area.startsWith('area:'));
  const slices = Number(filters.band !== 'all') + Number(filters.trade !== 'all');
  const shownNgos = new Set(data.orgs.map((u) => u.ngoId)).size;
  const empty = data.orgs.every((u) => u.women === 0);

  const changeLens = (next: Lens) => {
    shared.updateNgoState({ lens: next });
    // The net lens is read as a ranking: largest first vertical gain on top
    setSort(next === 'net' ? { key: 'v0', down: true } : null);
  };
  const review = (id: string) => {
    shared.updateNgoState({ unit: id, mode: 'self' });
  };

  /** The matrix rows as filtered, districts included. */
  const exportCsv = () => {
    if (mode === 'across' && view === 'simulator') return;
    const unit = mode === 'self' ? reviewUnit(data, unitId) : undefined;
    const csv = comparisonCsv(programme, data, mode === 'self' ? (unit ? [unit] : []) : undefined, {
      mode, reference: mode === 'self' ? reference : 'control',
      scope: JSON.stringify({ ...shared.pulseFilters, programme, area: filters.area }),
    });
    const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `ngo-${mode === 'self' ? unit?.ngoId ?? 'review' : 'comparison'}-${programme}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3 font-sans text-[#1F3038]">
      <h1 className="sr-only">NGO Partners</h1>
      <div className={`${CARD} space-y-2.5 p-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ModeSwitch mode={mode} onMode={setMode} />
          {!compact && <div className="flex items-center gap-3">
            <button type="button" onClick={exportCsv} disabled={mode === 'across' && view === 'simulator'} className={`${BUTTON} disabled:opacity-40 disabled:cursor-default`}>
              <Download size={14} aria-hidden="true" />
              Export CSV
            </button>
          </div>}
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-[#DCE3E7] pt-2.5">
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#5D6B72]">Programme
          <select
            value={programme}
            onChange={(e) => {
              shared.updateNgoState({ unit: '', area: 'all', none: false }, { filters: { programme: e.target.value as Programme, partnerIds: [], trade: null } });
            }}
            className={FIELD}
          >
            {PROGRAMMES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select></label>
          {/* Self-review picks its own NGO, so the cross-NGO pickers are not shown there */}
          {mode === 'across' && (
            <>
          <NgoPicker options={options} value={filters.ngos} onChange={(ngos) => set({ ngos })} />
            </>)}
          {compact && <button type="button" aria-expanded={moreOpen} aria-controls={moreId} onClick={() => setMoreOpen((v) => !v)} className={BUTTON}>
            <SlidersHorizontal size={14} aria-hidden="true" /> Filters{active ? ' · active' : ''}
          </button>}
          <div id={moreId} hidden={compact && !moreOpen} className="flex flex-wrap items-center gap-2">
          {mode === 'across' && (<>
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#5D6B72]">Area
          <select value={filters.area} onChange={(e) => set({ area: e.target.value })} className={FIELD}>
            <option value="all">All</option>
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
          </select></label>
            </>
          )}
          <label className="flex items-center gap-1.5 text-xs font-medium text-[#5D6B72]">Cohort
          <select value={filters.wave} onChange={(e) => set({ wave: e.target.value as Wave })} className={FIELD}>
            <option value="all">All</option>
            <option value="c1">Cohort 1 (M6 Complete)</option>
            <option value="c2">Cohort 2 (At M3 Midline)</option>
            <option value="c3">Cohort 3 (In training)</option>
            {filters.wave === 'custom' && <option value="custom" disabled>Selected cohorts ({shared.filters.cohorts.join(', ')})</option>}
          </select></label>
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
              onClick={() => reset()}
              className="min-h-9 cursor-pointer rounded text-xs font-semibold text-[#0B4A7D] underline focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
            >
              Reset
            </button>
          )}
          {compact && <button type="button" onClick={exportCsv} disabled={mode === 'across' && view === 'simulator'} className={`${BUTTON} disabled:opacity-40 disabled:cursor-default`}><Download size={14} aria-hidden="true" /> Export current view</button>}
          </div>
        </div>
      </div>

      {(compact || shared.resolvedPlace.level === 'block' || shared.resolvedPlace.level === 'centre' || shared.resolvedPlace.level === 'batch' || shared.filters.ageBand || shared.filters.hasSmartphone !== null) && (
        <p className="text-xs text-[#46565E]" role="status">
          Scope: {shared.resolvedPlace.label}{compact ? ` · ${shared.filters.cohorts.length ? `Cohort ${shared.filters.cohorts.join(', ')}` : 'All cohorts'}` : ''}{compact && filters.area.startsWith('area:') ? ` · ${filters.area.slice(5)}` : ''}{compact && filters.band !== 'all' ? ` · ${filters.band}` : ''}{compact && filters.trade !== 'all' ? ` · ${filters.trade}` : ''}{shared.filters.ageBand ? ` · Age ${shared.filters.ageBand}` : ''}{shared.filters.hasSmartphone !== null ? ` · Smartphone: ${shared.filters.hasSmartphone ? 'Yes' : 'No'}` : ''}
        </p>
      )}
      {empty && !(mode === 'across' && view === 'simulator') ? (
        <div className={`${CARD} space-y-3 p-10 text-center`}>
          <p className="text-sm font-medium">{filters.ngos?.length === 0 ? 'No NGO is selected.' : 'No women match these filters.'}</p>
          <button type="button" onClick={() => reset()} className={BUTTON}>
            Reset filters
          </button>
        </div>
      ) : mode === 'across' && view === 'simulator' ? (
        <section className={`${CARD} space-y-4 p-4`} aria-label="Programme-wide budget simulation">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl">Programme-wide simulation</h2>
            <button type="button" onClick={() => setView('matrix')} className={BUTTON}>Back to filtered comparison</button>
          </div>
          <p className="text-sm text-[#46565E]">All partners and cohorts in {programme === 'micro-skilling' ? 'Micro-skilling' : 'Women’s Literacy'}. Comparison filters do not apply here.</p>
          <Simulator key={programme} source={source} programme={programme} />
        </section>
      ) : mode === 'self' ? (
        <SelfReview
          source={source}
          programme={programme}
          data={data}
          unitId={unitId}
          onUnit={setUnitId}
          lens={timeLens}
          onLens={setTimeLens}
          reference={reference}
          onReference={setReference}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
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
                {view === 'matrix' ? (compact ? 'Partner comparison' : 'Cross-NGO 3-Vertical Comparison') : view === 'cost' ? 'Cost vs. Result' : 'FY26 Simulator'}
                <span className="ml-2 font-sans text-xs text-[#46565E]">
                  {view === 'simulator' ? 'All NGOs in the programme' : `${shownNgos} of ${options.length} NGOs`}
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
                      { id: 'range', label: 'Before → After', short: 'Before → After' },
                      { id: 'net', label: 'Gain above control', short: 'Above control' },
                      { id: 'checkpoints', label: 'Three checkpoints', short: 'M0 · M3 · M6' },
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
