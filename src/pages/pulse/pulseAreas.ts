import { AS_OF, PARTNERS, type ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  BLOCKS,
  CENTRES,
  DISTRICTS,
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
} from '../../data/metrics';
import type { ResolvedPlace } from '../../state/filters';
import { getAreaCoordinates } from './boundaryShapes';

export interface AreaSummaryRow {
  id: string;
  label: string;
  subLabel?: string;
  drillPlace: string | null;
  geometryType: 'polygon' | 'point';
  coordinates: [number, number] | null; // [lng, lat]
  isUnreached: boolean;
  unreachedEstimate: number | null;
  unreachedMetric: MetricResult;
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

export type ColourByOption =
  | 'success'
  | 'coverage'
  | 'cost'
  | 'flags'
  | 'unreached';

export interface PulseMapArea {
  id: string;
  label: string;
  subLabel?: string;
  drillPlace: string | null;
  geometryType: 'polygon' | 'point';
  coordinates: [number, number] | null;
  isUnreached: boolean;
  enrolledCount: number;
  estimateCount: number | null;
  metricStatus: MetricResult['status'];
  numericValue: number | null;
  formattedValue: string;
  countDetail: string;
}

function getNumeric(res: MetricResult): number | null {
  return res.status === 'ok' && res.value !== null ? res.value : null;
}

function sumUnreachedInState(stateId: string): number {
  return BLOCKS.filter((b) => b.stateId === stateId && b.isUnreached).reduce(
    (s, b) => s + (b.unreachedEstimate ?? 0),
    0
  );
}

function sumUnreachedInDistrict(districtId: string): number {
  return BLOCKS.filter((b) => b.districtId === districtId && b.isUnreached).reduce(
    (s, b) => s + (b.unreachedEstimate ?? 0),
    0
  );
}

function computeAreaSummary(
  id: string,
  label: string,
  rowWomen: readonly Woman[],
  allWomen: readonly Woman[],
  rowFilters: PulseFilters,
  drillPlace: string | null,
  geometryType: 'polygon' | 'point',
  coordinates: [number, number] | null,
  unreachedCount: number | null,
  parentMsVal: number | null,
  parentLitVal: number | null,
  subLabel?: string
): AreaSummaryRow {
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

  const msVal = getNumeric(successMs);
  const litVal = getNumeric(successLit);
  const unreachedMetric: MetricResult =
    unreachedCount === null
      ? { value: null, numerator: null, denominator: null, status: 'not_tracked' }
      : {
          value: unreachedCount,
          numerator: unreachedCount,
          denominator: null,
          status: 'ok',
        };

  return {
    id,
    label,
    subLabel,
    drillPlace,
    geometryType,
    coordinates,
    isUnreached: false,
    unreachedEstimate: null,
    unreachedMetric,
    enrolled,
    completion,
    coverage,
    successMs,
    successLit,
    vsParentMs: parentMsVal !== null && msVal !== null ? msVal - parentMsVal : null,
    vsParentLit: parentLitVal !== null && litVal !== null ? litVal - parentLitVal : null,
    costMs,
    costLit,
    flags,
  };
}

export function buildAreaTableRows(
  allWomen: readonly Woman[],
  scopedParentWomen: readonly Woman[],
  resolvedPlace: ResolvedPlace,
  pulseFilters: PulseFilters,
  hasActiveFilters: boolean
): {
  parentRow: AreaSummaryRow;
  children: AreaSummaryRow[];
  mapSingleCentre: AreaSummaryRow | null;
} {
  const level = resolvedPlace.level;

  let parentUnreached: number | null = null;
  if (level === 'india') {
    parentUnreached = STATES.reduce((s, st) => s + sumUnreachedInState(st.id), 0);
  } else if (level === 'state' && resolvedPlace.stateId) {
    parentUnreached = sumUnreachedInState(resolvedPlace.stateId);
  } else if (level === 'district' && resolvedPlace.districtId) {
    parentUnreached = sumUnreachedInDistrict(resolvedPlace.districtId);
  }

  const parentGeometryType: 'polygon' | 'point' =
    level === 'india' || level === 'state' ? 'polygon' : 'point';

  const parentRow = computeAreaSummary(
    resolvedPlace.raw ?? 'india',
    `${resolvedPlace.label} · Total`,
    scopedParentWomen,
    allWomen,
    pulseFilters,
    null,
    parentGeometryType,
    resolvedPlace.raw ? getAreaCoordinates(resolvedPlace.raw) : null,
    parentUnreached,
    null,
    null
  );

  const parentMsVal = getNumeric(parentRow.successMs);
  const parentLitVal = getNumeric(parentRow.successLit);
  const children: AreaSummaryRow[] = [];

  if (level === 'india') {
    for (const state of STATES) {
      const rowFilters: PulseFilters = { ...pulseFilters, state: state.id };
      const rowWomen = filterWomen(scopedParentWomen, { state: state.id });
      if (rowWomen.length === 0 && hasActiveFilters) continue;
      children.push(
        computeAreaSummary(
          state.id,
          state.name,
          rowWomen,
          allWomen,
          rowFilters,
          state.id,
          'polygon',
          getAreaCoordinates(state.id),
          sumUnreachedInState(state.id),
          parentMsVal,
          parentLitVal
        )
      );
    }
  } else if (level === 'state') {
    for (const dist of DISTRICTS.filter((d) => d.stateId === resolvedPlace.stateId)) {
      const rowFilters: PulseFilters = { ...pulseFilters, district: dist.id };
      const rowWomen = filterWomen(scopedParentWomen, { district: dist.id });
      if (rowWomen.length === 0 && hasActiveFilters) continue;
      children.push(
        computeAreaSummary(
          dist.id,
          dist.name,
          rowWomen,
          allWomen,
          rowFilters,
          dist.id,
          'polygon',
          getAreaCoordinates(dist.id),
          sumUnreachedInDistrict(dist.id),
          parentMsVal,
          parentLitVal
        )
      );
    }
  } else if (level === 'district') {
    const blocks = BLOCKS.filter((b) => b.districtId === resolvedPlace.districtId);
    for (const block of blocks) {
      if (block.isUnreached) {
        const est = block.unreachedEstimate ?? 0;
        children.push({
          id: block.id,
          label: block.name,
          subLabel: 'Estimate · Unreached',
          drillPlace: null,
          geometryType: 'point',
          coordinates: getAreaCoordinates(block.id),
          isUnreached: true,
          unreachedEstimate: block.unreachedEstimate,
          unreachedMetric: {
            value: est,
            numerator: est,
            denominator: null,
            status: 'ok',
          },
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
        if (rowWomen.length === 0 && hasActiveFilters) continue;
        children.push(
          computeAreaSummary(
            block.id,
            block.name,
            rowWomen,
            allWomen,
            rowFilters,
            block.id,
            'point',
            getAreaCoordinates(block.id),
            0,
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
      if (rowWomen.length === 0 && hasActiveFilters) continue;
      const partnerName = PARTNERS[centre.partnerId].displayName;
      children.push(
        computeAreaSummary(
          centre.id,
          centre.name,
          rowWomen,
          allWomen,
          rowFilters,
          centre.id,
          'point',
          getAreaCoordinates(centre.id),
          null,
          parentMsVal,
          parentLitVal,
          partnerName
        )
      );
    }
  }

  let mapSingleCentre: AreaSummaryRow | null = null;
  if ((level === 'centre' || level === 'batch') && resolvedPlace.centreId) {
    const centre = CENTRES.find((c) => c.id === resolvedPlace.centreId);
    if (centre) {
      const centreFilters: PulseFilters = {
        ...pulseFilters,
        batchId: null,
        centreId: centre.id,
      };
      const centreWomen =
        level === 'centre'
          ? scopedParentWomen
          : filterWomen(allWomen, centreFilters);
      const partnerName = PARTNERS[centre.partnerId].displayName;
      mapSingleCentre = computeAreaSummary(
        centre.id,
        centre.name,
        centreWomen,
        allWomen,
        centreFilters,
        null,
        'point',
        getAreaCoordinates(centre.id),
        null,
        null,
        null,
        partnerName
      );
    }
  }

  return { parentRow, children, mapSingleCentre };
}

export function extractMapValueFromRow(
  row: AreaSummaryRow,
  colourBy: ColourByOption,
  colourProgramme: ProgrammeId,
  belowDistrictLevel: boolean,
  moneyUntracked: boolean
): {
  status: MetricResult['status'];
  numericValue: number | null;
  formattedValue: string;
  countDetail: string;
} {
  const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const fmtInr = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
  const fmtCnt = (v: number) => Math.round(v).toLocaleString('en-IN');

  if (colourBy === 'success') {
    const res = colourProgramme === 'micro-skilling' ? row.successMs : row.successLit;
    if (row.isUnreached) {
      return {
        status: 'none',
        numericValue: null,
        formattedValue: 'No programme here',
        countDetail: row.unreachedEstimate ? `${fmtCnt(row.unreachedEstimate)} unreached` : 'Estimate',
      };
    }
    if (res.status === 'ok' && res.value !== null) {
      return {
        status: 'ok',
        numericValue: res.value,
        formattedValue: fmtPct(res.value),
        countDetail: `${fmtCnt(res.numerator ?? 0)} of ${fmtCnt(res.denominator ?? 0)} due`,
      };
    }
    return {
      status: res.status,
      numericValue: null,
      formattedValue:
        res.status === 'too_few'
          ? 'Too few to compare'
          : res.status === 'not_due'
          ? 'Follow-up not due'
          : 'No programme here',
      countDetail:
        res.denominator !== null && res.denominator > 0
          ? `${fmtCnt(res.numerator ?? 0)} of ${fmtCnt(res.denominator)} due`
          : `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
    };
  }

  if (colourBy === 'coverage') {
    const res = row.coverage;
    if (row.isUnreached) {
      return {
        status: 'none',
        numericValue: null,
        formattedValue: 'No programme here',
        countDetail: row.unreachedEstimate ? `${fmtCnt(row.unreachedEstimate)} unreached` : 'Estimate',
      };
    }
    if (res.status === 'ok' && res.value !== null) {
      return {
        status: 'ok',
        numericValue: res.value,
        formattedValue: fmtPct(res.value),
        countDetail: `${fmtCnt(res.numerator ?? 0)} of ${fmtCnt(res.denominator ?? 0)} due`,
      };
    }
    return {
      status: res.status,
      numericValue: null,
      formattedValue:
        res.status === 'too_few'
          ? 'Too few to compare'
          : res.status === 'not_due'
          ? 'Follow-up not due'
          : 'No programme here',
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
    };
  }

  if (colourBy === 'cost') {
    if (belowDistrictLevel || moneyUntracked) {
      return {
        status: 'not_tracked',
        numericValue: null,
        formattedValue: 'Not tracked at this level',
        countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
      };
    }
    const res = colourProgramme === 'micro-skilling' ? row.costMs : row.costLit;
    if (res.status === 'ok' && res.value !== null) {
      return {
        status: 'ok',
        numericValue: res.value,
        formattedValue: fmtInr(res.value),
        countDetail: `${fmtCnt(res.denominator ?? 0)} succeeded · Cohort 1`,
      };
    }
    return {
      status: res.status,
      numericValue: null,
      formattedValue:
        res.status === 'too_few'
          ? 'Too few to compare'
          : res.status === 'not_due'
          ? 'Follow-up not due'
          : res.status === 'not_tracked'
          ? 'Not tracked at this level'
          : 'No programme here',
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
    };
  }

  if (colourBy === 'flags') {
    if (row.isUnreached) {
      return {
        status: 'none',
        numericValue: null,
        formattedValue: 'No programme here',
        countDetail: row.unreachedEstimate ? `${fmtCnt(row.unreachedEstimate)} unreached` : 'Estimate',
      };
    }
    const res = row.flags;
    const v = res.value ?? 0;
    return {
      status: res.status,
      numericValue: res.status === 'ok' ? v : null,
      formattedValue: fmtCnt(v),
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
    };
  }

  // colourBy === 'unreached'
  const res = row.unreachedMetric;
  if (res.status === 'not_tracked' || res.value === null) {
    return {
      status: 'not_tracked',
      numericValue: null,
      formattedValue: 'Not tracked at this level',
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
    };
  }
  return {
    status: 'ok',
    numericValue: res.value,
    formattedValue: fmtCnt(res.value),
    countDetail: row.isUnreached
      ? 'Estimate'
      : res.value > 0
      ? 'Estimate in unreached blocks'
      : `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
  };
}
