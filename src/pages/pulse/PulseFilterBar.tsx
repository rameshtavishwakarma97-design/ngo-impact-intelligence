import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Filter, RotateCcw, Search, X } from 'lucide-react';
import {
  COHORT_LIST,
  PARTNERS_LIST,
} from './filterHelpers';
import { TRADES, type PartnerId, type ProgrammeId, type Trade } from '../../data/config';
import type { AgeBand } from '../../data/generate';
import type { IncomeBandFilter } from '../../data/metrics';
import { BLOCKS, CENTRES, DISTRICTS } from '../../data/reference';
import { useFilters } from '../../state/filters';

interface SearchEntry {
  key: string;
  targetPlace: string;
  label: string;
  meta: string;
  searchBlob: string;
}

const SEARCH_ENTRIES: SearchEntry[] = [
  ...DISTRICTS.map((d) => ({
    key: `d-${d.id}`,
    targetPlace: d.id,
    label: d.name,
    meta: `District · ${d.stateName}`,
    searchBlob: `${d.name} ${d.stateName}`.toLowerCase(),
  })),
  ...BLOCKS.map((b) => ({
    key: `b-${b.id}`,
    targetPlace: b.isUnreached ? b.districtId : b.id,
    label: b.name,
    meta: b.isUnreached
      ? `Unreached · ${b.districtName}`
      : `${b.isCityZone ? 'City zone' : 'Block'} · ${b.districtName}`,
    searchBlob: `${b.name} ${b.districtName}`.toLowerCase(),
  })),
  ...CENTRES.map((c) => ({
    key: `c-${c.id}`,
    targetPlace: c.id,
    label: c.name,
    meta: `Centre · ${c.blockName}, ${c.districtName}`,
    searchBlob: `${c.name} ${c.blockName} ${c.districtName}`.toLowerCase(),
  })),
];

interface PulseFilterBarProps {
  /** Set on tabs that show one programme at a time: replaces the "All" choice. */
  shownProgramme?: ProgrammeId;
}

export const PulseFilterBar: React.FC<PulseFilterBarProps> = ({ shownProgramme }) => {
  const {
    filters,
    hasActiveFilters,
    updateFilters,
    togglePartner,
    toggleCohort,
    resetFilters,
    drillToPlace,
  } = useFilters();

  const [partnerOpen, setPartnerOpen] = useState(false);
  const [cohortOpen, setCohortOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [placeQuery, setPlaceQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setPartnerOpen(false);
        setCohortOpen(false);
        setMoreOpen(false);
        setSearchFocused(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPartnerOpen(false);
        setCohortOpen(false);
        setMoreOpen(false);
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const moreActiveCount =
    (filters.trade ? 1 : 0) +
    (filters.incomeBand ? 1 : 0) +
    (filters.ageBand ? 1 : 0) +
    (filters.hasSmartphone !== null ? 1 : 0);

  const partnerButtonLabel = useMemo(() => {
    if (filters.partnerIds.length === 0) return 'Partner: All';
    if (filters.partnerIds.length === 1) {
      const p = PARTNERS_LIST.find((item) => item.id === filters.partnerIds[0]);
      return `Partner: ${p?.shortName ?? filters.partnerIds[0]}`;
    }
    return `Partner: ${filters.partnerIds.length}`;
  }, [filters.partnerIds]);

  const cohortButtonLabel = useMemo(() => {
    if (filters.cohorts.length === 0) return 'Cohort: All';
    return `Cohort: ${filters.cohorts.map((c) => `C${c}`).join(', ')}`;
  }, [filters.cohorts]);

  const searchMatches = useMemo(() => {
    const q = placeQuery.trim().toLowerCase();
    if (!q) return [];
    return SEARCH_ENTRIES.filter((item) => item.searchBlob.includes(q)).slice(0, 8);
  }, [placeQuery]);

  const handleSelectSearch = (entry: SearchEntry) => {
    drillToPlace(entry.targetPlace);
    setPlaceQuery('');
    setSearchFocused(false);
  };

  return (
    <div ref={barRef} className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* Left: Primary Filters + More filters popover */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Programme */}
          <div className="relative">
            <label htmlFor="pulse-programme-select" className="sr-only">
              Programme
            </label>
            <select
              id="pulse-programme-select"
              aria-label="Programme"
              value={shownProgramme ?? filters.programme}
              onChange={(e) =>
                updateFilters({ programme: e.target.value as 'all' | ProgrammeId })
              }
              className={`appearance-none min-h-[32px] pl-2.5 pr-7 py-1 rounded-lg border text-xs font-medium cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] ${
                filters.programme !== 'all'
                  ? 'bg-[#E7F0F7] border-[#0B4A7D]/40 text-[#0B4A7D]'
                  : 'bg-[#FCFBF8] border-[#E5DFD3] text-[#1C1917] hover:border-[#D5CEC0]'
              }`}
            >
              {!shownProgramme && <option value="all">Programme: All</option>}
              <option value="micro-skilling">Micro-skilling</option>
              <option value="literacy">Literacy</option>
            </select>
            <ChevronDown
              size={13}
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#646058]"
            />
          </div>

          {/* Partner (Multi-select) */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={partnerOpen}
              aria-haspopup="true"
              onClick={() => {
                setPartnerOpen((prev) => !prev);
                setCohortOpen(false);
                setMoreOpen(false);
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                filters.partnerIds.length > 0
                  ? 'bg-[#E7F0F7] border-[#0B4A7D]/40 text-[#0B4A7D]'
                  : 'bg-[#FCFBF8] border-[#E5DFD3] text-[#1C1917] hover:border-[#D5CEC0]'
              }`}
            >
              <span>{partnerButtonLabel}</span>
              <ChevronDown size={13} aria-hidden="true" className="text-[#646058]" />
            </button>

            {partnerOpen && (
              <div
                role="dialog"
                aria-label="Partner filter"
                className="absolute left-0 top-full mt-1.5 w-60 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-2 z-30 space-y-1"
              >
                <div className="flex items-center justify-between px-2 py-1 border-b border-[#E5DFD3] text-[11px] font-semibold text-[#646058]">
                  <span>Partners</span>
                  {filters.partnerIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateFilters({ partnerIds: [] })}
                      className="text-[#0B4A7D] hover:underline cursor-pointer"
                    >
                      All
                    </button>
                  )}
                </div>
                {PARTNERS_LIST.map((p) => {
                  const checked = filters.partnerIds.includes(p.id as PartnerId);
                  return (
                    <label
                      key={p.id}
                      className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[#F7F4ED] text-xs text-[#1C1917] cursor-pointer select-none"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePartner(p.id as PartnerId)}
                          className="rounded border-[#D5CEC0] text-[#0B4A7D] focus:ring-[#0B4A7D] cursor-pointer"
                        />
                        <span>{p.displayName}</span>
                      </span>
                      <span className="text-[10px] text-[#646058]">
                        {p.programme === 'micro-skilling' ? 'Micro' : 'Literacy'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cohort (Multi-select) */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={cohortOpen}
              aria-haspopup="true"
              onClick={() => {
                setCohortOpen((prev) => !prev);
                setPartnerOpen(false);
                setMoreOpen(false);
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                filters.cohorts.length > 0
                  ? 'bg-[#E7F0F7] border-[#0B4A7D]/40 text-[#0B4A7D]'
                  : 'bg-[#FCFBF8] border-[#E5DFD3] text-[#1C1917] hover:border-[#D5CEC0]'
              }`}
            >
              <span>{cohortButtonLabel}</span>
              <ChevronDown size={13} aria-hidden="true" className="text-[#646058]" />
            </button>

            {cohortOpen && (
              <div
                role="dialog"
                aria-label="Cohort filter"
                className="absolute left-0 top-full mt-1.5 w-64 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-2 z-30 space-y-1"
              >
                <div className="flex items-center justify-between px-2 py-1 border-b border-[#E5DFD3] text-[11px] font-semibold text-[#646058]">
                  <span>Cohorts</span>
                  {filters.cohorts.length > 0 && (
                    <button
                      type="button"
                      onClick={() => updateFilters({ cohorts: [] })}
                      className="text-[#0B4A7D] hover:underline cursor-pointer"
                    >
                      All
                    </button>
                  )}
                </div>
                {COHORT_LIST.map((c) => {
                  const checked = filters.cohorts.includes(c.cohort);
                  return (
                    <label
                      key={c.cohort}
                      className="flex items-start gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F7F4ED] text-xs text-[#1C1917] cursor-pointer select-none"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCohort(c.cohort)}
                        className="mt-0.5 rounded border-[#D5CEC0] text-[#0B4A7D] focus:ring-[#0B4A7D] cursor-pointer"
                      />
                      <div>
                        <div className="font-medium">Cohort {c.cohort} · {c.enrolledWindow}</div>
                        <div className="text-[10px] text-[#646058]">{c.stateOnAsOf}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          {/* More filters */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-haspopup="true"
              onClick={() => {
                setMoreOpen((prev) => !prev);
                setPartnerOpen(false);
                setCohortOpen(false);
              }}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                moreActiveCount > 0
                  ? 'bg-[#E7F0F7] border-[#0B4A7D]/40 text-[#0B4A7D]'
                  : 'bg-[#FCFBF8] border-[#E5DFD3] text-[#1C1917] hover:border-[#D5CEC0]'
              }`}
            >
              <Filter size={12} aria-hidden="true" />
              <span>More filters</span>
              {moreActiveCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#0B4A7D] text-white text-[10px] tabular-nums">
                  {moreActiveCount}
                </span>
              )}
              <ChevronDown size={13} aria-hidden="true" className="text-[#646058]" />
            </button>

            {moreOpen && (
              <div
                role="dialog"
                aria-label="More filters"
                className="absolute left-0 sm:left-auto top-full mt-1.5 w-72 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-3 z-30 space-y-3"
              >
                {/* Trade */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#48443D]">
                    <label htmlFor="pulse-trade-select">Trade</label>
                    {(shownProgramme ?? filters.programme) === 'literacy' && (
                      <span className="text-[10px] font-normal text-[#646058]">
                        Micro-skilling only
                      </span>
                    )}
                  </div>
                  <select
                    id="pulse-trade-select"
                    aria-label="Trade"
                    disabled={(shownProgramme ?? filters.programme) === 'literacy'}
                    value={filters.trade ?? ''}
                    onChange={(e) =>
                      updateFilters({ trade: (e.target.value || null) as Trade | null })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] bg-[#F7F4ED] text-xs text-[#1C1917] disabled:opacity-50"
                  >
                    <option value="">All trades</option>
                    {TRADES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Starting income */}
                <div className="space-y-1">
                  <label
                    htmlFor="pulse-income-select"
                    className="block text-[11px] font-semibold text-[#48443D]"
                  >
                    Starting income
                  </label>
                  <select
                    id="pulse-income-select"
                    aria-label="Starting income"
                    value={filters.incomeBand ?? ''}
                    onChange={(e) =>
                      updateFilters({
                        incomeBand: (e.target.value || null) as IncomeBandFilter | null,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] bg-[#F7F4ED] text-xs text-[#1C1917]"
                  >
                    <option value="">All incomes</option>
                    <option value="below_4000">Below ₹4,000</option>
                    <option value="4000_6000">₹4,000–6,000</option>
                    <option value="above_6000">Above ₹6,000</option>
                  </select>
                </div>

                {/* Age band */}
                <div className="space-y-1">
                  <label
                    htmlFor="pulse-age-select"
                    className="block text-[11px] font-semibold text-[#48443D]"
                  >
                    Age band
                  </label>
                  <select
                    id="pulse-age-select"
                    aria-label="Age band"
                    value={filters.ageBand ?? ''}
                    onChange={(e) =>
                      updateFilters({ ageBand: (e.target.value || null) as AgeBand | null })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] bg-[#F7F4ED] text-xs text-[#1C1917]"
                  >
                    <option value="">All ages</option>
                    <option value="18-25">18–25</option>
                    <option value="26-35">26–35</option>
                    <option value="36-45">36–45</option>
                    <option value="46+">46+</option>
                  </select>
                </div>

                {/* Smartphone */}
                <div className="space-y-1">
                  <label
                    htmlFor="pulse-smartphone-select"
                    className="block text-[11px] font-semibold text-[#48443D]"
                  >
                    Smartphone
                  </label>
                  <select
                    id="pulse-smartphone-select"
                    aria-label="Smartphone"
                    value={
                      filters.hasSmartphone === null
                        ? ''
                        : filters.hasSmartphone
                        ? 'yes'
                        : 'no'
                    }
                    onChange={(e) =>
                      updateFilters({
                        hasSmartphone:
                          e.target.value === '' ? null : e.target.value === 'yes',
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#E5DFD3] bg-[#F7F4ED] text-xs text-[#1C1917]"
                  >
                    <option value="">All</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Place jump search + Reset */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
          <div className="relative flex-1 sm:w-64 sm:flex-initial">
            <Search
              size={13}
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#646058]"
            />
            <input
              type="text"
              aria-label="Jump to district, block or centre"
              placeholder="District, block or centre"
              value={placeQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setPlaceQuery(e.target.value);
                setActiveIdx(0);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && searchMatches.length > 0) {
                  e.preventDefault();
                  setActiveIdx((i) => Math.min(searchMatches.length - 1, i + 1));
                } else if (e.key === 'ArrowUp' && searchMatches.length > 0) {
                  e.preventDefault();
                  setActiveIdx((i) => Math.max(0, i - 1));
                } else if (e.key === 'Enter' && searchMatches[activeIdx]) {
                  e.preventDefault();
                  handleSelectSearch(searchMatches[activeIdx]);
                }
              }}
              className="w-full min-h-[32px] pl-8 pr-7 py-1 rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] text-xs text-[#1C1917] placeholder-[#646058] focus:outline-none focus:border-[#0B4A7D]"
            />
            {placeQuery && (
              <button
                type="button"
                aria-label="Clear place search"
                onClick={() => setPlaceQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#646058] hover:text-[#1C1917] cursor-pointer"
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}

            {searchFocused && placeQuery.trim().length > 0 && (
              <div
                role="listbox"
                aria-label="Place search results"
                className="absolute left-0 right-0 top-full mt-1 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-1.5 z-30 max-h-64 overflow-y-auto"
              >
                {searchMatches.length === 0 ? (
                  <div className="px-2.5 py-2 text-xs text-[#646058]">No place match</div>
                ) : (
                  searchMatches.map((m, idx) => (
                    <button
                      key={m.key}
                      type="button"
                      role="option"
                      aria-selected={idx === activeIdx}
                      onClick={() => handleSelectSearch(m)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between gap-2 cursor-pointer ${
                        idx === activeIdx ? 'bg-[#E7F0F7] text-[#0B4A7D]' : 'text-[#1C1917] hover:bg-[#F7F4ED]'
                      }`}
                    >
                      <span className="font-medium truncate">{m.label}</span>
                      <span className="text-[10px] text-[#646058] flex-shrink-0">{m.meta}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasActiveFilters}
            aria-label="Reset filters"
            className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors flex-shrink-0 ${
              hasActiveFilters
                ? 'bg-[#FCFBF8] border-[#D5CEC0] text-[#1C1917] hover:border-[#0B4A7D] hover:text-[#0B4A7D] cursor-pointer'
                : 'bg-[#F7F4ED] border-[#E5DFD3] text-[#646058]/60 cursor-not-allowed'
            }`}
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Active sub-filter chips when present */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {!shownProgramme && filters.programme !== 'all' && (
            <button
              type="button"
              onClick={() => updateFilters({ programme: 'all' })}
              className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>{filters.programme === 'micro-skilling' ? 'Micro-skilling' : 'Literacy'}</span>
              <X size={11} aria-label="Remove programme filter" />
            </button>
          )}
          {filters.partnerIds.map((pid) => {
            const name = PARTNERS_LIST.find((p) => p.id === pid)?.displayName ?? pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => togglePartner(pid)}
                className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
              >
                <span>{name}</span>
                <X size={11} aria-label={`Remove ${name} filter`} />
              </button>
            );
          })}
          {filters.cohorts.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => toggleCohort(c)}
              className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>Cohort {c}</span>
              <X size={11} aria-label={`Remove Cohort ${c} filter`} />
            </button>
          ))}
          {filters.trade && (
            <button
              type="button"
              onClick={() => updateFilters({ trade: null })}
              className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>{filters.trade}</span>
              <X size={11} aria-label="Remove trade filter" />
            </button>
          )}
          {filters.incomeBand && (
            <button
              type="button"
              onClick={() => updateFilters({ incomeBand: null })}
              className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>
                {filters.incomeBand === 'below_4000'
                  ? 'Below ₹4,000'
                  : filters.incomeBand === '4000_6000'
                  ? '₹4,000–6,000'
                  : 'Above ₹6,000'}
              </span>
              <X size={11} aria-label="Remove starting income filter" />
            </button>
          )}
          {filters.ageBand && (
            <button
              type="button"
              onClick={() => updateFilters({ ageBand: null })}
              className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>Age {filters.ageBand}</span>
              <X size={11} aria-label="Remove age filter" />
            </button>
          )}
          {filters.hasSmartphone !== null && (
            <button
              type="button"
              onClick={() => updateFilters({ hasSmartphone: null })}
              className="px-2 py-0.5 rounded-md bg-[#E7F0F7] text-[#0B4A7D] font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>Smartphone: {filters.hasSmartphone ? 'Yes' : 'No'}</span>
              <X size={11} aria-label="Remove smartphone filter" />
            </button>
          )}
        </div>
      )}
    </div>
  );
};
