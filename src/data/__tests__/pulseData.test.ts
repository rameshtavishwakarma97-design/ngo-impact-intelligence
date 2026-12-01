import { describe, expect, it } from 'vitest';
import {
  AS_OF,
  AUDITOR_DISPLAY_NAME,
  CORPUS_INR,
  FLAG_RULES,
  INR_PER_CR,
  MIN_N,
  PARTNERS,
  SEED,
  diffDaysUtc,
} from '../config';
import {
  BATCHES,
  BLOCKS,
  CENTRES,
  DISTRICTS,
  FIELD_OFFICERS,
  GRANTS,
  PARTNER_ISSUES,
  STATES,
  TRANCHES,
} from '../reference';
import { generateWomen, type Woman } from '../generate';
import {
  type PulseFilters,
  filterGrants,
  filterWomen,
  getCommittedMoney,
  getCompletion,
  getCostPerEnrolled,
  getCostPerSuccessfulWoman,
  getEnrolled,
  getFlags,
  getFollowUpCoverage,
  getFollowUpDue,
  getGrantPeriodElapsed,
  getHeldTranches,
  getMeasureStatus,
  getMedianMonthlyIncome,
  getOpenFlags,
  getOverdueCount,
  getReleasedMoney,
  getSuccessAmongSurveyed,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
  getUtilisedMoney,
  rollupFlagsForScope,
} from '../metrics';
import {
  DISTRICT_SHAPE_FEATURES,
  STATE_SHAPE_FEATURES,
  getAreaCoordinates,
} from '../../pages/pulse/boundaryShapes';
import {
  buildAreaModel,
  extractMapValueFromRow,
} from '../../pages/pulse/pulseAreas';
import { resolvePlace } from '../../state/filters';

const WOMEN: Woman[] = generateWomen(SEED);

describe('Pulse Phase 0 — Canonical Settings & Naming', () => {
  it('uses canonical partner and Independent auditor display names while preserving internal IDs', () => {
    expect(PARTNERS['magic-bus'].id).toBe('magic-bus');
    expect(PARTNERS['magic-bus'].displayName).toBe('Magic Bus');
    expect(PARTNERS['magic-bus'].shortName).toBe('Magic Bus');
    expect(AUDITOR_DISPLAY_NAME).toBe('Independent auditor');
  });

  it('maintains valid grant period elapsed on AS_OF', () => {
    const elapsed = getGrantPeriodElapsed(AS_OF);
    expect(elapsed.status).toBe('ok');
    expect(elapsed.value).not.toBeNull();
    // 2025-08-01 to 2026-11-30 vs 2025-08-01 to 2027-03-31 (~80%)
    expect(elapsed.value!).toBeGreaterThan(0.75);
    expect(elapsed.value!).toBeLessThan(0.85);
  });
});

describe('Pulse Phase 0 — Section 15 Data Acceptance Checks (1–7)', () => {
  it('Check 1: Enrolled is 42,850; committed ₹42.0 Cr; released ₹38.4 Cr; held ₹35 L', () => {
    const enrolled = getEnrolled(WOMEN);
    const committed = getCommittedMoney(GRANTS);
    const released = getReleasedMoney(GRANTS);
    const held = getHeldTranches(TRANCHES);

    expect(enrolled).toEqual({
      value: 42850,
      numerator: 42850,
      denominator: 42850,
      status: 'ok',
    });
    expect(committed.status).toBe('ok');
    expect(committed.value).toBe(42 * INR_PER_CR);
    expect(committed.value).toBe(CORPUS_INR);

    expect(released.status).toBe('ok');
    expect(released.value).toBe(38.4 * INR_PER_CR);

    expect(held.status).toBe('ok');
    expect(held.value).toBe(3_500_000);
  });

  it('Check 2: Children counts add to parent at every level and money adds down to district', () => {
    // Portfolio centre sum == 42,850
    const centreSum = CENTRES.reduce((s, c) => s + c.enrolled, 0);
    expect(centreSum).toBe(42850);

    // Every batch is strictly 30..40 women and sums to parent centre
    for (const batch of BATCHES) {
      expect(batch.enrolled).toBeGreaterThanOrEqual(30);
      expect(batch.enrolled).toBeLessThanOrEqual(40);
      const batchWomen = filterWomen(WOMEN, { batchId: batch.id });
      expect(batchWomen.length).toBe(batch.enrolled);
    }

    // Centres sum from batches and match generated women
    for (const centre of CENTRES) {
      const childBatches = BATCHES.filter((b) => b.centreId === centre.id);
      expect(childBatches.reduce((s, b) => s + b.enrolled, 0)).toBe(centre.enrolled);
      expect(filterWomen(WOMEN, { centreId: centre.id }).length).toBe(centre.enrolled);
    }

    // Districts sum from centres and match generated women
    let distWomenSum = 0;
    for (const dist of DISTRICTS) {
      const distCentres = CENTRES.filter((c) => c.districtId === dist.id);
      const expected = distCentres.reduce((s, c) => s + c.enrolled, 0);
      const actual = filterWomen(WOMEN, { district: dist.id }).length;
      expect(actual).toBe(expected);
      distWomenSum += actual;
    }
    expect(distWomenSum).toBe(42850);

    // Reached blocks sum to parent district
    for (const dist of DISTRICTS) {
      const reachedBlocks = BLOCKS.filter((b) => b.districtId === dist.id && !b.isUnreached);
      const blockSum = reachedBlocks.reduce(
        (s, b) => s + filterWomen(WOMEN, { district: dist.id, block: b.id }).length,
        0
      );
      expect(blockSum).toBe(filterWomen(WOMEN, { district: dist.id }).length);
    }

    // States sum from districts and match generated women
    let stateWomenSum = 0;
    for (const state of STATES) {
      const stateDistricts = DISTRICTS.filter((d) => d.stateId === state.id);
      const distSum = stateDistricts.reduce(
        (s, d) => s + filterWomen(WOMEN, { district: d.id }).length,
        0
      );
      const actual = filterWomen(WOMEN, { state: state.id }).length;
      expect(actual).toBe(distSum);
      stateWomenSum += actual;
    }
    expect(stateWomenSum).toBe(42850);

    // Money adds down to district (and cohorts sum to grant total)
    const portfolioCommitted = getCommittedMoney(GRANTS).value!;
    const portfolioReleased = getReleasedMoney(GRANTS).value!;
    const portfolioUtilised = getUtilisedMoney(GRANTS).value!;

    let stateCommSum = 0;
    let stateRelSum = 0;
    let stateUtilSum = 0;
    for (const state of STATES) {
      const sComm = getCommittedMoney(GRANTS, { state: state.id }).value!;
      const sRel = getReleasedMoney(GRANTS, { state: state.id }).value!;
      const sUtil = getUtilisedMoney(GRANTS, { state: state.id }).value!;

      const stateDistricts = DISTRICTS.filter((d) => d.stateId === state.id);
      const dCommSum = stateDistricts.reduce(
        (s, d) => s + getCommittedMoney(GRANTS, { district: d.id }).value!,
        0
      );
      const dRelSum = stateDistricts.reduce(
        (s, d) => s + getReleasedMoney(GRANTS, { district: d.id }).value!,
        0
      );
      const dUtilSum = stateDistricts.reduce(
        (s, d) => s + getUtilisedMoney(GRANTS, { district: d.id }).value!,
        0
      );

      expect(dCommSum).toBe(sComm);
      expect(dRelSum).toBe(sRel);
      expect(dUtilSum).toBe(sUtil);
      stateCommSum += sComm;
      stateRelSum += sRel;
      stateUtilSum += sUtil;
    }
    expect(stateCommSum).toBe(portfolioCommitted);
    expect(stateRelSum).toBe(portfolioReleased);
    expect(stateUtilSum).toBe(portfolioUtilised);

    for (const grant of GRANTS) {
      expect(
        grant.cohorts[1].committedInr +
          grant.cohorts[2].committedInr +
          grant.cohorts[3].committedInr
      ).toBe(grant.committedInr);
      expect(
        grant.cohorts[1].releasedInr + grant.cohorts[2].releasedInr + grant.cohorts[3].releasedInr
      ).toBe(grant.releasedInr);
      expect(
        grant.cohorts[1].utilisedInr + grant.cohorts[2].utilisedInr + grant.cohorts[3].utilisedInr
      ).toBe(grant.utilisedInr);
    }

    // Money at sub-district levels returns not_tracked
    expect(getCommittedMoney(GRANTS, { block: 'mh/pune/khed' }).status).toBe('not_tracked');
    expect(getReleasedMoney(GRANTS, { centreId: 'cnt-pratham-kothrud' }).status).toBe('not_tracked');
    expect(getUtilisedMoney(GRANTS, { batchId: BATCHES[0].id }).status).toBe('not_tracked');
  });

  it('Check 3: Followed up <= due <= enrolled; successful <= followed up; utilised <= released <= committed; success/due <= success/surveyed', () => {
    const slices: { label: string; filters: PulseFilters }[] = [
      { label: 'India', filters: {} },
      { label: 'micro-skilling', filters: { programme: 'micro-skilling' } },
      { label: 'literacy', filters: { programme: 'literacy' } },
      ...STATES.map((s) => ({ label: `state:${s.id}`, filters: { state: s.id } })),
      ...DISTRICTS.map((d) => ({ label: `district:${d.id}`, filters: { district: d.id } })),
      ...CENTRES.map((c) => ({ label: `centre:${c.id}`, filters: { centreId: c.id } })),
    ];

    for (const slice of slices) {
      const sub = filterWomen(WOMEN, slice.filters);
      const enrolled = getEnrolled(sub).value!;
      const due = getFollowUpDue(sub).value!;
      const cov = getFollowUpCoverage(sub);
      const followedUp = cov.numerator ?? 0;
      const overdue = getOverdueCount(sub).value ?? 0;

      expect(due, slice.label).toBeLessThanOrEqual(enrolled);
      expect(followedUp, slice.label).toBeLessThanOrEqual(due);
      expect(overdue, slice.label).toBeLessThanOrEqual(due - followedUp);

      if (slice.filters.programme !== 'literacy') {
        const msSub = sub.filter((w) => w.programme === 'micro-skilling');
        if (msSub.length >= MIN_N) {
          const sucDue = getSuccessMicroSkilling(msSub);
          const sucSurv = getSuccessAmongSurveyed(msSub, 'micro-skilling');
          if (sucDue.status === 'ok' && sucSurv.status === 'ok') {
            expect(sucDue.numerator!, slice.label).toBeLessThanOrEqual(followedUp);
            expect(sucDue.value!, slice.label).toBeLessThanOrEqual(sucSurv.value! + 1e-12);
          }
        }
      }

      if (slice.filters.programme !== 'micro-skilling') {
        const litSub = sub.filter((w) => w.programme === 'literacy');
        if (litSub.length >= MIN_N) {
          const sucDue = getSuccessLiteracy(litSub);
          const sucSurv = getSuccessAmongSurveyed(litSub, 'literacy');
          if (sucDue.status === 'ok' && sucSurv.status === 'ok') {
            expect(sucDue.numerator!, slice.label).toBeLessThanOrEqual(sucSurv.denominator!);
            expect(sucDue.value!, slice.label).toBeLessThanOrEqual(sucSurv.value! + 1e-12);
          }
        }
      }
    }

    // Utilised <= released <= committed for every grant & every cohort
    for (const grant of GRANTS) {
      expect(grant.utilisedInr).toBeLessThanOrEqual(grant.releasedInr);
      expect(grant.releasedInr).toBeLessThanOrEqual(grant.committedInr);
      for (const c of [1, 2, 3] as const) {
        expect(grant.cohorts[c].utilisedInr).toBeLessThanOrEqual(grant.cohorts[c].releasedInr);
        expect(grant.cohorts[c].releasedInr).toBeLessThanOrEqual(grant.cohorts[c].committedInr);
      }
    }
  });

  it('Check 4: Cost per successful woman is never below cost per enrolled for the same cohort', () => {
    const cohortsCheck: { programme: 'micro-skilling' | 'literacy'; filters: PulseFilters }[] = [
      { programme: 'micro-skilling', filters: {} },
      { programme: 'literacy', filters: {} },
      ...GRANTS.map((g) => ({
        programme: g.programme,
        filters: { partnerIds: [g.partnerId], district: g.districtId },
      })),
    ];

    for (const item of cohortsCheck) {
      const c1Filters: PulseFilters = {
        ...item.filters,
        programme: item.programme,
        cohorts: [1],
      };
      const costEnr = getCostPerEnrolled(WOMEN, GRANTS, c1Filters);
      const costSuc = getCostPerSuccessfulWoman(
        WOMEN,
        GRANTS,
        item.filters,
        item.programme,
        1,
        AS_OF
      );

      expect(costEnr.status).toBe('ok');
      expect(costSuc.status).toBe('ok');
      expect(costSuc.value!).toBeGreaterThanOrEqual(costEnr.value!);
    }

    // Cohorts 2 and 3 are not due for M6 yet
    expect(getCostPerSuccessfulWoman(WOMEN, GRANTS, {}, 'micro-skilling', 2, AS_OF).status).toBe(
      'not_due'
    );
    expect(getCostPerSuccessfulWoman(WOMEN, GRANTS, {}, 'literacy', 3, AS_OF).status).toBe(
      'not_due'
    );
  });

  it('Check 5: Same seed gives identical output; different seed changes sample values', () => {
    const secondRun = generateWomen(SEED);
    expect(secondRun).toEqual(WOMEN);

    const differentSeed = generateWomen(SEED + 1);
    expect(differentSeed.length).toBe(42850);
    expect(differentSeed).not.toEqual(WOMEN);
  });

  it('Check 6: Rates and medians with denominator below 20 return too_few (while counts return numbers)', () => {
    const smallSlice = WOMEN.slice(0, 15);
    expect(smallSlice.length).toBeLessThan(MIN_N);

    // Counts still show even when n < MIN_N
    expect(getEnrolled(smallSlice)).toEqual({
      value: 15,
      numerator: 15,
      denominator: 15,
      status: 'ok',
    });

    // Rates & medians return too_few with null value
    const comp = getCompletion(smallSlice);
    expect(comp.status).toBe('too_few');
    expect(comp.value).toBeNull();

    const smallC1 = WOMEN.filter((w) => w.programme === 'micro-skilling' && w.cohort === 1).slice(
      0,
      12
    );
    expect(getFollowUpDue(smallC1).status).toBe('ok');
    expect(getFollowUpDue(smallC1).value).toBe(12);
    expect(getOverdueCount(smallC1).status).toBe('ok');
    expect(getFollowUpCoverage(smallC1).status).toBe('too_few');
    expect(getSuccessMicroSkilling(smallC1).status).toBe('too_few');
    expect(getSuccessAmongSurveyed(smallC1, 'micro-skilling').status).toBe('too_few');
    expect(getMedianMonthlyIncome(smallC1, 'm0').status).toBe('too_few');

    const smallLitC1 = WOMEN.filter((w) => w.programme === 'literacy' && w.cohort === 1).slice(
      0,
      10
    );
    expect(getSuccessLiteracy(smallLitC1).status).toBe('too_few');

    const smallBatchSlice = WOMEN.filter(
      (w) => w.partnerId === 'pratham' && w.cohort === 1
    ).slice(0, 10);
    expect(getCostPerEnrolled(smallBatchSlice, GRANTS, { partnerIds: ['pratham'] }).status).toBe(
      'too_few'
    );
  });

  it('Check 7: Money and cost metrics under trade, income, age or smartphone filter return not_tracked', () => {
    const untrackedCases: PulseFilters[] = [
      { trade: 'Tailoring' },
      { incomeBand: 'below_4000' },
      { ageBand: '18-25' },
      { hasSmartphone: true },
      { hasSmartphone: false },
    ];

    for (const filters of untrackedCases) {
      expect(getCommittedMoney(GRANTS, filters).status).toBe('not_tracked');
      expect(getReleasedMoney(GRANTS, filters).status).toBe('not_tracked');
      expect(getUtilisedMoney(GRANTS, filters).status).toBe('not_tracked');
      expect(getHeldTranches(TRANCHES, filters).status).toBe('not_tracked');
      expect(getCostPerEnrolled(WOMEN, GRANTS, filters).status).toBe('not_tracked');
      expect(
        getCostPerSuccessfulWoman(WOMEN, GRANTS, filters, 'micro-skilling', 1, AS_OF).status
      ).toBe('not_tracked');
    }
  });
});

describe('Pulse Phase 0 — Section 6.4 Planted Problems & Simulation Consistency', () => {
  it('Planted problem 1: magic-bus Kalwa has follow-up < 80%, completion < 85%, and 142 off-centre clustered surveys by one officer in 7 days', () => {
    const kalwaWomen = filterWomen(WOMEN, {
      partnerIds: ['magic-bus'],
      centreId: 'cnt-magicbus-kalwa',
    });

    const completion = getCompletion(kalwaWomen, AS_OF);
    const followUp = getFollowUpCoverage(kalwaWomen, AS_OF);

    expect(completion.status).toBe('ok');
    expect(completion.value!).toBeLessThan(FLAG_RULES.lowCompletionLimit);

    expect(followUp.status).toBe('ok');
    expect(followUp.value!).toBeLessThan(FLAG_RULES.lowFollowupCoverageLimit);

    const kalwaSurveyedM6 = kalwaWomen.filter((w) => w.m6 !== null).map((w) => w.m6!);
    const clusteredByOfficer = kalwaSurveyedM6.filter(
      (r) =>
        r.officerId === 'off-magicbus-kalwa-1' &&
        r.atCentre === false &&
        r.clusterId === 'cluster-kalwa-01'
    );
    expect(clusteredByOfficer.length).toBe(142);

    const dates = clusteredByOfficer.map((r) => r.date).sort();
    const spanDays = diffDaysUtc(dates[0], dates[dates.length - 1]);
    expect(spanDays).toBeLessThanOrEqual(FLAG_RULES.surveyClusterWindowDays);
    expect(FIELD_OFFICERS.some((o) => o.id === 'off-magicbus-kalwa-1')).toBe(true);
  });

  it('Planted problem 2: exactly one centre has no data for 16 days before AS_OF', () => {
    const staleCentres = CENTRES.filter(
      (c) => diffDaysUtc(c.lastSyncDate, AS_OF) > FLAG_RULES.noRecentDataDaysLimit
    );
    expect(staleCentres.length).toBe(1);
    expect(diffDaysUtc(staleCentres[0].lastSyncDate, AS_OF)).toBe(16);
  });

  it('Planted problem 3: one open partner issue is waiting for 9 days before AS_OF', () => {
    const overdueIssues = PARTNER_ISSUES.filter(
      (i) => i.status === 'open' && diffDaysUtc(i.openedDate, AS_OF) > FLAG_RULES.issueWaitingDaysLimit
    );
    expect(overdueIssues.length).toBe(1);
    expect(diffDaysUtc(overdueIssues[0].openedDate, AS_OF)).toBe(9);
  });

  it('Planted problem 4: educate-girls utilised is 65% of committed', () => {
    const egGrants = filterGrants(GRANTS, { partnerIds: ['educate-girls'] });
    const comm = getCommittedMoney(egGrants).value!;
    const util = getUtilisedMoney(egGrants).value!;
    expect(util / comm).toBeCloseTo(0.65, 6);
  });

  it('keeps ~3% funder-view consent hidden and ~5% micro-skilling zero M0 income', () => {
    const hiddenRate = WOMEN.filter((w) => !w.consentFunderView).length / WOMEN.length;
    expect(hiddenRate).toBeGreaterThan(0.02);
    expect(hiddenRate).toBeLessThan(0.04);

    const ms = WOMEN.filter((w) => w.programme === 'micro-skilling');
    const zeroM0Rate = ms.filter((w) => w.m0.monthlyIncome === 0).length / ms.length;
    expect(zeroM0Rate).toBeGreaterThan(0.035);
    expect(zeroM0Rate).toBeLessThan(0.065);
  });

  it('keeps Cohort 2 on M3 only and Cohort 3 on M0 only on AS_OF', () => {
    const c2 = WOMEN.filter((w) => w.cohort === 2);
    const c3 = WOMEN.filter((w) => w.cohort === 3);
    expect(c2.every((w) => w.m3 !== null && w.m6 === null)).toBe(true);
    expect(c3.every((w) => w.m3 === null && w.m6 === null)).toBe(true);
  });

  it('Section 11 & Section 8: evaluates all 6 attention rules with cohort affecting completion only and personal filters having no effect', () => {
    const allFlags = getFlags(WOMEN, CENTRES, GRANTS, PARTNER_ISSUES, TRANCHES, {}, AS_OF);
    const ruleNames = new Set(allFlags.map((f) => f.rule));
    expect(ruleNames.has('Low follow-up')).toBe(true);
    expect(ruleNames.has('Low completion')).toBe(true);
    expect(ruleNames.has('Spend behind')).toBe(true);
    expect(ruleNames.has('No recent data')).toBe(true);
    expect(ruleNames.has('Issue waiting')).toBe(true);
    expect(ruleNames.has('Survey location cluster')).toBe(true);

    // Personal/trade filters have no effect on flags (Section 8)
    const filteredFlags = getFlags(
      WOMEN,
      CENTRES,
      GRANTS,
      PARTNER_ISSUES,
      TRANCHES,
      { trade: 'Tailoring', incomeBand: 'below_4000', ageBand: '18-25', hasSmartphone: false },
      AS_OF
    );
    expect(filteredFlags.length).toBe(allFlags.length);
    expect(getOpenFlags(WOMEN, CENTRES, GRANTS, PARTNER_ISSUES, TRANCHES, {}, AS_OF).value).toBe(
      allFlags.length
    );

    // Cohort filter affects Low completion only
    const c2Flags = getFlags(
      WOMEN,
      CENTRES,
      GRANTS,
      PARTNER_ISSUES,
      TRANCHES,
      { cohorts: [2] },
      AS_OF
    );
    const lowCompC2 = c2Flags.filter((f) => f.rule === 'Low completion');
    expect(lowCompC2.every((f) => f.cohort === 2)).toBe(true);
    expect(c2Flags.some((f) => f.rule === 'Low follow-up')).toBe(true);
  });

  it('Section 10 & Phase 2: boundary shapes strip stored numbers/colours, reached blocks average centre coords, unreached blocks keep Estimate coords, and map values equal table rows', () => {
    for (const sf of [...STATE_SHAPE_FEATURES, ...DISTRICT_SHAPE_FEATURES]) {
      expect(Object.keys(sf.properties)).toEqual(['areaId']);
    }

    // Reached block Pune City = average of its 4 centres
    const puneCityCentres = CENTRES.filter((c) => c.blockId === 'mh/pune/pune-city');
    const expectedLng =
      puneCityCentres.reduce((s, c) => s + c.lng, 0) / puneCityCentres.length;
    const expectedLat =
      puneCityCentres.reduce((s, c) => s + c.lat, 0) / puneCityCentres.length;
    const coords = getAreaCoordinates('mh/pune/pune-city')!;
    expect(coords[0]).toBeCloseTo(expectedLng, 6);
    expect(coords[1]).toBeCloseTo(expectedLat, 6);

    // Unreached blocks use own canonical coords
    const velhe = getAreaCoordinates('mh/pune/velhe')!;
    expect(velhe).toEqual([73.6352, 18.2974]);

    // Map value extractor strictly matches table row metrics
    const model = buildAreaModel(WOMEN, WOMEN, resolvePlace(null), {}, false);
    for (const row of model.children) {
      const sucVal = extractMapValueFromRow(row, 'success', 'micro-skilling', false, false);
      expect(sucVal.numericValue).toBe(row.successMs.value);
      const covVal = extractMapValueFromRow(row, 'coverage', 'micro-skilling', false, false);
      expect(covVal.numericValue).toBe(row.coverage.value);
      const costVal = extractMapValueFromRow(row, 'cost', 'micro-skilling', false, false);
      expect(costVal.numericValue).toBe(row.costMs.value);
      const flagVal = extractMapValueFromRow(row, 'flags', 'micro-skilling', false, false);
      expect(flagVal.flagCount).toBe(row.flagsRollup.count);
    }
  });

  it('Section 11.3: getMeasureStatus evaluates red, amber, neutral and muted bounds consistently', () => {
    // Completion: < 85% red, 85..88% amber, >= 88% on track
    expect(
      getMeasureStatus('completion', { value: 0.849, numerator: 849, denominator: 1000, status: 'ok' })
        .tone
    ).toBe('red');
    expect(
      getMeasureStatus('completion', { value: 0.85, numerator: 850, denominator: 1000, status: 'ok' })
        .tone
    ).toBe('amber');
    expect(
      getMeasureStatus('completion', { value: 0.879, numerator: 879, denominator: 1000, status: 'ok' })
        .tone
    ).toBe('amber');
    expect(
      getMeasureStatus('completion', { value: 0.88, numerator: 880, denominator: 1000, status: 'ok' })
        .tone
    ).toBe('neutral');
    expect(
      getMeasureStatus('completion', { value: null, numerator: 10, denominator: 12, status: 'too_few' })
        .tone
    ).toBe('muted');

    // Follow-up: < 80% red (with due >= 20), 80..83% amber, >= 83% on track
    expect(
      getMeasureStatus('coverage', { value: 0.772, numerator: 772, denominator: 1000, status: 'ok' })
        .tone
    ).toBe('red');
    expect(
      getMeasureStatus('coverage', { value: 0.75, numerator: 12, denominator: 16, status: 'ok' })
        .tone
    ).toBe('muted');
    expect(
      getMeasureStatus('coverage', { value: 0.80, numerator: 80, denominator: 100, status: 'ok' })
        .tone
    ).toBe('amber');
    expect(
      getMeasureStatus('coverage', { value: 0.829, numerator: 829, denominator: 1000, status: 'ok' })
        .tone
    ).toBe('amber');
    expect(
      getMeasureStatus('coverage', { value: 0.83, numerator: 83, denominator: 100, status: 'ok' })
        .tone
    ).toBe('neutral');

    // Success: NEVER red, > 5 pts below portfolio baseline -> amber
    const baseSuc = { value: 0.707, numerator: 100, denominator: 141, status: 'ok' as const };
    expect(
      getMeasureStatus(
        'success',
        { value: 0.432, numerator: 432, denominator: 1000, status: 'ok' },
        baseSuc
      ).tone
    ).toBe('amber');
    expect(
      getMeasureStatus(
        'success',
        { value: 0.66, numerator: 66, denominator: 100, status: 'ok' },
        baseSuc
      ).tone
    ).toBe('neutral');

    // Cost: NEVER red, > 15% above portfolio figure -> amber
    const baseCost = { value: 13948, numerator: 1394800, denominator: 100, status: 'ok' as const };
    expect(
      getMeasureStatus(
        'cost',
        { value: 26797, numerator: 2679700, denominator: 100, status: 'ok' },
        baseCost
      ).tone
    ).toBe('amber');
    expect(
      getMeasureStatus(
        'cost',
        { value: 15484, numerator: 1548400, denominator: 100, status: 'ok' },
        baseCost
      ).tone
    ).toBe('neutral');
  });

  it('Section 11.2 & Seeded Spot Checks: MH 5 red, MP 1 red, TN 1 amber; Thane 77.2% red, 82.1% red, 43.2% amber, 4 red flags; single-child unwrapping', () => {
    const allFlags = getFlags(WOMEN, CENTRES, GRANTS, PARTNER_ISSUES, TRANCHES, {}, AS_OF);

    const mhRollup = rollupFlagsForScope(allFlags, { stateId: 'mh' });
    const mpRollup = rollupFlagsForScope(allFlags, { stateId: 'mp' });
    const tnRollup = rollupFlagsForScope(allFlags, { stateId: 'tn' });
    const thaneRollup = rollupFlagsForScope(allFlags, { districtId: 'mh/thane' });
    const nashikRollup = rollupFlagsForScope(allFlags, { districtId: 'mh/nashik' });
    const igatpuriRollup = rollupFlagsForScope(allFlags, { blockId: 'mh/nashik/igatpuri' });

    expect(mhRollup).toMatchObject({ count: 5, status: 'red', symbol: '▲', label: '▲ 5 inside' });
    expect(mpRollup).toMatchObject({ count: 1, status: 'red', symbol: '▲', label: '▲ 1 inside' });
    expect(tnRollup).toMatchObject({ count: 1, status: 'amber', symbol: '●', label: '● 1 inside' });
    expect(thaneRollup).toMatchObject({ count: 4, status: 'red', symbol: '▲', label: '▲ 4 inside' });
    expect(nashikRollup).toMatchObject({ count: 1, status: 'amber', symbol: '●', label: '● 1 inside' });
    expect(igatpuriRollup).toMatchObject({ count: 0, status: 'none', symbol: '✓', label: '✓ None' });

    // Thane single-child unwrap keeps selectedPlace at district mh/thane (district money retained) while children list Kalwa & Mumbra
    const thaneWomen = filterWomen(WOMEN, { district: 'mh/thane' });
    const thaneModel = buildAreaModel(WOMEN, thaneWomen, resolvePlace('mh/thane'), { district: 'mh/thane' }, false);
    expect(thaneModel.selectedPlace.raw).toBe('mh/thane');
    expect(thaneModel.isSingleChildUnwrapped).toBe(true);
    expect(thaneModel.children.map((c) => c.id)).toEqual([
      'cnt-magicbus-kalwa',
      'cnt-magicbus-mumbra',
    ]);
    expect(thaneModel.parentRow.coverage.value!).toBeCloseTo(0.7721, 3);
    expect(thaneModel.parentRow.coverageStatus.tone).toBe('red');
    expect(thaneModel.parentRow.completion.value!).toBeCloseTo(0.8207, 3);
    expect(thaneModel.parentRow.completionStatus.tone).toBe('red');
    expect(thaneModel.parentRow.successMs.value!).toBeCloseTo(0.4321, 3);
    expect(thaneModel.parentRow.successMsStatus.tone).toBe('amber');
    expect(thaneModel.parentRow.costMs.status).toBe('ok');
    expect(thaneModel.parentRow.flagsRollup.count).toBe(4);

    // Check 18: No non-leaf area list has 1 row that itself has children
    for (const pid of [null, 'mh', 'mp', 'tn', 'mh/pune', 'mh/thane', 'mh/nashik', 'mh/pune/khed']) {
      const rp = resolvePlace(pid);
      const sw = filterWomen(WOMEN, rp.raw ? { state: rp.stateId, district: rp.districtId, block: rp.blockId, centreId: rp.centreId } : {});
      const m = buildAreaModel(WOMEN, sw, rp, rp.raw ? { state: rp.stateId, district: rp.districtId, block: rp.blockId, centreId: rp.centreId } : {}, false);
      if (m.displayChildrenKind === 'areas' && m.children.length === 1) {
        expect(m.children[0].hasExpandableChildren).toBe(false);
      }
    }
  });
});
