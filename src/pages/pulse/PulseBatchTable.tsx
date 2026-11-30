import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Download, X } from 'lucide-react';
import { FLAG_RULES } from '../../data/config';
import type { Woman } from '../../data/generate';
import type { MetricResult } from '../../data/metrics';
import { type ResolvedPlace, useFilters } from '../../state/filters';
import { type BatchSummaryRow, buildBatchRowsModel } from './pulseAreas';
import { buildBatchCsv, downloadCsv } from './pulseCsv';
import { getStatusBadgeClass } from './statusStyles';
import { STATE_LABELS, formatCount, formatMetricResult, formatPct, formatShortDate } from './format';

export type BatchSortKey =
  | 'name'
  | 'officer'
  | 'enrolled'
  | 'attendance'
  | 'completion'
  | 'coverage';

export interface BatchSortState {
  key: BatchSortKey;
  dir: 'asc' | 'desc';
}

interface PulseBatchTableProps {
  scopedParentWomen: readonly Woman[];
  resolvedPlace: ResolvedPlace;
  effectiveCentreId: string | null;
  sortState: BatchSortState;
  onSortChange: (next: BatchSortState) => void;
}

const BATCHES_PAGE_SIZE = 25;

function getNum(res: MetricResult): number | null {
  return res.status === 'ok' && res.value !== null ? res.value : null;
}

function compareNums(a: number | null, b: number | null, dir: 'asc' | 'desc'): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return dir === 'asc' ? a - b : b - a;
}

const SortButton: React.FC<{
  colKey: BatchSortKey;
  label: string;
  alignRight?: boolean;
  sortState: BatchSortState;
  onSort: (k: BatchSortKey) => void;
}> = ({ colKey, label, alignRight = false, sortState, onSort }) => {
  const active = sortState.key === colKey;
  return (
    <button
      type="button"
      onClick={() => onSort(colKey)}
      className={`inline-flex items-center gap-1 font-semibold text-[11px] uppercase tracking-wider cursor-pointer hover:text-[#0B4A7D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded whitespace-nowrap ${
        active ? 'text-[#0B4A7D]' : 'text-[#646058]'
      } ${alignRight ? 'justify-end ml-auto' : ''}`}
    >
      <span>{label}</span>
      {active ? (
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

export const PulseBatchTable: React.FC<PulseBatchTableProps> = ({
  scopedParentWomen,
  resolvedPlace,
  effectiveCentreId,
  sortState,
  onSortChange,
}) => {
  const { place, filters, hasActiveFilters, drillToPlace, resetFilters, breadcrumbs } = useFilters();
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
      return {
        key: scopeKey,
        ids: typeof updater === 'function' ? updater(current) : updater,
      };
    });
  };

  const setBatchPage = (updater: number | ((prev: number) => number)) => {
    setPageState((prev) => {
      const current = prev.key === scopeKey ? prev.page : 0;
      return {
        key: scopeKey,
        page: typeof updater === 'function' ? updater(current) : updater,
      };
    });
  };

  const batchModel = useMemo(() => {
    const raw = buildBatchRowsModel(
      scopedParentWomen,
      resolvedPlace,
      effectiveCentreId,
      filters.cohorts,
      hasActiveFilters
    );
    const sorted = [...raw.children].sort((a: BatchSummaryRow, b: BatchSummaryRow) => {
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
          return compareNums(getNum(a.enrolled), getNum(b.enrolled), dir);
        case 'attendance':
          return compareNums(getNum(a.attendance), getNum(b.attendance), dir);
        case 'completion':
          return compareNums(getNum(a.completion), getNum(b.completion), dir);
        case 'coverage':
          return compareNums(getNum(a.coverage), getNum(b.coverage), dir);
      }
    });
    return { parentRow: raw.parentRow, children: sorted };
  }, [
    scopedParentWomen,
    resolvedPlace,
    effectiveCentreId,
    filters.cohorts,
    hasActiveFilters,
    sortState,
  ]);

  const toggleSort = (key: BatchSortKey) => {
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

  const totalBatches = batchModel.children.length;
  const totalPages = Math.max(1, Math.ceil(totalBatches / BATCHES_PAGE_SIZE));
  const safePage = Math.min(batchPage, totalPages - 1);
  const pagedBatches = batchModel.children.slice(
    safePage * BATCHES_PAGE_SIZE,
    (safePage + 1) * BATCHES_PAGE_SIZE
  );
  const pinnedComparisonRows = batchModel.children.filter((r) => pinnedIds.includes(r.id));

  const renderCoverage = (row: BatchSummaryRow) => {
    const cov = row.coverage;
    if (cov.status === 'ok' && cov.value !== null) {
      return (
        <span
          className={getStatusBadgeClass(row.coverageStatus.tone)}
          title={`${formatPct(cov.value)} · Last data ${formatShortDate(row.lastDataIso)}`}
        >
          {row.coverageStatus.symbol && (
            <span aria-hidden="true">{row.coverageStatus.symbol}</span>
          )}
          <span>
            {formatCount(cov.numerator)}/{formatCount(cov.denominator)}
          </span>
        </span>
      );
    }
    return (
      <span className="text-[#646058]">
        {formatMetricResult(cov, (v) => formatPct(v))}
      </span>
    );
  };

  // All batches in the current sort order, across every page
  const handleExportCsv = () => {
    const csv = buildBatchCsv({
      meta: { placePath: breadcrumbs.map((b) => b.label).join(' > '), filters },
      parentRow: batchModel.parentRow,
      rows: batchModel.children,
    });
    downloadCsv(`pulse-${(place ?? 'india').replace(/\//g, '-')}-batches-simulated.csv`, csv);
  };

  return (
    <div id="pulse-area-table" className="space-y-3">
      <div className="flex justify-end">
        <button
          type="button"
          data-testid="export-csv"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] px-2.5 py-1 text-xs font-medium text-[#0B4A7D] hover:border-[#0B4A7D] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
        >
          <Download size={13} aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>
      {/* Pinned Sibling Comparison Strip (up to 3 batches) */}
      {pinnedComparisonRows.length > 0 && (
        <div
          data-testid="pinned-comparison-panel"
          className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] p-3.5 space-y-2.5"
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 divide-y md:divide-y-0 md:divide-x divide-[#E5DFD3]">
            {pinnedComparisonRows.map((item) => (
              <div
                key={item.id}
                className="pt-2 md:pt-0 md:pl-3 first:md:pl-0 first:pt-0 space-y-1 text-xs"
              >
                <div className="font-semibold text-[#181D24]">{item.label}</div>
                <div className="text-[11px] text-[#646058]">{item.officerLabel}</div>
                <div className="grid grid-cols-2 gap-1 tabular-nums text-[11px]">
                  <span className="text-[#646058]">Women</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatCount(item.enrolled.value)}
                  </span>
                  <span className="text-[#646058]">Attendance</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatMetricResult(item.attendance, (v) => formatPct(v))}
                  </span>
                  <span className="text-[#646058]">Completion</span>
                  <span className="text-right font-medium">
                    <span className={getStatusBadgeClass(item.completionStatus.tone)}>
                      {item.completionStatus.symbol && (
                        <span aria-hidden="true">{item.completionStatus.symbol}</span>
                      )}
                      <span>
                        {formatMetricResult(item.completion, (v) => formatPct(v))}
                      </span>
                    </span>
                  </span>
                  <span className="text-[#646058]">Surveys done/due</span>
                  <span className="text-right">{renderCoverage(item)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desktop 6-Column Batch Table (no sideways scroll at >= 1280px, rows <= 48px) */}
      <div className="hidden lg:block w-full max-h-[calc(100vh-300px)] overflow-y-auto overflow-x-hidden border border-[#E5DFD3] rounded-xl bg-[#FCFBF8]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="h-[38px] border-b border-[#E5DFD3] bg-[#F7F4ED]">
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'name'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2"
              >
                <SortButton colKey="name" label="Batch" sortState={sortState} onSort={toggleSort} />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'officer'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2"
              >
                <SortButton
                  colKey="officer"
                  label="Field officer"
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'enrolled'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortButton
                  colKey="enrolled"
                  label="Women"
                  alignRight
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'attendance'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortButton
                  colKey="attendance"
                  label="Attendance"
                  alignRight
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'completion'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortButton
                  colKey="completion"
                  label="Completion"
                  alignRight
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'coverage'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortButton
                  colKey="coverage"
                  label="Surveys done/due"
                  alignRight
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
            </tr>
          </thead>

          <tbody>
            {/* Sticky Pinned Parent Row */}
            <tr
              data-testid="pinned-parent-row"
              className="h-11 font-semibold text-[#181D24]"
            >
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 whitespace-nowrap">
                <div className="flex items-center gap-2">
                  <span>{batchModel.parentRow.label}</span>
                  {batchModel.parentRow.staleDays > FLAG_RULES.noRecentDataDaysLimit && (
                    <span
                      className="px-1.5 py-0.5 rounded bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)] text-[10px] font-semibold"
                      title={`Last sync ${formatShortDate(batchModel.parentRow.lastDataIso)}`}
                    >
                      ● {batchModel.parentRow.staleDays}d sync
                    </span>
                  )}
                </div>
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-[#48443D] font-normal whitespace-nowrap">
                {batchModel.parentRow.officerLabel}
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums">
                {formatCount(batchModel.parentRow.enrolled.value)}
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums">
                {formatMetricResult(batchModel.parentRow.attendance, (v) => formatPct(v))}
              </td>
              <td
                className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums"
                title={`${formatCount(batchModel.parentRow.completion.numerator)} completed`}
              >
                <span className={getStatusBadgeClass(batchModel.parentRow.completionStatus.tone)}>
                  {batchModel.parentRow.completionStatus.symbol && (
                    <span aria-hidden="true">
                      {batchModel.parentRow.completionStatus.symbol}
                    </span>
                  )}
                  <span>
                    {formatMetricResult(batchModel.parentRow.completion, (v) =>
                      formatPct(v)
                    )}
                  </span>
                </span>
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums">
                {renderCoverage(batchModel.parentRow)}
              </td>
            </tr>

            {/* Batch Rows (<= 48px high) */}
            {pagedBatches.map((row) => {
              const isPinned = pinnedIds.includes(row.id);
              const disablePin = !isPinned && pinnedIds.length >= 3;
              return (
                <tr
                  key={row.id}
                  data-testid={`area-row-${row.id}`}
                  className="h-11 border-b border-[#E5DFD3] last:border-b-0 hover:bg-[#F7F4ED] transition-colors"
                >
                  <td className="px-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      {resolvedPlace.level !== 'batch' && (
                        <input
                          type="checkbox"
                          checked={isPinned}
                          disabled={disablePin}
                          aria-label={`Compare ${row.label}`}
                          onChange={() => togglePin(row.id)}
                          className="rounded border-[#D5CEC0] text-[#0B4A7D] focus:ring-[#0B4A7D] cursor-pointer disabled:opacity-35 flex-shrink-0"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => row.drillPlace && drillToPlace(row.drillPlace)}
                        className="font-medium text-[#0B4A7D] hover:underline text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded"
                      >
                        {row.label}
                      </button>
                    </div>
                  </td>
                  <td className="px-3 text-[#48443D] whitespace-nowrap">
                    {row.officerLabel}
                  </td>
                  <td className="px-3 text-right tabular-nums font-medium text-[#181D24]">
                    {formatCount(row.enrolled.value)}
                  </td>
                  <td className="px-3 text-right tabular-nums text-[#181D24]">
                    {formatMetricResult(row.attendance, (v) => formatPct(v))}
                  </td>
                  <td
                    className="px-3 text-right tabular-nums"
                    title={`${formatCount(row.completion.numerator)} of ${formatCount(
                      row.completion.denominator
                    )} completed`}
                  >
                    <span className={getStatusBadgeClass(row.completionStatus.tone)}>
                      {row.completionStatus.symbol && (
                        <span aria-hidden="true">{row.completionStatus.symbol}</span>
                      )}
                      <span>
                        {formatMetricResult(row.completion, (v) => formatPct(v))}
                      </span>
                    </span>
                  </td>
                  <td className="px-3 text-right tabular-nums">{renderCoverage(row)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile (< 1024px) Stacked Cards */}
      <div className="lg:hidden space-y-2.5">
        <div
          data-testid="mobile-pinned-parent-card"
          className="rounded-xl border border-[#D5CEC0] bg-[#EFECE3] p-3 text-xs space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#181D24]">{batchModel.parentRow.label}</span>
            <span className="text-[#48443D]">{batchModel.parentRow.officerLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 tabular-nums text-[11px]">
            <span className="text-[#646058]">Women</span>
            <span className="text-right font-semibold text-[#181D24]">
              {formatCount(batchModel.parentRow.enrolled.value)}
            </span>
            <span className="text-[#646058]">Attendance</span>
            <span className="text-right text-[#181D24]">
              {formatMetricResult(batchModel.parentRow.attendance, (v) => formatPct(v))}
            </span>
            <span className="text-[#646058]">Completion</span>
            <span className="text-right">
              <span className={getStatusBadgeClass(batchModel.parentRow.completionStatus.tone)}>
                {batchModel.parentRow.completionStatus.symbol && (
                  <span aria-hidden="true">
                    {batchModel.parentRow.completionStatus.symbol}
                  </span>
                )}
                <span>
                  {formatMetricResult(batchModel.parentRow.completion, (v) => formatPct(v))}
                </span>
              </span>
            </span>
            <span className="text-[#646058]">Surveys done/due</span>
            <span className="text-right">{renderCoverage(batchModel.parentRow)}</span>
          </div>
        </div>

        {pagedBatches.map((row) => {
          const isPinned = pinnedIds.includes(row.id);
          const disablePin = !isPinned && pinnedIds.length >= 3;
          return (
            <div
              key={row.id}
              data-testid={`mobile-area-card-${row.id}`}
              className="rounded-xl border border-[#E5DFD3] bg-[#FCFBF8] p-3 text-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {resolvedPlace.level !== 'batch' && (
                    <input
                      type="checkbox"
                      checked={isPinned}
                      disabled={disablePin}
                      aria-label={`Compare ${row.label}`}
                      onChange={() => togglePin(row.id)}
                      className="rounded border-[#D5CEC0] text-[#0B4A7D]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => row.drillPlace && drillToPlace(row.drillPlace)}
                    className="font-semibold text-[#0B4A7D] hover:underline truncate cursor-pointer"
                  >
                    {row.label}
                  </button>
                </div>
                <span className="text-[11px] text-[#646058] flex-shrink-0">
                  {row.officerLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 tabular-nums text-[11px]">
                <span className="text-[#646058]">Women</span>
                <span className="text-right font-medium text-[#181D24]">
                  {formatCount(row.enrolled.value)}
                </span>
                <span className="text-[#646058]">Attendance</span>
                <span className="text-right text-[#181D24]">
                  {formatMetricResult(row.attendance, (v) => formatPct(v))}
                </span>
                <span className="text-[#646058]">Completion</span>
                <span className="text-right">
                  <span className={getStatusBadgeClass(row.completionStatus.tone)}>
                    {row.completionStatus.symbol && (
                      <span aria-hidden="true">{row.completionStatus.symbol}</span>
                    )}
                    <span>
                      {formatMetricResult(row.completion, (v) => formatPct(v))}
                    </span>
                  </span>
                </span>
                <span className="text-[#646058]">Surveys done/due</span>
                <span className="text-right">{renderCoverage(row)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination for Batches */}
      {totalBatches > BATCHES_PAGE_SIZE && (
        <div className="flex items-center justify-between text-xs text-[#646058] px-1">
          <span className="tabular-nums">
            {safePage * BATCHES_PAGE_SIZE + 1}–
            {Math.min((safePage + 1) * BATCHES_PAGE_SIZE, totalBatches)} of {totalBatches}{' '}
            batches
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
};
