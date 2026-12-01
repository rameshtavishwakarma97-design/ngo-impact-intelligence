import {
  BATCHES,
  BLOCKS,
  COHORTS,
  DISTRICTS,
  FIELD_OFFICERS,
  STATES,
  type CentreRecord,
  type GrantRecord,
  type PartnerIssueRecord,
  type TrancheRecord,
} from './reference';
import {
  type CohortNumber,
  type PartnerId,
  type ProgrammeId,
  type Trade,
  AS_OF,
  CORPUS_INR,
  COST_ABOVE_AVERAGE_SHARE,
  FLAG_RULES,
  GRANT_PERIOD,
  MIN_N,
  NEAR_LIMIT_POINTS,
  PARTNERS,
  PRICE_RISE,
  REAL_INCOME_RISE_FOR_SUCCESS,
  SUCCESS_BELOW_AVERAGE_POINTS,
  TRADES,
  diffDaysUtc,
} from './config';
import type { AgeBand, Woman } from './generate';

export type MetricStatus = 'ok' | 'too_few' | 'not_tracked' | 'not_due' | 'none';

export interface MetricResult {
  value: number | null;
  numerator: number | null;
  denominator: number | null;
  status: MetricStatus;
  label?: string;
}

export type IncomeBandFilter = 'below_4000' | '4000_6000' | 'above_6000';

export interface PulseFilters {
  programme?: 'all' | ProgrammeId;
  state?: string | null; // accepts state id ('mh') or state name ('Maharashtra')
  district?: string | null; // accepts district id ('mh/pune') or district name ('Pune')
  block?: string | null;
  centreId?: string | null;
  batchId?: string | null;
  partnerIds?: PartnerId[];
  cohorts?: CohortNumber[];
  trade?: Trade | null;
  incomeBand?: IncomeBandFilter | null;
  ageBand?: AgeBand | null;
  hasSmartphone?: boolean | null;
}

function matchStateId(filterState: string, stateId: string): boolean {
  if (filterState === stateId) return true;
  const matched = STATES.find((s) => s.name === filterState || s.code === filterState);
  return matched ? matched.id === stateId : false;
}

function matchDistrictId(filterDistrict: string, districtId: string): boolean {
  if (filterDistrict === districtId) return true;
  const matched = DISTRICTS.find((d) => d.name === filterDistrict || d.code === filterDistrict);
  return matched ? matched.id === districtId : false;
}

export function hasUntrackedMoneyFilter(filters: PulseFilters = {}): boolean {
  return Boolean(
    filters.block ||
      filters.centreId ||
      filters.batchId ||
      filters.trade ||
      filters.incomeBand ||
      filters.ageBand ||
      (filters.hasSmartphone !== null && filters.hasSmartphone !== undefined)
  );
}

export function stripPlaceFromFilters(filters: PulseFilters = {}): PulseFilters {
  return {
    ...filters,
    state: null,
    district: null,
    block: null,
    centreId: null,
    batchId: null,
  };
}

/**
 * What success and cost are compared against: every place and every partner, with the
 * other filters kept. Keeping the partner filter would compare one partner with itself.
 */
export function comparisonFilters(filters: PulseFilters = {}): PulseFilters {
  return { ...stripPlaceFromFilters(filters), partnerIds: [] };
}

export function matchesIncomeBand(monthlyIncome: number, band: IncomeBandFilter): boolean {
  if (band === 'below_4000') return monthlyIncome < 4000;
  if (band === '4000_6000') return monthlyIncome >= 4000 && monthlyIncome <= 6000;
  return monthlyIncome > 6000;
}

export function filterWomen(women: readonly Woman[], filters: PulseFilters = {}): Woman[] {
  const activePartners =
    filters.partnerIds && filters.partnerIds.length > 0 ? new Set(filters.partnerIds) : null;
  const activeCohorts =
    filters.cohorts && filters.cohorts.length > 0 ? new Set(filters.cohorts) : null;

  // A place filter may hold a name, id or code. Resolve it once, not per woman.
  const named = (wanted: string | null | undefined, found?: { name: string }) =>
    wanted ? new Set([wanted, found?.name]) : null;
  const states = named(filters.state, STATES.find((s) => s.id === filters.state || s.code === filters.state));
  const districts = named(filters.district, DISTRICTS.find((d) => d.id === filters.district || d.code === filters.district));
  const blocks = named(filters.block, BLOCKS.find((b) => b.id === filters.block));

  return women.filter((w) => {
    if (filters.programme && filters.programme !== 'all' && w.programme !== filters.programme) {
      return false;
    }
    if (states && !states.has(w.state)) {
      return false;
    }
    if (districts && !districts.has(w.district)) {
      return false;
    }
    if (blocks && !blocks.has(w.block)) {
      return false;
    }
    if (filters.centreId && w.centreId !== filters.centreId) {
      return false;
    }
    if (filters.batchId && w.batchId !== filters.batchId) {
      return false;
    }
    if (activePartners && !activePartners.has(w.partnerId)) {
      return false;
    }
    if (activeCohorts && !activeCohorts.has(w.cohort)) {
      return false;
    }
    if (filters.trade && w.trade !== filters.trade) {
      return false;
    }
    if (filters.incomeBand && !matchesIncomeBand(w.m0.monthlyIncome, filters.incomeBand)) {
      return false;
    }
    if (filters.ageBand && w.ageBand !== filters.ageBand) {
      return false;
    }
    if (
      filters.hasSmartphone !== null &&
      filters.hasSmartphone !== undefined &&
      w.hasSmartphone !== filters.hasSmartphone
    ) {
      return false;
    }
    return true;
  });
}

export function filterGrants(grants: readonly GrantRecord[], filters: PulseFilters = {}): GrantRecord[] {
  const activePartners =
    filters.partnerIds && filters.partnerIds.length > 0 ? new Set(filters.partnerIds) : null;

  return grants.filter((g) => {
    if (filters.programme && filters.programme !== 'all' && g.programme !== filters.programme) {
      return false;
    }
    if (filters.state && !matchStateId(filters.state, g.stateId)) {
      return false;
    }
    if (filters.district && !matchDistrictId(filters.district, g.districtId)) {
      return false;
    }
    if (activePartners && !activePartners.has(g.partnerId)) {
      return false;
    }
    return true;
  });
}

function getActiveCohorts(filters: PulseFilters = {}): CohortNumber[] {
  if (filters.cohorts && filters.cohorts.length > 0) {
    return filters.cohorts;
  }
  return [1, 2, 3];
}

// ─── INDIVIDUAL SUCCESS & ELIGIBILITY PREDICATES ─────────────────────────────

export function isTrainingEnded(cohort: CohortNumber, asOf: string = AS_OF): boolean {
  return COHORTS[cohort].trainingEndDate <= asOf;
}

export function isM6Due(cohort: CohortNumber, asOf: string = AS_OF): boolean {
  return COHORTS[cohort].m6DueDate <= asOf;
}

export function isPastFollowupGrace(cohort: CohortNumber, asOf: string = AS_OF): boolean {
  return COHORTS[cohort].graceEndDate < asOf;
}

export function isSuccessMicroSkilling(woman: Woman): boolean {
  if (woman.programme !== 'micro-skilling' || !woman.m6) return false;
  if (!woman.m6.businessActive) return false;
  if (woman.m0.monthlyIncome === 0) {
    return woman.m6.monthlyIncome > 0;
  }
  const threshold =
    woman.m0.monthlyIncome * (1 + PRICE_RISE[woman.cohort]) * (1 + REAL_INCOME_RISE_FOR_SUCCESS);
  return woman.m6.monthlyIncome >= threshold;
}

export function isLiteracyBaselineAlreadyMet(woman: Woman): boolean {
  if (woman.programme !== 'literacy') return false;
  return (
    woman.m0.passesReadingNumbers && (woman.m0.upiUnaided || woman.m0.readsPassbookUnaided)
  );
}

export function isSuccessLiteracy(woman: Woman): boolean {
  if (woman.programme !== 'literacy' || !woman.m6) return false;
  if (isLiteracyBaselineAlreadyMet(woman)) return false;
  return (
    woman.m6.passesReadingNumbers && (woman.m6.upiUnaided || woman.m6.readsPassbookUnaided)
  );
}

// ─── SECTION 7: PURE METRIC FUNCTIONS ────────────────────────────────────────

export function getEnrolled(women: readonly Woman[]): MetricResult {
  const n = women.length;
  if (n === 0) {
    return { value: 0, numerator: 0, denominator: 0, status: 'none' };
  }
  return { value: n, numerator: n, denominator: n, status: 'ok' };
}

export function getCompletion(women: readonly Woman[], asOf: string = AS_OF): MetricResult {
  if (women.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const ended = women.filter((w) => isTrainingEnded(w.cohort, asOf));
  if (ended.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'not_due' };
  }
  const completedCount = ended.filter((w) => w.completed === true).length;
  if (ended.length < MIN_N) {
    return {
      value: null,
      numerator: completedCount,
      denominator: ended.length,
      status: 'too_few',
    };
  }
  return {
    value: completedCount / ended.length,
    numerator: completedCount,
    denominator: ended.length,
    status: 'ok',
  };
}

export function getFollowUpDue(women: readonly Woman[], asOf: string = AS_OF): MetricResult {
  if (women.length === 0) {
    return { value: 0, numerator: 0, denominator: 0, status: 'none' };
  }
  const due = women.filter((w) => isM6Due(w.cohort, asOf));
  if (due.length === 0) {
    return { value: 0, numerator: 0, denominator: women.length, status: 'not_due' };
  }
  return {
    value: due.length,
    numerator: due.length,
    denominator: women.length,
    status: 'ok',
  };
}

export function getFollowUpCoverage(women: readonly Woman[], asOf: string = AS_OF): MetricResult {
  if (women.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const due = women.filter((w) => isM6Due(w.cohort, asOf));
  if (due.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'not_due' };
  }
  const collected = due.filter((w) => w.m6 !== null).length;
  if (due.length < MIN_N) {
    return { value: null, numerator: collected, denominator: due.length, status: 'too_few' };
  }
  return {
    value: collected / due.length,
    numerator: collected,
    denominator: due.length,
    status: 'ok',
  };
}

export function getOverdueCount(women: readonly Woman[], asOf: string = AS_OF): MetricResult {
  if (women.length === 0) {
    return { value: 0, numerator: 0, denominator: 0, status: 'none' };
  }
  const due = women.filter((w) => isM6Due(w.cohort, asOf));
  if (due.length === 0) {
    return { value: 0, numerator: 0, denominator: 0, status: 'not_due' };
  }
  const overdue = due.filter((w) => isPastFollowupGrace(w.cohort, asOf) && w.m6 === null).length;
  return {
    value: overdue,
    numerator: overdue,
    denominator: due.length,
    status: 'ok',
  };
}

export function getSuccessMicroSkilling(
  women: readonly Woman[],
  asOf: string = AS_OF
): MetricResult {
  const msWomen = women.filter((w) => w.programme === 'micro-skilling');
  if (msWomen.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const due = msWomen.filter((w) => isM6Due(w.cohort, asOf));
  if (due.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'not_due' };
  }
  const successes = due.filter(isSuccessMicroSkilling).length;
  if (due.length < MIN_N) {
    return { value: null, numerator: successes, denominator: due.length, status: 'too_few' };
  }
  return {
    value: successes / due.length,
    numerator: successes,
    denominator: due.length,
    status: 'ok',
  };
}

export function getSuccessLiteracy(women: readonly Woman[], asOf: string = AS_OF): MetricResult {
  const litWomen = women.filter((w) => w.programme === 'literacy');
  if (litWomen.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const due = litWomen.filter((w) => isM6Due(w.cohort, asOf));
  if (due.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'not_due' };
  }
  // Exclude from BOTH numerator and denominator women who already met both at M0
  const eligibleDue = due.filter((w) => !isLiteracyBaselineAlreadyMet(w));
  if (eligibleDue.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const successes = eligibleDue.filter(isSuccessLiteracy).length;
  if (eligibleDue.length < MIN_N) {
    return {
      value: null,
      numerator: successes,
      denominator: eligibleDue.length,
      status: 'too_few',
    };
  }
  return {
    value: successes / eligibleDue.length,
    numerator: successes,
    denominator: eligibleDue.length,
    status: 'ok',
  };
}

export function getSuccessAmongSurveyed(
  women: readonly Woman[],
  programme: ProgrammeId,
  asOf: string = AS_OF
): MetricResult {
  const progWomen = women.filter((w) => w.programme === programme);
  if (progWomen.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const due = progWomen.filter((w) => isM6Due(w.cohort, asOf));
  if (due.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'not_due' };
  }

  const eligibleDue =
    programme === 'literacy' ? due.filter((w) => !isLiteracyBaselineAlreadyMet(w)) : due;
  const eligibleSurveyed = eligibleDue.filter((w) => w.m6 !== null);

  if (eligibleSurveyed.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }

  const successes =
    programme === 'micro-skilling'
      ? eligibleSurveyed.filter(isSuccessMicroSkilling).length
      : eligibleSurveyed.filter(isSuccessLiteracy).length;

  if (eligibleSurveyed.length < MIN_N) {
    return {
      value: null,
      numerator: successes,
      denominator: eligibleSurveyed.length,
      status: 'too_few',
    };
  }

  return {
    value: successes / eligibleSurveyed.length,
    numerator: successes,
    denominator: eligibleSurveyed.length,
    status: 'ok',
  };
}

export function getCommittedMoney(
  grants: readonly GrantRecord[],
  filters: PulseFilters = {}
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  const matched = filterGrants(grants, filters);
  if (matched.length === 0) {
    return { value: 0, numerator: 0, denominator: CORPUS_INR, status: 'none' };
  }
  const cohorts = getActiveCohorts(filters);
  let sum = 0;
  for (const g of matched) {
    for (const c of cohorts) {
      sum += g.cohorts[c].committedInr;
    }
  }
  return { value: sum, numerator: sum, denominator: CORPUS_INR, status: 'ok' };
}

export function getReleasedMoney(
  grants: readonly GrantRecord[],
  filters: PulseFilters = {}
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  const matched = filterGrants(grants, filters);
  if (matched.length === 0) {
    return { value: 0, numerator: 0, denominator: 0, status: 'none' };
  }
  const cohorts = getActiveCohorts(filters);
  let rel = 0;
  let comm = 0;
  for (const g of matched) {
    for (const c of cohorts) {
      rel += g.cohorts[c].releasedInr;
      comm += g.cohorts[c].committedInr;
    }
  }
  return { value: rel, numerator: rel, denominator: comm, status: 'ok' };
}

export function getUtilisedMoney(
  grants: readonly GrantRecord[],
  filters: PulseFilters = {}
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  const matched = filterGrants(grants, filters);
  if (matched.length === 0) {
    return { value: 0, numerator: 0, denominator: 0, status: 'none' };
  }
  const cohorts = getActiveCohorts(filters);
  let util = 0;
  let comm = 0;
  for (const g of matched) {
    for (const c of cohorts) {
      util += g.cohorts[c].utilisedInr;
      comm += g.cohorts[c].committedInr;
    }
  }
  return { value: util, numerator: util, denominator: comm, status: 'ok' };
}

export function getTrancheTotal(
  tranches: readonly TrancheRecord[],
  status: TrancheRecord['status'],
  filters: PulseFilters = {}
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  const activePartners =
    filters.partnerIds && filters.partnerIds.length > 0 ? new Set(filters.partnerIds) : null;
  const activeCohorts = new Set(getActiveCohorts(filters));

  const total = tranches
    .filter((t) => {
      if (t.status !== status) return false;
      if (filters.programme && filters.programme !== 'all' && t.programme !== filters.programme) {
        return false;
      }
      if (filters.state) {
        const dist = DISTRICTS.find((d) => d.id === t.districtId);
        if (!dist || !matchStateId(filters.state, dist.stateId)) return false;
      }
      if (filters.district && !matchDistrictId(filters.district, t.districtId)) {
        return false;
      }
      if (activePartners && !activePartners.has(t.partnerId)) return false;
      if (!activeCohorts.has(t.cohort)) return false;
      return true;
    })
    .reduce((acc, t) => acc + t.amountInr, 0);

  return { value: total, numerator: total, denominator: null, status: 'ok' };
}

export function getHeldTranches(
  tranches: readonly TrancheRecord[],
  filters: PulseFilters = {}
): MetricResult {
  return getTrancheTotal(tranches, 'held', filters);
}

export function getCostPerEnrolled(
  women: readonly Woman[],
  grants: readonly GrantRecord[],
  filters: PulseFilters = {}
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  const filteredWomen = filterWomen(women, filters);
  if (filteredWomen.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  const relRes = getReleasedMoney(grants, filters);
  if (relRes.status !== 'ok' || relRes.value === null) {
    return { value: null, numerator: null, denominator: filteredWomen.length, status: relRes.status };
  }
  if (filteredWomen.length < MIN_N) {
    return {
      value: null,
      numerator: relRes.value,
      denominator: filteredWomen.length,
      status: 'too_few',
    };
  }
  return {
    value: relRes.value / filteredWomen.length,
    numerator: relRes.value,
    denominator: filteredWomen.length,
    status: 'ok',
  };
}

export function getCostPerSuccessfulWoman(
  women: readonly Woman[],
  grants: readonly GrantRecord[],
  filters: PulseFilters = {},
  programme: ProgrammeId,
  targetCohort: CohortNumber = 1,
  asOf: string = AS_OF
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  if (filters.programme && filters.programme !== 'all' && filters.programme !== programme) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  if (filters.cohorts && filters.cohorts.length > 0 && !filters.cohorts.includes(targetCohort)) {
    return {
      value: null,
      numerator: 0,
      denominator: 0,
      status: 'not_due',
      label: `Cohort ${targetCohort}`,
    };
  }
  if (!isM6Due(targetCohort, asOf)) {
    return {
      value: null,
      numerator: 0,
      denominator: 0,
      status: 'not_due',
      label: `Cohort ${targetCohort}`,
    };
  }

  const cohortFilters: PulseFilters = {
    ...filters,
    programme,
    cohorts: [targetCohort],
  };

  const cohortWomen = filterWomen(women, cohortFilters);
  if (cohortWomen.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none', label: `Cohort ${targetCohort}` };
  }

  const relRes = getReleasedMoney(grants, cohortFilters);
  if (relRes.status !== 'ok' || relRes.value === null) {
    return { value: null, numerator: null, denominator: null, status: relRes.status };
  }

  const successes =
    programme === 'micro-skilling'
      ? cohortWomen.filter(isSuccessMicroSkilling).length
      : cohortWomen.filter(isSuccessLiteracy).length;

  if (successes < MIN_N) {
    return {
      value: null,
      numerator: relRes.value,
      denominator: successes,
      status: 'too_few',
      label: `Cohort ${targetCohort}`,
    };
  }

  return {
    value: relRes.value / successes,
    numerator: relRes.value,
    denominator: successes,
    status: 'ok',
    label: `Cohort ${targetCohort}`,
  };
}

export function getGrantPeriodElapsed(asOf: string = AS_OF): MetricResult {
  const totalDays = Math.max(1, diffDaysUtc(GRANT_PERIOD.start, GRANT_PERIOD.end));
  const elapsedRaw = diffDaysUtc(GRANT_PERIOD.start, asOf);
  const elapsedDays = Math.max(0, Math.min(totalDays, elapsedRaw));
  return {
    value: elapsedDays / totalDays,
    numerator: elapsedDays,
    denominator: totalDays,
    status: 'ok',
  };
}

export function getMedianMonthlyIncome(
  women: readonly Woman[],
  roundKey: 'm0' | 'm3' | 'm6'
): MetricResult {
  const values: number[] = [];
  for (const w of women) {
    const r = w[roundKey];
    if (r !== null) values.push(r.monthlyIncome);
  }
  if (values.length === 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'none' };
  }
  if (values.length < MIN_N) {
    return { value: null, numerator: null, denominator: values.length, status: 'too_few' };
  }
  const sorted = Float64Array.from(values).sort();
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    value: median,
    numerator: median,
    denominator: values.length,
    status: 'ok',
  };
}

// ─── SECTION 11: ATTENTION FLAG RULES ────────────────────────────────────────

export type FlagRuleName =
  | 'Low follow-up'
  | 'Low completion'
  | 'Spend behind'
  | 'No recent data'
  | 'Issue waiting'
  | 'Survey location cluster';

export type FlagColour = 'red' | 'amber';

export const FLAG_RULE_COLOUR: Record<FlagRuleName, FlagColour> = {
  'Low follow-up': 'red',
  'Low completion': 'red',
  'Spend behind': 'red',
  'Survey location cluster': 'red',
  'No recent data': 'amber',
  'Issue waiting': 'amber',
};

export interface AttentionFlag {
  id: string;
  rule: FlagRuleName;
  severity: FlagColour;
  level: 'Centre' | 'Centre & cohort' | 'Grant' | 'Partner' | 'Officer';
  where: string;
  stateId: string;
  districtId: string;
  blockId: string | null;
  centreId: string | null;
  partnerId: PartnerId;
  programme: ProgrammeId;
  cohort: CohortNumber | null;
  officerId: string | null;
  valueLabel: string;
  limitLabel: string;
  heldInr: number;
  daysOpen: number;
  daysOpenIsMinimum?: boolean; // the true start may be earlier
}

function getHeldForScope(
  tranches: readonly TrancheRecord[],
  partnerId: PartnerId,
  districtId: string
): number {
  return tranches
    .filter((t) => t.status === 'held' && t.partnerId === partnerId && t.districtId === districtId)
    .reduce((sum, t) => sum + t.amountInr, 0);
}

/**
 * Evaluates all six deterministic Section 11 rules across the filtered place/partner/programme scope.
 * Per Section 8, trade/income/age/smartphone filters have no effect on flags,
 * and cohort filter applies to Low completion only.
 */
export function getFlags(
  women: readonly Woman[],
  centres: readonly CentreRecord[],
  grants: readonly GrantRecord[],
  issues: readonly PartnerIssueRecord[],
  tranches: readonly TrancheRecord[],
  filters: PulseFilters = {},
  asOf: string = AS_OF
): AttentionFlag[] {
  const activePartners =
    filters.partnerIds && filters.partnerIds.length > 0 ? new Set(filters.partnerIds) : null;
  const activeCohorts = getActiveCohorts(filters);
  const matchingBatch = filters.batchId
    ? BATCHES.find((b) => b.id === filters.batchId)
    : undefined;

  const matchedCentres = centres.filter((c) => {
    if (filters.programme && filters.programme !== 'all' && c.programme !== filters.programme) {
      return false;
    }
    if (filters.state && !matchStateId(filters.state, c.stateId)) {
      return false;
    }
    if (filters.district && !matchDistrictId(filters.district, c.districtId)) {
      return false;
    }
    if (filters.block && c.blockId !== filters.block && c.blockName !== filters.block) {
      return false;
    }
    if (filters.centreId && c.id !== filters.centreId) {
      return false;
    }
    if (matchingBatch && c.id !== matchingBatch.centreId) {
      return false;
    }
    if (activePartners && !activePartners.has(c.partnerId)) {
      return false;
    }
    return true;
  });

  if (filters.batchId && !matchingBatch) {
    return [];
  }

  const flags: AttentionFlag[] = [];
  const elapsedRes = getGrantPeriodElapsed(asOf);
  const elapsedPct = elapsedRes.value ?? 0;

  // Group women by centre once to avoid repeated O(42,850) scans per centre
  const womenByCentre = new Map<string, Woman[]>();
  const matchedCentreIds = new Set(matchedCentres.map((c) => c.id));
  for (const w of women) {
    if (!matchedCentreIds.has(w.centreId)) continue;
    let arr = womenByCentre.get(w.centreId);
    if (!arr) {
      arr = [];
      womenByCentre.set(w.centreId, arr);
    }
    arr.push(w);
  }

  // 1. Low follow-up (Centre), 2. Low completion (Centre & cohort), 4. No recent data (Centre), 6. Survey location cluster (Officer)
  for (const centre of matchedCentres) {
    const centreWomen = womenByCentre.get(centre.id) ?? [];
    const centreHeld = getHeldForScope(tranches, centre.partnerId, centre.districtId);

    // Rule 1: Low follow-up (cohort filter intentionally excluded per Section 8)
    const cov = getFollowUpCoverage(centreWomen, asOf);
    if (
      cov.status === 'ok' &&
      cov.value !== null &&
      cov.denominator !== null &&
      cov.denominator >= FLAG_RULES.lowFollowupMinDue &&
      cov.value < FLAG_RULES.lowFollowupCoverageLimit
    ) {
      const m6DueDate = COHORTS[1].m6DueDate;
      flags.push({
        id: `flag-followup-${centre.id}`,
        rule: 'Low follow-up',
        severity: FLAG_RULE_COLOUR['Low follow-up'],
        level: 'Centre',
        where: `${centre.name} · ${centre.districtName}`,
        stateId: centre.stateId,
        districtId: centre.districtId,
        blockId: centre.blockId,
        centreId: centre.id,
        partnerId: centre.partnerId,
        programme: centre.programme,
        cohort: null,
        officerId: null,
        valueLabel: `${(cov.value * 100).toFixed(1)}%`,
        limitLabel: `< ${Math.round(FLAG_RULES.lowFollowupCoverageLimit * 100)}%`,
        heldInr: centreHeld,
        daysOpen: Math.max(0, diffDaysUtc(m6DueDate, asOf)),
      });
    }

    // Rule 2: Low completion (Centre and cohort; cohort filter applies; not per batch per Section 11)
    for (const cNum of activeCohorts) {
      if (!isTrainingEnded(cNum, asOf)) continue;
      if (matchingBatch && matchingBatch.cohort !== cNum) continue;
      const cohortWomen = centreWomen.filter((w) => w.cohort === cNum);
      const comp = getCompletion(cohortWomen, asOf);
      if (
        comp.status === 'ok' &&
        comp.value !== null &&
        comp.denominator !== null &&
        comp.denominator >= FLAG_RULES.lowFollowupMinDue &&
        comp.value < FLAG_RULES.lowCompletionLimit
      ) {
        flags.push({
          id: `flag-completion-${centre.id}-c${cNum}`,
          rule: 'Low completion',
          severity: FLAG_RULE_COLOUR['Low completion'],
          level: 'Centre & cohort',
          where: `${centre.name} · Cohort ${cNum}`,
          stateId: centre.stateId,
          districtId: centre.districtId,
          blockId: centre.blockId,
          centreId: centre.id,
          partnerId: centre.partnerId,
          programme: centre.programme,
          cohort: cNum,
          officerId: null,
          valueLabel: `${(comp.value * 100).toFixed(1)}%`,
          limitLabel: `< ${Math.round(FLAG_RULES.lowCompletionLimit * 100)}%`,
          heldInr: centreHeld,
          daysOpen: Math.max(0, diffDaysUtc(COHORTS[cNum].trainingEndDate, asOf)),
        });
      }
    }

    // Rule 4: No recent data (Centre)
    const staleDays = diffDaysUtc(centre.lastSyncDate, asOf);
    if (staleDays > FLAG_RULES.noRecentDataDaysLimit) {
      flags.push({
        id: `flag-sync-${centre.id}`,
        rule: 'No recent data',
        severity: FLAG_RULE_COLOUR['No recent data'],
        level: 'Centre',
        where: `${centre.name} · ${centre.districtName}`,
        stateId: centre.stateId,
        districtId: centre.districtId,
        blockId: centre.blockId,
        centreId: centre.id,
        partnerId: centre.partnerId,
        programme: centre.programme,
        cohort: null,
        officerId: null,
        valueLabel: `${staleDays} days`,
        limitLabel: `> ${FLAG_RULES.noRecentDataDaysLimit} days`,
        heldInr: 0,
        daysOpen: staleDays,
      });
    }

    // Rule 6: Survey location cluster (Officer)
    const clustersByKey = new Map<
      string,
      { officerId: string; clusterId: string; dates: string[] }
    >();
    for (const w of centreWomen) {
      for (const r of [w.m0, w.m3, w.m6]) {
        if (!r || r.atCentre || !r.clusterId) continue;
        if (matchingBatch && r.officerId !== matchingBatch.officerId) continue;
        const key = `${r.officerId}::${r.clusterId}`;
        let group = clustersByKey.get(key);
        if (!group) {
          group = { officerId: r.officerId, clusterId: r.clusterId, dates: [] };
          clustersByKey.set(key, group);
        }
        group.dates.push(r.date);
      }
    }
    for (const group of clustersByKey.values()) {
      if (group.dates.length < FLAG_RULES.surveyClusterMinSurveys) continue;
      const sorted = [...group.dates].sort();
      const span = diffDaysUtc(sorted[0], sorted[sorted.length - 1]);
      if (span <= FLAG_RULES.surveyClusterWindowDays) {
        const officerName =
          FIELD_OFFICERS.find((o) => o.id === group.officerId)?.name ?? group.officerId;
        flags.push({
          id: `flag-cluster-${centre.id}-${group.officerId}-${group.clusterId}`,
          rule: 'Survey location cluster',
          severity: FLAG_RULE_COLOUR['Survey location cluster'],
          level: 'Officer',
          where: `${centre.name} · ${officerName}`,
          stateId: centre.stateId,
          districtId: centre.districtId,
          blockId: centre.blockId,
          centreId: centre.id,
          partnerId: centre.partnerId,
          programme: centre.programme,
          cohort: null,
          officerId: group.officerId,
          valueLabel: `${group.dates.length} surveys`,
          limitLabel: `>= ${FLAG_RULES.surveyClusterMinSurveys} within 10 m / 7d`,
          heldInr: centreHeld,
          daysOpen: Math.max(0, diffDaysUtc(sorted[sorted.length - 1], asOf)),
        });
      }
    }
  }

  // Per Section 11.2, Grant and partner flags attach at district level (they roll up to state and India, not blocks/centres)
  const hasSubDistrictScope = Boolean(filters.block || filters.centreId || filters.batchId);

  if (!hasSubDistrictScope) {
    // Rule 3: Spend behind (Grant level)
    const matchedGrants = filterGrants(grants, filters);
    for (const grant of matchedGrants) {
      if (grant.committedInr <= 0) continue;
      const utilisedRatio = grant.utilisedInr / grant.committedInr;
      if (utilisedRatio < elapsedPct - FLAG_RULES.spendBehindPointsLimit) {
        // First day the limit passed today's utilised share. Utilisation only rises, so the rule
        // has fired at least since then; with no spending history it may have started earlier.
        const periodDays = diffDaysUtc(GRANT_PERIOD.start, GRANT_PERIOD.end);
        const firstFiringDay =
          Math.floor((utilisedRatio + FLAG_RULES.spendBehindPointsLimit) * periodDays) + 1;
        flags.push({
          id: `flag-spend-${grant.id}`,
          rule: 'Spend behind',
          severity: FLAG_RULE_COLOUR['Spend behind'],
          level: 'Grant',
          where: `${grant.districtName} · ${PARTNERS[grant.partnerId]?.displayName ?? grant.partnerId}`,
          stateId: grant.stateId,
          districtId: grant.districtId,
          blockId: null,
          centreId: null,
          partnerId: grant.partnerId,
          programme: grant.programme,
          cohort: null,
          officerId: null,
          valueLabel: `${Math.round(utilisedRatio * 100)}% utilised`,
          limitLabel: `${Math.round((elapsedPct - FLAG_RULES.spendBehindPointsLimit) * 100)}% (${Math.round(elapsedPct * 100)}% − 10 pts)`,
          heldInr: getHeldForScope(tranches, grant.partnerId, grant.districtId),
          daysOpen: Math.max(0, diffDaysUtc(GRANT_PERIOD.start, asOf) - firstFiringDay),
          daysOpenIsMinimum: true,
        });
      }
    }

    // Rule 5: Issue waiting (Partner level)
    for (const issue of issues) {
      if (issue.status !== 'open') continue;
      const dist = DISTRICTS.find((d) => d.id === issue.districtId);
      if (!dist) continue;
      if (filters.state && !matchStateId(filters.state, dist.stateId)) continue;
      if (filters.district && !matchDistrictId(filters.district, issue.districtId)) continue;
      if (activePartners && !activePartners.has(issue.partnerId)) continue;
      const issueProg = grants.find((g) => g.partnerId === issue.partnerId)?.programme ?? 'micro-skilling';
      if (filters.programme && filters.programme !== 'all' && issueProg !== filters.programme) {
        continue;
      }
      const openDays = diffDaysUtc(issue.openedDate, asOf);
      if (openDays > FLAG_RULES.issueWaitingDaysLimit) {
        flags.push({
          id: `flag-issue-${issue.id}`,
          rule: 'Issue waiting',
          severity: FLAG_RULE_COLOUR['Issue waiting'],
          level: 'Partner',
          where: `${dist.name} · ${PARTNERS[issue.partnerId]?.displayName ?? issue.partnerId}`,
          stateId: dist.stateId,
          districtId: issue.districtId,
          blockId: null,
          centreId: null,
          partnerId: issue.partnerId,
          programme: issueProg,
          cohort: null,
          officerId: null,
          valueLabel: `${openDays} days`,
          limitLabel: `> ${FLAG_RULES.issueWaitingDaysLimit} days`,
          heldInr: getHeldForScope(tranches, issue.partnerId, issue.districtId),
          daysOpen: openDays,
        });
      }
    }
  }

  return flags.sort((a, b) => b.heldInr - a.heldInr || b.daysOpen - a.daysOpen);
}

export function getOpenFlags(
  women: readonly Woman[],
  centres: readonly CentreRecord[],
  grants: readonly GrantRecord[],
  issues: readonly PartnerIssueRecord[],
  tranches: readonly TrancheRecord[],
  filters: PulseFilters = {},
  asOf: string = AS_OF
): MetricResult {
  const flags = getFlags(women, centres, grants, issues, tranches, filters, asOf);
  return {
    value: flags.length,
    numerator: flags.length,
    denominator: flags.length,
    status: 'ok',
  };
}

// ─── SECTION 11.2: FLAG ROLL-UP ──────────────────────────────────────────────

export type FlagRollupStatus = 'red' | 'amber' | 'none';

export interface FlagRollupScope {
  stateId?: string | null;
  districtId?: string | null;
  blockId?: string | null;
  centreId?: string | null;
}

export interface FlagRollupResult {
  count: number;
  status: FlagRollupStatus;
  symbol: '▲' | '●' | '✓';
  label: string;
  flags: AttentionFlag[];
}

export function rollupFlagsForScope(
  flags: readonly AttentionFlag[],
  scope: FlagRollupScope = {}
): FlagRollupResult {
  const uniqueById = new Map<string, AttentionFlag>();
  for (const flag of flags) {
    if (scope.centreId) {
      if (flag.centreId !== scope.centreId) continue;
    } else if (scope.blockId) {
      if (flag.blockId !== scope.blockId) continue;
    } else if (scope.districtId) {
      if (flag.districtId !== scope.districtId) continue;
    } else if (scope.stateId) {
      if (flag.stateId !== scope.stateId) continue;
    }
    if (!uniqueById.has(flag.id)) {
      uniqueById.set(flag.id, flag);
    }
  }

  const matched = Array.from(uniqueById.values());
  if (matched.length === 0) {
    return {
      count: 0,
      status: 'none',
      symbol: '✓',
      label: '✓ None',
      flags: [],
    };
  }

  const hasRed = matched.some((f) => f.severity === 'red');
  if (hasRed) {
    return {
      count: matched.length,
      status: 'red',
      symbol: '▲',
      label: `▲ ${matched.length} inside`,
      flags: matched,
    };
  }

  return {
    count: matched.length,
    status: 'amber',
    symbol: '●',
    label: `● ${matched.length} inside`,
    flags: matched,
  };
}

// ─── SECTION 11.3: SINGLE CELL STATUS FUNCTION ───────────────────────────────

export type MeasureKind = 'completion' | 'coverage' | 'success' | 'cost';
export type CellStatusTone = 'red' | 'amber' | 'neutral' | 'muted';

export interface CellStatusResult {
  tone: CellStatusTone;
  symbol: '▼' | '●' | '';
  label: string;
  baselineValue: number | null;
}

export function getMeasureStatus(
  measure: MeasureKind,
  result: MetricResult,
  portfolioBaseline?: MetricResult | null
): CellStatusResult {
  if (result.status !== 'ok' || result.value === null) {
    return {
      tone: 'muted',
      symbol: '',
      label: result.status,
      baselineValue: null,
    };
  }

  if (measure === 'completion') {
    const amberCeiling =
      Math.round((FLAG_RULES.lowCompletionLimit + NEAR_LIMIT_POINTS) * 1e9) / 1e9;
    if (result.value < FLAG_RULES.lowCompletionLimit) {
      return { tone: 'red', symbol: '▼', label: 'Limit broken', baselineValue: FLAG_RULES.lowCompletionLimit };
    }
    if (result.value < amberCeiling) {
      return { tone: 'amber', symbol: '●', label: 'Worth a look', baselineValue: FLAG_RULES.lowCompletionLimit };
    }
    return { tone: 'neutral', symbol: '', label: 'On track', baselineValue: FLAG_RULES.lowCompletionLimit };
  }

  if (measure === 'coverage') {
    const due = result.denominator ?? 0;
    const amberCeiling =
      Math.round((FLAG_RULES.lowFollowupCoverageLimit + NEAR_LIMIT_POINTS) * 1e9) / 1e9;
    if (due < FLAG_RULES.lowFollowupMinDue) {
      return { tone: 'muted', symbol: '', label: 'too_few', baselineValue: null };
    }
    if (result.value < FLAG_RULES.lowFollowupCoverageLimit) {
      return { tone: 'red', symbol: '▼', label: 'Limit broken', baselineValue: FLAG_RULES.lowFollowupCoverageLimit };
    }
    if (result.value < amberCeiling) {
      return { tone: 'amber', symbol: '●', label: 'Worth a look', baselineValue: FLAG_RULES.lowFollowupCoverageLimit };
    }
    return { tone: 'neutral', symbol: '', label: 'On track', baselineValue: FLAG_RULES.lowFollowupCoverageLimit };
  }

  if (measure === 'success') {
    const baseVal =
      portfolioBaseline && portfolioBaseline.status === 'ok' ? portfolioBaseline.value : null;
    if (baseVal !== null && baseVal - result.value > SUCCESS_BELOW_AVERAGE_POINTS) {
      return { tone: 'amber', symbol: '●', label: 'Worth a look', baselineValue: baseVal };
    }
    return { tone: 'neutral', symbol: '', label: 'On track', baselineValue: baseVal };
  }

  // measure === 'cost'
  const baseVal =
    portfolioBaseline && portfolioBaseline.status === 'ok' && portfolioBaseline.value && portfolioBaseline.value > 0
      ? portfolioBaseline.value
      : null;
  if (baseVal !== null && (result.value - baseVal) / baseVal > COST_ABOVE_AVERAGE_SHARE) {
    return { tone: 'amber', symbol: '●', label: 'Worth a look', baselineValue: baseVal };
  }
  return { tone: 'neutral', symbol: '', label: 'On track', baselineValue: baseVal };
}

// ─── SECTION 9.5: ONE WOMAN'S STATE & THE RULES THAT INCLUDE HER ─────────────

export type FollowUpState = 'done' | 'overdue' | 'due' | 'not_due';

export function getWomanFollowUpState(woman: Woman, asOf: string = AS_OF): FollowUpState {
  if (woman.m6) return 'done';
  if (!isM6Due(woman.cohort, asOf)) return 'not_due';
  return isPastFollowupGrace(woman.cohort, asOf) ? 'overdue' : 'due';
}

export type RoundKey = 'm0' | 'm3' | 'm6';

export interface WomanRule {
  flag: AttentionFlag;
  rounds: RoundKey[]; // her surveys inside the rule's group; only set for the cluster rule
}

/**
 * Only rules computed from survey and training rows can include a woman:
 * follow-up (she is due), completion (her centre and cohort) and the location
 * cluster (one of her surveys is in it). Grant, partner and sync rules are not about her.
 */
export function getRulesIncludingWoman(
  woman: Woman,
  flags: readonly AttentionFlag[],
  asOf: string = AS_OF
): WomanRule[] {
  const result: WomanRule[] = [];
  for (const flag of flags) {
    if (flag.centreId !== woman.centreId) continue;
    if (flag.rule === 'Low follow-up' && isM6Due(woman.cohort, asOf)) {
      result.push({ flag, rounds: [] });
    } else if (flag.rule === 'Low completion' && flag.cohort === woman.cohort) {
      result.push({ flag, rounds: [] });
    } else if (flag.rule === 'Survey location cluster') {
      const rounds = (['m0', 'm3', 'm6'] as const).filter((key) => {
        const r = woman[key];
        return (
          r !== null &&
          !r.atCentre &&
          r.clusterId !== null &&
          r.officerId === flag.officerId &&
          flag.id.endsWith(`-${r.clusterId}`)
        );
      });
      if (rounds.length > 0) result.push({ flag, rounds });
    }
  }
  return result;
}

// ─── PROGRAMMES: BEFORE AND AFTER ────────────────────────────────────────────
// Every before/after figure compares the same women: those whose 6-month survey
// is due and was collected. Follow-up coverage is shown beside it on screen.

export type IndicatorKey =
  | 'businessActive'
  | 'usesUpi'
  | 'upiUnaided'
  | 'readsPassbookUnaided'
  | 'passesReadingNumbers'
  | 'managesHouseholdMoney'
  | 'hasBankAccount'
  | 'hasFormalCredit';

export interface BeforeAfter {
  m0: MetricResult;
  m3: MetricResult;
  m6: MetricResult;
  change: number | null; // m6 − m0, only when both are reportable
}

export function getFollowedUp(women: readonly Woman[], asOf: string = AS_OF): Woman[] {
  return women.filter((w) => w.m6 !== null && isM6Due(w.cohort, asOf));
}

function emptyResult(women: readonly Woman[], asOf: string): MetricResult {
  const status: MetricStatus =
    women.length > 0 && !women.some((w) => isM6Due(w.cohort, asOf)) ? 'not_due' : 'none';
  return { value: null, numerator: 0, denominator: 0, status };
}

function ratioResult(yes: number, base: number): MetricResult {
  if (base === 0) return { value: null, numerator: 0, denominator: 0, status: 'none' };
  if (base < MIN_N) return { value: null, numerator: yes, denominator: base, status: 'too_few' };
  return { value: yes / base, numerator: yes, denominator: base, status: 'ok' };
}

function changeBetween(before: MetricResult, after: MetricResult): number | null {
  return before.value !== null && after.value !== null ? after.value - before.value : null;
}

function beforeAfter(
  women: readonly Woman[],
  measure: (rows: Woman[], round: RoundKey) => MetricResult,
  asOf: string
): BeforeAfter {
  const matched = getFollowedUp(women, asOf);
  if (matched.length === 0) {
    const empty = emptyResult(women, asOf);
    return { m0: empty, m3: empty, m6: empty, change: null };
  }
  const m0 = measure(matched, 'm0');
  const m3 = measure(matched, 'm3');
  const m6 = measure(matched, 'm6');
  return { m0, m3, m6, change: changeBetween(m0, m6) };
}

export function getIndicatorBeforeAfter(
  women: readonly Woman[],
  indicator: IndicatorKey,
  asOf: string = AS_OF
): BeforeAfter {
  return beforeAfter(
    women,
    (rows, round) => {
      let collected = 0;
      let yes = 0;
      for (const w of rows) {
        const answers = w[round];
        if (answers === null) continue;
        collected++;
        if (answers[indicator]) yes++;
      }
      return ratioResult(yes, collected);
    },
    asOf
  );
}

export function getIncomeBeforeAfter(
  women: readonly Woman[],
  asOf: string = AS_OF
): BeforeAfter {
  return beforeAfter(women, (rows, round) => getMedianMonthlyIncome(rows, round), asOf);
}

export type IncomeBandKey =
  | 'down'
  | 'flat'
  | 'up_10_30'
  | 'up_30_50'
  | 'up_over_50'
  | 'no_intake_income';

export const INCOME_BANDS: { key: IncomeBandKey; label: string }[] = [
  { key: 'down', label: 'Down over 10%' },
  { key: 'flat', label: 'Within 10%' },
  { key: 'up_10_30', label: 'Up 10–30%' },
  { key: 'up_30_50', label: 'Up 30–50%' },
  { key: 'up_over_50', label: 'Up over 50%' },
  { key: 'no_intake_income', label: 'No income at intake' },
];

/** Change in own monthly income, intake to 6 months, not adjusted for prices. */
export function getIncomeBand(woman: Woman): IncomeBandKey | null {
  if (!woman.m6) return null;
  const before = woman.m0.monthlyIncome;
  if (before === 0) return 'no_intake_income';
  const change = (woman.m6.monthlyIncome - before) / before;
  if (change < -0.1) return 'down';
  if (change < 0.1) return 'flat';
  if (change < 0.3) return 'up_10_30';
  if (change <= 0.5) return 'up_30_50';
  return 'up_over_50';
}

export function getIncomeChangeBands(women: readonly Woman[], asOf: string = AS_OF) {
  const matched = getFollowedUp(women, asOf);
  const counts = new Map<IncomeBandKey, number>();
  for (const w of matched) {
    const band = getIncomeBand(w)!;
    counts.set(band, (counts.get(band) ?? 0) + 1);
  }
  return {
    followedUp: matched.length,
    bands: INCOME_BANDS.map(({ key, label }) => ({
      key,
      label,
      count: counts.get(key) ?? 0,
      share: ratioResult(counts.get(key) ?? 0, matched.length),
    })),
  };
}

export interface TradeOutcomeRow {
  trade: Trade;
  women: number;
  coverage: MetricResult;
  income: BeforeAfter;
  success: MetricResult;
}

export function getTradeBreakdown(
  women: readonly Woman[],
  asOf: string = AS_OF
): TradeOutcomeRow[] {
  return TRADES.map((trade) => {
    const rows = women.filter((w) => w.trade === trade);
    return {
      trade,
      women: rows.length,
      coverage: getFollowUpCoverage(rows, asOf),
      income: getIncomeBeforeAfter(rows, asOf),
      success: getSuccessMicroSkilling(rows, asOf),
    };
  });
}

/** Own business with sales in the last 30 days, intake against 6 months. */
export function getBusinessTransitions(women: readonly Woman[], asOf: string = AS_OF) {
  const matched = getFollowedUp(women, asOf);
  const count = (before: boolean, after: boolean) =>
    matched.filter((w) => w.m0.businessActive === before && w.m6!.businessActive === after).length;
  const kept = count(true, true);
  const started = count(false, true);
  const closed = count(true, false);
  const never = count(false, false);
  return { followedUp: matched.length, kept, started, closed, never, netNew: started - closed };
}

/** Of women with no business at intake, the share running one at 6 months. */
export function getBusinessEntry(women: readonly Woman[], asOf: string = AS_OF): MetricResult {
  const { followedUp, started, never } = getBusinessTransitions(women, asOf);
  if (followedUp === 0) return emptyResult(women, asOf);
  return ratioResult(started, started + never);
}

export function isBusinessClosed(woman: Woman): boolean {
  return woman.m6 !== null && woman.m0.businessActive && !woman.m6.businessActive;
}

/** Of women with an active business at 3 months, the share still active at 6 months. */
export function getBusinessSurvival(
  women: readonly Woman[],
  asOf: string = AS_OF
): MetricResult {
  const matched = getFollowedUp(women, asOf);
  if (matched.length === 0) return emptyResult(women, asOf);
  const activeAtM3 = matched.filter((w) => w.m3?.businessActive);
  return ratioResult(activeAtM3.filter((w) => w.m6!.businessActive).length, activeAtM3.length);
}

/** Splits the literacy women who are due, in line with the success definition. */
export function getLiteracyOutcomes(women: readonly Woman[], asOf: string = AS_OF) {
  const due = women.filter((w) => w.programme === 'literacy' && isM6Due(w.cohort, asOf));
  const open = due.filter((w) => !isLiteracyBaselineAlreadyMet(w));
  const newlyMet = open.filter(isSuccessLiteracy).length;
  const notSurveyed = open.filter((w) => w.m6 === null).length;
  return {
    due: due.length,
    metAtIntake: due.length - open.length,
    newlyMet,
    notMet: open.length - newlyMet - notSurveyed,
    notSurveyed,
  };
}

/** Counts per district among followed-up women, largest first. */
export function getCountsByDistrict(
  women: readonly Woman[],
  matches: (woman: Woman) => boolean,
  asOf: string = AS_OF
) {
  const byDistrict = new Map<string, { count: number; base: number }>();
  for (const w of getFollowedUp(women, asOf)) {
    const entry = byDistrict.get(w.district) ?? { count: 0, base: 0 };
    entry.base += 1;
    if (matches(w)) entry.count += 1;
    byDistrict.set(w.district, entry);
  }
  return [...byDistrict.entries()]
    .map(([district, { count, base }]) => ({
      district,
      count,
      base,
      share: ratioResult(count, base),
    }))
    .sort((a, b) => b.count - a.count || a.district.localeCompare(b.district));
}

// ─── NGO PARTNERS ────────────────────────────────────────────────────────────
// Composes the functions above for one partner, so a partner's figures are the
// same here as on Pulse with that partner filtered.

export interface PartnerSummary {
  partnerId: PartnerId;
  women: MetricResult;
  completion: MetricResult;
  coverage: MetricResult;
  success: MetricResult;
  released: MetricResult;
  utilised: MetricResult;
  cost: MetricResult;
  income: BeforeAfter;
}

export function getSuccess(women: readonly Woman[], programme: ProgrammeId): MetricResult {
  return programme === 'micro-skilling'
    ? getSuccessMicroSkilling(women)
    : getSuccessLiteracy(women);
}

export function getPartnerSummary(
  allWomen: readonly Woman[],
  grants: readonly GrantRecord[],
  filters: PulseFilters,
  partnerId: PartnerId,
  programme: ProgrammeId
): PartnerSummary {
  const own: PulseFilters = { ...filters, programme, partnerIds: [partnerId] };
  const rows = filterWomen(allWomen, own);
  return {
    partnerId,
    women: getEnrolled(rows),
    completion: getCompletion(rows),
    coverage: getFollowUpCoverage(rows),
    success: getSuccess(rows, programme),
    released: getReleasedMoney(grants, own),
    utilised: getUtilisedMoney(grants, own),
    cost: getCostPerSuccessfulWoman(rows, grants, own, programme), // rows: already narrowed
    income: getIncomeBeforeAfter(rows),
  };
}

/** Each stage as a count and share of the women due for the 6-month survey. */
export function getStagesOfDue(
  women: readonly Woman[],
  programme: ProgrammeId,
  asOf: string = AS_OF
) {
  const due = women.filter((w) => isM6Due(w.cohort, asOf));
  const success = getSuccess(women, programme);
  return [
    { key: 'due', label: 'Women due', result: ratioResult(due.length, due.length) },
    {
      key: 'finished',
      label: 'Finished training',
      result: ratioResult(due.filter((w) => w.completed === true).length, due.length),
    },
    {
      key: 'surveyed',
      label: 'Surveyed at 6 months',
      result: ratioResult(due.filter((w) => w.m6 !== null).length, due.length),
    },
    { key: 'success', label: 'Met success mark', result: success },
  ];
}

export const BATCH_COMPLETION_BANDS = [
  { key: 'below80', label: 'Below 80%', min: 0, max: 0.8 },
  { key: 'b80', label: '80% to below 85%', min: 0.8, max: 0.85 },
  { key: 'b85', label: '85% to below 90%', min: 0.85, max: 0.9 },
  { key: 'b90', label: '90% to below 95%', min: 0.9, max: 0.95 },
  { key: 'b95', label: '95% and above', min: 0.95, max: 1.01 },
] as const;

/** How many batches fall in each completion range. Batches under MIN_N are left out. */
export function getBatchCompletionBands(women: readonly Woman[], asOf: string = AS_OF) {
  const byBatch = new Map<string, { done: number; n: number }>();
  for (const w of women) {
    if (!isTrainingEnded(w.cohort, asOf)) continue;
    const entry = byBatch.get(w.batchId) ?? { done: 0, n: 0 };
    entry.n += 1;
    if (w.completed === true) entry.done += 1;
    byBatch.set(w.batchId, entry);
  }
  const rates = [...byBatch.values()].filter((b) => b.n >= MIN_N).map((b) => b.done / b.n);
  return {
    batches: rates.length,
    counts: Object.fromEntries(
      BATCH_COMPLETION_BANDS.map((band) => [
        band.key,
        rates.filter((r) => r >= band.min && r < band.max).length,
      ])
    ) as Record<(typeof BATCH_COMPLETION_BANDS)[number]['key'], number>,
  };
}

/** What-if only: assumes the cohort 1 cost per successful woman holds at any budget. */
/** Money and result for one NGO, one of its district grants, or all NGOs. */
export interface GrantFigures {
  /** The women these figures are made of. */
  members: Woman[];
  women: MetricResult;
  committed: MetricResult;
  utilised: MetricResult;
  utilisedShare: MetricResult;
  pricePerWoman: MetricResult;
  success: MetricResult;
  successSurveyed: MetricResult;
  cost: MetricResult;
}

export function getGrantFigures(
  allWomen: readonly Woman[],
  grants: readonly GrantRecord[],
  filters: PulseFilters,
  programme: ProgrammeId
): GrantFigures {
  const own: PulseFilters = { ...filters, programme };
  const rows = filterWomen(allWomen, own);
  const committed = getCommittedMoney(grants, own);
  const utilised = getUtilisedMoney(grants, own);

  // A money figure divided by something, keeping the reason when it cannot be shown.
  const per = (money: MetricResult, by: number | null, minimum: number): MetricResult => {
    const base = { numerator: money.value, denominator: by };
    if (money.status !== 'ok') return { ...base, value: null, status: money.status };
    if (!by) return { ...base, value: null, status: 'none' };
    if (by < minimum) return { ...base, value: null, status: 'too_few' };
    return { ...base, value: money.value! / by, status: 'ok' };
  };

  return {
    members: rows,
    women: getEnrolled(rows),
    committed,
    utilised,
    utilisedShare: per(utilised, committed.value, 1),
    pricePerWoman: per(committed, rows.length, MIN_N),
    success: getSuccess(rows, programme),
    successSurveyed: getSuccessAmongSurveyed(rows, programme),
    cost: getCostPerSuccessfulWoman(rows, grants, own, programme), // rows: already narrowed
  };
}

export interface PartnerGrantGroup {
  partnerId: PartnerId;
  total: GrantFigures;
  districts: { districtId: string; districtName: string; figures: GrantFigures }[];
}

/** One group per NGO with women in scope, holding each of its district grants. */
export function getPartnerGrantGroups(
  allWomen: readonly Woman[],
  grants: readonly GrantRecord[],
  filters: PulseFilters,
  programme: ProgrammeId
): PartnerGrantGroup[] {
  const byPartner = new Map<PartnerId, Woman[]>();
  for (const w of filterWomen(allWomen, { ...filters, programme })) {
    const list = byPartner.get(w.partnerId);
    if (list) list.push(w);
    else byPartner.set(w.partnerId, [w]);
  }
  return (Object.keys(PARTNERS) as PartnerId[])
    .filter((id) => byPartner.has(id))
    .map((partnerId) => {
      const theirs = byPartner.get(partnerId)!;
      const own: PulseFilters = { ...filters, programme, partnerIds: [partnerId] };
      const districts = filterGrants(grants, own)
        .map(({ districtId, districtName }) => ({
          districtId,
          districtName,
          figures: getGrantFigures(theirs, grants, { ...own, district: districtId }, programme),
        }))
        .filter((d) => d.figures.women.value);
      return { partnerId, total: getGrantFigures(theirs, grants, own, programme), districts };
    });
}

// ─── TRAINING AND INTAKE ─────────────────────────────────────────────────────

/** Share of the rows that match. */
export function getShareOfWomen(
  women: readonly Woman[],
  matches: (woman: Woman) => boolean
): MetricResult {
  return ratioResult(women.filter(matches).length, women.length);
}

export function getMeanAttendance(women: readonly Woman[]): MetricResult {
  if (women.length === 0) return { value: null, numerator: 0, denominator: 0, status: 'none' };
  const total = women.reduce((sum, w) => sum + w.attendancePct, 0);
  if (women.length < MIN_N) {
    return { value: null, numerator: total, denominator: women.length, status: 'too_few' };
  }
  return { value: total / 100 / women.length, numerator: total, denominator: women.length, status: 'ok' };
}

/** Share with a yes answer at 3 months, among women who have that survey. */
export function getShareAtThreeMonths(
  women: readonly Woman[],
  indicator: IndicatorKey
): MetricResult {
  let surveyed = 0;
  let yes = 0;
  for (const w of women) {
    if (w.m3 === null) continue;
    surveyed++;
    if (w.m3[indicator]) yes++;
  }
  if (surveyed === 0 && women.length > 0) {
    return { value: null, numerator: 0, denominator: 0, status: 'not_due' };
  }
  return ratioResult(yes, surveyed);
}
