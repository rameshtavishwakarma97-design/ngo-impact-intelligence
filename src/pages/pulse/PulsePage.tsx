import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Map as MapIcon, PanelRightOpen, Table2 } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import { filterWomen } from '../../data/metrics';
import { useFilters } from '../../state/filters';
import { useLedger } from '../../state/ledger';
import { PulseAreaTable, type TableSortState } from './PulseAreaTable';
import { PulseAttentionView } from './PulseAttentionView';
import type { BatchSortState } from './PulseBatchTable';
import { PulseBreadcrumb } from './PulseBreadcrumb';
import { PulseFilterBar } from './PulseFilterBar';
import { PulseHeadlineStrip } from './PulseHeadlineStrip';
import { PulseMap } from './PulseMap';
import { PulseMapCard } from './PulseMapCard';
import {
  type MapMeasureOption,
  type PulseMapArea,
  buildAreaModel,
  extractMapValueFromRow,
} from './pulseAreas';

export const PulsePage: React.FC = () => {
  const {
    pulseFilters,
    filters,
    resolvedPlace,
    breadcrumbs,
    view,
    setView,
    women,
    isLoadingWomen,
    drillToPlace,
    hasActiveFilters,
    setScreen,
  } = useFilters();

  // Re-read money and flags after a change on the Audit tab
  const ledger = useLedger();

  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  useEffect(() => {
    const onResize = () => setIsDesktop(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const currentPlaceKey = `${resolvedPlace.level}::${resolvedPlace.raw ?? 'india'}`;

  const [areaSortOverride, setAreaSortOverride] = useState<{
    placeKey: string;
    sort: TableSortState;
  } | null>(null);

  const [batchSortOverride, setBatchSortOverride] = useState<{
    placeKey: string;
    sort: BatchSortState;
  } | null>(null);

  const areaSortState: TableSortState =
    areaSortOverride && areaSortOverride.placeKey === currentPlaceKey
      ? areaSortOverride.sort
      : { key: 'enrolled', dir: 'desc' };

  const batchSortState: BatchSortState =
    batchSortOverride && batchSortOverride.placeKey === currentPlaceKey
      ? batchSortOverride.sort
      : { key: 'name', dir: 'asc' };

  const setAreaSortState = (next: TableSortState) => {
    setAreaSortOverride({ placeKey: currentPlaceKey, sort: next });
  };

  const setBatchSortState = (next: BatchSortState) => {
    setBatchSortOverride({ placeKey: currentPlaceKey, sort: next });
  };

  const [measure, setMeasure] = useState<MapMeasureOption>('flags');
  const [programmeSwitchOverride, setProgrammeSwitchOverride] = useState<ProgrammeId | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState<boolean>(true);
  const [is3DState, setIs3DState] = useState<{ centreId: string | null; enabled: boolean }>({
    centreId: null,
    enabled: false,
  });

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
    if (!women) return null;
    return buildAreaModel(
      women,
      scopedWomen,
      resolvedPlace,
      pulseFilters,
      hasActiveFilters
    );
  }, [women, scopedWomen, resolvedPlace, pulseFilters, hasActiveFilters, ledger]);

  const isCentreMapView =
    areaModel !== null && areaModel.displayChildrenKind === 'batches';

  const activeProgramme: ProgrammeId = useMemo(() => {
    if (filters.programme !== 'all') return filters.programme;
    if (!showMicroCol && showLitCol) return 'literacy';
    if (showMicroCol && !showLitCol) return 'micro-skilling';
    return programmeSwitchOverride ?? 'micro-skilling';
  }, [filters.programme, showMicroCol, showLitCol, programmeSwitchOverride]);

  const showSharedProgrammeSwitch =
    filters.programme === 'all' && showMicroCol && showLitCol;

  const belowDistrictChildren =
    areaModel !== null &&
    (areaModel.displayLevel === 'district' ||
      areaModel.displayLevel === 'block' ||
      areaModel.displayLevel === 'centre' ||
      areaModel.displayLevel === 'batch');

  const is3D =
    isCentreMapView &&
    is3DState.centreId === areaModel?.effectiveCentreId &&
    is3DState.enabled;

  const handleToggle3D = () => {
    if (!isCentreMapView || !areaModel) return;
    setIs3DState({
      centreId: areaModel.effectiveCentreId,
      enabled: !is3D,
    });
  };

  const { mapAreas, mapParentFormattedValue, mapParentLabel } = useMemo(() => {
    if (!areaModel) {
      return {
        mapAreas: [] as PulseMapArea[],
        mapParentFormattedValue: '—',
        mapParentLabel: resolvedPlace.label,
      };
    }

    const sourceRows =
      areaModel.displayChildrenKind === 'batches' && areaModel.mapSingleCentre
        ? [areaModel.mapSingleCentre]
        : areaModel.children;

    const areas: PulseMapArea[] = sourceRows.map((row) => {
      const val = extractMapValueFromRow(
        row,
        measure,
        activeProgramme,
        belowDistrictChildren,
        areaModel.moneyUntracked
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
        statusTone: val.statusTone,
        statusSymbol: val.statusSymbol,
        numericValue: val.numericValue,
        formattedValue: val.formattedValue,
        countDetail: val.countDetail,
        flagCount: val.flagCount,
      };
    });

    const parentVal = extractMapValueFromRow(
      areaModel.parentRow,
      measure,
      activeProgramme,
      belowDistrictChildren,
      areaModel.moneyUntracked
    );

    const parentLabel =
      areaModel.displayChildrenKind === 'batches' && breadcrumbs.length >= 2
        ? breadcrumbs[breadcrumbs.length - 1].label
        : resolvedPlace.label;

    return {
      mapAreas: areas,
      mapParentFormattedValue: parentVal.formattedValue,
      mapParentLabel: parentLabel,
    };
  }, [
    areaModel,
    measure,
    activeProgramme,
    belowDistrictChildren,
    resolvedPlace.label,
    breadcrumbs,
  ]);

  const handleOpenCoverageTableLowest = () => {
    setAreaSortState({ key: 'coverage', dir: 'asc' });
    setBatchSortState({ key: 'coverage', dir: 'asc' });
    setView('table');
  };

  const openScreen = (screen: 'income' | 'prepost' | 'ngo' | 'operations') => setScreen(screen);

  if (isLoadingWomen || !women || !areaModel) {
    return (
      <div className="w-full space-y-2.5" aria-busy="true" aria-label="Loading Pulse">
        <div className="h-8 w-full rounded-lg bg-[#EFECE3] animate-pulse" />
        <div className="border-y border-[#E5DFD3] grid grid-cols-2 lg:grid-cols-6 gap-3 py-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5">
              <div className="h-3 w-20 rounded bg-[#EFECE3] animate-pulse" />
              <div className="h-5 w-24 rounded bg-[#EFECE3] animate-pulse" />
              <div className="h-3 w-20 rounded bg-[#EFECE3] animate-pulse" />
            </div>
          ))}
        </div>
        <div className="h-[480px] w-full rounded-xl border border-[#E5DFD3] bg-[#FCFBF8] animate-pulse" />
      </div>
    );
  }

  const flagCount = areaModel.parentRow.flagsRollup.count;
  const flagStatus = areaModel.parentRow.flagsRollup.status;
  const flagSymbol = areaModel.parentRow.flagsRollup.symbol;

  const mapCardElement = (
    <PulseMapCard
      areaModel={areaModel}
      resolvedPlace={resolvedPlace}
      measure={measure}
      activeProgramme={activeProgramme}
      showMicroCol={showMicroCol}
      showLitCol={showLitCol}
      belowDistrictLevel={belowDistrictChildren}
      highlightedId={highlightedId}
      onHoverArea={setHighlightedId}
      onDrillPlace={drillToPlace}
      onOpenTable={() => setView('table')}
      onOpenCentreTable={(place) => drillToPlace(place, 'table')}
      onOpenAttention={() => setView('attention')}
      onClose={() => setCardOpen(false)}
    />
  );

  const reopenPill = (
    <button
      type="button"
      data-testid="map-card-reopen"
      onClick={() => setCardOpen(true)}
      className="px-3 py-1.5 rounded-lg border border-[#D5CEC0] bg-[#FCFBF8]/96 shadow-md text-xs font-medium text-[#181D24] hover:border-[#0B4A7D] hover:text-[#0B4A7D] inline-flex items-center gap-1.5 cursor-pointer"
    >
      <PanelRightOpen size={13} aria-hidden="true" />
      <span>{resolvedPlace.label}</span>
    </button>
  );

  return (
    <div className="w-full space-y-1.5 pb-5 text-[#1C1917]">
      <PulseFilterBar />

      <PulseHeadlineStrip
        areaModel={areaModel}
        filters={filters}
        showMicroCol={showMicroCol}
        showLitCol={showLitCol}
        isCoverageSortedAsc={
          view === 'table' &&
          (isCentreMapView
            ? batchSortState.key === 'coverage' && batchSortState.dir === 'asc'
            : areaSortState.key === 'coverage' && areaSortState.dir === 'asc')
        }
        onSortCoverageLowest={handleOpenCoverageTableLowest}
        onOpenAttention={() => setView('attention')}
        onOpenScreen={openScreen}
      />

      {/* Bar: Breadcrumb left + Three-view switcher right */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-h-[28px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <PulseBreadcrumb />
          <div data-testid="open-in" className="flex items-center gap-2 text-xs">
            <span className="text-[#646058]">Open in</span>
            {(
              [
                ['income', 'Programmes'],
                ['ngo', 'NGO Partners'],
                ['operations', 'Audit'],
              ] as const
            ).map(([screen, label]) => (
              <button
                key={screen}
                type="button"
                onClick={() => openScreen(screen)}
                className="font-medium text-[#0B4A7D] hover:underline cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Pulse views"
          data-testid="pulse-view-switch"
          className="inline-flex items-center rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] p-0.5 text-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === 'map'}
            data-testid="view-tab-map"
            onClick={() => setView('map')}
            className={`px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              view === 'map'
                ? 'bg-[#0B4A7D] text-white'
                : 'text-[#48443D] hover:text-[#181D24]'
            }`}
          >
            <MapIcon size={13} aria-hidden="true" />
            <span>Map</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={view === 'table'}
            data-testid="view-tab-table"
            onClick={() => setView('table')}
            className={`order-first lg:order-none px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              view === 'table'
                ? 'bg-[#0B4A7D] text-white'
                : 'text-[#48443D] hover:text-[#181D24]'
            }`}
          >
            <Table2 size={13} aria-hidden="true" />
            <span>Table</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={view === 'attention'}
            data-testid="view-tab-attention"
            onClick={() => setView('attention')}
            className={`px-2.5 py-1 rounded-md font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              view === 'attention'
                ? 'bg-[#0B4A7D] text-white'
                : 'text-[#48443D] hover:text-[#181D24]'
            }`}
          >
            <AlertTriangle size={13} aria-hidden="true" />
            <span>Needs attention</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[11px] font-semibold tabular-nums ${
                view === 'attention'
                  ? 'bg-white/20 text-white'
                  : flagStatus === 'red'
                  ? 'bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)]'
                  : flagStatus === 'amber'
                  ? 'bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)]'
                  : 'bg-[#EFECE3] text-[#48443D]'
              }`}
            >
              {flagCount > 0 && view !== 'attention' ? `${flagSymbol} ` : ''}
              {flagCount}
            </span>
          </button>
        </div>
      </div>

      {/* Active View (Map OR Table OR Needs attention — never side by side) */}
      <div data-testid="pulse-active-view" className="w-full">
        {view === 'map' && (
          <div className="space-y-3">
            <PulseMap
              level={areaModel.displayLevel}
              parentPlaceId={areaModel.effectiveMapParentPlaceId}
              parentDistrictId={areaModel.effectiveParentDistrictId}
              parentLabel={mapParentLabel}
              parentFormattedValue={mapParentFormattedValue}
              areas={mapAreas}
              measure={measure}
              onMeasureChange={setMeasure}
              showProgrammeSwitch={showSharedProgrammeSwitch}
              activeProgramme={activeProgramme}
              onProgrammeChange={setProgrammeSwitchOverride}
              highlightedId={highlightedId}
              onHoverArea={setHighlightedId}
              onSelectArea={drillToPlace}
              is3D={is3D}
              onToggle3D={handleToggle3D}
              rightPaddingPx={isDesktop && cardOpen ? 344 : 36}
              floatingCard={isDesktop && cardOpen ? mapCardElement : undefined}
              reopenCardControl={isDesktop && !cardOpen ? reopenPill : undefined}
              heightClassName="h-[460px] lg:h-[max(480px,calc(100vh-285px))]"
            />

            {/* Mobile (< 1024px) Bottom Sheet Card below Map */}
            {!isDesktop && (
              <div>
                {cardOpen ? (
                  mapCardElement
                ) : (
                  <div className="flex justify-end">{reopenPill}</div>
                )}
              </div>
            )}
          </div>
        )}

        {view === 'table' && (
          <PulseAreaTable
            areaModel={areaModel}
            allWomen={women}
            scopedParentWomen={scopedWomen}
            showProgrammeSwitch={showSharedProgrammeSwitch}
            activeProgramme={activeProgramme}
            onProgrammeChange={setProgrammeSwitchOverride}
            sortState={areaSortState}
            onSortChange={setAreaSortState}
            batchSortState={batchSortState}
            onBatchSortChange={setBatchSortState}
          />
        )}

        {view === 'attention' && (
          <PulseAttentionView
            flags={areaModel.parentRow.flagsRollup.flags}
            filters={filters}
            onSelectFlagPlace={(targetPlace) => drillToPlace(targetPlace, 'map')}
          />
        )}
      </div>
    </div>
  );
};
