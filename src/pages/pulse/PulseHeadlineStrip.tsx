import React, { useEffect, useRef, useState } from 'react';
import { ArrowDownUp, Info } from 'lucide-react';
import type { FilterState } from '../../state/filters';
import type { AreaModel } from './pulseAreas';
import { getFlagBadgeClass, getStatusBadgeClass } from './statusStyles';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatInrShort,
  formatMetricResult,
  formatPct,
} from './format';

interface PulseHeadlineStripProps {
  areaModel: AreaModel;
  filters: FilterState;
  showMicroCol: boolean;
  showLitCol: boolean;
  isCoverageSortedAsc: boolean;
  onSortCoverageLowest: () => void;
  onOpenAttention: () => void;
  onOpenScreen: (screen: 'prepost' | 'ngo' | 'operations') => void;
}

export const PulseHeadlineStrip: React.FC<PulseHeadlineStripProps> = ({
  areaModel,
  filters,
  showMicroCol,
  showLitCol,
  isCoverageSortedAsc,
  onSortCoverageLowest,
  onOpenAttention,
  onOpenScreen,
}) => {
  const [openPopover, setOpenPopover] = useState<'money' | 'women' | 'success' | null>(null);
  const stripRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!openPopover) return;
    const onDoc = (e: MouseEvent) => {
      if (stripRef.current && !stripRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenPopover(null);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [openPopover]);

  const {
    parentRow,
    moneyUntracked,
    committed,
    released,
    utilised,
    held,
    elapsed,
  } = areaModel;

  const noWomen = (parentRow.enrolled.value ?? 0) === 0;
  const bothProgrammes = showMicroCol && showLitCol;

  // The whole tile opens its tab, except its "i" button and popover
  const tileClick = (screen: 'prepost' | 'ngo' | 'operations') => (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button,[role="dialog"]')) return;
    onOpenScreen(screen);
  };
  const tileLink = (screen: 'prepost' | 'ngo' | 'operations', label: string) => (
    <button
      type="button"
      onClick={() => onOpenScreen(screen)}
      className="text-[11px] font-medium text-[#0B4A7D] truncate text-left hover:underline cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
    >
      {label}
    </button>
  );

  const renderDueShortLine = () => {
    if (noWomen) return '—';
    if (bothProgrammes) {
      const msDue = parentRow.successMs.denominator ?? 0;
      const litDue = parentRow.successLit.denominator ?? 0;
      return `${formatCount(msDue + litDue)} women due`;
    }
    const activeDue = showMicroCol
      ? parentRow.successMs.denominator ?? 0
      : parentRow.successLit.denominator ?? 0;
    return activeDue > 0 ? `${formatCount(activeDue)} women due` : STATE_LABELS.notDue;
  };

  return (
    <section
      ref={stripRef}
      aria-label="Headline figures"
      data-testid="pulse-headline-strip"
      className="border-y border-[#E5DFD3] grid grid-cols-2 lg:grid-cols-[1.05fr_0.9fr_1.24fr_1.34fr_0.92fr_0.75fr] bg-transparent"
    >
      {/* 1. Money released */}
      <div
        data-testid="headline-tile-money"
        onClick={tileClick('operations')}
        className="cursor-pointer hover:bg-[#EFECE3]/60 relative py-1.5 pr-2.5 lg:px-2.5 lg:pl-0 border-b lg:border-b-0 border-r border-[#E5DFD3] space-y-0.5 min-w-0"
      >
        <div className="flex items-center justify-between gap-1">
          {tileLink('operations', 'Money released')}
          <button
            type="button"
            aria-label="Money and period details"
            aria-expanded={openPopover === 'money'}
            onClick={() => setOpenPopover((p) => (p === 'money' ? null : 'money'))}
            className="w-4 h-4 rounded-full border border-[#D5CEC0] text-[#646058] hover:text-[#0B4A7D] hover:border-[#0B4A7D] flex items-center justify-center cursor-pointer flex-shrink-0"
          >
            <Info size={10} aria-hidden="true" />
          </button>
        </div>

        {openPopover === 'money' && (
          <div
            role="dialog"
            aria-label="Money release details"
            className="absolute left-0 top-full mt-1 w-64 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-3 z-40 text-[11px] text-[#48443D] space-y-1.5 tabular-nums"
          >
            <div className="font-semibold text-[#181D24]">Grant period progress</div>
            <div>
              Period elapsed:{' '}
              {elapsed.value !== null ? formatPct(elapsed.value, 0) : '—'}
            </div>
            {!moneyUntracked && committed.status === 'ok' && (
              <>
                <div>Committed: {formatInrShort(committed.value ?? 0)}</div>
                <div>Released: {formatInrShort(released.value ?? 0)}</div>
                <div>Utilised: {formatInrShort(utilised.value ?? 0)}</div>
              </>
            )}
          </div>
        )}

        {moneyUntracked ? (
          <>
            <div className="text-xs font-semibold text-[#646058] leading-snug">
              {STATE_LABELS.notTracked}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : committed.status === 'none' || (committed.value ?? 0) === 0 ? (
          <>
            <div className="text-xs font-semibold text-[#646058] leading-snug">
              {STATE_LABELS.noWomenMatch}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : (
          <>
            <div className="flex items-baseline gap-1 tabular-nums whitespace-nowrap">
              <span className="text-base xl:text-lg font-semibold text-[#181D24]">
                {formatInrShort(released.value ?? 0)}
              </span>
              <span className="text-[11px] text-[#646058] truncate">
                of {formatInrShort(committed.value ?? 0)}
              </span>
            </div>
            <div className="text-[11px] text-[#646058] tabular-nums truncate">
              Utilised {formatInrShort(utilised.value ?? 0)}
            </div>
          </>
        )}
      </div>

      {/* 2. Women */}
      <div
        data-testid="headline-tile-women"
        onClick={tileClick('prepost')}
        className="cursor-pointer hover:bg-[#EFECE3]/60 relative py-1.5 pl-2.5 lg:px-2.5 border-b lg:border-b-0 lg:border-r border-[#E5DFD3] space-y-0.5 min-w-0"
      >
        <div className="flex items-center justify-between gap-1">
          {tileLink('prepost', 'Women')}
          <button
            type="button"
            aria-label="Women completion breakdown"
            aria-expanded={openPopover === 'women'}
            onClick={() => setOpenPopover((p) => (p === 'women' ? null : 'women'))}
            className="w-4 h-4 rounded-full border border-[#D5CEC0] text-[#646058] hover:text-[#0B4A7D] hover:border-[#0B4A7D] flex items-center justify-center cursor-pointer flex-shrink-0"
          >
            <Info size={10} aria-hidden="true" />
          </button>
        </div>

        {openPopover === 'women' && (
          <div
            role="dialog"
            aria-label="Women breakdown"
            className="absolute left-0 top-full mt-1 w-60 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-3 z-40 text-[11px] text-[#48443D] space-y-1 tabular-nums"
          >
            <div>
              Completion:{' '}
              {formatMetricResult(parentRow.completion, (v) => formatPct(v))} (
              {formatCount(parentRow.completion.numerator)} of{' '}
              {formatCount(parentRow.completion.denominator)})
            </div>
            <div>
              Followed up: {formatCount(parentRow.coverage.numerator)} of{' '}
              {formatCount(parentRow.coverage.denominator)} due
            </div>
          </div>
        )}

        <div className="flex items-baseline gap-1 tabular-nums whitespace-nowrap">
          <span className="text-base xl:text-lg font-semibold text-[#181D24]">
            {formatCount(parentRow.enrolled.value)}
          </span>
          <span className="text-[11px] text-[#646058]">enrolled</span>
        </div>
        <div className="text-[11px] text-[#646058] tabular-nums truncate">
          {noWomen
            ? STATE_LABELS.noWomenMatch
            : `${formatCount(parentRow.coverage.numerator)} followed up`}
        </div>
      </div>

      {/* 3. Met success mark */}
      <div
        data-testid="headline-tile-success"
        onClick={tileClick('prepost')}
        className="cursor-pointer hover:bg-[#EFECE3]/60 relative py-1.5 pr-2.5 lg:px-2.5 border-b lg:border-b-0 border-r border-[#E5DFD3] space-y-0.5 min-w-0"
      >
        <div className="flex items-center justify-between gap-1">
          {tileLink('prepost', 'Met success mark')}
          <button
            type="button"
            aria-label="Definition of Met success mark"
            aria-expanded={openPopover === 'success'}
            onClick={() => setOpenPopover((p) => (p === 'success' ? null : 'success'))}
            className="w-4 h-4 rounded-full border border-[#D5CEC0] text-[#646058] hover:text-[#0B4A7D] hover:border-[#0B4A7D] flex items-center justify-center cursor-pointer flex-shrink-0"
          >
            <Info size={10} aria-hidden="true" />
          </button>
        </div>

        {openPopover === 'success' && (
          <div
            role="dialog"
            aria-label="Success rule definitions"
            className="absolute left-0 top-full mt-1 w-72 rounded-xl bg-[#FCFBF8] border border-[#D5CEC0] shadow-lg p-3 z-40 text-[11px] text-[#48443D] space-y-2 tabular-nums"
          >
            {showMicroCol && (
              <div>
                <div className="font-semibold text-[#181D24]">
                  Micro-skilling · {formatCount(parentRow.successMs.numerator)} of{' '}
                  {formatCount(parentRow.successMs.denominator)} due (
                  {formatMetricResult(parentRow.successMsSurveyed, (v) => formatPct(v))}{' '}
                  surveyed)
                </div>
                <p className="text-[#646058]">
                  Business active at 6 months and monthly income at least baseline × (1 + inflation) × 1.10, divided by women due (including dropouts).
                </p>
              </div>
            )}
            {showLitCol && (
              <div>
                <div className="font-semibold text-[#181D24]">
                  Literacy · {formatCount(parentRow.successLit.numerator)} of{' '}
                  {formatCount(parentRow.successLit.denominator)} due (
                  {formatMetricResult(parentRow.successLitSurveyed, (v) => formatPct(v))}{' '}
                  surveyed)
                </div>
                <p className="text-[#646058]">
                  Passes reading and numbers test plus unaided UPI or passbook use at 6 months, divided by due (excluding women who met both at intake).
                </p>
              </div>
            )}
          </div>
        )}

        {noWomen ? (
          <div className="text-xs font-semibold text-[#646058]">{STATE_LABELS.noWomenMatch}</div>
        ) : bothProgrammes ? (
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums text-xs xl:text-sm font-semibold">
            <span className={getStatusBadgeClass(parentRow.successMsStatus.tone)}>
              {parentRow.successMsStatus.symbol && (
                <span aria-hidden="true">{parentRow.successMsStatus.symbol}</span>
              )}
              <span>
                Micro {formatMetricResult(parentRow.successMs, (v) => formatPct(v))}
              </span>
            </span>
            <span className="text-[#D5CEC0]">·</span>
            <span className={getStatusBadgeClass(parentRow.successLitStatus.tone)}>
              {parentRow.successLitStatus.symbol && (
                <span aria-hidden="true">{parentRow.successLitStatus.symbol}</span>
              )}
              <span>
                Lit {formatMetricResult(parentRow.successLit, (v) => formatPct(v))}
              </span>
            </span>
          </div>
        ) : showMicroCol ? (
          <div className="tabular-nums whitespace-nowrap">
            <span
              className={`text-base xl:text-lg font-semibold ${getStatusBadgeClass(
                parentRow.successMsStatus.tone
              )}`}
            >
              {parentRow.successMsStatus.symbol && (
                <span aria-hidden="true">{parentRow.successMsStatus.symbol}</span>
              )}
              <span>{formatMetricResult(parentRow.successMs, (v) => formatPct(v))}</span>
            </span>
          </div>
        ) : (
          <div className="tabular-nums whitespace-nowrap">
            <span
              className={`text-base xl:text-lg font-semibold ${getStatusBadgeClass(
                parentRow.successLitStatus.tone
              )}`}
            >
              {parentRow.successLitStatus.symbol && (
                <span aria-hidden="true">{parentRow.successLitStatus.symbol}</span>
              )}
              <span>{formatMetricResult(parentRow.successLit, (v) => formatPct(v))}</span>
            </span>
          </div>
        )}
        <div className="text-[11px] text-[#646058] tabular-nums truncate">
          {renderDueShortLine()}
        </div>
      </div>

      {/* 4. Cost per successful woman */}
      <div
        data-testid="headline-tile-cost"
        onClick={tileClick('ngo')}
        className="cursor-pointer hover:bg-[#EFECE3]/60 py-1.5 pl-2.5 lg:px-2.5 border-b lg:border-b-0 lg:border-r border-[#E5DFD3] space-y-0.5 min-w-0"
      >
        {tileLink('ngo', 'Cost per successful woman')}
        {moneyUntracked ? (
          <>
            <div className="text-xs font-semibold text-[#646058] leading-snug">
              {STATE_LABELS.notTracked}
            </div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : noWomen ? (
          <>
            <div className="text-xs font-semibold text-[#646058]">{STATE_LABELS.noWomenMatch}</div>
            <div className="text-[11px] text-[#646058]">—</div>
          </>
        ) : (
          <>
            {bothProgrammes ? (
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums text-xs xl:text-sm font-semibold">
                <span className={getStatusBadgeClass(parentRow.costMsStatus.tone)}>
                  {parentRow.costMsStatus.symbol && (
                    <span aria-hidden="true">{parentRow.costMsStatus.symbol}</span>
                  )}
                  <span>
                    Micro {formatMetricResult(parentRow.costMs, formatInrExact)}
                  </span>
                </span>
                <span className="text-[#D5CEC0]">·</span>
                <span className={getStatusBadgeClass(parentRow.costLitStatus.tone)}>
                  {parentRow.costLitStatus.symbol && (
                    <span aria-hidden="true">{parentRow.costLitStatus.symbol}</span>
                  )}
                  <span>
                    Lit {formatMetricResult(parentRow.costLit, formatInrExact)}
                  </span>
                </span>
              </div>
            ) : showMicroCol ? (
              <div className="tabular-nums whitespace-nowrap">
                <span
                  className={`text-base xl:text-lg font-semibold ${getStatusBadgeClass(
                    parentRow.costMsStatus.tone
                  )}`}
                >
                  {parentRow.costMsStatus.symbol && (
                    <span aria-hidden="true">{parentRow.costMsStatus.symbol}</span>
                  )}
                  <span>{formatMetricResult(parentRow.costMs, formatInrExact)}</span>
                </span>
              </div>
            ) : (
              <div className="tabular-nums whitespace-nowrap">
                <span
                  className={`text-base xl:text-lg font-semibold ${getStatusBadgeClass(
                    parentRow.costLitStatus.tone
                  )}`}
                >
                  {parentRow.costLitStatus.symbol && (
                    <span aria-hidden="true">{parentRow.costLitStatus.symbol}</span>
                  )}
                  <span>{formatMetricResult(parentRow.costLit, formatInrExact)}</span>
                </span>
              </div>
            )}
            <div className="text-[11px] text-[#646058] truncate">
              {filters.cohorts.length === 1 && filters.cohorts[0] !== 1 ? '—' : 'Cohort 1'}
            </div>
          </>
        )}
      </div>

      {/* 5. Follow-up coverage (clickable -> Table view sorted lowest first) */}
      <button
        type="button"
        data-testid="headline-tile-coverage"
        onClick={onSortCoverageLowest}
        aria-pressed={isCoverageSortedAsc}
        aria-label="Open Table view sorted by follow-up coverage, lowest first"
        className={`py-1.5 pr-2.5 lg:px-2.5 border-r border-[#E5DFD3] space-y-0.5 min-w-0 text-left transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] ${
          isCoverageSortedAsc ? 'bg-[#E7F0F7]/50' : 'hover:bg-[#EFECE3]/60'
        }`}
      >
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-medium text-[#0B4A7D] truncate">
            Follow-up coverage
          </span>
          <ArrowDownUp
            size={11}
            aria-hidden="true"
            className={isCoverageSortedAsc ? 'text-[#0B4A7D]' : 'text-[#646058]'}
          />
        </div>
        <div className="tabular-nums whitespace-nowrap">
          <span
            className={`text-base xl:text-lg font-semibold ${getStatusBadgeClass(
              parentRow.coverageStatus.tone
            )}`}
          >
            {parentRow.coverageStatus.symbol && (
              <span aria-hidden="true">{parentRow.coverageStatus.symbol}</span>
            )}
            <span>
              {formatMetricResult(
                parentRow.coverage,
                (v) => formatPct(v),
                STATE_LABELS.noWomenMatch
              )}
            </span>
          </span>
        </div>
        <div className="text-[11px] text-[#646058] tabular-nums truncate">
          {parentRow.coverage.status === 'not_due' || noWomen
            ? '—'
            : `${formatCount(parentRow.overdue.value)} overdue`}
        </div>
      </button>

      {/* 6. Open flags (clickable -> Needs attention view) */}
      <button
        type="button"
        data-testid="headline-tile-flags"
        onClick={onOpenAttention}
        aria-label="Open Needs attention list"
        className="py-1.5 pl-2.5 lg:px-2.5 lg:pr-0 space-y-0.5 min-w-0 text-left transition-colors cursor-pointer hover:bg-[#EFECE3]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
      >
        <div className="text-[11px] font-medium text-[#0B4A7D] truncate">Open flags</div>
        <div className="tabular-nums whitespace-nowrap">
          <span
            className={`text-base xl:text-lg font-semibold !py-0 ${getFlagBadgeClass(
              parentRow.flagsRollup.status
            )}`}
          >
            <span aria-hidden="true">{parentRow.flagsRollup.symbol}</span>
            <span>{formatCount(parentRow.flagsRollup.count)}</span>
          </span>
        </div>
        <div className="text-[11px] leading-tight text-[#646058] tabular-nums">
          {held.status === 'not_tracked'
            ? STATE_LABELS.notTracked
            : `${formatInrShort(held.value ?? 0)} held`}
        </div>
      </button>
    </section>
  );
};
