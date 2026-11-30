import React from 'react';
import { ChevronRight, Table2, X } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import type { ResolvedPlace } from '../../state/filters';
import {
  type AreaModel,
  type AreaSummaryRow,
  type MapMeasureOption,
  extractMapValueFromRow,
} from './pulseAreas';
import { getFlagBadgeClass, getStatusBadgeClass } from './statusStyles';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatInrShort,
  formatMetricResult,
  formatPct,
} from './format';

interface PulseMapCardProps {
  areaModel: AreaModel;
  resolvedPlace: ResolvedPlace;
  measure: MapMeasureOption;
  activeProgramme: ProgrammeId;
  showMicroCol: boolean;
  showLitCol: boolean;
  belowDistrictLevel: boolean;
  highlightedId: string | null;
  onHoverArea: (id: string | null) => void;
  onDrillPlace: (place: string | null) => void;
  onOpenTable: () => void;
  onOpenCentreTable: (place: string) => void;
  onOpenAttention: () => void;
  onClose: () => void;
}

export const PulseMapCard: React.FC<PulseMapCardProps> = ({
  areaModel,
  resolvedPlace,
  measure,
  activeProgramme,
  showMicroCol,
  showLitCol,
  belowDistrictLevel,
  highlightedId,
  onHoverArea,
  onDrillPlace,
  onOpenTable,
  onOpenCentreTable,
  onOpenAttention,
  onClose,
}) => {
  const {
    parentRow,
    children,
    displayChildrenKind,
    mapSingleCentre,
    moneyUntracked,
    held,
  } = areaModel;

  const isCentreCard = displayChildrenKind === 'batches' && mapSingleCentre !== null;
  const displayRow = isCentreCard ? mapSingleCentre : parentRow;
  const flags = displayRow.flagsRollup.flags;
  const topFlags = flags.slice(0, 4);
  const moreFlagsCount = Math.max(0, flags.length - 4);
  const visibleChildren = children.slice(0, 8);
  const hasMoreChildren = children.length > 8;

  const heldText =
    held.status === 'not_tracked' || moneyUntracked
      ? STATE_LABELS.notTracked
      : `${formatInrShort(held.value ?? 0)} held`;

  return (
    <div
      data-testid="pulse-map-card"
      className="flex flex-col w-full lg:w-[320px] rounded-xl border border-[#D5CEC0] bg-[#FCFBF8]/96 shadow-lg overflow-hidden text-xs text-[#181D24]"
    >
      {/* 1. Header: Place name + close button */}
      <div className="px-3 py-2 border-b border-[#E5DFD3] bg-[#F7F4ED] flex items-start justify-between gap-2 flex-shrink-0">
        <div className="min-w-0">
          <div
            data-testid="map-card-place-name"
            className="font-semibold text-sm text-[#181D24] truncate"
          >
            {isCentreCard && resolvedPlace.level !== 'centre'
              ? `${resolvedPlace.label} · ${mapSingleCentre.label}`
              : resolvedPlace.label}
          </div>
          {isCentreCard && mapSingleCentre.subLabel && (
            <div className="text-[11px] text-[#646058] truncate">
              {mapSingleCentre.subLabel}
            </div>
          )}
        </div>
        <button
          type="button"
          data-testid="map-card-close"
          aria-label="Close place card"
          onClick={onClose}
          className="p-1 rounded-md text-[#646058] hover:text-[#181D24] hover:bg-[#EFECE3] cursor-pointer flex-shrink-0"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="p-3 space-y-2.5 overflow-y-auto flex-1 max-h-[320px] lg:max-h-[calc(100vh-330px)]">
        {/* 2. Metrics with status and limit */}
        <div className="space-y-1.5 tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#646058]">Women</span>
            <span className="font-semibold text-[#181D24]">
              {formatCount(parentRow.enrolled.value)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[#646058]">Completion</span>
              <span className="ml-1.5 text-[10px] text-[#646058]">≥ 85%</span>
            </div>
            <span className={getStatusBadgeClass(parentRow.completionStatus.tone)}>
              {parentRow.completionStatus.symbol && (
                <span aria-hidden="true">{parentRow.completionStatus.symbol}</span>
              )}
              <span>
                {formatMetricResult(parentRow.completion, (v) => formatPct(v))}
              </span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[#646058]">Follow-up</span>
              <span className="ml-1.5 text-[10px] text-[#646058]">≥ 80%</span>
            </div>
            <span className={getStatusBadgeClass(parentRow.coverageStatus.tone)}>
              {parentRow.coverageStatus.symbol && (
                <span aria-hidden="true">{parentRow.coverageStatus.symbol}</span>
              )}
              <span>
                {formatMetricResult(parentRow.coverage, (v) => formatPct(v))}
              </span>
            </span>
          </div>

          {/* Success per programme */}
          {showMicroCol && (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[#646058]">
                  {showLitCol ? 'Success · Micro' : 'Success'}
                </span>
                {parentRow.successMsStatus.baselineValue !== null && (
                  <span className="ml-1.5 text-[10px] text-[#646058]">
                    Avg {formatPct(parentRow.successMsStatus.baselineValue)}
                  </span>
                )}
              </div>
              <span className={getStatusBadgeClass(parentRow.successMsStatus.tone)}>
                {parentRow.successMsStatus.symbol && (
                  <span aria-hidden="true">{parentRow.successMsStatus.symbol}</span>
                )}
                <span>
                  {formatMetricResult(parentRow.successMs, (v) => formatPct(v))}
                </span>
              </span>
            </div>
          )}

          {showLitCol && (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[#646058]">
                  {showMicroCol ? 'Success · Literacy' : 'Success'}
                </span>
                {parentRow.successLitStatus.baselineValue !== null && (
                  <span className="ml-1.5 text-[10px] text-[#646058]">
                    Avg {formatPct(parentRow.successLitStatus.baselineValue)}
                  </span>
                )}
              </div>
              <span className={getStatusBadgeClass(parentRow.successLitStatus.tone)}>
                {parentRow.successLitStatus.symbol && (
                  <span aria-hidden="true">{parentRow.successLitStatus.symbol}</span>
                )}
                <span>
                  {formatMetricResult(parentRow.successLit, (v) => formatPct(v))}
                </span>
              </span>
            </div>
          )}

          {/* Cost per success (or Not tracked at this level) */}
          {moneyUntracked ||
          resolvedPlace.level === 'block' ||
          resolvedPlace.level === 'centre' ||
          resolvedPlace.level === 'batch' ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#646058]">Cost per success</span>
              <span className="text-[#646058]">{STATE_LABELS.notTracked}</span>
            </div>
          ) : (
            <>
              {showMicroCol && (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[#646058]">
                      {showLitCol ? 'Cost · Micro' : 'Cost per success'}
                    </span>
                    {parentRow.costMsStatus.baselineValue !== null && (
                      <span className="ml-1.5 text-[10px] text-[#646058]">
                        Avg {formatInrExact(parentRow.costMsStatus.baselineValue)}
                      </span>
                    )}
                  </div>
                  <span className={getStatusBadgeClass(parentRow.costMsStatus.tone)}>
                    {parentRow.costMsStatus.symbol && (
                      <span aria-hidden="true">{parentRow.costMsStatus.symbol}</span>
                    )}
                    <span>
                      {formatMetricResult(parentRow.costMs, formatInrExact)}
                    </span>
                  </span>
                </div>
              )}

              {showLitCol && (
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[#646058]">
                      {showMicroCol ? 'Cost · Literacy' : 'Cost per success'}
                    </span>
                    {parentRow.costLitStatus.baselineValue !== null && (
                      <span className="ml-1.5 text-[10px] text-[#646058]">
                        Avg {formatInrExact(parentRow.costLitStatus.baselineValue)}
                      </span>
                    )}
                  </div>
                  <span className={getStatusBadgeClass(parentRow.costLitStatus.tone)}>
                    {parentRow.costLitStatus.symbol && (
                      <span aria-hidden="true">{parentRow.costLitStatus.symbol}</span>
                    )}
                    <span>
                      {formatMetricResult(parentRow.costLit, formatInrExact)}
                    </span>
                  </span>
                </div>
              )}
            </>
          )}
        </div>

        {/* 3. Needs attention */}
        <div className="pt-2 border-t border-[#E5DFD3] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[#181D24]">Needs attention</span>
              <span className={getFlagBadgeClass(displayRow.flagsRollup.status)}>
                <span aria-hidden="true">{displayRow.flagsRollup.symbol}</span>
                <span>
                  {displayRow.flagsRollup.count > 0
                    ? displayRow.flagsRollup.count
                    : 'None'}
                </span>
              </span>
            </div>
            <span className="text-[11px] text-[#646058] tabular-nums">{heldText}</span>
          </div>

          {topFlags.length > 0 && (
            <div className="space-y-1">
              {topFlags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg border border-[#E5DFD3] bg-[#F7F4ED]/70 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 font-medium text-[#181D24] truncate">
                      <span
                        className={
                          flag.severity === 'red'
                            ? 'text-[var(--risk-crimson)]'
                            : 'text-[var(--caution-ochre)]'
                        }
                        aria-hidden="true"
                      >
                        {flag.severity === 'red' ? '▲' : '●'}
                      </span>
                      <span className="truncate">{flag.rule}</span>
                    </div>
                    <div className="text-[10px] text-[#646058] truncate">{flag.where}</div>
                  </div>
                  <div className="text-right tabular-nums flex-shrink-0">
                    <div className="font-semibold text-[#181D24]">{flag.valueLabel}</div>
                    <div className="text-[10px] text-[#646058]">
                      {flag.heldInr > 0 ? formatInrShort(flag.heldInr) : '—'}
                    </div>
                  </div>
                </div>
              ))}

              {moreFlagsCount > 0 && (
                <button
                  type="button"
                  data-testid="card-more-flags"
                  onClick={onOpenAttention}
                  className="text-[11px] font-medium text-[#0B4A7D] hover:underline cursor-pointer"
                >
                  {moreFlagsCount} more
                </button>
              )}
            </div>
          )}
        </div>

        {/* 4. Inside children (up to 8) OR Centre batches action */}
        <div className="pt-2.5 border-t border-[#E5DFD3] space-y-2">
          {isCentreCard ? (
            <div className="flex items-center justify-between gap-2">
              <div className="text-[11px] text-[#48443D] tabular-nums">
                {formatCount(mapSingleCentre.childBatchCount ?? 0)} batches
              </div>
              <button
                type="button"
                data-testid="card-open-table"
                onClick={onOpenTable}
                className="px-2.5 py-1 rounded-md bg-[#0B4A7D] text-white text-[11px] font-medium hover:bg-[#083A63] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Table2 size={12} aria-hidden="true" />
                <span>Open table</span>
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#181D24]">
                  Inside ({children.length})
                </span>
                {hasMoreChildren && (
                  <button
                    type="button"
                    data-testid="card-all-in-table"
                    onClick={onOpenTable}
                    className="text-[11px] font-medium text-[#0B4A7D] hover:underline cursor-pointer"
                  >
                    All in table
                  </button>
                )}
              </div>

              <div className="space-y-1">
                {visibleChildren.map((child: AreaSummaryRow) => {
                  const val = extractMapValueFromRow(
                    child,
                    measure,
                    activeProgramme,
                    belowDistrictLevel,
                    moneyUntracked
                  );
                  const isHovered = highlightedId === child.id;
                  const RowTag = child.drillPlace ? 'button' : 'div';
                  const centreTable = child.rowLevel === 'centre' ? child.drillPlace : null;
                  return (
                    <div key={child.id} className="flex items-stretch gap-1">
                    <RowTag
                      {...(child.drillPlace
                        ? {
                            type: 'button' as const,
                            onClick: () => onDrillPlace(child.drillPlace),
                          }
                        : {})}
                      onMouseEnter={() => onHoverArea(child.id)}
                      onMouseLeave={() => onHoverArea(null)}
                      data-testid={`card-child-${child.id}`}
                      className={`w-full text-left px-2 py-1.5 rounded-lg border transition-colors flex items-center justify-between gap-2 text-[11px] ${
                        child.drillPlace ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        isHovered
                          ? 'bg-[#E7F0F7] border-[#0B4A7D]/40'
                          : 'bg-[#FCFBF8] border-[#E5DFD3] hover:bg-[#F7F4ED]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="font-medium text-[#181D24] truncate">
                          {child.label}
                        </span>
                        {child.isUnreached && (
                          <span className="px-1 py-0.2 rounded bg-[#EFECE4] border border-[#D5CEC0] text-[9px] text-[#48443D] flex-shrink-0">
                            Estimate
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
                        {(measure !== 'flags' || child.isUnreached) && (
                          <span className={getStatusBadgeClass(val.statusTone)}>
                            {val.statusSymbol && (
                              <span aria-hidden="true">{val.statusSymbol}</span>
                            )}
                            <span>
                              {child.isUnreached
                                ? measure === 'unreached'
                                  ? val.formattedValue
                                  : 'Estimate'
                                : val.formattedValue}
                            </span>
                          </span>
                        )}
                        {child.drillPlace && (
                          <ChevronRight size={12} className="text-[#646058]" aria-hidden="true" />
                        )}
                      </div>
                    </RowTag>
                    {centreTable && (
                      <button
                        type="button"
                        data-testid={`card-table-${child.id}`}
                        aria-label={`Open table for ${child.label}`}
                        title="Open table"
                        onClick={() => onOpenCentreTable(centreTable)}
                        className="flex-shrink-0 rounded-lg border border-[#E5DFD3] px-1.5 text-[#0B4A7D] hover:border-[#0B4A7D] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
                      >
                        <Table2 size={12} aria-hidden="true" />
                      </button>
                    )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
