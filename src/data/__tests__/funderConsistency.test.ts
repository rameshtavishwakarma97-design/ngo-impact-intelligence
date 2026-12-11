import { describe, expect, it } from 'vitest';
import { generateWomen } from '../generate';
import { SEED } from '../config';
import { GRANTS, TRANCHES, CENTRES } from '../reference';
import { filterWomen, getCostPerSuccessfulWoman, getFollowUpCoverage } from '../metrics';
import { comparisonCsv, centresFor, getComparison, NO_FILTERS, reviewUnit } from '../ngoComparisonData';
import { combinePlaceAndFilters, DEFAULT_FILTER_STATE, parseUrlState, serializeUrlState } from '../../state/filters';
import { figuresFor } from '../verticals';

const women = generateWomen(SEED);
const source = { women, grants: GRANTS, tranches: TRANCHES, issues: [] };

describe('Funder comparison scope', () => {
  it('uses the same Thane population for the strip, row, cost and coverage', () => {
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, area: 'district:Thane' });
    const where = { programme: 'micro-skilling' as const, district: 'Thane', partnerIds: ['magic-bus' as const] };
    expect(data.orgs).toHaveLength(1);
    expect(data.totals.women).toBe(3800);
    expect(data.totals.costPerSuccess).toBe(getCostPerSuccessfulWoman(women, GRANTS, where, 'micro-skilling').value);
    expect(data.totals.costPerSuccess).toBe(data.orgs[0].costPerSuccess);
    expect(data.totals.followUp).toBe(data.orgs[0].followUp);
    expect(data.totals.followUp).toBeCloseTo(getFollowUpCoverage(filterWomen(women, where)).value! * 100, 1);
  });

  it('aggregates eligible money and successes for partial NGOs rather than averaging ratios', () => {
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, area: 'district:Pune', ngos: ['smile', 'magic-bus'] });
    const where = { programme: 'micro-skilling' as const, district: 'Pune', partnerIds: ['smile', 'magic-bus'] as ('smile' | 'magic-bus')[] };
    expect(data.totals.women).toBe(3900);
    expect(data.totals.costPerSuccess).toBe(getCostPerSuccessfulWoman(women, GRANTS, where, 'micro-skilling').value);
    expect(data.totals.followUp).toBeCloseTo(getFollowUpCoverage(filterWomen(women, where)).value! * 100, 1);
  });

  it('preserves centre, cohort and demographic slices in rows and centre evidence', () => {
    const centre = CENTRES.find((c) => c.partnerId === 'magic-bus')!;
    const scope = { programme: 'micro-skilling' as const, centreId: centre.id, cohorts: [1 as const], ageBand: '26-35' as const, hasSmartphone: true };
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, scope });
    const rows = filterWomen(women, scope);
    expect(data.totals.women).toBe(rows.length);
    expect(data.orgs.map((u) => u.ngoId)).toEqual(['magic-bus']);
    expect(data.totals.costPerSuccess).toBeNull(); // Money is not recorded at this level.
    const evidence = centresFor(source, 'micro-skilling', data.orgs[0]);
    expect(evidence.reduce((sum, c) => sum + c.womenCount, 0)).toBe(rows.length);
    expect(evidence.filter((c) => c.womenCount > 0).map((c) => c.id)).toEqual([centre.id]);
  });

  it('does not manufacture M6 outcomes or cost for a cohort only at M3', () => {
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, wave: 'c2' });
    expect(data.totals.costPerSuccess).toBeNull();
    expect(data.totals.followUp).toBeNull();
    expect(data.orgs.every((u) => u.series.every((s) => s.m6 === null))).toBe(true);
  });

  it('keeps the all-NGO benchmark fixed when only the reviewed partner changes', () => {
    const all = getComparison(source, 'micro-skilling');
    const selected = getComparison(source, 'micro-skilling', { ...NO_FILTERS, ngos: ['magic-bus'] });
    expect(selected.portfolio).toEqual(all.portfolio);
    expect(selected.portfolioSubs).toEqual(all.portfolioSubs);
  });

  it('exports exactly the reviewed branch and its reference, including denominators', () => {
    const data = getComparison(source, 'micro-skilling');
    const thane = data.branches.find((u) => u.ngoId === 'magic-bus' && u.place === 'Thane')!;
    expect(reviewUnit(data, thane.id)).toBe(thane);
    const csv = comparisonCsv('micro-skilling', data, [thane], { mode: 'self', reference: 'control', scope: 'Thane' });
    expect(csv).toContain('Magic Bus · Thane');
    expect(csv).not.toContain('Pratham Foundation');
    expect(csv).toContain('Women compared at M6');
    expect(csv).toContain('Followed up');
    expect(csv).toContain(String(thane.control[0].m6));
    expect(csv).toContain(String(Math.round(thane.costPerSuccess!)));
  });

  it('round-trips Literacy/Jabalpur and the exact review through the URL', () => {
    const state = parseUrlState('?screen=ngo&programme=literacy&place=mp/jabalpur&partner=educate-girls&cohort=1&ngoMode=self&ngoUnit=educate-girls&ngoLens=net&ngoRef=portfolio&ngoTime=checkpoints');
    expect(parseUrlState(serializeUrlState(state))).toEqual(state);
    const scope = combinePlaceAndFilters(state.place, state.filters);
    const data = getComparison(source, 'literacy', { ...NO_FILTERS, scope, ngos: state.filters.partnerIds });
    expect(data.orgs.map((u) => u.ngoId)).toEqual(['educate-girls']);
    expect(data.totals.women).toBe(filterWomen(women, scope).length);
    expect(state.ngoState?.mode).toBe('self');
  });

  it('does not count cleared NGO selection as every partner', () => {
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, ngos: [] });
    expect(data.totals.women).toBe(0);
    expect(data.totals.costPerSuccess).toBeNull();
  });

  it('uses the identical active-UPI metric and denominator as partner comparison', () => {
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, ngos: ['pratham'] });
    const t = figuresFor(filterWomen(women, { partnerIds: ['pratham'] }), 'micro-skilling').paths.upiActive;
    expect(data.orgs[0].series[2].m6).toBeCloseTo(t.m6.value! * 100, 1);
    expect(data.orgs[0].sampleSizes[2]).toBe(t.m6.denominator);
  });

  it('preserves all shared cohort selections rather than reducing them to one wave', () => {
    const scope = combinePlaceAndFilters(null, { ...DEFAULT_FILTER_STATE, cohorts: [1, 3] });
    const data = getComparison(source, 'micro-skilling', { ...NO_FILTERS, wave: 'custom', scope });
    expect(data.totals.women).toBe(filterWomen(women, { ...scope, programme: 'micro-skilling' }).length);
  });
});
