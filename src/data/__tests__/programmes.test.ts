import { describe, expect, it } from 'vitest';
import { SEED, TRADES } from '../config';
import { generateWomen, type Woman } from '../generate';
import {
  filterWomen,
  getBusinessSurvival,
  getBusinessTransitions,
  getCountsByDistrict,
  getFollowedUp,
  getFollowUpCoverage,
  getIncomeBand,
  getIncomeBeforeAfter,
  getIncomeChangeBands,
  getIndicatorBeforeAfter,
  getLiteracyOutcomes,
  getSuccessLiteracy,
  getTradeBreakdown,
  isBusinessClosed,
} from '../metrics';

const WOMEN: Woman[] = generateWomen(SEED);
const micro = filterWomen(WOMEN, { programme: 'micro-skilling' });
const literacy = filterWomen(WOMEN, { programme: 'literacy' });

describe('Programmes — same women before and after', () => {
  it('uses only women surveyed at 6 months for every round', () => {
    const matched = getFollowedUp(micro);
    const income = getIncomeBeforeAfter(micro);
    expect(matched.length).toBe(getFollowUpCoverage(micro).numerator);
    expect(income.m0.denominator).toBe(matched.length);
    expect(income.m6.denominator).toBe(matched.length);
    expect(income.m0.value).toBe(4600);
    expect(income.m6.value).toBe(6150);
    expect(income.change).toBe(1550);
    const bank = getIndicatorBeforeAfter(micro, 'hasBankAccount');
    expect(bank.m0.denominator).toBe(matched.length);
  });

  it('says follow-up not due for cohorts without a 6-month survey', () => {
    const cohort2 = filterWomen(WOMEN, { programme: 'micro-skilling', cohorts: [2] });
    expect(getIncomeBeforeAfter(cohort2).m6.status).toBe('not_due');
    expect(getBusinessSurvival(cohort2).status).toBe('not_due');
  });

  it('changes with every filter', () => {
    const base = getIncomeBeforeAfter(micro).m6.denominator;
    for (const filters of [
      { trade: 'Tailoring' as const },
      { incomeBand: 'below_4000' as const },
      { ageBand: '18-25' as const },
      { hasSmartphone: false },
      { partnerIds: ['goonj' as const] },
      { state: 'tn' },
    ]) {
      const part = getIncomeBeforeAfter(filterWomen(micro, filters)).m6.denominator;
      expect(part, JSON.stringify(filters)).toBeLessThan(base!);
    }
  });

  it('puts every followed-up woman in exactly one income band', () => {
    const { bands, followedUp } = getIncomeChangeBands(micro);
    expect(bands.reduce((s, b) => s + b.count, 0)).toBe(followedUp);
    const sample = getFollowedUp(micro).find((w) => w.m0.monthlyIncome === 0)!;
    expect(getIncomeBand(sample)).toBe('no_intake_income');
  });

  it('breaks down by the five trades of spec section 4 and adds up', () => {
    const rows = getTradeBreakdown(micro);
    expect(rows.map((r) => r.trade)).toEqual([...TRADES]);
    expect(rows.reduce((s, r) => s + r.women, 0)).toBe(micro.length);
  });

  it('keeps business transitions consistent with the before and after shares', () => {
    const t = getBusinessTransitions(micro);
    const active = getIndicatorBeforeAfter(micro, 'businessActive');
    expect(t.kept + t.started + t.closed + t.never).toBe(t.followedUp);
    expect(t.kept + t.closed).toBe(active.m0.numerator);
    expect(t.kept + t.started).toBe(active.m6.numerator);
    expect(t.netNew).toBe(active.m6.numerator! - active.m0.numerator!);
    const closed = getCountsByDistrict(micro, isBusinessClosed);
    expect(closed.reduce((s, d) => s + d.count, 0)).toBe(t.closed);
    const survival = getBusinessSurvival(micro);
    expect(survival.denominator).toBeLessThanOrEqual(t.followedUp);
  });

  it('splits literacy women so that newly met matches the success rate', () => {
    const o = getLiteracyOutcomes(literacy);
    expect(o.metAtIntake + o.newlyMet + o.notMet + o.notSurveyed).toBe(o.due);
    const success = getSuccessLiteracy(literacy);
    expect(o.newlyMet).toBe(success.numerator);
    expect(o.due - o.metAtIntake).toBe(success.denominator);
  });
});
