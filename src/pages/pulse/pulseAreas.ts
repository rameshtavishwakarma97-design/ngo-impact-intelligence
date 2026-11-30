import { AS_OF, MIN_N, PARTNERS, type ProgrammeId, diffDaysUtc } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  BATCHES,
  BLOCKS,
  CENTRES,
  DISTRICTS,
  FIELD_OFFICERS,
  STATES,
} from '../../data/reference';
import {
  type AttentionFlag,
  type CellStatusResult,
  type FlagRollupResult,
  type FlagRollupScope,
  type MetricResult,
  type PulseFilters,
  filterWomen,
  getCommittedMoney,
  getCompletion,
  getCostPerSuccessfulWoman,
  getEnrolled,
  getFlags,
  getFollowUpCoverage,
  getGrantPeriodElapsed,
  getHeldTranches,
  getMeasureStatus,
  getOverdueCount,
  getReleasedMoney,
  getSuccessAmongSurveyed,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
  getUtilisedMoney,
  hasUntrackedMoneyFilter,
  rollupFlagsForScope,
  comparisonFilters,
  stripPlaceFromFilters,
} from '../../data/metrics';
import type { PlaceLevel, ResolvedPlace } from '../../state/filters';
import { getLedger } from '../../state/ledger';
import { getAreaCoordinates } from './boundaryShapes';

export interface AreaSummaryRow {
  id: string;
  label: string;
  subLabel?: string;
  drillPlace: string | null;
  rowLevel: 'state' | 'district' | 'block' | 'centre';
  hasExpandableChildren: boolean;
  scope: FlagRollupScope;
  geometryType: 'polygon' | 'point';
  coordinates: [number, number] | null; // [lng, lat]
  isUnreached: boolean;
  unreachedEstimate: number | null;
  unreachedMetric: MetricResult;
  enrolled: MetricResult;
  completion: MetricResult;
  completionStatus: CellStatusResult;
  coverage: MetricResult;
  coverageStatus: CellStatusResult;
  overdue: MetricResult;
  successMs: MetricResult;
  successMsStatus: CellStatusResult;
  successMsSurveyed: MetricResult;
  successLit: MetricResult;
  successLitStatus: CellStatusResult;
  successLitSurveyed: MetricResult;
  vsParentMs: number | null;
  vsParentLit: number | null;
  costMs: MetricResult;
  costMsStatus: CellStatusResult;
  costLit: MetricResult;
  costLitStatus: CellStatusResult;
  flags: MetricResult;
  flagsRollup: FlagRollupResult;
  childBatchCount?: number;
}

export interface BatchSummaryRow {
  id: string;
  label: string;
  drillPlace: string | null;
  officerLabel: string;
  enrolled: MetricResult;
  attendance: MetricResult;
  completion: MetricResult;
  completionStatus: CellStatusResult;
  coverage: MetricResult;
  coverageStatus: CellStatusResult;
  lastDataIso: string;
  staleDays: number;
}

export type MapMeasureOption =
  | 'flags'
  | 'success'
  | 'coverage'
  | 'cost'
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
  statusTone: CellStatusResult['tone'];
  statusSymbol: string;
  numericValue: number | null;
  formattedValue: string;
  countDetail: string;
  flagCount: number;
}

export interface PortfolioBaselines {
  successMs: MetricResult;
  successLit: MetricResult;
  costMs: MetricResult;
  costLit: MetricResult;
  flags: AttentionFlag[];
}

export interface AreaModel {
  selectedPlace: ResolvedPlace;
  displayLevel: PlaceLevel;
  displayChildrenKind: 'areas' | 'batches';
  isSingleChildUnwrapped: boolean;
  effectiveCentreId: string | null;
  effectiveParentDistrictId: string | null;
  effectiveMapParentPlaceId: string | null;
  parentRow: AreaSummaryRow;
  children: AreaSummaryRow[];
  mapSingleCentre: AreaSummaryRow | null;
  baselines: PortfolioBaselines;
  moneyUntracked: boolean;
  committed: MetricResult;
  released: MetricResult;
  utilised: MetricResult;
  held: MetricResult;
  elapsed: MetricResult;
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

const PORTFOLIO_FLAGS_CACHE = new WeakMap<readonly Woman[], Map<string, AttentionFlag[]>>();

function getCachedPortfolioFlags(
  allWomen: readonly Woman[],
  portfolioFilters: PulseFilters
): AttentionFlag[] {
  let byKey = PORTFOLIO_FLAGS_CACHE.get(allWomen);
  if (!byKey) {
    byKey = new Map();
    PORTFOLIO_FLAGS_CACHE.set(allWomen, byKey);
  }
  const cacheKey = [
    getLedger().version,
    portfolioFilters.programme ?? 'all',
    (portfolioFilters.partnerIds ?? []).join(','),
    (portfolioFilters.cohorts ?? []).join(','),
  ].join('|');

  let cached = byKey.get(cacheKey);
  if (!cached) {
    cached = getFlags(
      allWomen,
      CENTRES,
      getLedger().grants,
      getLedger().issues,
      getLedger().tranches,
      portfolioFilters,
      AS_OF
    );
    byKey.set(cacheKey, cached);
  }
  return cached;
}

export function computePortfolioBaselines(
  allWomen: readonly Woman[],
  pulseFilters: PulseFilters
): PortfolioBaselines {
  const compareFilters = comparisonFilters(pulseFilters);
  const compareWomen = filterWomen(allWomen, compareFilters);
  return {
    successMs: getSuccessMicroSkilling(compareWomen, AS_OF),
    successLit: getSuccessLiteracy(compareWomen, AS_OF),
    costMs: getCostPerSuccessfulWoman(
      compareWomen,
      getLedger().grants,
      compareFilters,
      'micro-skilling',
      1,
      AS_OF
    ),
    costLit: getCostPerSuccessfulWoman(
      compareWomen,
      getLedger().grants,
      compareFilters,
      'literacy',
      1,
      AS_OF
    ),
    // Flags still follow the partner filter
    flags: getCachedPortfolioFlags(allWomen, stripPlaceFromFilters(pulseFilters)),
  };
}

function computeAreaSummary(params: {
  id: string;
  label: string;
  rowLevel: 'state' | 'district' | 'block' | 'centre';
  hasExpandableChildren: boolean;
  scope: FlagRollupScope;
  rowWomen: readonly Woman[];
  allWomen: readonly Woman[];
  rowFilters: PulseFilters;
  baselines: PortfolioBaselines;
  drillPlace: string | null;
  geometryType: 'polygon' | 'point';
  coordinates: [number, number] | null;
  unreachedCount: number | null;
  parentMsVal: number | null;
  parentLitVal: number | null;
  subLabel?: string;
  childBatchCount?: number;
}): AreaSummaryRow {
  const {
    id,
    label,
    rowLevel,
    hasExpandableChildren,
    scope,
    rowWomen,
    allWomen: _allWomen,
    rowFilters,
    baselines,
    drillPlace,
    geometryType,
    coordinates,
    unreachedCount,
    parentMsVal,
    parentLitVal,
    subLabel,
    childBatchCount,
  } = params;

  const enrolled = getEnrolled(rowWomen);
  const completion = getCompletion(rowWomen, AS_OF);
  const coverage = getFollowUpCoverage(rowWomen, AS_OF);
  const overdue = getOverdueCount(rowWomen, AS_OF);
  const successMs = getSuccessMicroSkilling(rowWomen, AS_OF);
  const successMsSurveyed = getSuccessAmongSurveyed(rowWomen, 'micro-skilling', AS_OF);
  const successLit = getSuccessLiteracy(rowWomen, AS_OF);
  const successLitSurveyed = getSuccessAmongSurveyed(rowWomen, 'literacy', AS_OF);

  const costMs = getCostPerSuccessfulWoman(
    rowWomen,
    getLedger().grants,
    rowFilters,
    'micro-skilling',
    1,
    AS_OF
  );
  const costLit = getCostPerSuccessfulWoman(
    rowWomen,
    getLedger().grants,
    rowFilters,
    'literacy',
    1,
    AS_OF
  );

  const flagsRollup = rollupFlagsForScope(baselines.flags, scope);
  const flags: MetricResult = {
    value: flagsRollup.count,
    numerator: flagsRollup.count,
    denominator: flagsRollup.count,
    status: 'ok',
  };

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
    rowLevel,
    hasExpandableChildren,
    scope,
    geometryType,
    coordinates,
    isUnreached: false,
    unreachedEstimate: null,
    unreachedMetric,
    enrolled,
    completion,
    completionStatus: getMeasureStatus('completion', completion),
    coverage,
    coverageStatus: getMeasureStatus('coverage', coverage),
    overdue,
    successMs,
    successMsStatus: getMeasureStatus('success', successMs, baselines.successMs),
    successMsSurveyed,
    successLit,
    successLitStatus: getMeasureStatus('success', successLit, baselines.successLit),
    successLitSurveyed,
    vsParentMs: parentMsVal !== null && msVal !== null ? msVal - parentMsVal : null,
    vsParentLit: parentLitVal !== null && litVal !== null ? litVal - parentLitVal : null,
    costMs,
    costMsStatus: getMeasureStatus('cost', costMs, baselines.costMs),
    costLit,
    costLitStatus: getMeasureStatus('cost', costLit, baselines.costLit),
    flags,
    flagsRollup,
    childBatchCount,
  };
}

interface RawChildDescriptor {
  level: 'state' | 'district' | 'block' | 'centre';
  id: string;
  stateId: string;
  districtId: string | null;
  blockId: string | null;
  centreId: string | null;
  isUnreached: boolean;
}

function listMatchedDirectChildren(
  cursor: {
    level: PlaceLevel;
    stateId: string | null;
    districtId: string | null;
    blockId: string | null;
    centreId: string | null;
  },
  scopedParentWomen: readonly Woman[],
  hasActiveFilters: boolean
): RawChildDescriptor[] {
  const out: RawChildDescriptor[] = [];

  if (cursor.level === 'india') {
    for (const s of STATES) {
      const rw = filterWomen(scopedParentWomen, { state: s.id });
      if (rw.length === 0 && hasActiveFilters) continue;
      out.push({
        level: 'state',
        id: s.id,
        stateId: s.id,
        districtId: null,
        blockId: null,
        centreId: null,
        isUnreached: false,
      });
    }
    return out;
  }

  if (cursor.level === 'state' && cursor.stateId) {
    for (const d of DISTRICTS.filter((item) => item.stateId === cursor.stateId)) {
      const rw = filterWomen(scopedParentWomen, { district: d.id });
      if (rw.length === 0 && hasActiveFilters) continue;
      out.push({
        level: 'district',
        id: d.id,
        stateId: d.stateId,
        districtId: d.id,
        blockId: null,
        centreId: null,
        isUnreached: false,
      });
    }
    return out;
  }

  if (cursor.level === 'district' && cursor.districtId) {
    for (const b of BLOCKS.filter((item) => item.districtId === cursor.districtId)) {
      if (b.isUnreached) {
        out.push({
          level: 'block',
          id: b.id,
          stateId: b.stateId,
          districtId: b.districtId,
          blockId: b.id,
          centreId: null,
          isUnreached: true,
        });
      } else {
        const rw = filterWomen(scopedParentWomen, { block: b.id });
        if (rw.length === 0 && hasActiveFilters) continue;
        out.push({
          level: 'block',
          id: b.id,
          stateId: b.stateId,
          districtId: b.districtId,
          blockId: b.id,
          centreId: null,
          isUnreached: false,
        });
      }
    }
    return out;
  }

  if (cursor.level === 'block' && cursor.blockId) {
    for (const c of CENTRES.filter((item) => item.blockId === cursor.blockId)) {
      const rw = filterWomen(scopedParentWomen, { centreId: c.id });
      if (rw.length === 0 && hasActiveFilters) continue;
      out.push({
        level: 'centre',
        id: c.id,
        stateId: c.stateId,
        districtId: c.districtId,
        blockId: c.blockId,
        centreId: c.id,
        isUnreached: false,
      });
    }
    return out;
  }

  return out;
}

/**
 * Resolves Section 10's single-child rule:
 * "when the selected place has exactly one child that has children of its own, list and map those instead."
 */
function resolveUnwrappedCursor(
  startCursor: {
    level: PlaceLevel;
    stateId: string | null;
    districtId: string | null;
    blockId: string | null;
    centreId: string | null;
  },
  scopedParentWomen: readonly Woman[],
  hasActiveFilters: boolean
): {
  displayLevel: PlaceLevel;
  stateId: string | null;
  districtId: string | null;
  blockId: string | null;
  centreId: string | null;
  unwrapped: boolean;
} {
  let cursor = { ...startCursor };
  let unwrapped = false;

  while (
    cursor.level === 'india' ||
    cursor.level === 'state' ||
    cursor.level === 'district' ||
    cursor.level === 'block'
  ) {
    const direct = listMatchedDirectChildren(cursor, scopedParentWomen, hasActiveFilters);
    if (direct.length !== 1 || direct[0].isUnreached) {
      break;
    }
    const onlyChild = direct[0];
    if (onlyChild.level === 'centre') {
      // A centre has batches as children -> unwrap to show its batch list / single-centre map view
      cursor = {
        level: 'centre',
        stateId: onlyChild.stateId,
        districtId: onlyChild.districtId,
        blockId: onlyChild.blockId,
        centreId: onlyChild.centreId,
      };
      unwrapped = true;
      break;
    }

    // Check if that single state/district/block child has >= 1 children of its own
    const grandchildren = listMatchedDirectChildren(
      {
        level: onlyChild.level,
        stateId: onlyChild.stateId,
        districtId: onlyChild.districtId,
        blockId: onlyChild.blockId,
        centreId: null,
      },
      scopedParentWomen,
      hasActiveFilters
    );
    if (grandchildren.length === 0) break;

    cursor = {
      level: onlyChild.level,
      stateId: onlyChild.stateId,
      districtId: onlyChild.districtId,
      blockId: onlyChild.blockId,
      centreId: null,
    };
    unwrapped = true;
  }

  return {
    displayLevel: cursor.level,
    stateId: cursor.stateId,
    districtId: cursor.districtId,
    blockId: cursor.blockId,
    centreId: cursor.centreId,
    unwrapped,
  };
}

function buildRowsAtCursor(
  cursorLevel: PlaceLevel,
  cursorIds: {
    stateId: string | null;
    districtId: string | null;
    blockId: string | null;
  },
  allWomen: readonly Woman[],
  scopedParentWomen: readonly Woman[],
  baseFilters: PulseFilters,
  baselines: PortfolioBaselines,
  parentMsVal: number | null,
  parentLitVal: number | null,
  hasActiveFilters: boolean
): AreaSummaryRow[] {
  const children: AreaSummaryRow[] = [];

  if (cursorLevel === 'india') {
    for (const state of STATES) {
      const rowFilters: PulseFilters = { ...baseFilters, state: state.id };
      const rowWomen = filterWomen(scopedParentWomen, { state: state.id });
      if (rowWomen.length === 0 && hasActiveFilters) continue;
      const expanded = resolveUnwrappedCursor(
        { level: 'state', stateId: state.id, districtId: null, blockId: null, centreId: null },
        rowWomen,
        hasActiveFilters
      );
      const expandableList = listMatchedDirectChildren(
        {
          level: expanded.displayLevel,
          stateId: expanded.stateId,
          districtId: expanded.districtId,
          blockId: expanded.blockId,
          centreId: expanded.centreId,
        },
        rowWomen,
        hasActiveFilters
      );
      children.push(
        computeAreaSummary({
          id: state.id,
          label: state.name,
          rowLevel: 'state',
          hasExpandableChildren: expanded.displayLevel !== 'centre' && expandableList.length >= 2,
          scope: { stateId: state.id },
          rowWomen,
          allWomen,
          rowFilters,
          baselines,
          drillPlace: state.id,
          geometryType: 'polygon',
          coordinates: getAreaCoordinates(state.id),
          unreachedCount: sumUnreachedInState(state.id),
          parentMsVal,
          parentLitVal,
        })
      );
    }
    return children;
  }

  if (cursorLevel === 'state' && cursorIds.stateId) {
    for (const dist of DISTRICTS.filter((d) => d.stateId === cursorIds.stateId)) {
      const rowFilters: PulseFilters = { ...baseFilters, state: dist.stateId, district: dist.id };
      const rowWomen = filterWomen(scopedParentWomen, { district: dist.id });
      if (rowWomen.length === 0 && hasActiveFilters) continue;
      const expanded = resolveUnwrappedCursor(
        {
          level: 'district',
          stateId: dist.stateId,
          districtId: dist.id,
          blockId: null,
          centreId: null,
        },
        rowWomen,
        hasActiveFilters
      );
      const expandableList = listMatchedDirectChildren(
        {
          level: expanded.displayLevel,
          stateId: expanded.stateId,
          districtId: expanded.districtId,
          blockId: expanded.blockId,
          centreId: expanded.centreId,
        },
        rowWomen,
        hasActiveFilters
      );
      children.push(
        computeAreaSummary({
          id: dist.id,
          label: dist.name,
          rowLevel: 'district',
          hasExpandableChildren: expanded.displayLevel !== 'centre' && expandableList.length >= 2,
          scope: { stateId: dist.stateId, districtId: dist.id },
          rowWomen,
          allWomen,
          rowFilters,
          baselines,
          drillPlace: dist.id,
          geometryType: 'polygon',
          coordinates: getAreaCoordinates(dist.id),
          unreachedCount: sumUnreachedInDistrict(dist.id),
          parentMsVal,
          parentLitVal,
        })
      );
    }
    return children;
  }

  if (cursorLevel === 'district' && cursorIds.districtId) {
    const blocks = BLOCKS.filter((b) => b.districtId === cursorIds.districtId);
    for (const block of blocks) {
      if (block.isUnreached) {
        const est = block.unreachedEstimate ?? 0;
        const noneStatus = getMeasureStatus('completion', {
          value: null,
          numerator: 0,
          denominator: 0,
          status: 'none',
        });
        const notTrackedStatus = getMeasureStatus('cost', {
          value: null,
          numerator: null,
          denominator: null,
          status: 'not_tracked',
        });
        children.push({
          id: block.id,
          label: block.name,
          subLabel: 'Estimate',
          drillPlace: null,
          rowLevel: 'block',
          hasExpandableChildren: false,
          scope: { stateId: block.stateId, districtId: block.districtId, blockId: block.id },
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
          completionStatus: noneStatus,
          coverage: { value: null, numerator: 0, denominator: 0, status: 'none' },
          coverageStatus: noneStatus,
          overdue: { value: 0, numerator: 0, denominator: 0, status: 'none' },
          successMs: { value: null, numerator: 0, denominator: 0, status: 'none' },
          successMsStatus: noneStatus,
          successMsSurveyed: { value: null, numerator: 0, denominator: 0, status: 'none' },
          successLit: { value: null, numerator: 0, denominator: 0, status: 'none' },
          successLitStatus: noneStatus,
          successLitSurveyed: { value: null, numerator: 0, denominator: 0, status: 'none' },
          vsParentMs: null,
          vsParentLit: null,
          costMs: { value: null, numerator: null, denominator: null, status: 'not_tracked' },
          costMsStatus: notTrackedStatus,
          costLit: { value: null, numerator: null, denominator: null, status: 'not_tracked' },
          costLitStatus: notTrackedStatus,
          flags: { value: 0, numerator: 0, denominator: 0, status: 'ok' },
          flagsRollup: {
            count: 0,
            status: 'none',
            symbol: '✓',
            label: '✓ None',
            flags: [],
          },
        });
      } else {
        const rowFilters: PulseFilters = {
          ...baseFilters,
          state: block.stateId,
          district: block.districtId,
          block: block.id,
        };
        const rowWomen = filterWomen(scopedParentWomen, { block: block.id });
        if (rowWomen.length === 0 && hasActiveFilters) continue;
        const expanded = resolveUnwrappedCursor(
          {
            level: 'block',
            stateId: block.stateId,
            districtId: block.districtId,
            blockId: block.id,
            centreId: null,
          },
          rowWomen,
          hasActiveFilters
        );
        const blockCentres = CENTRES.filter((c) => c.blockId === block.id);
        children.push(
          computeAreaSummary({
            id: block.id,
            label: block.name,
            rowLevel: 'block',
            hasExpandableChildren: expanded.displayLevel !== 'centre' && blockCentres.length >= 2,
            scope: { stateId: block.stateId, districtId: block.districtId, blockId: block.id },
            rowWomen,
            allWomen,
            rowFilters,
            baselines,
            drillPlace: block.id,
            geometryType: 'point',
            coordinates: getAreaCoordinates(block.id),
            unreachedCount: 0,
            parentMsVal,
            parentLitVal,
            subLabel: block.isCityZone ? 'City zone' : 'Block',
          })
        );
      }
    }
    return children;
  }

  if (cursorLevel === 'block' && cursorIds.blockId) {
    for (const centre of CENTRES.filter((c) => c.blockId === cursorIds.blockId)) {
      const rowFilters: PulseFilters = {
        ...baseFilters,
        state: centre.stateId,
        district: centre.districtId,
        block: centre.blockId,
        centreId: centre.id,
      };
      const rowWomen = filterWomen(scopedParentWomen, { centreId: centre.id });
      if (rowWomen.length === 0 && hasActiveFilters) continue;
      const partnerName = PARTNERS[centre.partnerId].displayName;
      const batchCount = BATCHES.filter((b) => b.centreId === centre.id).length;
      children.push(
        computeAreaSummary({
          id: centre.id,
          label: centre.name,
          rowLevel: 'centre',
          hasExpandableChildren: false,
          scope: {
            stateId: centre.stateId,
            districtId: centre.districtId,
            blockId: centre.blockId,
            centreId: centre.id,
          },
          rowWomen,
          allWomen,
          rowFilters,
          baselines,
          drillPlace: centre.id,
          geometryType: 'point',
          coordinates: getAreaCoordinates(centre.id),
          unreachedCount: null,
          parentMsVal,
          parentLitVal,
          subLabel: partnerName,
          childBatchCount: batchCount,
        })
      );
    }
    return children;
  }

  return children;
}

// A model depends only on the women, place, filters and ledger, so it can be reused.
const MODEL_CACHE = new WeakMap<readonly Woman[], Map<string, AreaModel>>();
const MODEL_CACHE_SIZE = 40;

export function buildAreaModel(
  allWomen: readonly Woman[],
  scopedParentWomen: readonly Woman[],
  resolvedPlace: ResolvedPlace,
  pulseFilters: PulseFilters,
  hasActiveFilters: boolean
): AreaModel {
  let models = MODEL_CACHE.get(allWomen);
  if (!models) {
    models = new Map();
    MODEL_CACHE.set(allWomen, models);
  }
  const key = JSON.stringify([
    getLedger().version,
    resolvedPlace.raw,
    pulseFilters,
    hasActiveFilters,
    scopedParentWomen.length,
  ]);
  const known = models.get(key);
  if (known) return known;

  const model = computeAreaModel(allWomen, scopedParentWomen, resolvedPlace, pulseFilters, hasActiveFilters);
  if (models.size >= MODEL_CACHE_SIZE) models.delete(models.keys().next().value!);
  models.set(key, model);
  return model;
}

function computeAreaModel(
  allWomen: readonly Woman[],
  scopedParentWomen: readonly Woman[],
  resolvedPlace: ResolvedPlace,
  pulseFilters: PulseFilters,
  hasActiveFilters: boolean
): AreaModel {
  const baselines = computePortfolioBaselines(allWomen, pulseFilters);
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

  const parentScope: FlagRollupScope = {
    stateId: resolvedPlace.stateId,
    districtId: resolvedPlace.districtId,
    blockId: resolvedPlace.blockId,
    centreId: resolvedPlace.centreId,
  };

  const parentRow = computeAreaSummary({
    id: resolvedPlace.raw ?? 'india',
    label: `${resolvedPlace.label} · Total`,
    rowLevel: level === 'india' ? 'state' : level === 'batch' ? 'centre' : level,
    hasExpandableChildren: false,
    scope: parentScope,
    rowWomen: scopedParentWomen,
    allWomen,
    rowFilters: pulseFilters,
    baselines,
    drillPlace: null,
    geometryType: parentGeometryType,
    coordinates: resolvedPlace.raw ? getAreaCoordinates(resolvedPlace.raw) : null,
    unreachedCount: parentUnreached,
    parentMsVal: null,
    parentLitVal: null,
  });

  const parentMsVal = getNumeric(parentRow.successMs);
  const parentLitVal = getNumeric(parentRow.successLit);

  const unwrapped = resolveUnwrappedCursor(
    {
      level: resolvedPlace.level,
      stateId: resolvedPlace.stateId,
      districtId: resolvedPlace.districtId,
      blockId: resolvedPlace.blockId,
      centreId: resolvedPlace.centreId,
    },
    scopedParentWomen,
    hasActiveFilters
  );

  const displayChildrenKind: 'areas' | 'batches' =
    unwrapped.displayLevel === 'centre' || unwrapped.displayLevel === 'batch'
      ? 'batches'
      : 'areas';

  const children =
    displayChildrenKind === 'areas'
      ? buildRowsAtCursor(
          unwrapped.displayLevel,
          unwrapped,
          allWomen,
          scopedParentWomen,
          pulseFilters,
          baselines,
          parentMsVal,
          parentLitVal,
          hasActiveFilters
        )
      : [];

  let mapSingleCentre: AreaSummaryRow | null = null;
  if (displayChildrenKind === 'batches' && unwrapped.centreId) {
    const centre = CENTRES.find((c) => c.id === unwrapped.centreId);
    if (centre) {
      const centreFilters: PulseFilters = {
        ...pulseFilters,
        state: centre.stateId,
        district: centre.districtId,
        block: centre.blockId,
        centreId: centre.id,
        batchId: null,
      };
      const centreWomen =
        resolvedPlace.level === 'centre'
          ? scopedParentWomen
          : filterWomen(allWomen, centreFilters);
      const partnerName = PARTNERS[centre.partnerId].displayName;
      const batchCount = BATCHES.filter((b) => b.centreId === centre.id).length;
      mapSingleCentre = computeAreaSummary({
        id: centre.id,
        label: centre.name,
        rowLevel: 'centre',
        hasExpandableChildren: false,
        scope: {
          stateId: centre.stateId,
          districtId: centre.districtId,
          blockId: centre.blockId,
          centreId: centre.id,
        },
        rowWomen: centreWomen,
        allWomen,
        rowFilters: centreFilters,
        baselines,
        drillPlace: null,
        geometryType: 'point',
        coordinates: getAreaCoordinates(centre.id),
        unreachedCount: null,
        parentMsVal: null,
        parentLitVal: null,
        subLabel: partnerName,
        childBatchCount: batchCount,
      });
    }
  }

  const effectiveMapParentPlaceId =
    unwrapped.displayLevel === 'state'
      ? unwrapped.stateId
      : unwrapped.displayLevel === 'district'
      ? unwrapped.districtId
      : unwrapped.displayLevel === 'block'
      ? unwrapped.blockId
      : unwrapped.centreId;

  const moneyUntracked = hasUntrackedMoneyFilter(pulseFilters);
  const committed = getCommittedMoney(getLedger().grants, pulseFilters);
  const released = getReleasedMoney(getLedger().grants, pulseFilters);
  const utilised = getUtilisedMoney(getLedger().grants, pulseFilters);
  const held = getHeldTranches(getLedger().tranches, pulseFilters);
  const elapsed = getGrantPeriodElapsed(AS_OF);

  return {
    selectedPlace: resolvedPlace,
    displayLevel: unwrapped.displayLevel,
    displayChildrenKind,
    isSingleChildUnwrapped: unwrapped.unwrapped,
    effectiveCentreId: unwrapped.centreId,
    effectiveParentDistrictId: unwrapped.districtId,
    effectiveMapParentPlaceId,
    parentRow,
    children,
    mapSingleCentre,
    baselines,
    moneyUntracked,
    committed,
    released,
    utilised,
    held,
    elapsed,
  };
}

/**
 * Computes one-level inline child rows for an expandable row in Table View,
 * obeying Section 10's single-child rule.
 */
export function buildInlineExpandedRows(
  row: AreaSummaryRow,
  allWomen: readonly Woman[],
  pulseFilters: PulseFilters,
  baselines: PortfolioBaselines,
  hasActiveFilters: boolean
): AreaSummaryRow[] {
  if (!row.hasExpandableChildren) return [];
  const startCursor = {
    level: row.rowLevel as PlaceLevel,
    stateId: row.scope.stateId ?? null,
    districtId: row.scope.districtId ?? null,
    blockId: row.scope.blockId ?? null,
    centreId: null,
  };
  const rowWomen = filterWomen(allWomen, {
    ...pulseFilters,
    state: startCursor.stateId,
    district: startCursor.districtId,
    block: startCursor.blockId,
  });
  const unwrapped = resolveUnwrappedCursor(startCursor, rowWomen, hasActiveFilters);
  if (unwrapped.displayLevel === 'centre' || unwrapped.displayLevel === 'batch') {
    return [];
  }
  const rowFilters: PulseFilters = {
    ...pulseFilters,
    state: unwrapped.stateId,
    district: unwrapped.districtId,
    block: unwrapped.blockId,
  };
  return buildRowsAtCursor(
    unwrapped.displayLevel,
    unwrapped,
    allWomen,
    rowWomen,
    rowFilters,
    baselines,
    getNumeric(row.successMs),
    getNumeric(row.successLit),
    hasActiveFilters
  );
}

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

export function buildBatchRowsModel(
  scopedParentWomen: readonly Woman[],
  resolvedPlace: ResolvedPlace,
  effectiveCentreId: string | null,
  selectedCohorts: readonly number[],
  hasActiveFilters: boolean
): {
  parentRow: BatchSummaryRow;
  children: BatchSummaryRow[];
} {
  const officerNameById = new Map(FIELD_OFFICERS.map((o) => [o.id, o.name]));
  const centreRec = effectiveCentreId
    ? CENTRES.find((c) => c.id === effectiveCentreId)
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
    resolvedPlace.level === 'batch' && resolvedPlace.batchId
      ? BATCHES.find((b) => b.id === resolvedPlace.batchId)
      : undefined;

  const lastSyncIso = centreRec?.lastSyncDate ?? AS_OF;
  const pComp = getCompletion(scopedParentWomen, AS_OF);
  const pCov = getFollowUpCoverage(scopedParentWomen, AS_OF);

  const parentRow: BatchSummaryRow = {
    id: resolvedPlace.raw ?? 'centre-total',
    label: `${resolvedPlace.label} · Total`,
    drillPlace: null,
    officerLabel: singleBatch
      ? officerNameById.get(singleBatch.officerId) ?? singleBatch.officerId
      : `${parentOfficerIds.size} officers`,
    enrolled: getEnrolled(scopedParentWomen),
    attendance: computeAttendanceMetric(scopedParentWomen),
    completion: pComp,
    completionStatus: getMeasureStatus('completion', pComp),
    coverage: pCov,
    coverageStatus: getMeasureStatus('coverage', pCov),
    lastDataIso: lastSyncIso,
    staleDays: diffDaysUtc(lastSyncIso, AS_OF),
  };

  const children: BatchSummaryRow[] = [];
  if (effectiveCentreId && resolvedPlace.level !== 'batch') {
    const batches = BATCHES.filter((b) => b.centreId === effectiveCentreId);
    for (const batch of batches) {
      const bWomen = womenByBatch.get(batch.id) ?? [];
      if (bWomen.length === 0 && hasActiveFilters) continue;
      if (selectedCohorts.length > 0 && !selectedCohorts.includes(batch.cohort)) {
        continue;
      }
      let maxDate = '';
      for (const w of bWomen) {
        for (const r of [w.m0, w.m3, w.m6]) {
          if (r && r.date > maxDate) maxDate = r.date;
        }
      }
      const batchLastIso = maxDate || lastSyncIso;
      const bComp = getCompletion(bWomen, AS_OF);
      const bCov = getFollowUpCoverage(bWomen, AS_OF);
      children.push({
        id: batch.id,
        label: batch.name,
        drillPlace: batch.id,
        officerLabel: officerNameById.get(batch.officerId) ?? batch.officerId,
        enrolled: getEnrolled(bWomen),
        attendance: computeAttendanceMetric(bWomen),
        completion: bComp,
        completionStatus: getMeasureStatus('completion', bComp),
        coverage: bCov,
        coverageStatus: getMeasureStatus('coverage', bCov),
        lastDataIso: batchLastIso,
        staleDays: diffDaysUtc(batchLastIso, AS_OF),
      });
    }
  }

  return { parentRow, children };
}

export function extractMapValueFromRow(
  row: AreaSummaryRow,
  measure: MapMeasureOption,
  activeProgramme: ProgrammeId,
  belowDistrictLevel: boolean,
  moneyUntracked: boolean
): {
  status: MetricResult['status'];
  statusTone: CellStatusResult['tone'];
  statusSymbol: string;
  numericValue: number | null;
  formattedValue: string;
  countDetail: string;
  flagCount: number;
} {
  const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`;
  const fmtInr = (v: number) => `₹${Math.round(v).toLocaleString('en-IN')}`;
  const fmtCnt = (v: number) => Math.round(v).toLocaleString('en-IN');

  if (measure === 'flags') {
    if (row.isUnreached) {
      return {
        status: 'none',
        statusTone: 'muted',
        statusSymbol: '',
        numericValue: null,
        formattedValue: 'No programme here',
        countDetail: row.unreachedEstimate ? `${fmtCnt(row.unreachedEstimate)} unreached` : 'Estimate',
        flagCount: 0,
      };
    }
    const r = row.flagsRollup;
    const tone: CellStatusResult['tone'] =
      r.status === 'red' ? 'red' : r.status === 'amber' ? 'amber' : 'neutral';
    return {
      status: 'ok',
      statusTone: tone,
      statusSymbol: r.symbol,
      numericValue: r.count,
      formattedValue: r.count > 0 ? `${r.symbol} ${r.count} inside` : '✓ None',
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
      flagCount: r.count,
    };
  }

  if (measure === 'success') {
    if (row.isUnreached) {
      return {
        status: 'none',
        statusTone: 'muted',
        statusSymbol: '',
        numericValue: null,
        formattedValue: 'No programme here',
        countDetail: row.unreachedEstimate ? `${fmtCnt(row.unreachedEstimate)} unreached` : 'Estimate',
        flagCount: row.flagsRollup.count,
      };
    }
    const res = activeProgramme === 'micro-skilling' ? row.successMs : row.successLit;
    const st = activeProgramme === 'micro-skilling' ? row.successMsStatus : row.successLitStatus;
    if (res.status === 'ok' && res.value !== null) {
      return {
        status: 'ok',
        statusTone: st.tone,
        statusSymbol: st.symbol,
        numericValue: res.value,
        formattedValue: fmtPct(res.value),
        countDetail: `${fmtCnt(res.numerator ?? 0)} of ${fmtCnt(res.denominator ?? 0)} due`,
        flagCount: row.flagsRollup.count,
      };
    }
    return {
      status: res.status,
      statusTone: 'muted',
      statusSymbol: '',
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
      flagCount: row.flagsRollup.count,
    };
  }

  if (measure === 'coverage') {
    if (row.isUnreached) {
      return {
        status: 'none',
        statusTone: 'muted',
        statusSymbol: '',
        numericValue: null,
        formattedValue: 'No programme here',
        countDetail: row.unreachedEstimate ? `${fmtCnt(row.unreachedEstimate)} unreached` : 'Estimate',
        flagCount: row.flagsRollup.count,
      };
    }
    const res = row.coverage;
    const st = row.coverageStatus;
    if (res.status === 'ok' && res.value !== null) {
      return {
        status: 'ok',
        statusTone: st.tone,
        statusSymbol: st.symbol,
        numericValue: res.value,
        formattedValue: fmtPct(res.value),
        countDetail: `${fmtCnt(res.numerator ?? 0)} of ${fmtCnt(res.denominator ?? 0)} due`,
        flagCount: row.flagsRollup.count,
      };
    }
    return {
      status: res.status,
      statusTone: 'muted',
      statusSymbol: '',
      numericValue: null,
      formattedValue:
        res.status === 'too_few'
          ? 'Too few to compare'
          : res.status === 'not_due'
          ? 'Follow-up not due'
          : 'No programme here',
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
      flagCount: row.flagsRollup.count,
    };
  }

  if (measure === 'cost') {
    if (belowDistrictLevel || moneyUntracked) {
      return {
        status: 'not_tracked',
        statusTone: 'muted',
        statusSymbol: '',
        numericValue: null,
        formattedValue: 'Not tracked at this level',
        countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
        flagCount: row.flagsRollup.count,
      };
    }
    const res = activeProgramme === 'micro-skilling' ? row.costMs : row.costLit;
    const st = activeProgramme === 'micro-skilling' ? row.costMsStatus : row.costLitStatus;
    if (res.status === 'ok' && res.value !== null) {
      return {
        status: 'ok',
        statusTone: st.tone,
        statusSymbol: st.symbol,
        numericValue: res.value,
        formattedValue: fmtInr(res.value),
        countDetail: `${fmtCnt(res.denominator ?? 0)} succeeded · Cohort 1`,
        flagCount: row.flagsRollup.count,
      };
    }
    return {
      status: res.status,
      statusTone: 'muted',
      statusSymbol: '',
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
      flagCount: row.flagsRollup.count,
    };
  }

  // measure === 'unreached' (neutral fill + number; no status)
  const res = row.unreachedMetric;
  if (res.status === 'not_tracked' || res.value === null) {
    return {
      status: 'not_tracked',
      statusTone: 'muted',
      statusSymbol: '',
      numericValue: null,
      formattedValue: 'Not tracked at this level',
      countDetail: `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
      flagCount: row.flagsRollup.count,
    };
  }
  return {
    status: 'ok',
    statusTone: 'neutral',
    statusSymbol: '',
    numericValue: res.value,
    formattedValue: fmtCnt(res.value),
    countDetail: row.isUnreached
      ? 'Estimate'
      : res.value > 0
      ? 'Estimate in unreached blocks'
      : `${fmtCnt(row.enrolled.value ?? 0)} enrolled`,
    flagCount: row.flagsRollup.count,
  };
}
