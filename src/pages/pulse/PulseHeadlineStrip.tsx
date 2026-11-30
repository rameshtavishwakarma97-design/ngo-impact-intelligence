import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, Info } from 'lucide-react';
import { AS_OF } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  CENTRES,
  GRANTS,
  PARTNER_ISSUES,
  TRANCHES,
} from '../../data/reference';
import {
  getCommittedMoney,
  getCompletion,
  getCostPerSuccessfulWoman,
  getEnrolled,
  getFollowUpCoverage,
  getGrantPeriodElapsed,
  getHeldTranches,
  getOpenFlags,
  getOverdueCount,
  getReleasedMoney,
  getSuccessAmongSurveyed,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
  getUtilisedMoney,
  hasUntrackedMoneyFilter,
} from '../../data/metrics';
import { useFilters } from '../../state/filters';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatInrShort,
  formatMetricResult,
  formatPct,
} from './format';

interface PulseHeadlineStripProps {
  scopedWomen: readonly Woman[];
  allWomen: readonly Woman[];
  showMicroCol: boolean;
  showLitCol: boolean;
  isCoverageSortedAsc: boolean;
  onSortCoverageLowest: () => void;
}

export const PulseHeadlineStrip: React.FC<PulseHeadlineStripProps> = ({
  scopedWomen,
  allWomen,
  showMicroCol,
  showLitCol,
  isCoverageSortedAsc,
  onSortCoverageLowest,
}) => {
  const { filters, pulseFilters } = useFilters();
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!infoOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (infoRef.current && !infoRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [infoOpen]);

  const moneyUntracked = hasUntrackedMoneyFilter(pulseFilters);
  const committed = getCommittedMoney(GRANTS, pulseFilters);
  const released = getReleasedMoney(GRANTS, pulseFilters);
  const utilised = getUtilisedMoney(GRANTS, pulseFilters);
  const elapsed = getGrantPeriodElapsed(AS_OF);
  const held = getHeldTranches(TRANCHES, pulseFilters);

  const enrolled = getEnrolled(scopedWomen);
  const completion = getCompletion(scopedWomen, AS_OF);
  const coverage = getFollowUpCoverage(scopedWomen, AS_OF);
  const overdue = getOverdueCount(scopedWomen, AS_OF);

  const msSuccessDue = getSuccessMicroSkilling(scopedWomen, AS_OF);
  const msSuccessSurv = getSuccessAmongSurveyed(scopedWomen, 'micro-skilling', AS_OF);
  const litSuccessDue = getSuccessLiteracy(scopedWomen, AS_OF);
  const litSuccessSurv = getSuccessAmongSurveyed(scopedWomen, 'literacy', AS_OF);

  const msCost = getCostPerSuccessfulWoman(
    allWomen,
    GRANTS,
    pulseFilters,
    'micro-skilling',
    1,
    AS_OF
  );
  const litCost = getCostPerSuccessfulWoman(
    allWomen,
    GRANTS,
    pulseFilters,
    'literacy',
    1,
    AS_OF
  );

  const openFlags = getOpenFlags(
    allWomen,
    CENTRES,
    GRANTS,
    PARTNER_ISSUES,
    TRANCHES,
    pulseFilters,
    AS_OF
  );

  const noWomen = (enrolled.value ?? 0) === 0;

  return (
    <section
      aria-label="Headline figures"
      data-testid="pulse-headline-strip"
      className="border-y border-[#E5DFD3] grid grid-cols-2 lg:grid-cols-6 bg-transparent"
    >
      {/* 1. Money released (not clickable until Phase 4) */}
      <div
        data-testid="headline-tile-money"
        className="py-4 pr-3 sm:px-4 lg:pl-0 border-b lg:border-b-0 border-r border-[#E5DFD3] space-y-1 min-w-0"
      >
        <div className="text-[11px] font-medium text-[#646058]">Money released</div>
        {moneyUntracked ? (
          <>
            <div className="text-sm font-semibold text-[#646058] leading-snug pt-0.5">
              {STATE_LABELS.notTracked}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : committed.status === 'none' || (committed.value ?? 0) === 0 ? (
          <>
            <div className="text-sm font-semibold text-[#646058] leading-snug pt-0.5">
              {STATE_LABELS.noWomenMatch}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline gap-1.5 tabular-nums">
              <span className="text-lg sm:text-xl font-semibold text-[#181D24]">
                {formatInrShort(released.value ?? 0)}
              </span>
              <span className="text-xs text-[#646058]">
                of {formatInrShort(committed.value ?? 0)}
              </span>
            </div>
            <div className="text-[11px] text-[#646058] tabular-nums">
              Utilised {formatInrShort(utilised.value ?? 0)} ·{' '}
              {elapsed.value !== null ? formatPct(elapsed.value, 0) : '—'} period elapsed
            </div>
          </>
        )}
      </div>

      {/* 2. Women (not clickable until Phase 4) */}
      <div
        data-testid="headline-tile-women"
        className="py-4 pl-3 sm:px-4 border-b lg:border-b-0 lg:border-r border-[#E5DFD3] space-y-1 min-w-0"
      >
        <div className="text-[11px] font-medium text-[#646058]">Women</div>
        <div className="flex items-baseline gap-1.5 tabular-nums">
          <span className="text-lg sm:text-xl font-semibold text-[#181D24]">
            {formatCount(enrolled.value)}
          </span>
          <span className="text-xs text-[#646058]">enrolled</span>
        </div>
        <div className="text-[11px] text-[#646058] tabular-nums">
          {noWomen
            ? STATE_LABELS.noWomenMatch
            : `${formatCount(completion.numerator)} completed · ${formatCount(coverage.numerator)} followed up`}
        </div>
      </div>

      {/* 3. Met success mark (not clickable until Phase 4; has "i" definition popover) */}
      <div
        data-testid="headline-tile-success"
        ref={infoRef}
        className="py-4 pr-3 sm:px-4 border-b lg:border-b-0 border-r border-[#E5DFD3] space-y-1.5 min-w-0 relative"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-[#646058]">Met success mark</span>
          <button
            type="button"
            aria-label="Definition of Met success mark"
            aria-expanded={infoOpen}
            onClick={() => setInfoOpen((prev) => !prev)}
            className="w-4 h-4 rounded-full border border-[#D5CEC0] text-[#646058] hover:text-[#0B4A7D] hover:border-[#0B4A7D] flex items-center justify-center text-[10px] font-semibold cursor-pointer flex-shrink-0"
          >
            <Info size={10} aria-hidden="true" />
          </button>
        </div>

        {infoOpen && (
          <div
            role="dialog"
            aria-label="Success rule definitions"
            className="absolute left-0 top-10 w-72 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-3 z-30 text-[11px] text-[#48443D] space-y-2"
          >
            <div>
              <div className="font-semibold text-[#181D24]">Micro-skilling</div>
              <p>
                Business active at 6 months and monthly income at least baseline × (1 + inflation) × 1.10, divided by women due (including dropouts).
              </p>
            </div>
            <div>
              <div className="font-semibold text-[#181D24]">Literacy</div>
              <p>
                Passes reading and numbers test plus unaided UPI or passbook use at 6 months, divided by due (excluding women who met both at intake).
              </p>
            </div>
          </div>
        )}

        {noWomen ? (
          <div className="text-sm font-semibold text-[#646058]">{STATE_LABELS.noWomenMatch}</div>
        ) : (
          <div className="space-y-1.5">
            {showMicroCol && (
              <div>
                <div className="flex items-baseline justify-between gap-1.5 tabular-nums">
                  {showLitCol && (
                    <span className="text-[11px] text-[#646058]">Micro-skilling</span>
                  )}
                  <span
                    className={`${
                      showLitCol ? 'text-sm font-semibold' : 'text-lg sm:text-xl font-semibold'
                    } ${msSuccessDue.status === 'ok' ? 'text-[#181D24]' : 'text-[#646058]'}`}
                  >
                    {formatMetricResult(msSuccessDue, (v) => formatPct(v))}
                  </span>
                </div>
                <div className="text-[11px] text-[#646058] tabular-nums">
                  {msSuccessDue.status === 'ok'
                    ? `${formatCount(msSuccessDue.numerator)} of ${formatCount(
                        msSuccessDue.denominator
                      )} due · ${formatMetricResult(msSuccessSurv, (v) => formatPct(v))} surveyed`
                    : msSuccessDue.status === 'too_few'
                    ? `${formatCount(msSuccessDue.numerator)} of ${formatCount(
                        msSuccessDue.denominator
                      )} due`
                    : '—'}
                </div>
              </div>
            )}

            {showLitCol && (
              <div>
                <div className="flex items-baseline justify-between gap-1.5 tabular-nums">
                  {showMicroCol && (
                    <span className="text-[11px] text-[#646058]">Literacy</span>
                  )}
                  <span
                    className={`${
                      showMicroCol ? 'text-sm font-semibold' : 'text-lg sm:text-xl font-semibold'
                    } ${litSuccessDue.status === 'ok' ? 'text-[#181D24]' : 'text-[#646058]'}`}
                  >
                    {formatMetricResult(litSuccessDue, (v) => formatPct(v))}
                  </span>
                </div>
                <div className="text-[11px] text-[#646058] tabular-nums">
                  {litSuccessDue.status === 'ok'
                    ? `${formatCount(litSuccessDue.numerator)} of ${formatCount(
                        litSuccessDue.denominator
                      )} due · ${formatMetricResult(litSuccessSurv, (v) => formatPct(v))} surveyed`
                    : litSuccessDue.status === 'too_few'
                    ? `${formatCount(litSuccessDue.numerator)} of ${formatCount(
                        litSuccessDue.denominator
                      )} due`
                    : '—'}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4. Cost per successful woman (not clickable until Phase 4) */}
      <div
        data-testid="headline-tile-cost"
        className="py-4 pl-3 sm:px-4 border-b lg:border-b-0 lg:border-r border-[#E5DFD3] space-y-1 min-w-0"
      >
        <div className="text-[11px] font-medium text-[#646058]">Cost per successful woman</div>
        {moneyUntracked ? (
          <>
            <div className="text-sm font-semibold text-[#646058] leading-snug pt-0.5">
              {STATE_LABELS.notTracked}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : noWomen ? (
          <>
            <div className="text-sm font-semibold text-[#646058] pt-0.5">
              {STATE_LABELS.noWomenMatch}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : (
          <>
            <div className="space-y-1 tabular-nums">
              {showMicroCol && (
                <div className="flex items-baseline justify-between gap-1.5">
                  {showLitCol && (
                    <span className="text-[11px] text-[#646058]">Micro-skilling</span>
                  )}
                  <span
                    className={`${
                      showLitCol ? 'text-sm font-semibold' : 'text-lg sm:text-xl font-semibold'
                    } ${msCost.status === 'ok' ? 'text-[#181D24]' : 'text-[#646058]'}`}
                  >
                    {formatMetricResult(msCost, formatInrExact)}
                  </span>
                </div>
              )}
              {showLitCol && (
                <div className="flex items-baseline justify-between gap-1.5">
                  {showMicroCol && (
                    <span className="text-[11px] text-[#646058]">Literacy</span>
                  )}
                  <span
                    className={`${
                      showMicroCol ? 'text-sm font-semibold' : 'text-lg sm:text-xl font-semibold'
                    } ${litCost.status === 'ok' ? 'text-[#181D24]' : 'text-[#646058]'}`}
                  >
                    {formatMetricResult(litCost, formatInrExact)}
                  </span>
                </div>
              )}
            </div>
            <div className="text-[11px] text-[#646058]">
              {filters.cohorts.length === 1 && filters.cohorts[0] !== 1 ? '—' : 'Cohort 1'}
            </div>
          </>
        )}
      </div>

      {/* 5. Follow-up coverage (clickable -> sorts area table lowest first) */}
      <button
        type="button"
        data-testid="headline-tile-coverage"
        onClick={onSortCoverageLowest}
        aria-pressed={isCoverageSortedAsc}
        aria-label="Sort area table by follow-up coverage, lowest first"
        className={`py-4 pr-3 sm:px-4 border-r border-[#E5DFD3] space-y-1 min-w-0 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] ${
          isCoverageSortedAsc ? 'bg-[#E7F0F7]/50' : 'hover:bg-[#EFECE3]/60'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-[#0B4A7D]">Follow-up coverage</span>
          <ArrowDownUp
            size={12}
            aria-hidden="true"
            className={isCoverageSortedAsc ? 'text-[#0B4A7D]' : 'text-[#646058]'}
          />
        </div>
        <div
          className={`${
            coverage.status === 'ok'
              ? 'text-lg sm:text-xl font-semibold text-[#181D24]'
              : 'text-sm font-semibold text-[#646058] pt-0.5'
          } tabular-nums`}
        >
          {formatMetricResult(coverage, (v) => formatPct(v), STATE_LABELS.noWomenMatch)}
        </div>
        <div className="text-[11px] text-[#646058] tabular-nums">
          {coverage.status === 'not_due' || noWomen
            ? '—'
            : `${formatCount(overdue.value)} overdue`}
        </div>
      </button>

      {/* 6. Open flags (not clickable until Needs attention table in Phase 3) */}
      <div
        data-testid="headline-tile-flags"
        className="py-4 pl-3 sm:px-4 lg:pr-0 space-y-1 min-w-0"
      >
        <div className="text-[11px] font-medium text-[#646058]">Open flags</div>
        <div className="text-lg sm:text-xl font-semibold text-[#181D24] tabular-nums">
          {formatCount(openFlags.value)}
        </div>
        <div className="text-[11px] text-[#646058] tabular-nums">
          {held.status === 'not_tracked'
            ? STATE_LABELS.notTracked
            : `${formatInrShort(held.value ?? 0)} held`}
        </div>
      </div>
    </section>
  );
};
