import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronRight,
  Download,
  X,
} from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import type { MetricResult } from '../../data/metrics';
import { useFilters } from '../../state/filters';
import {
  type AreaModel,
  type AreaSummaryRow,
  buildInlineExpandedRows,
} from './pulseAreas';
import { PulseBatchTable, type BatchSortState } from './PulseBatchTable';
import { PulseWomenTable } from './PulseWomenTable';
import { buildAreaCsv, downloadCsv } from './pulseCsv';
import { getFlagBadgeClass, getStatusBadgeClass } from './statusStyles';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatMetricResult,
  formatPct,
  formatPtsDelta,
} from './format';

export type AreaSortKey =
  | 'name'
  | 'flags'
  | 'enrolled'
  | 'completion'
  | 'coverage'
  | 'success'
  | 'cost';

export interface TableSortState {
  key: AreaSortKey;
  dir: 'asc' | 'desc';
}

interface PulseAreaTableProps {
  areaModel: AreaModel;
  allWomen: readonly Woman[];
  scopedParentWomen: readonly Woman[];
  showProgrammeSwitch: boolean;
  activeProgramme: ProgrammeId;
  onProgrammeChange: (next: ProgrammeId) => void;
  sortState: TableSortState;
  onSortChange: (next: TableSortState) => void;
  batchSortState: BatchSortState;
  onBatchSortChange: (next: BatchSortState) => void;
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

const SortHeaderButton: React.FC<{
  colKey: AreaSortKey;
  label: string;
  alignRight?: boolean;
  sortState: TableSortState;
  onSort: (colKey: AreaSortKey) => void;
}> = ({ colKey, label, alignRight = false, sortState, onSort }) => {
  const isActive = sortState.key === colKey;
  return (
    <button
      type="button"
      onClick={() => onSort(colKey)}
      className={`inline-flex items-center gap-1 font-semibold text-[11px] uppercase tracking-wider cursor-pointer hover:text-[#0B4A7D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded whitespace-nowrap ${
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
  areaModel,
  allWomen,
  scopedParentWomen,
  showProgrammeSwitch,
  activeProgramme,
  onProgrammeChange,
  sortState,
  onSortChange,
  batchSortState,
  onBatchSortChange,
}) => {
  const {
    place,
    resolvedPlace,
    filters,
    pulseFilters,
    hasActiveFilters,
    drillToPlace,
    resetFilters,
    breadcrumbs,
  } = useFilters();

  const scopeKey = `${place ?? 'india'}::${JSON.stringify(filters)}`;
  const [pinState, setPinState] = useState<{ key: string; ids: string[] }>({
    key: scopeKey,
    ids: [],
  });
  const [expandState, setExpandState] = useState<{ key: string; ids: string[] }>({
    key: scopeKey,
    ids: [],
  });

  const pinnedIds = useMemo(
    () => (pinState.key === scopeKey ? pinState.ids : []),
    [pinState, scopeKey]
  );
  const expandedIds = useMemo(
    () => (expandState.key === scopeKey ? expandState.ids : []),
    [expandState, scopeKey]
  );

  const setPinnedIds = (updater: string[] | ((prev: string[]) => string[])) => {
    setPinState((prev) => {
      const current = prev.key === scopeKey ? prev.ids : [];
      return {
        key: scopeKey,
        ids: typeof updater === 'function' ? updater(current) : updater,
      };
    });
  };

  const toggleExpand = (rowId: string) => {
    setExpandState((prev) => {
      const current = prev.key === scopeKey ? prev.ids : [];
      const nextIds = current.includes(rowId)
        ? current.filter((id) => id !== rowId)
        : [...current, rowId];
      return { key: scopeKey, ids: nextIds };
    });
  };

  const togglePin = (rowId: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(rowId)) return prev.filter((id) => id !== rowId);
      if (prev.length >= 3) return prev;
      return [...prev, rowId];
    });
  };

  const toggleSort = (key: AreaSortKey) => {
    if (sortState.key === key) {
      onSortChange({ key, dir: sortState.dir === 'asc' ? 'desc' : 'asc' });
    } else {
      onSortChange({
        key,
        dir: key === 'name' || key === 'cost' ? 'asc' : 'desc',
      });
    }
  };

  const isBatchTable = areaModel.displayChildrenKind === 'batches';

  const sortAreaRows = useMemo(() => {
    return (rows: AreaSummaryRow[]): AreaSummaryRow[] => {
      const reached = rows.filter((c) => !c.isUnreached);
      const unreached = rows.filter((c) => c.isUnreached);

      const sortedReached = [...reached].sort((a, b) => {
        const dir = sortState.dir;
        switch (sortState.key) {
          case 'name':
            return dir === 'asc'
              ? a.label.localeCompare(b.label)
              : b.label.localeCompare(a.label);
          case 'flags':
            return compareNullableNumbers(
              getNumericSortValue(a.flags),
              getNumericSortValue(b.flags),
              dir
            );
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
          case 'success': {
            const aRes = activeProgramme === 'micro-skilling' ? a.successMs : a.successLit;
            const bRes = activeProgramme === 'micro-skilling' ? b.successMs : b.successLit;
            return compareNullableNumbers(
              getNumericSortValue(aRes),
              getNumericSortValue(bRes),
              dir
            );
          }
          case 'cost': {
            const aRes = activeProgramme === 'micro-skilling' ? a.costMs : a.costLit;
            const bRes = activeProgramme === 'micro-skilling' ? b.costMs : b.costLit;
            return compareNullableNumbers(
              getNumericSortValue(aRes),
              getNumericSortValue(bRes),
              dir
            );
          }
        }
      });

      return [...sortedReached, ...unreached];
    };
  }, [sortState, activeProgramme]);

  const sortedChildren = useMemo(
    () => (isBatchTable ? [] : sortAreaRows(areaModel.children)),
    [areaModel.children, isBatchTable, sortAreaRows]
  );

  // Level 7: one batch lists its women (Section 9.3)
  if (resolvedPlace.level === 'batch' && resolvedPlace.batchId) {
    return (
      <PulseWomenTable
        women={scopedParentWomen}
        batchId={resolvedPlace.batchId}
        flags={areaModel.baselines.flags}
      />
    );
  }

  // Delegate batch levels to dedicated PulseBatchTable (6 columns)
  if (isBatchTable) {
    return (
      <PulseBatchTable
        scopedParentWomen={scopedParentWomen}
        resolvedPlace={resolvedPlace}
        effectiveCentreId={areaModel.effectiveCentreId}
        sortState={batchSortState}
        onSortChange={onBatchSortChange}
      />
    );
  }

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

  const { parentRow } = areaModel;
  // Section 9.3: 7 columns for States & Districts; 6 columns for Blocks & Centres
  const showCostCol =
    areaModel.displayLevel === 'india' || areaModel.displayLevel === 'state';
  const pinnedComparisonRows = sortedChildren.filter((r) => pinnedIds.includes(r.id));

  const renderSuccessCell = (row: AreaSummaryRow, isParent: boolean) => {
    if (row.isUnreached) {
      return <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>;
    }
    const res = activeProgramme === 'micro-skilling' ? row.successMs : row.successLit;
    const st =
      activeProgramme === 'micro-skilling' ? row.successMsStatus : row.successLitStatus;
    const vsParent =
      activeProgramme === 'micro-skilling' ? row.vsParentMs : row.vsParentLit;

    if (res.status !== 'ok' || res.value === null) {
      return (
        <span className="text-[#646058]">
          {formatMetricResult(res, (v) => formatPct(v))}
        </span>
      );
    }

    return (
      <div
        className="inline-flex items-baseline justify-end gap-1.5 tabular-nums whitespace-nowrap"
        title={`${formatCount(res.numerator)} of ${formatCount(res.denominator)} due`}
      >
        <span className={getStatusBadgeClass(st.tone)}>
          {st.symbol && <span aria-hidden="true">{st.symbol}</span>}
          <span>{formatPct(res.value)}</span>
        </span>
        {!isParent && vsParent !== null && (
          <span className="text-[11px] text-[#646058]">{formatPtsDelta(vsParent)}</span>
        )}
      </div>
    );
  };

  const renderCostCell = (row: AreaSummaryRow) => {
    if (areaModel.moneyUntracked || row.rowLevel === 'block' || row.rowLevel === 'centre') {
      return <span className="text-[#646058]">{STATE_LABELS.notTracked}</span>;
    }
    if (row.isUnreached) {
      return <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>;
    }
    const res = activeProgramme === 'micro-skilling' ? row.costMs : row.costLit;
    const st =
      activeProgramme === 'micro-skilling' ? row.costMsStatus : row.costLitStatus;

    if (res.status !== 'ok' || res.value === null) {
      return (
        <span className="text-[#646058]">
          {formatMetricResult(res, formatInrExact)}
        </span>
      );
    }
    return (
      <span
        className={`tabular-nums whitespace-nowrap ${getStatusBadgeClass(st.tone)}`}
        title={`${formatCount(res.denominator)} succeeded · Cohort 1`}
      >
        {st.symbol && <span aria-hidden="true">{st.symbol}</span>}
        <span>{formatInrExact(res.value)}</span>
      </span>
    );
  };

  const renderDataRow = (row: AreaSummaryRow, isExpandedChild: boolean) => {
    const isPinned = pinnedIds.includes(row.id);
    const disablePin = !isPinned && pinnedIds.length >= 3;
    const isExpanded = !isExpandedChild && expandedIds.includes(row.id);
    const expandedChildren = isExpanded
      ? sortAreaRows(
          buildInlineExpandedRows(
            row,
            allWomen,
            pulseFilters,
            areaModel.baselines,
            hasActiveFilters
          )
        )
      : [];

    return (
      <React.Fragment key={row.id}>
        <tr
          data-testid={`area-row-${row.id}`}
          className={`h-11 border-b border-[#E5DFD3] last:border-b-0 transition-colors ${
            row.isUnreached
              ? 'bg-[#F7F4ED]/65 hover:bg-[#F7F4ED]'
              : isExpandedChild
              ? 'bg-[#FCFBF8]/60 hover:bg-[#F7F4ED]'
              : 'hover:bg-[#F7F4ED]'
          }`}
        >
          {/* 1. Area (Pin checkbox + Expand chevron inside cell + Drill button) */}
          <td
            className={`px-3 whitespace-nowrap ${isExpandedChild ? 'pl-8' : ''}`}
          >
            {row.isUnreached ? (
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#181D24]">{row.label}</span>
                <span className="px-1.5 py-0.2 rounded bg-[#EFECE4] border border-[#D5CEC0] text-[10px] font-medium text-[#48443D]">
                  Estimate
                </span>
                <span className="text-[11px] text-[#646058] tabular-nums">
                  {formatCount(row.unreachedEstimate)} unreached
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                {!isExpandedChild && (
                  <input
                    type="checkbox"
                    checked={isPinned}
                    disabled={disablePin}
                    aria-label={`Compare ${row.label}`}
                    onChange={() => togglePin(row.id)}
                    className="rounded border-[#D5CEC0] text-[#0B4A7D] focus:ring-[#0B4A7D] cursor-pointer disabled:opacity-35 flex-shrink-0"
                  />
                )}
                {!isExpandedChild && row.hasExpandableChildren ? (
                  <button
                    type="button"
                    data-testid={`expand-${row.id}`}
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? `Collapse ${row.label}` : `Expand ${row.label}`}
                    onClick={() => toggleExpand(row.id)}
                    className="p-0.5 rounded text-[#646058] hover:text-[#181D24] hover:bg-[#EFECE3] cursor-pointer flex-shrink-0"
                  >
                    {isExpanded ? (
                      <ChevronDown size={13} aria-hidden="true" />
                    ) : (
                      <ChevronRight size={13} aria-hidden="true" />
                    )}
                  </button>
                ) : (
                  <span className="w-4 inline-block flex-shrink-0" aria-hidden="true" />
                )}
                <button
                  type="button"
                  onClick={() => row.drillPlace && drillToPlace(row.drillPlace)}
                  className="font-medium text-[#0B4A7D] hover:underline text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] rounded"
                  title={row.subLabel}
                >
                  {row.label}
                </button>
              </div>
            )}
          </td>

          {/* 2. Flags */}
          <td className="px-3 text-right tabular-nums">
            {row.isUnreached ? (
              <span className="text-[#646058]">—</span>
            ) : (
              <span className={getFlagBadgeClass(row.flagsRollup.status)}>
                <span aria-hidden="true">{row.flagsRollup.symbol}</span>
                <span>
                  {row.flagsRollup.count > 0
                    ? `${row.flagsRollup.count} inside`
                    : 'None'}
                </span>
              </span>
            )}
          </td>

          {/* 3. Women */}
          <td className="px-3 text-right tabular-nums font-medium text-[#181D24]">
            {row.isUnreached ? '0' : formatCount(row.enrolled.value)}
          </td>

          {/* 4. Completion */}
          <td
            className="px-3 text-right tabular-nums"
            title={
              row.isUnreached
                ? undefined
                : `${formatCount(row.completion.numerator)} of ${formatCount(
                    row.completion.denominator
                  )} completed`
            }
          >
            {row.isUnreached ? (
              <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>
            ) : (
              <span className={getStatusBadgeClass(row.completionStatus.tone)}>
                {row.completionStatus.symbol && (
                  <span aria-hidden="true">{row.completionStatus.symbol}</span>
                )}
                <span>{formatMetricResult(row.completion, (v) => formatPct(v))}</span>
              </span>
            )}
          </td>

          {/* 5. Follow-up */}
          <td
            className="px-3 text-right tabular-nums"
            title={
              row.isUnreached
                ? undefined
                : `${formatCount(row.coverage.numerator)} of ${formatCount(
                    row.coverage.denominator
                  )} due`
            }
          >
            {row.isUnreached ? (
              <span className="text-[#646058]">{STATE_LABELS.noProgramme}</span>
            ) : (
              <span className={getStatusBadgeClass(row.coverageStatus.tone)}>
                {row.coverageStatus.symbol && (
                  <span aria-hidden="true">{row.coverageStatus.symbol}</span>
                )}
                <span>{formatMetricResult(row.coverage, (v) => formatPct(v))}</span>
              </span>
            )}
          </td>

          {/* 6. Success */}
          <td className="px-3 text-right">{renderSuccessCell(row, false)}</td>

          {/* 7. Cost per success (States & Districts only) */}
          {showCostCol && (
            <td className="px-3 text-right">{renderCostCell(row)}</td>
          )}
        </tr>

        {isExpanded &&
          expandedChildren.map((childRow) => renderDataRow(childRow, true))}
      </React.Fragment>
    );
  };

  // Same rows, in the same order, as the table below (including expanded ones)
  const handleExportCsv = () => {
    const rows = sortedChildren.flatMap((row) => {
      const own = { row, inside: '' };
      if (!expandedIds.includes(row.id)) return [own];
      const inner = sortAreaRows(
        buildInlineExpandedRows(row, allWomen, pulseFilters, areaModel.baselines, hasActiveFilters)
      );
      return [own, ...inner.map((child) => ({ row: child, inside: row.label }))];
    });
    const csv = buildAreaCsv({
      meta: { placePath: breadcrumbs.map((b) => b.label).join(' > '), filters },
      parentRow,
      rows,
      programme: activeProgramme,
      showCost: showCostCol,
      moneyUntracked: areaModel.moneyUntracked,
    });
    downloadCsv(`pulse-${(place ?? 'india').replace(/\//g, '-')}-simulated.csv`, csv);
  };

  return (
    <div id="pulse-area-table" className="space-y-3 w-full">
      <div className="flex items-center justify-between gap-2">
        {/* Programme switch above table (when both programmes present; does not change filter) */}
        {showProgrammeSwitch ? (
          <div
            role="group"
            aria-label="Success and cost programme"
            className="inline-flex items-center rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] p-0.5 text-xs"
          >
            <button
              type="button"
              data-testid="table-programme-micro"
              onClick={() => onProgrammeChange('micro-skilling')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                activeProgramme === 'micro-skilling'
                  ? 'bg-[#0B4A7D] text-white'
                  : 'text-[#48443D] hover:text-[#181D24]'
              }`}
            >
              Micro-skilling
            </button>
            <button
              type="button"
              data-testid="table-programme-literacy"
              onClick={() => onProgrammeChange('literacy')}
              className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                activeProgramme === 'literacy'
                  ? 'bg-[#0B4A7D] text-white'
                  : 'text-[#48443D] hover:text-[#181D24]'
              }`}
            >
              Literacy
            </button>
          </div>
        ) : (
          <span />
        )}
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

      {/* Pinned Sibling Comparison Strip (up to 3 rows) */}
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
                <div className="grid grid-cols-2 gap-1 tabular-nums text-[11px]">
                  <span className="text-[#646058]">Flags</span>
                  <span className="text-right">
                    <span className={getFlagBadgeClass(item.flagsRollup.status)}>
                      {item.flagsRollup.label}
                    </span>
                  </span>
                  <span className="text-[#646058]">Women</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatCount(item.enrolled.value)}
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
                  <span className="text-[#646058]">Follow-up</span>
                  <span className="text-right font-medium">
                    <span className={getStatusBadgeClass(item.coverageStatus.tone)}>
                      {item.coverageStatus.symbol && (
                        <span aria-hidden="true">{item.coverageStatus.symbol}</span>
                      )}
                      <span>
                        {formatMetricResult(item.coverage, (v) => formatPct(v))}
                      </span>
                    </span>
                  </span>
                  <span className="text-[#646058]">Success</span>
                  <span className="text-right">{renderSuccessCell(item, true)}</span>
                  {showCostCol && (
                    <>
                      <span className="text-[#646058]">Cost per success</span>
                      <span className="text-right">{renderCostCell(item)}</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Desktop Full-Width Table: 6 or 7 cols, zero horizontal scroll at >= 1280px, sticky header & parent row */}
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
                <SortHeaderButton
                  colKey="name"
                  label="Area"
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'flags'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortHeaderButton
                  colKey="flags"
                  label="Flags"
                  alignRight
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
                <SortHeaderButton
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
                  sortState.key === 'completion'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortHeaderButton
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
                <SortHeaderButton
                  colKey="coverage"
                  label="Follow-up"
                  alignRight
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              <th
                scope="col"
                aria-sort={
                  sortState.key === 'success'
                    ? sortState.dir === 'asc'
                      ? 'ascending'
                      : 'descending'
                    : 'none'
                }
                className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
              >
                <SortHeaderButton
                  colKey="success"
                  label="Success"
                  alignRight
                  sortState={sortState}
                  onSort={toggleSort}
                />
              </th>
              {showCostCol && (
                <th
                  scope="col"
                  aria-sort={
                    sortState.key === 'cost'
                      ? sortState.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                  }
                  className="sticky top-0 z-20 bg-[#F7F4ED] px-3 py-2 text-right"
                >
                  <SortHeaderButton
                    colKey="cost"
                    label="Cost per success"
                    alignRight
                    sortState={sortState}
                    onSort={toggleSort}
                  />
                </th>
              )}
            </tr>
          </thead>

          <tbody>
            {/* Sticky Pinned Parent Row (Check 9: matches headline figures for that place) */}
            <tr
              data-testid="pinned-parent-row"
              className="h-11 font-semibold text-[#181D24]"
            >
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 whitespace-nowrap">
                {parentRow.label}
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums">
                <span className={getFlagBadgeClass(parentRow.flagsRollup.status)}>
                  <span aria-hidden="true">{parentRow.flagsRollup.symbol}</span>
                  <span>
                    {parentRow.flagsRollup.count > 0
                      ? `${parentRow.flagsRollup.count} inside`
                      : 'None'}
                  </span>
                </span>
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums">
                {formatCount(parentRow.enrolled.value)}
              </td>
              <td
                className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums"
                title={`${formatCount(parentRow.completion.numerator)} completed`}
              >
                <span className={getStatusBadgeClass(parentRow.completionStatus.tone)}>
                  {parentRow.completionStatus.symbol && (
                    <span aria-hidden="true">{parentRow.completionStatus.symbol}</span>
                  )}
                  <span>
                    {formatMetricResult(parentRow.completion, (v) => formatPct(v))}
                  </span>
                </span>
              </td>
              <td
                className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right tabular-nums"
                title={`${formatCount(parentRow.coverage.numerator)} followed up`}
              >
                <span className={getStatusBadgeClass(parentRow.coverageStatus.tone)}>
                  {parentRow.coverageStatus.symbol && (
                    <span aria-hidden="true">{parentRow.coverageStatus.symbol}</span>
                  )}
                  <span>
                    {formatMetricResult(parentRow.coverage, (v) => formatPct(v))}
                  </span>
                </span>
              </td>
              <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right">
                {renderSuccessCell(parentRow, true)}
              </td>
              {showCostCol && (
                <td className="sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-3 text-right">
                  {renderCostCell(parentRow)}
                </td>
              )}
            </tr>

            {sortedChildren.map((row) => renderDataRow(row, false))}
          </tbody>
        </table>
      </div>

      {/* Mobile (< 1024px) Stacked Area Cards */}
      <div className="lg:hidden space-y-2.5">
        <div
          data-testid="mobile-pinned-parent-card"
          className="rounded-xl border border-[#D5CEC0] bg-[#EFECE3] p-3 text-xs space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#181D24]">{parentRow.label}</span>
            <span className={getFlagBadgeClass(parentRow.flagsRollup.status)}>
              {parentRow.flagsRollup.label}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 tabular-nums text-[11px]">
            <span className="text-[#646058]">Women</span>
            <span className="text-right font-semibold text-[#181D24]">
              {formatCount(parentRow.enrolled.value)}
            </span>
            <span className="text-[#646058]">Completion</span>
            <span className="text-right">
              <span className={getStatusBadgeClass(parentRow.completionStatus.tone)}>
                {parentRow.completionStatus.symbol && (
                  <span aria-hidden="true">{parentRow.completionStatus.symbol}</span>
                )}
                <span>
                  {formatMetricResult(parentRow.completion, (v) => formatPct(v))}
                </span>
              </span>
            </span>
            <span className="text-[#646058]">Follow-up</span>
            <span className="text-right">
              <span className={getStatusBadgeClass(parentRow.coverageStatus.tone)}>
                {parentRow.coverageStatus.symbol && (
                  <span aria-hidden="true">{parentRow.coverageStatus.symbol}</span>
                )}
                <span>
                  {formatMetricResult(parentRow.coverage, (v) => formatPct(v))}
                </span>
              </span>
            </span>
            <span className="text-[#646058]">Success</span>
            <span className="text-right">{renderSuccessCell(parentRow, true)}</span>
            {showCostCol && (
              <>
                <span className="text-[#646058]">Cost per success</span>
                <span className="text-right">{renderCostCell(parentRow)}</span>
              </>
            )}
          </div>
        </div>

        {sortedChildren.map((row) => {
          const isPinned = pinnedIds.includes(row.id);
          const disablePin = !isPinned && pinnedIds.length >= 3;
          const isExpanded = expandedIds.includes(row.id);
          const expandedChildren = isExpanded
            ? sortAreaRows(
                buildInlineExpandedRows(
                  row,
                  allWomen,
                  pulseFilters,
                  areaModel.baselines,
                  hasActiveFilters
                )
              )
            : [];

          return (
            <div
              key={row.id}
              data-testid={`mobile-area-card-${row.id}`}
              className={`rounded-xl border p-3 text-xs space-y-2 ${
                row.isUnreached
                  ? 'border-[#D5CEC0] bg-[#F7F4ED]/70'
                  : 'border-[#E5DFD3] bg-[#FCFBF8]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  {!row.isUnreached && (
                    <input
                      type="checkbox"
                      checked={isPinned}
                      disabled={disablePin}
                      aria-label={`Compare ${row.label}`}
                      onChange={() => togglePin(row.id)}
                      className="rounded border-[#D5CEC0] text-[#0B4A7D]"
                    />
                  )}
                  {row.hasExpandableChildren && !row.isUnreached && (
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-label={isExpanded ? `Collapse ${row.label}` : `Expand ${row.label}`}
                      onClick={() => toggleExpand(row.id)}
                      className="p-0.5 rounded text-[#646058] hover:bg-[#EFECE3]"
                    >
                      {isExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    </button>
                  )}
                  {row.drillPlace ? (
                    <button
                      type="button"
                      onClick={() => drillToPlace(row.drillPlace)}
                      className="font-semibold text-[#0B4A7D] hover:underline truncate cursor-pointer"
                    >
                      {row.label}
                    </button>
                  ) : (
                    <span className="font-semibold text-[#181D24] truncate">{row.label}</span>
                  )}
                  {row.isUnreached && (
                    <span className="px-1.5 py-0.2 rounded bg-[#EFECE4] border border-[#D5CEC0] text-[10px]">
                      Estimate
                    </span>
                  )}
                </div>

                {!row.isUnreached && (
                  <span className={getFlagBadgeClass(row.flagsRollup.status)}>
                    {row.flagsRollup.label}
                  </span>
                )}
              </div>

              {row.isUnreached ? (
                <div className="text-[11px] text-[#48443D] tabular-nums">
                  {formatCount(row.unreachedEstimate)} unreached · {STATE_LABELS.noProgramme}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 tabular-nums text-[11px]">
                  <span className="text-[#646058]">Women</span>
                  <span className="text-right font-medium text-[#181D24]">
                    {formatCount(row.enrolled.value)}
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
                  <span className="text-[#646058]">Follow-up</span>
                  <span className="text-right">
                    <span className={getStatusBadgeClass(row.coverageStatus.tone)}>
                      {row.coverageStatus.symbol && (
                        <span aria-hidden="true">{row.coverageStatus.symbol}</span>
                      )}
                      <span>
                        {formatMetricResult(row.coverage, (v) => formatPct(v))}
                      </span>
                    </span>
                  </span>
                  <span className="text-[#646058]">Success</span>
                  <span className="text-right">{renderSuccessCell(row, false)}</span>
                  {showCostCol && (
                    <>
                      <span className="text-[#646058]">Cost per success</span>
                      <span className="text-right">{renderCostCell(row)}</span>
                    </>
                  )}
                </div>
              )}

              {isExpanded && expandedChildren.length > 0 && (
                <div className="pt-2 border-t border-[#E5DFD3] space-y-1.5">
                  {expandedChildren.map((child) => (
                    <div
                      key={child.id}
                      className="rounded-lg border border-[#E5DFD3] bg-[#F7F4ED] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        {child.drillPlace ? (
                          <button
                            type="button"
                            onClick={() => drillToPlace(child.drillPlace)}
                            className="font-medium text-[#0B4A7D] hover:underline truncate cursor-pointer"
                          >
                            {child.label}
                          </button>
                        ) : (
                          <span className="font-medium text-[#181D24] truncate">
                            {child.label} · Estimate
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 tabular-nums">
                        {!child.isUnreached && (
                          <span className={getFlagBadgeClass(child.flagsRollup.status)}>
                            <span aria-hidden="true">{child.flagsRollup.symbol}</span>
                            <span>
                              {child.flagsRollup.count > 0
                                ? child.flagsRollup.count
                                : 'None'}
                            </span>
                          </span>
                        )}
                        <span>{renderSuccessCell(child, false)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
