import { useMemo } from 'react';
import type { ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  filterWomen,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
  stripPlaceFromFilters,
} from '../../data/metrics';
import { useFilters } from '../../state/filters';

/**
 * Programmes shows one programme at a time. With the shared filter on "All" it shows
 * micro-skilling, unless the place or partner filter leaves only literacy women.
 */
export function useProgrammeData() {
  const { women, filters, pulseFilters, resetFilters } = useFilters();

  const inScope = useMemo(
    () => (women ? filterWomen(women, pulseFilters) : []),
    [women, pulseFilters]
  );

  const programme: ProgrammeId = useMemo(() => {
    if (filters.programme !== 'all') return filters.programme;
    const literacyOnly = inScope.length > 0 && inScope.every((w) => w.programme === 'literacy');
    return literacyOnly ? 'literacy' : 'micro-skilling';
  }, [filters.programme, inScope]);

  const scoped: Woman[] = useMemo(
    () => inScope.filter((w) => w.programme === programme),
    [inScope, programme]
  );

  // Same comparison base as Pulse: all places, same filters, same programme
  const successBaseline = useMemo(() => {
    const base = women ? filterWomen(women, stripPlaceFromFilters(pulseFilters)) : [];
    return programme === 'micro-skilling' ? getSuccessMicroSkilling(base) : getSuccessLiteracy(base);
  }, [women, pulseFilters, programme]);

  return {
    isLoading: women === null,
    programme,
    isMicro: programme === 'micro-skilling',
    scoped,
    successBaseline,
    resetFilters,
  };
}

export type ProgrammeData = ReturnType<typeof useProgrammeData>;
