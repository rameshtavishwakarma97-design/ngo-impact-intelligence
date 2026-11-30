import React, { useMemo, useState } from 'react';
import { Map as MapIcon, Table2 } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import { filterWomen, hasUntrackedMoneyFilter } from '../../data/metrics';
import { useFilters } from '../../state/filters';
import { PulseAreaTable, type TableSortState } from './PulseAreaTable';
import { PulseBreadcrumb } from './PulseBreadcrumb';
import { PulseFilterBar } from './PulseFilterBar';
import { PulseHeadlineStrip } from './PulseHeadlineStrip';
import { PulseMap } from './PulseMap';
import {
  type ColourByOption,
  type PulseMapArea,
  buildAreaTableRows,
  extractMapValueFromRow,
} from './pulseAreas';

export const PulsePage: React.FC = () => {
  const {
    pulseFilters,
    filters,
    resolvedPlace,
    breadcrumbs,
    women,
    isLoadingWomen,
    drillToPlace,
    hasActiveFilters,
  } = useFilters();

  const isBatch = resolvedPlace.level === 'centre' || resolvedPlace.level === 'batch';
  const defaultSort: TableSortState = isBatch
    ? { key: 'name', dir: 'asc' }
    : { key: 'enrolled', dir: 'desc' };

  const [sortOverride, setSortOverride] = useState<{
    placeKey: string;
    sort: TableSortState;
  } | null>(null);

  const [colourBy, setColourBy] = useState<ColourByOption>('success');
  const [legendProgOverride, setLegendProgOverride] = useState<ProgrammeId | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [is3DState, setIs3DState] = useState<{ centreId: string | null; enabled: boolean }>({
    centreId: null,
    enabled: false,
  });
  const [showMobileMap, setShowMobileMap] = useState(false);

  const currentPlaceKey = `${resolvedPlace.level}::${resolvedPlace.raw ?? 'india'}`;
  const sortState =
    sortOverride && sortOverride.placeKey === currentPlaceKey
      ? sortOverride.sort
      : defaultSort;

  const setSortState = (next: TableSortState) => {
    setSortOverride({ placeKey: currentPlaceKey, sort: next });
  };

  const is3D =
    isBatch &&
    is3DState.centreId === resolvedPlace.centreId &&
    is3DState.enabled;

  const handleToggle3D = () => {
    if (!isBatch) return;
    setIs3DState({
      centreId: resolvedPlace.centreId,
      enabled: !is3D,
    });
  };

  const scopedWomen = useMemo(() => {
    if (!women) return [];
    return filterWomen(women, pulseFilters);
  }, [women, pulseFilters]);

  const { showMicroCol, showLitCol } = useMemo(() => {
    if (filters.programme === 'micro-skilling') {
      return { showMicroCol: true, showLitCol: false };
    }
    if (filters.programme === 'literacy') {
      return { showMicroCol: false, showLitCol: true };
    }
    const hasMs = scopedWomen.some((w) => w.programme === 'micro-skilling');
    const hasLit = scopedWomen.some((w) => w.programme === 'literacy');
    if (hasMs && hasLit) return { showMicroCol: true, showLitCol: true };
    if (hasLit && !hasMs) return { showMicroCol: false, showLitCol: true };
    return { showMicroCol: true, showLitCol: false };
  }, [filters.programme, scopedWomen]);

  const areaModel = useMemo(() => {
    if (!women) {
      return null;
    }
    return buildAreaTableRows(
      women,
      scopedWomen,
      resolvedPlace,
      pulseFilters,
      hasActiveFilters
    );
  }, [women, scopedWomen, resolvedPlace, pulseFilters, hasActiveFilters]);

  // Effective programme for Success/Cost map colour scale
  const activeLegendProgramme: ProgrammeId = useMemo(() => {
    if (filters.programme !== 'all') return filters.programme;
    if (!showMicroCol && showLitCol) return 'literacy';
    if (showMicroCol && !showLitCol) return 'micro-skilling';
    return legendProgOverride ?? 'micro-skilling';
  }, [filters.programme, showMicroCol, showLitCol, legendProgOverride]);

  const showLegendProgrammeSwitch =
    filters.programme === 'all' &&
    showMicroCol &&
    showLitCol &&
    (colourBy === 'success' || colourBy === 'cost');

  const belowDistrictChildren =
    resolvedPlace.level === 'district' ||
    resolvedPlace.level === 'block' ||
    resolvedPlace.level === 'centre' ||
    resolvedPlace.level === 'batch';

  const moneyUntracked = hasUntrackedMoneyFilter(pulseFilters);

  const { mapAreas, mapParentFormattedValue, mapParentLabel } = useMemo(() => {
    if (!areaModel) {
      return {
        mapAreas: [] as PulseMapArea[],
        mapParentFormattedValue: '—',
        mapParentLabel: resolvedPlace.label,
      };
    }

    const sourceRows =
      isBatch && areaModel.mapSingleCentre
        ? [areaModel.mapSingleCentre]
        : areaModel.children;

    const areas: PulseMapArea[] = sourceRows.map((row) => {
      const val = extractMapValueFromRow(
        row,
        colourBy,
        activeLegendProgramme,
        belowDistrictChildren,
        moneyUntracked
      );
      return {
        id: row.id,
        label: row.label,
        subLabel: row.subLabel,
        drillPlace: row.drillPlace,
        geometryType: row.geometryType,
        coordinates: row.coordinates,
        isUnreached: row.isUnreached,
        enrolledCount: row.enrolled.value ?? 0,
        estimateCount: row.unreachedEstimate,
        metricStatus: val.status,
        numericValue: val.numericValue,
        formattedValue: val.formattedValue,
        countDetail: val.countDetail,
      };
    });

    const parentVal = extractMapValueFromRow(
      areaModel.parentRow,
      colourBy,
      activeLegendProgramme,
      belowDistrictChildren,
      moneyUntracked
    );

    const parentLabel =
      isBatch && breadcrumbs.length >= 2
        ? breadcrumbs[breadcrumbs.length - 1].label
        : resolvedPlace.label;

    return {
      mapAreas: areas,
      mapParentFormattedValue: parentVal.formattedValue,
      mapParentLabel: parentLabel,
    };
  }, [
    areaModel,
    isBatch,
    colourBy,
    activeLegendProgramme,
    belowDistrictChildren,
    moneyUntracked,
    resolvedPlace.label,
    breadcrumbs,
  ]);

  const handleSortCoverageLowest = () => {
    setSortState({ key: 'coverage', dir: 'asc' });
    const el = document.getElementById('pulse-area-table');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  if (isLoadingWomen || !women || !areaModel) {
    return (
      <div className="w-full space-y-5" aria-busy="true" aria-label="Loading Pulse">
        <div className="h-9 w-full rounded-lg bg-[#EFECE3] animate-pulse" />
        <div className="border-y border-[#E5DFD3] grid grid-cols-2 lg:grid-cols-6 gap-4 py-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3 w-20 rounded bg-[#EFECE3] animate-pulse" />
              <div className="h-6 w-28 rounded bg-[#EFECE3] animate-pulse" />
              <div className="h-3 w-24 rounded bg-[#EFECE3] animate-pulse" />
            </div>
          ))}
        </div>
        <div className="h-[480px] w-full rounded-xl border border-[#E5DFD3] bg-[#FCFBF8] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 pb-12 text-[#1C1917]">
      <PulseFilterBar />

      <PulseHeadlineStrip
        scopedWomen={scopedWomen}
        allWomen={women}
        showMicroCol={showMicroCol}
        showLitCol={showLitCol}
        isCoverageSortedAsc={sortState.key === 'coverage' && sortState.dir === 'asc'}
        onSortCoverageLowest={handleSortCoverageLowest}
      />

      {/* Breadcrumb + Mobile Table/Map Toggle */}
      <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
        <PulseBreadcrumb />

        <div className="lg:hidden inline-flex items-center rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] p-0.5 text-xs">
          <button
            type="button"
            data-testid="mobile-view-table-btn"
            aria-pressed={!showMobileMap}
            onClick={() => setShowMobileMap(false)}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              !showMobileMap
                ? 'bg-[#0B4A7D] text-white'
                : 'text-[#48443D] hover:text-[#181D24]'
            }`}
          >
            <Table2 size={13} aria-hidden="true" />
            <span>Table</span>
          </button>
          <button
            type="button"
            data-testid="mobile-view-map-btn"
            aria-pressed={showMobileMap}
            onClick={() => setShowMobileMap(true)}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
              showMobileMap
                ? 'bg-[#0B4A7D] text-white'
                : 'text-[#48443D] hover:text-[#181D24]'
            }`}
          >
            <MapIcon size={13} aria-hidden="true" />
            <span>Map</span>
          </button>
        </div>
      </div>

      {/* Body: Desktop 55% Map (480px high) | 45% Area Table · Mobile (< 1024px) Table by default, Map behind toggle */}
      <div className="flex flex-col lg:flex-row gap-4 items-start">
        <div
          className={
            showMobileMap
              ? 'block w-full lg:w-[55%] lg:flex-shrink-0'
              : 'hidden lg:block w-full lg:w-[55%] lg:flex-shrink-0'
          }
        >
          <PulseMap
            level={resolvedPlace.level}
            parentPlaceId={resolvedPlace.raw}
            parentDistrictId={resolvedPlace.districtId}
            parentLabel={mapParentLabel}
            parentFormattedValue={mapParentFormattedValue}
            areas={mapAreas}
            colourBy={colourBy}
            onColourByChange={setColourBy}
            showLegendProgrammeSwitch={showLegendProgrammeSwitch}
            legendProgramme={activeLegendProgramme}
            onLegendProgrammeChange={setLegendProgOverride}
            highlightedId={highlightedId}
            onHoverArea={setHighlightedId}
            onSelectArea={drillToPlace}
            is3D={is3D}
            onToggle3D={handleToggle3D}
            heightClassName="h-[340px] lg:h-[480px]"
          />
        </div>

        <div
          className={
            showMobileMap
              ? 'hidden lg:block w-full lg:w-[45%] min-w-0'
              : 'block w-full lg:w-[45%] min-w-0'
          }
        >
          <PulseAreaTable
            areaModel={areaModel}
            scopedParentWomen={scopedWomen}
            showMicroCol={showMicroCol}
            showLitCol={showLitCol}
            sortState={sortState}
            onSortChange={setSortState}
            highlightedId={highlightedId}
            onHoverArea={setHighlightedId}
          />
        </div>
      </div>
    </div>
  );
};
