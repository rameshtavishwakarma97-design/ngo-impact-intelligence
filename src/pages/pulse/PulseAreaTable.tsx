import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { AS_OF, MIN_N, PARTNERS, diffDaysUtc } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  BATCHES,
  BLOCKS,
  CENTRES,
  DISTRICTS,
  FIELD_OFFICERS,
  GRANTS,
  PARTNER_ISSUES,
  STATES,
  TRANCHES,
} from '../../data/reference';
import {
  type MetricResult,
  type PulseFilters,
  filterWomen,
  getCompletion,
  getCostPerSuccessfulWoman,
  getEnrolled,
  getFollowUpCoverage,
  getOpenFlags,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
  hasUntrackedMoneyFilter,
} from '../../data/metrics';
import { useFilters } from '../../state/filters';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatMetricResult,
  formatPct,
  formatPtsDelta,
  formatShortDate,
} from './format';

export type SortKey =
  | 'name'
  | 'officer'
  | 'enrolled'
  | 'attendance'
  | 'completion'
  | 'coverage'
  | 'successMs'
  | 'successLit'
  | 'vsParent'
  | 'costMs'
  | 'costLit'
  | 'flags'
  | 'lastData';

export interface TableSortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

interface AreaSummaryRow {
  id: string;
  label: string;
  subLabel?: string;
  drillPlace: string | null;
  isUnreached: boolean;
  unreachedEstimate: number | null;
  enrolled: MetricResult;
  completion: MetricResult;
  coverage: MetricResult;
  successMs: MetricResult;
  successLit: MetricResult;
  vsParentMs: number | null;
  vsParentLit: number | null;
  costMs: MetricResult;
  costLit: MetricResult;
  flags: MetricResult;
}

interface BatchSummaryRow {
  id: string;
  label: string;
  drillPlace: string | null;
  officerLabel: string;
  enrolled: MetricResult;
  attendance: MetricResult;
  completion: MetricResult;
  coverage: MetricResult;
  lastDataIso: string;
  staleDays: number;
}

interface PulseAreaTableProps {
  allWomen: readonly Woman[];
  scopedParentWomen: readonly Woman[];
  showMicroCol: boolean;
  showLitCol: boolean;
  sortState: TableSortState;
  onSortChange: (next: TableSortState) => void;
}

const BATCHES_PAGE_SIZE = 25;

function computeAttendanceMetric(women: readonly Woman[]): MetricResult {
  if (women.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const sum = women.reduce((acc, w) => acc + w.attendancePct, 0);
  if (women.length < MIN_N) {
    return { value: null, numerator: sum, denominator: women.length, status: 'too_few' };
  }
  return {
    value: sum / 100 / women.length,
    numerator: sum,
    denominator: women.length,
    status: 'ok',
  };
}

function getNumericSortValue(res: MetricResult): number | null {
  return res.status === 'ok' && res.value !== null ? res.value : null;
}

function compareNullableNumbers(
  a: number | null,
  b: number | null,
  dir: 'asc' | 'desc'
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === 'asc' ? a - b : b - a;
}

function renderVsParentCell(
  vsMs: number | null,
  vsLit: number | null,
  showMicroCol: boolean,
  showLitCol: boolean,
  childMs: MetricResult,
  childLit: MetricResult
): React.ReactNode {
  const parts: string[] = [];
  if (showMicroCol) {
    if (vsMs !== null) {
      parts.push(
        showLitCol ? `Micro ${formatPtsDelta(vsMs)}` : formatPtsDelta(vsMs)
      );
    } else if (childMs.status === 'too_few') {
      parts.push(showLitCol ? `Micro ${STATE_LABELS.tooFew}` : STATE_LABELS.tooFew);
    }
  }
  if (showLitCol) {
    if (vsLit !== null) {
      parts.push(
        showMicroCol ? `Lit ${formatPtsDelta(vsLit)}` : formatPtsDelta(vsLit)
      );
    } else if (childLit.status === 'too_few') {
      parts.push(showMicroCol ? `Lit ${STATE_LABELS.tooFew}` : STATE_LABELS.tooFew);
    }
  }
  if (parts.length === 0) return <span className="text-[#646058]">—</span>;
  return (
    <div className="space-y-0.5 tabular-nums">
      {parts.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
    </div>
  );
}

interface SortHeaderButtonProps {
  colKey: SortKey;
  label: string;
  alignRight?: boolean;
  sortState: TableSortState;
  onSort: (colKey: SortKey) => void;
}

const SortHeaderButton: React.FC<SortHeaderButtonProps> = ({
  colKey,
  label,
  alignRight = false,
  sortState,
  onSort,
}) => {
  const isActive = sortState.key === colKey;
  return (
    <button
      type="button"
      onClick={() => onSort(colKey)}
      className={`inline-flex items-center gap-1 font-semibold text-[11px] uppercase tracking-wider cursor-pointer hover:text-[#0B4A7D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded ${
        isActive ? 'text-[#0B4A7D]' : 'text-[#646058]'
      } ${alignRight ? 'justify-end ml-auto' : ''}`}
    >
      <span>{label}</span>
      {isActive ? (
        sortState.dir === 'asc' ? (
          <ArrowUp size={11} aria-hidden="true" />
        ) : (
          <ArrowDown size={11} aria-hidden="true" />
        )
      ) : (
        <ArrowUpDown size={11} aria-hidden="true" className="opacity-45" />
      )}
    </button>
  );
};

export const PulseAreaTable: React.FC<PulseAreaTableProps> = ({
  allWomen,
  scopedParentWomen,
  showMicroCol,
  showLitCol,
  sortState,
  onSortChange,
}) => {
  const {
    place,
    resolvedPlace,
    filters,
    pulseFilters,
    hasActiveFilters,
    drillToPlace,
    resetFilters,
  } = useFilters();

  const scopeKey = `${place ?? 'india'}::${JSON.stringify(filters)}`;
  const [pinState, setPinState] = useState<{ key: string; ids: string[] }>({
    key: scopeKey,
    ids: [],
  });
  const [pageState, setPageState] = useState<{ key: string; page: number }>({
    key: scopeKey,
    page: 0,
  });

  const pinnedIds = useMemo(
    () => (pinState.key === scopeKey ? pinState.ids : []),
    [pinState, scopeKey]
  );
  const batchPage = pageState.key === scopeKey ? pageState.page : 0;

  const setPinnedIds = (updater: string[] | ((prev: string[]) => string[])) => {
    setPinState((prev) => {
      const current = prev.key === scopeKey ? prev.ids : [];
      const nextIds = typeof updater === 'function' ? updater(current) : updater;
      return { key: scopeKey, ids: nextIds };
    });
  };

  const setBatchPage = (updater: number | ((prev: number) => number)) => {
    setPageState((prev) => {
      const current = prev.key === scopeKey ? prev.page : 0;
      const nextPage = typeof updater === 'function' ? updater(current) : updater;
      return { key: scopeKey, page: nextPage };
    });
  };

  const level = resolvedPlace.level;
  const isBatchTable = level === 'centre' || level === 'batch';
  const showCostCols = level === 'india' || level === 'state';
  const officerNameById = useMemo(
    () => new Map(FIELD_OFFICERS.map((o) => [o.id, o.name])),
    []
  );
  const centreById = useMemo(() => new Map(CENTRES.map((c) => [c.id, c])), []);

  const toggleSort = (key: SortKey) => {
    if (sortState.key === key) {
      onSortChange({ key, dir: sortState.dir === 'asc' ? 'desc' : 'asc' });
    } else {
      onSortChange({
        key,
        dir: key === 'name' || key === 'officer' ? 'asc' : 'desc',
      });
    }
    setBatchPage(0);
  };

  const togglePin = (rowId: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(rowId)) return prev.filter((id) => id !== rowId);
      if (prev.length >= 3) return prev;
      return [...prev, rowId];
    });
  };

  // Compute Pinned Parent Summary Row & Child Rows for States / Districts / Blocks / Centres
  const areaData = useMemo(() => {
    if (isBatchTable) return null;

    const buildAreaSummary = (
      id: string,
      label: string,
      rowWomen: readonly Woman[],
      rowFilters: PulseFilters,
      drillPlace: string | null,
      parentMsVal: number | null,
      parentLitVal: number | null,
      subLabel?: string
    ): AreaSummaryRow => {
      const enrolled = getEnrolled(rowWomen);
      const completion = getCompletion(rowWomen, AS_OF);
      const coverage = getFollowUpCoverage(rowWomen, AS_OF);
      const successMs = getSuccessMicroSkilling(rowWomen, AS_OF);
      const successLit = getSuccessLiteracy(rowWomen, AS_OF);
      const costMs = getCostPerSuccessfulWoman(
        allWomen,
        GRANTS,
        rowFilters,
        'micro-skilling',
        1,
        AS_OF
      );
      const costLit = getCostPerSuccessfulWoman(
        allWomen,
        GRANTS,
        rowFilters,
        'literacy',
        1,
        AS_OF
      );
      const flags = getOpenFlags(
        allWomen,
        CENTRES,
        GRANTS,
        PARTNER_ISSUES,
        TRANCHES,
        rowFilters,
        AS_OF
      );

      const msVal = getNumericSortValue(successMs);
      const litVal = getNumericSortValue(successLit);

      return {
        id,
        label,
        subLabel,
        drillPlace,
        isUnreached: false,
        unreachedEstimate: null,
        enrolled,
        completion,
        coverage,
        successMs,
        successLit,
        vsParentMs:
          parentMsVal !== null && msVal !== null ? msVal - parentMsVal : null,
        vsParentLit:
          parentLitVal !== null && litVal !== null ? litVal - parentLitVal : null,
        costMs,
        costLit,
        flags,
      };
    };

    const parentRow = buildAreaSummary(
      resolvedPlace.raw ?? 'india',
      `${resolvedPlace.label} · Total`,
      scopedParentWomen,
      pulseFilters,
      null,
      null,
      null
    );

    const parentMsVal = getNumericSortValue(parentRow.successMs);
    const parentLitVal = getNumericSortValue(parentRow.successLit);

    const reachedChildren: AreaSummaryRow[] = [];
    const unreachedChildren: AreaSummaryRow[] = [];

    if (level === 'india') {
      for (const state of STATES) {
        const rowFilters: PulseFilters = { ...pulseFilters, state: state.id };
        const rowWomen = filterWomen(scopedParentWomen, { state: state.id });
        if ((rowWomen.length === 0) && hasActiveFilters) continue;
        reachedChildren.push(
          buildAreaSummary(
            state.id,
            state.name,
            rowWomen,
            rowFilters,
            state.id,
            parentMsVal,
            parentLitVal
          )
        );
      }
    } else if (level === 'state') {
      for (const dist of DISTRICTS.filter((d) => d.stateId === resolvedPlace.stateId)) {
        const rowFilters: PulseFilters = { ...pulseFilters, district: dist.id };
        const rowWomen = filterWomen(scopedParentWomen, { district: dist.id });
        if ((rowWomen.length === 0) && hasActiveFilters) continue;
        reachedChildren.push(
          buildAreaSummary(
            dist.id,
            dist.name,
            rowWomen,
            rowFilters,
            dist.id,
            parentMsVal,
            parentLitVal
          )
        );
      }
    } else if (level === 'district') {
      const blocks = BLOCKS.filter((b) => b.districtId === resolvedPlace.districtId);
      for (const block of blocks) {
        if (block.isUnreached) {
          // Per Section 8, unreached blocks remain visible for district & personal/cohort/trade filters don't alter unreached estimate
          unreachedChildren.push({
            id: block.id,
            label: block.name,
            subLabel: 'Estimate · Unreached',
            drillPlace: null,
            isUnreached: true,
            unreachedEstimate: block.unreachedEstimate,
            enrolled: { value: 0, numerator: 0, denominator: 0, status: 'none' },
            completion: { value: null, numerator: 0, denominator: 0, status: 'none' },
            coverage: { value: null, numerator: 0, denominator: 0, status: 'none' },
            successMs: { value: null, numerator: 0, denominator: 0, status: 'none' },
            successLit: { value: null, numerator: 0, denominator: 0, status: 'none' },
            vsParentMs: null,
            vsParentLit: null,
            costMs: { value: null, numerator: null, denominator: null, status: 'not_tracked' },
            costLit: { value: null, numerator: null, denominator: null, status: 'not_tracked' },
            flags: { value: 0, numerator: 0, denominator: 0, status: 'ok' },
          });
        } else {
          const rowFilters: PulseFilters = { ...pulseFilters, block: block.id };
          const rowWomen = filterWomen(scopedParentWomen, { block: block.id });
          if ((rowWomen.length === 0) && hasActiveFilters) continue;
          reachedChildren.push(
            buildAreaSummary(
              block.id,
              block.name,
              rowWomen,
              rowFilters,
              block.id,
              parentMsVal,
              parentLitVal,
              block.isCityZone ? 'City zone' : 'Block'
            )
          );
        }
      }
    } else if (level === 'block') {
      const blockCentres = CENTRES.filter((c) => c.blockId === resolvedPlace.blockId);
      for (const centre of blockCentres) {
        const rowFilters: PulseFilters = { ...pulseFilters, centreId: centre.id };
        const rowWomen = filterWomen(scopedParentWomen, { centreId: centre.id });
        if ((rowWomen.length === 0) && hasActiveFilters) continue;
        const partnerName = PARTNERS[centre.partnerId].displayName;
        reachedChildren.push(
          buildAreaSummary(
            centre.id,
            centre.name,
            rowWomen,
            rowFilters,
            centre.id,
            parentMsVal,
            parentLitVal,
            partnerName
          )
        );
      }
    }

    const sortedReached = [...reachedChildren].sort((a, b) => {
      const dir = sortState.dir;
      switch (sortState.key) {
        case 'name':
          return dir === 'asc'
            ? a.label.localeCompare(b.label)
            : b.label.localeCompare(a.label);
        case 'enrolled':
          return compareNullableNumbers(
            getNumericSortValue(a.enrolled),
            getNumericSortValue(b.enrolled),
            dir
          );
        case 'completion':
          return compareNullableNumbers(
            getNumericSortValue(a.completion),
            getNumericSortValue(b.completion),
            dir
          );
        case 'coverage':
          return compareNullableNumbers(
            getNumericSortValue(a.coverage),
            getNumericSortValue(b.coverage),
            dir
          );
        case 'successMs':
          return compareNullableNumbers(
            getNumericSortValue(a.successMs),
            getNumericSortValue(b.successMs),
            dir
          );
        case 'successLit':
          return compareNullableNumbers(
            getNumericSortValue(a.successLit),
            getNumericSortValue(b.successLit),
            dir
          );
        case 'vsParent':
          return compareNullableNumbers(
            a.vsParentMs ?? a.vsParentLit,
            b.vsParentMs ?? b.vsParentLit,
            dir
          );
        case 'costMs':
          return compareNullableNumbers(
            getNumericSortValue(a.costMs),
            getNumericSortValue(b.costMs),
            dir
          );
        case 'costLit':
          return compareNullableNumbers(
            getNumericSortValue(a.costLit),
            getNumericSortValue(b.costLit),
            dir
          );
        case 'flags':
          return compareNullableNumbers(
            getNumericSortValue(a.flags),
            getNumericSortValue(b.flags),
            dir
          );
        default:
          return 0;
      }
    });

    return {
      parentRow,
      children: [...sortedReached, ...unreachedChildren],
    };
  }, [
    allWomen,
    hasActiveFilters,
    isBatchTable,
    level,
    pulseFilters,
    resolvedPlace.label,
    resolvedPlace.raw,
    resolvedPlace.stateId,
    resolvedPlace.districtId,
    resolvedPlace.blockId,
    scopedParentWomen,
    sortState,
  ]);

  // Compute Pinned Parent & Child Rows for Batches Table (Centre or Batch level)
  const batchData = useMemo(() => {
    if (!isBatchTable) return null;

    const centreRec = resolvedPlace.centreId
      ? centreById.get(resolvedPlace.centreId)
      : undefined;

    const womenByBatch = new Map<string, Woman[]>();
    for (const w of scopedParentWomen) {
      let arr = womenByBatch.get(w.batchId);
      if (!arr) {
        arr = [];
        womenByBatch.set(w.batchId, arr);
      }
      arr.push(w);
    }

    const parentOfficerIds = new Set(scopedParentWomen.map((w) => w.m0.officerId));
    const singleBatch =
      level === 'batch' && resolvedPlace.batchId
        ? BATCHES.find((b) => b.id === resolvedPlace.batchId)
        : undefined;

    const lastSyncIso = centreRec?.lastSyncDate ?? AS_OF;
    const parentRow: BatchSummaryRow = {
      id: resolvedPlace.raw ?? 'centre-total',
      label: `${resolvedPlace.label} · Total`,
      drillPlace: null,
      officerLabel: singleBatch
        ? officerNameById.get(singleBatch.officerId) ?? singleBatch.officerId
        : `${parentOfficerIds.size} officers`,
      enrolled: getEnrolled(scopedParentWomen),
      attendance: computeAttendanceMetric(scopedParentWomen),
      completion: getCompletion(scopedParentWomen, AS_OF),
      coverage: getFollowUpCoverage(scopedParentWomen, AS_OF),
      lastDataIso: lastSyncIso,
      staleDays: diffDaysUtc(lastSyncIso, AS_OF),
    };

    const children: BatchSummaryRow[] = [];
    if (level === 'centre' && resolvedPlace.centreId) {
      const batches = BATCHES.filter((b) => b.centreId === resolvedPlace.centreId);
      for (const batch of batches) {
        const bWomen = womenByBatch.get(batch.id) ?? [];
        if (bWomen.length === 0 && hasActiveFilters) continue;
        // Hide cohorts excluded by cohort filter
        if (filters.cohorts.length > 0 && !filters.cohorts.includes(batch.cohort)) {
          continue;
        }
        let maxDate = '';
        for (const w of bWomen) {
          for (const r of [w.m0, w.m3, w.m6]) {
            if (r && r.date > maxDate) maxDate = r.date;
          }
        }
        const batchLastIso = maxDate || lastSyncIso;
        children.push({
          id: batch.id,
          label: batch.name,
          drillPlace: batch.id,
          officerLabel: officerNameById.get(batch.officerId) ?? batch.officerId,
          enrolled: getEnrolled(bWomen),
          attendance: computeAttendanceMetric(bWomen),
          completion: getCompletion(bWomen, AS_OF),
          coverage: getFollowUpCoverage(bWomen, AS_OF),
          lastDataIso: batchLastIso,
          staleDays: diffDaysUtc(batchLastIso, AS_OF),
        });
      }
    }

    const sortedChildren = [...children].sort((a, b) => {
      const dir = sortState.dir;
      switch (sortState.key) {
        case 'name':
          return dir === 'asc'
            ? a.label.localeCompare(b.label)
            : b.label.localeCompare(a.label);
        case 'officer':
          return dir === 'asc'
            ? a.officerLabel.localeCompare(b.officerLabel)
            : b.officerLabel.localeCompare(a.officerLabel);
        case 'enrolled':
          return compareNullableNumbers(
            getNumericSortValue(a.enrolled),
            getNumericSortValue(b.enrolled),
            dir
          );
        case 'attendance':
          return compareNullableNumbers(
            getNumericSortValue(a.attendance),
            getNumericSortValue(b.attendance),
            dir
          );
        case 'completion':
          return compareNullableNumbers(
            getNumericSortValue(a.completion),
            getNumericSortValue(b.completion),
            dir
          );
        case 'coverage':
          return compareNullableNumbers(
            getNumericSortValue(a.coverage),
            getNumericSortValue(b.coverage),
            dir
          );
        case 'lastData':
          return dir === 'asc'
            ? a.lastDataIso.localeCompare(b.lastDataIso)
            : b.lastDataIso.localeCompare(a.lastDataIso);
        default:
          return a.label.localeCompare(b.label);
      }
    });

    return {
      parentRow,
      children: sortedChildren,
    };
  }, [
    centreById,
    filters.cohorts,
    hasActiveFilters,
    isBatchTable,
    level,
    officerNameById,
    resolvedPlace.batchId,
    resolvedPlace.centreId,
    resolvedPlace.label,
    resolvedPlace.raw,
    scopedParentWomen,
    sortState,
  ]);

  if (scopedParentWomen.length === 0) {
    return (
      <div
        data-testid="pulse-empty-state"
        className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] py-12 px-6 text-center space-y-3"
      >
        <div className="text-base font-medium text-[#181D24]">
          {STATE_LABELS.noWomenMatch}
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="px-4 py-1.5 rounded-lg bg-[#0B4A7D] text-white text-xs font-semibold hover:bg-[#083A63] cursor-pointer"
        >
          Reset
        </button>
      </div>
    );
  }

  const headerSortProps = { sortState, onSort: toggleSort };

  // Render Batch Table (Centre / Batch levels)
  if (isBatchTable && batchData) {
    const totalBatches = batchData.children.length;
    const totalPages = Math.max(1, Math.ceil(totalBatches / BATCHES_PAGE_SIZE));
    const safePage = Math.min(batchPage, totalPages - 1);
    const pagedBatches = batchData.children.slice(
      safePage * BATCHES_PAGE_SIZE,
      (safePage + 1) * BATCHES_PAGE_SIZE
    );
    const pinnedComparisonRows = batchData.children.filter((r) => pinnedIds.includes(r.id));

    return (
      <div id="pulse-area-table" className="space-y-3">
        {pinnedComparisonRows.length > 0 && (
          <div
            data-testid="pinned-comparison-panel"
            className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] p-4 space-y-3"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#181D24]">
                Comparison ({pinnedComparisonRows.length}/3)
              </span>
              <button
                type="button"
                onClick={() => setPinnedIds([])}
                className="text-[#0B4A7D] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <X size={12} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DFD3]">
              {pinnedComparisonRows.map((item) => (
                <div key={item.id} className="pt-2 sm:pt-0 sm:pl-3 first:sm:pl-0 first:pt-0 space-y-1.5 text-xs">
                  <div className="font-semibold text-[#181D24]">{item.label}</div>
                  <div className="text-[11px] text-[#646058]">{item.officerLabel}</div>
                  <div className="grid grid-cols-2 gap-1 tabular-nums text-[11px] pt-1">
                    <span className="text-[#646058]">Enrolled</span>
                    <span className="text-right font-medium text-[#181D24]">
                      {formatCount(item.enrolled.value)}
                    </span>
                    <span className="text-[#646058]">Attendance</span>
                    <span className="text-right font-medium text-[#181D24]">
                      {formatMetricResult(item.attendance, (v) => formatPct(v))}
                    </span>
                    <span className="text-[#646058]">Completion</span>
                    <span className="text-right font-medium text-[#181D24]">
                      {formatMetricResult(item.completion, (v) => formatPct(v))}
                    </span>
                    <span className="text-[#646058]">Surveys</span>
                    <span className="text-right font-medium text-[#181D24]">
                      {item.coverage.status === 'ok'
                        ? `${formatCount(item.coverage.numerator)}/${formatCount(item.coverage.denominator)}`
                        : formatMetricResult(item.coverage, (v) => formatPct(v))}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="w-full overflow-x-auto border border-[#E5DFD3] rounded-xl bg-[#FCFBF8]">
          <table className="w-full min-w-[760px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#E5DFD3] bg-[#F7F4ED]">
                {level === 'centre' && (
                  <th scope="col" className="py-2.5 pl-2.5 pr-1.5 w-8 text-[11px] font-semibold uppercase tracking-wider text-[#646058]">
                    Pin
                  </th>
                )}
                <th
                  scope="col"
                  aria-sort={sortState.key === 'name' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 sticky left-0 bg-[#F7F4ED] z-10"
                >
                  <SortHeaderButton {...headerSortProps} colKey="name" label="Batch" />
                </th>
                <th
                  scope="col"
                  aria-sort={sortState.key === 'officer' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5"
                >
                  <SortHeaderButton {...headerSortProps} colKey="officer" label="Field officer" />
                </th>
                <th
                  scope="col"
                  aria-sort={sortState.key === 'enrolled' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton {...headerSortProps} colKey="enrolled" label="Enrolled" alignRight />
                </th>
                <th
                  scope="col"
                  aria-sort={sortState.key === 'attendance' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton {...headerSortProps} colKey="attendance" label="Attendance" alignRight />
                </th>
                <th
                  scope="col"
                  aria-sort={sortState.key === 'completion' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton {...headerSortProps} colKey="completion" label="Completion" alignRight />
                </th>
                <th
                  scope="col"
                  aria-sort={sortState.key === 'coverage' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton {...headerSortProps} colKey="coverage" label="Surveys done/due" alignRight />
                </th>
                <th
                  scope="col"
                  aria-sort={sortState.key === 'lastData' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton {...headerSortProps} colKey="lastData" label="Last data" alignRight />
                </th>
              </tr>
            </thead>
            <tbody>
              {/* Pinned Parent Total Row */}
              <tr
                data-testid="pinned-parent-row"
                className="border-b-2 border-[#D5CEC0] bg-[#EFECE3] font-semibold text-[#181D24]"
              >
                {level === 'centre' && <td className="py-3 pl-3 pr-2 text-[#646058]">—</td>}
                <td className="py-3 px-3 sticky left-0 bg-[#EFECE3] z-10 whitespace-nowrap">
                  {batchData.parentRow.label}
                </td>
                <td className="py-3 px-3 text-[#48443D] font-normal">
                  {batchData.parentRow.officerLabel}
                </td>
                <td className="py-3 px-3 text-right tabular-nums">
                  {formatCount(batchData.parentRow.enrolled.value)}
                </td>
                <td className="py-3 px-3 text-right tabular-nums">
                  {formatMetricResult(batchData.parentRow.attendance, (v) => formatPct(v))}
                </td>
                <td className="py-3 px-3 text-right tabular-nums">
                  <div>{formatMetricResult(batchData.parentRow.completion, (v) => formatPct(v))}</div>
                  <div className="text-[10px] font-normal text-[#646058]">
                    {formatCount(batchData.parentRow.completion.numerator)} completed
                  </div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums">
                  {batchData.parentRow.coverage.status === 'ok' ? (
                    <>
                      <div>{formatPct(batchData.parentRow.coverage.value!)}</div>
                      <div className="text-[10px] font-normal text-[#646058]">
                        {formatCount(batchData.parentRow.coverage.numerator)} /{' '}
                        {formatCount(batchData.parentRow.coverage.denominator)}
                      </div>
                    </>
                  ) : (
                    formatMetricResult(batchData.parentRow.coverage, (v) => formatPct(v))
                  )}
                </td>
                <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                  <span>{formatShortDate(batchData.parentRow.lastDataIso)}</span>
                  {batchData.parentRow.staleDays > 14 && (
                    <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-[#EFECE4] border border-[#D5CEC0] text-[#48443D]">
                      {batchData.parentRow.staleDays}d
                    </span>
                  )}
                </td>
              </tr>

              {/* Child Batch Rows */}
              {pagedBatches.map((row) => {
                const isPinned = pinnedIds.includes(row.id);
                const disablePin = !isPinned && pinnedIds.length >= 3;
                return (
                  <tr
                    key={row.id}
                    data-testid={`area-row-${row.id}`}
                    className="group border-b border-[#E5DFD3] last:border-b-0 hover:bg-[#F7F4ED] transition-colors"
                  >
                    {level === 'centre' && (
                      <td className="py-2.5 pl-2.5 pr-1.5">
                        <input
                          type="checkbox"
                          checked={isPinned}
                          disabled={disablePin}
                          aria-label={`Compare ${row.label}`}
                          onChange={() => togglePin(row.id)}
                          className="rounded border-[#D5CEC0] text-[#0B4A7D] focus:ring-[#0B4A7D] cursor-pointer disabled:opacity-35"
                        />
                      </td>
                    )}
                    <td className="py-2.5 px-2.5 sticky left-0 bg-[#FCFBF8] group-hover:bg-[#F7F4ED] transition-colors whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => row.drillPlace && drillToPlace(row.drillPlace)}
                        className="font-medium text-[#0B4A7D] hover:underline text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded"
                      >
                        {row.label}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-[#48443D] whitespace-nowrap">
                      {row.officerLabel}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-medium text-[#181D24]">
                      {formatCount(row.enrolled.value)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#181D24]">
                      {formatMetricResult(row.attendance, (v) => formatPct(v))}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#181D24]">
                      {formatMetricResult(row.completion, (v) => formatPct(v))}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#181D24]">
                      {row.coverage.status === 'ok' ? (
                        <div>
                          <span>{formatPct(row.coverage.value!)}</span>{' '}
                          <span className="text-[11px] text-[#646058]">
                            ({formatCount(row.coverage.numerator)}/{formatCount(row.coverage.denominator)})
                          </span>
                        </div>
                      ) : (
                        <span className="text-[#646058]">
                          {formatMetricResult(row.coverage, (v) => formatPct(v))}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-[#48443D] whitespace-nowrap">
                      {formatShortDate(row.lastDataIso)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination for Batches */}
        {level === 'centre' && totalBatches > BATCHES_PAGE_SIZE && (
          <div className="flex items-center justify-between text-xs text-[#646058] px-1">
            <span className="tabular-nums">
              {safePage * BATCHES_PAGE_SIZE + 1}–
              {Math.min((safePage + 1) * BATCHES_PAGE_SIZE, totalBatches)} of {totalBatches} batches
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setBatchPage((p) => Math.max(0, p - 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] text-[#181D24] disabled:opacity-40 hover:border-[#0B4A7D] cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <ChevronLeft size={13} aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setBatchPage((p) => Math.min(totalPages - 1, p + 1))}
                className="px-2.5 py-1 rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] text-[#181D24] disabled:opacity-40 hover:border-[#0B4A7D] cursor-pointer disabled:cursor-not-allowed flex items-center gap-1"
              >
                <span>Next</span>
                <ChevronRight size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Render Area Table (States, Districts, Blocks, Centres)
  if (!areaData) return null;
  const { parentRow, children } = areaData;
  const pinnedComparisonRows = children.filter((r) => pinnedIds.includes(r.id));
  const moneyUntracked = hasUntrackedMoneyFilter(pulseFilters);
  const levelColumnTitle =
    level === 'india'
      ? 'State'
      : level === 'state'
      ? 'District'
      : level === 'district'
      ? 'Block or zone'
      : 'Centre';

  const renderSuccessCell = (res: MetricResult, isEmptyArea: boolean) => {
    if (isEmptyArea) return <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>;
    if (res.status === 'ok' && res.value !== null) {
      return (
        <div className="tabular-nums">
          <span>{formatPct(res.value)}</span>
          <div className="text-[10px] font-normal text-[#646058]">
            {formatCount(res.numerator)} of {formatCount(res.denominator)} due
          </div>
        </div>
      );
    }
    return (
      <span className="text-[#646058]">
        {formatMetricResult(res, (v) => formatPct(v))}
      </span>
    );
  };

  const renderCostCell = (res: MetricResult, isEmptyArea: boolean) => {
    if (moneyUntracked) return <span className="text-[#646058]">{STATE_LABELS.notTracked}</span>;
    if (isEmptyArea) return <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>;
    if (res.status === 'ok' && res.value !== null) {
      return (
        <div className="tabular-nums">
          <span>{formatInrExact(res.value)}</span>
          <div className="text-[10px] font-normal text-[#646058]">Cohort 1</div>
        </div>
      );
    }
    return (
      <span className="text-[#646058]">
        {formatMetricResult(res, formatInrExact)}
      </span>
    );
  };

  return (
    <div id="pulse-area-table" className="space-y-3">
      {/* Pinned Sibling Comparison Strip (up to 3 rows) */}
      {pinnedComparisonRows.length > 0 && (
        <div
          data-testid="pinned-comparison-panel"
          className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] p-4 space-y-3"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#181D24]">
              Comparison ({pinnedComparisonRows.length}/3)
            </span>
            <button
              type="button"
              onClick={() => setPinnedIds([])}
              className="text-[#0B4A7D] hover:underline flex items-center gap-1 cursor-pointer"
            >
              <X size={12} aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5DFD3]">
            {pinnedComparisonRows.map((item) => (
              <div key={item.id} className="pt-2 sm:pt-0 sm:pl-3 first:sm:pl-0 first:pt-0 space-y-1.5 text-xs">
                <div className="font-semibold text-[#181D24]">{item.label}</div>
                <div className="grid grid-cols-2 gap-1 tabular-nums text-[11px]">
                  <span className="text-[#646058]">Enrolled</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatCount(item.enrolled.value)}
                  </span>
                  <span className="text-[#646058]">Completion</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatMetricResult(item.completion, (v) => formatPct(v))}
                  </span>
                  <span className="text-[#646058]">Coverage</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatMetricResult(item.coverage, (v) => formatPct(v))}
                  </span>
                  {showMicroCol && (
                    <>
                      <span className="text-[#646058]">
                        {showLitCol ? 'Micro-skilling' : 'Met success mark'}
                      </span>
                      <span className="text-right font-medium text-[#181D24]">
                        {formatMetricResult(item.successMs, (v) => formatPct(v))}
                      </span>
                    </>
                  )}
                  {showLitCol && (
                    <>
                      <span className="text-[#646058]">
                        {showMicroCol ? 'Literacy' : 'Met success mark'}
                      </span>
                      <span className="text-right font-medium text-[#181D24]">
                        {formatMetricResult(item.successLit, (v) => formatPct(v))}
                      </span>
                    </>
                  )}
                  {showCostCols && (
                    <>
                      <span className="text-[#646058]">Cost / success</span>
                      <span className="text-right font-medium text-[#181D24]">
                        {moneyUntracked
                          ? STATE_LABELS.notTracked
                          : showMicroCol && !showLitCol
                          ? formatMetricResult(item.costMs, formatInrExact)
                          : showLitCol && !showMicroCol
                          ? formatMetricResult(item.costLit, formatInrExact)
                          : `${formatMetricResult(item.costMs, formatInrExact)} · ${formatMetricResult(item.costLit, formatInrExact)}`}
                      </span>
                    </>
                  )}
                  <span className="text-[#646058]">Open flags</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatCount(item.flags.value)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Full-Width Area Table */}
      <div className="w-full overflow-x-auto border border-[#E5DFD3] rounded-xl bg-[#FCFBF8]">
        <table className="w-full min-w-[820px] text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#E5DFD3] bg-[#F7F4ED]">
              <th scope="col" className="py-2.5 pl-2.5 pr-1.5 w-8 text-[11px] font-semibold uppercase tracking-wider text-[#646058]">
                Pin
              </th>
              <th
                scope="col"
                aria-sort={sortState.key === 'name' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="py-2.5 px-2.5 sticky left-0 bg-[#F7F4ED] z-10"
              >
                <SortHeaderButton {...headerSortProps} colKey="name" label={levelColumnTitle} />
              </th>
              <th
                scope="col"
                aria-sort={sortState.key === 'enrolled' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="py-2.5 px-2.5 text-right"
              >
                <SortHeaderButton {...headerSortProps} colKey="enrolled" label="Enrolled" alignRight />
              </th>
              <th
                scope="col"
                aria-sort={sortState.key === 'completion' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="py-2.5 px-2.5 text-right"
              >
                <SortHeaderButton {...headerSortProps} colKey="completion" label="Completion" alignRight />
              </th>
              <th
                scope="col"
                aria-sort={sortState.key === 'coverage' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="py-2.5 px-2.5 text-right"
              >
                <SortHeaderButton {...headerSortProps} colKey="coverage" label="Coverage" alignRight />
              </th>

              {showMicroCol && (
                <th
                  scope="col"
                  aria-sort={sortState.key === 'successMs' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton
                    {...headerSortProps}
                    colKey="successMs"
                    label={showLitCol ? 'Success · Micro' : 'Met success mark'}
                    alignRight
                  />
                </th>
              )}

              {showLitCol && (
                <th
                  scope="col"
                  aria-sort={sortState.key === 'successLit' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton
                    {...headerSortProps}
                    colKey="successLit"
                    label={showMicroCol ? 'Success · Literacy' : 'Met success mark'}
                    alignRight
                  />
                </th>
              )}

              <th
                scope="col"
                aria-sort={sortState.key === 'vsParent' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="py-2.5 px-2.5 text-right"
              >
                <SortHeaderButton {...headerSortProps} colKey="vsParent" label="vs parent" alignRight />
              </th>

              {showCostCols && showMicroCol && (
                <th
                  scope="col"
                  aria-sort={sortState.key === 'costMs' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton
                    {...headerSortProps}
                    colKey="costMs"
                    label={showLitCol ? 'Cost / success · Micro' : 'Cost per success'}
                    alignRight
                  />
                </th>
              )}

              {showCostCols && showLitCol && (
                <th
                  scope="col"
                  aria-sort={sortState.key === 'costLit' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                  className="py-2.5 px-2.5 text-right"
                >
                  <SortHeaderButton
                    {...headerSortProps}
                    colKey="costLit"
                    label={showMicroCol ? 'Cost / success · Literacy' : 'Cost per success'}
                    alignRight
                  />
                </th>
              )}

              <th
                scope="col"
                aria-sort={sortState.key === 'flags' ? (sortState.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className="py-2.5 px-2.5 text-right"
              >
                <SortHeaderButton {...headerSortProps} colKey="flags" label="Flags" alignRight />
              </th>
            </tr>
          </thead>

          <tbody>
            {/* Pinned Parent Total Row (Check 9: equals headline figures for that place) */}
            <tr
              data-testid="pinned-parent-row"
              className="border-b-2 border-[#D5CEC0] bg-[#EFECE3] font-semibold text-[#181D24]"
            >
              <td className="py-3 pl-3 pr-2 text-[#646058]">—</td>
              <td className="py-3 px-3 sticky left-0 bg-[#EFECE3] z-10 whitespace-nowrap">
                {parentRow.label}
              </td>
              <td className="py-3 px-3 text-right tabular-nums">
                {formatCount(parentRow.enrolled.value)}
              </td>
              <td className="py-3 px-3 text-right tabular-nums">
                <div>{formatMetricResult(parentRow.completion, (v) => formatPct(v))}</div>
                <div className="text-[10px] font-normal text-[#646058]">
                  {formatCount(parentRow.completion.numerator)} completed
                </div>
              </td>
              <td className="py-3 px-3 text-right tabular-nums">
                <div>{formatMetricResult(parentRow.coverage, (v) => formatPct(v))}</div>
                <div className="text-[10px] font-normal text-[#646058]">
                  {formatCount(parentRow.coverage.numerator)} followed up
                </div>
              </td>
              {showMicroCol && (
                <td className="py-3 px-3 text-right">
                  {renderSuccessCell(parentRow.successMs, false)}
                </td>
              )}
              {showLitCol && (
                <td className="py-3 px-3 text-right">
                  {renderSuccessCell(parentRow.successLit, false)}
                </td>
              )}
              <td className="py-3 px-3 text-right tabular-nums text-[#646058]">—</td>
              {showCostCols && showMicroCol && (
                <td className="py-3 px-3 text-right">
                  {renderCostCell(parentRow.costMs, false)}
                </td>
              )}
              {showCostCols && showLitCol && (
                <td className="py-3 px-3 text-right">
                  {renderCostCell(parentRow.costLit, false)}
                </td>
              )}
              <td className="py-3 px-3 text-right tabular-nums">
                {formatCount(parentRow.flags.value)}
              </td>
            </tr>

            {/* Child Rows */}
            {children.map((row) => {
              const isPinned = pinnedIds.includes(row.id);
              const disablePin = !isPinned && pinnedIds.length >= 3;

              return (
                <tr
                  key={row.id}
                  data-testid={`area-row-${row.id}`}
                  className={`group border-b border-[#E5DFD3] last:border-b-0 transition-colors ${
                    row.isUnreached ? 'bg-[#F7F4ED]/60' : 'hover:bg-[#F7F4ED]'
                  }`}
                >
                  <td className="py-2.5 pl-2.5 pr-1.5">
                    {row.isUnreached ? (
                      <span className="text-[#646058]">—</span>
                    ) : (
                      <input
                        type="checkbox"
                        checked={isPinned}
                        disabled={disablePin}
                        aria-label={`Compare ${row.label}`}
                        onChange={() => togglePin(row.id)}
                        className="rounded border-[#D5CEC0] text-[#0B4A7D] focus:ring-[#0B4A7D] cursor-pointer disabled:opacity-35"
                      />
                    )}
                  </td>
                  <td
                    className={`py-2.5 px-2.5 sticky left-0 z-10 whitespace-nowrap transition-colors ${
                      row.isUnreached
                        ? 'bg-[#F7F4ED]'
                        : 'bg-[#FCFBF8] group-hover:bg-[#F7F4ED]'
                    }`}
                  >
                    {row.isUnreached ? (
                      <div>
                        <span className="font-medium text-[#181D24]">{row.label}</span>
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-[#EFECE4] border border-[#D5CEC0] text-[10px] font-medium text-[#48443D]">
                          Estimate
                        </span>
                        <div className="text-[11px] text-[#646058] tabular-nums">
                          {formatCount(row.unreachedEstimate)} unreached
                        </div>
                      </div>
                    ) : (
                      <div>
                        <button
                          type="button"
                          onClick={() => row.drillPlace && drillToPlace(row.drillPlace)}
                          className="font-medium text-[#0B4A7D] hover:underline text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded"
                        >
                          {row.label}
                        </button>
                        {row.subLabel && (
                          <div className="text-[10px] text-[#646058]">{row.subLabel}</div>
                        )}
                      </div>
                    )}
                  </td>

                  <td className="py-2.5 px-3 text-right tabular-nums font-medium text-[#181D24]">
                    {row.isUnreached ? '0' : formatCount(row.enrolled.value)}
                  </td>

                  <td className="py-2.5 px-3 text-right tabular-nums text-[#181D24]">
                    {row.isUnreached ? (
                      <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>
                    ) : (
                      formatMetricResult(row.completion, (v) => formatPct(v))
                    )}
                  </td>

                  <td className="py-2.5 px-3 text-right tabular-nums text-[#181D24]">
                    {row.isUnreached ? (
                      <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>
                    ) : (
                      formatMetricResult(row.coverage, (v) => formatPct(v))
                    )}
                  </td>

                  {showMicroCol && (
                    <td className="py-2.5 px-3 text-right text-[#181D24]">
                      {renderSuccessCell(row.successMs, row.isUnreached)}
                    </td>
                  )}

                  {showLitCol && (
                    <td className="py-2.5 px-3 text-right text-[#181D24]">
                      {renderSuccessCell(row.successLit, row.isUnreached)}
                    </td>
                  )}

                  <td className="py-2.5 px-3 text-right text-[#181D24]">
                    {row.isUnreached ? (
                      <span className="text-[#646058]">—</span>
                    ) : (
                      renderVsParentCell(
                        row.vsParentMs,
                        row.vsParentLit,
                        showMicroCol,
                        showLitCol,
                        row.successMs,
                        row.successLit
                      )
                    )}
                  </td>

                  {showCostCols && showMicroCol && (
                    <td className="py-2.5 px-3 text-right text-[#181D24]">
                      {renderCostCell(row.costMs, row.isUnreached)}
                    </td>
                  )}

                  {showCostCols && showLitCol && (
                    <td className="py-2.5 px-3 text-right text-[#181D24]">
                      {renderCostCell(row.costLit, row.isUnreached)}
                    </td>
                  )}

                  <td className="py-2.5 px-3 text-right tabular-nums text-[#181D24]">
                    {row.isUnreached ? '0' : formatCount(row.flags.value)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
