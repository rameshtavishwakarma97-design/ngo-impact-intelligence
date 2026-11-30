import React, { useMemo, useState } from 'react';
import { filterWomen } from '../../data/metrics';
import { useFilters } from '../../state/filters';
import { PulseAreaTable, type TableSortState } from './PulseAreaTable';
import { PulseBreadcrumb } from './PulseBreadcrumb';
import { PulseFilterBar } from './PulseFilterBar';
import { PulseHeadlineStrip } from './PulseHeadlineStrip';

export const PulsePage: React.FC = () => {
  const { pulseFilters, filters, resolvedPlace, women, isLoadingWomen } = useFilters();
  const isBatch = resolvedPlace.level === 'centre' || resolvedPlace.level === 'batch';
  const defaultSort: TableSortState = isBatch
    ? { key: 'name', dir: 'asc' }
    : { key: 'enrolled', dir: 'desc' };

  const [sortOverride, setSortOverride] = useState<{
    placeKey: string;
    sort: TableSortState;
  } | null>(null);

  const currentPlaceKey = `${resolvedPlace.level}::${resolvedPlace.raw ?? 'india'}`;
  const sortState =
    sortOverride && sortOverride.placeKey === currentPlaceKey
      ? sortOverride.sort
      : defaultSort;

  const setSortState = (next: TableSortState) => {
    setSortOverride({ placeKey: currentPlaceKey, sort: next });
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

  const handleSortCoverageLowest = () => {
    setSortState({ key: 'coverage', dir: 'asc' });
    const el = document.getElementById('pulse-area-table');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  if (isLoadingWomen || !women) {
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
        <div className="h-64 w-full rounded-xl border border-[#E5DFD3] bg-[#FCFBF8] animate-pulse" />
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

      <div className="pt-1">
        <PulseBreadcrumb />
      </div>

      <PulseAreaTable
        allWomen={women}
        scopedParentWomen={scopedWomen}
        showMicroCol={showMicroCol}
        showLitCol={showLitCol}
        sortState={sortState}
        onSortChange={setSortState}
      />
    </div>
  );
};
