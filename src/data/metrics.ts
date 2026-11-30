import {
  type CohortNumber,
  type PartnerId,
  type ProgrammeId,
  type Trade,
  AS_OF,
  CORPUS_INR,
  GRANT_PERIOD,
  MIN_N,
  PRICE_RISE,
  REAL_INCOME_RISE_FOR_SUCCESS,
  diffDaysUtc,
} from './config';
import {
  BLOCKS,
  COHORTS,
  DISTRICTS,
  STATES,
  type GrantRecord,
  type TrancheRecord,
} from './reference';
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

function matchStateName(filterState: string, stateName: string): boolean {
  if (filterState === stateName) return true;
  const matched = STATES.find((s) => s.id === filterState || s.code === filterState);
  return matched ? matched.name === stateName : false;
}

function matchDistrictName(filterDistrict: string, districtName: string): boolean {
  if (filterDistrict === districtName) return true;
  const matched = DISTRICTS.find((d) => d.id === filterDistrict || d.code === filterDistrict);
  return matched ? matched.name === districtName : false;
}

function matchBlockName(filterBlock: string, blockName: string): boolean {
  if (filterBlock === blockName) return true;
  const matched = BLOCKS.find((b) => b.id === filterBlock);
  return matched ? matched.name === blockName : false;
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

  return women.filter((w) => {
    if (filters.programme && filters.programme !== 'all' && w.programme !== filters.programme) {
      return false;
    }
    if (filters.state && !matchStateName(filters.state, w.state)) {
      return false;
    }
    if (filters.district && !matchDistrictName(filters.district, w.district)) {
      return false;
    }
    if (filters.block && !matchBlockName(filters.block, w.block)) {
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

export function getHeldTranches(
  tranches: readonly TrancheRecord[],
  filters: PulseFilters = {}
): MetricResult {
  if (hasUntrackedMoneyFilter(filters)) {
    return { value: null, numerator: null, denominator: null, status: 'not_tracked' };
  }
  const activePartners =
    filters.partnerIds && filters.partnerIds.length > 0 ? new Set(filters.partnerIds) : null;
  const activeCohorts = new Set(getActiveCohorts(filters));

  const heldSum = tranches
    .filter((t) => {
      if (t.status !== 'held') return false;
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

  return { value: heldSum, numerator: heldSum, denominator: null, status: 'ok' };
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
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  const median =
    values.length % 2 === 1 ? values[mid] : (values[mid - 1] + values[mid]) / 2;
  return {
    value: median,
    numerator: median,
    denominator: values.length,
    status: 'ok',
  };
}
