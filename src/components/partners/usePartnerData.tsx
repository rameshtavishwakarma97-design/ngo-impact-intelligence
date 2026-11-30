// Shared by both NGO Partners tabs: who is in scope and their figures.

import React, { useMemo } from 'react';
import { PARTNERS, type PartnerId } from '../../data/config';
import {
  type AttentionFlag,
  type MetricResult,
  filterWomen,
  getCostPerSuccessfulWoman,
  getFlags,
  getMeasureStatus,
  getPartnerSummary,
  rollupFlagsForScope,
  comparisonFilters,
  stripPlaceFromFilters,
} from '../../data/metrics';
import { CENTRES } from '../../data/reference';
import { STATE_LABELS, formatInrExact, formatMetricResult } from '../../pages/pulse/format';
import { getFlagBadgeClass, getStatusBadgeClass } from '../../pages/pulse/statusStyles';
import { useFilters } from '../../state/filters';
import { useLedger } from '../../state/ledger';
import { useProgrammeData } from '../programmes/useProgrammeData';

export function usePartnerData() {
  const data = useProgrammeData();
  const { women, pulseFilters, resolvedPlace } = useFilters();
  const { programme, scoped } = data;
  const ledger = useLedger();

  const filters = useMemo(() => ({ ...pulseFilters, programme }), [pulseFilters, programme]);

  const partnerIds = useMemo(() => {
    const present = new Set(scoped.map((w) => w.partnerId));
    return (Object.keys(PARTNERS) as PartnerId[]).filter((id) => present.has(id));
  }, [scoped]);

  const summaries = useMemo(
    () =>
      women
        ? partnerIds.map((id) => getPartnerSummary(women, ledger.grants, filters, id, programme))
        : [],
    [women, partnerIds, filters, programme, ledger]
  );

  // Same comparison base as Pulse
  const costBaseline: MetricResult = useMemo(() => {
    const base = comparisonFilters(filters);
    return getCostPerSuccessfulWoman(women ? filterWomen(women, base) : [], ledger.grants, base, programme);
  }, [women, filters, programme, ledger]);

  const allFlags = useMemo(
    () =>
      women
        ? getFlags(
            women,
            CENTRES,
            ledger.grants,
            ledger.issues,
            ledger.tranches,
            stripPlaceFromFilters(filters)
          )
        : [],
    [women, filters, ledger]
  );

  const flagsFor = (id: PartnerId) =>
    rollupFlagsForScope(
      allFlags.filter((f: AttentionFlag) => f.partnerId === id),
      {
        stateId: resolvedPlace.stateId,
        districtId: resolvedPlace.districtId,
        blockId: resolvedPlace.blockId,
        centreId: resolvedPlace.centreId,
      }
    );

  const districtsOf = (id: PartnerId) =>
    [...new Set(scoped.filter((w) => w.partnerId === id).map((w) => w.district))].join(', ');

  return { ...data, women, ledger, filters, partnerIds, summaries, costBaseline, flagsFor, districtsOf };
}

export type PartnerData = ReturnType<typeof usePartnerData>;

export const partnerName = (id: PartnerId) => PARTNERS[id].displayName;

export const CostValue: React.FC<{ result: MetricResult; baseline: MetricResult }> = ({
  result,
  baseline,
}) => {
  const status = getMeasureStatus('cost', result, baseline);
  if (result.status !== 'ok') {
    return (
      <span className="text-[#646058]">
        {formatMetricResult(result, formatInrExact, STATE_LABELS.noWomenMatch)}
      </span>
    );
  }
  return (
    <span
      className={`${getStatusBadgeClass(status.tone)} whitespace-nowrap`}
      title={`${result.denominator?.toLocaleString('en-IN')} successful women, cohort 1`}
    >
      {status.symbol && <span aria-hidden="true">{status.symbol}</span>}
      {status.symbol && <span className="sr-only">{status.label}: </span>}
      <span>{formatInrExact(result.value!)}</span>
    </span>
  );
};

export const FlagCount: React.FC<{ rollup: ReturnType<typeof rollupFlagsForScope> }> = ({
  rollup,
}) => (
  <span className={getFlagBadgeClass(rollup.status)}>
    <span aria-hidden="true">{rollup.symbol}</span>
    <span>{rollup.count > 0 ? rollup.count : 'None'}</span>
  </span>
);
