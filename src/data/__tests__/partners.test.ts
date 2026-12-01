import { describe, expect, it } from 'vitest';
import { SEED } from '../config';
import { generateWomen, type Woman } from '../generate';
import {
  filterWomen,
  getBatchCompletionBands,
  getCompletion,
  getCostPerSuccessfulWoman,
  getFollowUpCoverage,
  getPartnerGrantGroups,
  getPartnerSummary,
  getStagesOfDue,
  getSuccessMicroSkilling,
} from '../metrics';
import { gain, getComparison, netLift } from '../ngoComparisonData';
import { GRANTS, TRANCHES } from '../reference';
import { buildAreaModel } from '../../pages/pulse/pulseAreas';
import { parseUrlState, resolvePlace, serializeUrlState } from '../../state/filters';

const WOMEN: Woman[] = generateWomen(SEED);

describe('NGO Partners', () => {
  it('gives the same figures as Pulse with that partner filtered', () => {
    for (const partnerId of ['pratham', 'smile', 'magic-bus', 'goonj'] as const) {
      const filters = { programme: 'micro-skilling' as const, partnerIds: [partnerId] };
      const rows = filterWomen(WOMEN, filters);
      const summary = getPartnerSummary(WOMEN, GRANTS, {}, partnerId, 'micro-skilling');
      expect(summary.women.value).toBe(rows.length);
      expect(summary.completion).toEqual(getCompletion(rows));
      expect(summary.coverage).toEqual(getFollowUpCoverage(rows));
      expect(summary.success).toEqual(getSuccessMicroSkilling(rows));
      expect(summary.cost).toEqual(
        getCostPerSuccessfulWoman(WOMEN, GRANTS, filters, 'micro-skilling')
      );
    }
  });

  it('does not track money under a trade filter, while other figures change', () => {
    const all = getPartnerSummary(WOMEN, GRANTS, {}, 'pratham', 'micro-skilling');
    const trade = getPartnerSummary(WOMEN, GRANTS, { trade: 'Tailoring' }, 'pratham', 'micro-skilling');
    expect(trade.cost.status).toBe('not_tracked');
    expect(trade.released.status).toBe('not_tracked');
    expect(trade.women.value!).toBeLessThan(all.women.value!);
  });

  it('ends the stages at the same success rate and counts every batch once', () => {
    const rows = filterWomen(WOMEN, { partnerIds: ['magic-bus'] });
    const stages = getStagesOfDue(rows, 'micro-skilling');
    expect(stages[3].result).toEqual(getSuccessMicroSkilling(rows));
    const bands = getBatchCompletionBands(rows);
    expect(Object.values(bands.counts).reduce((a, b) => a + b, 0)).toBe(bands.batches);
  });

  it('adds district grants up to the NGO, and price divided by success gives cost', () => {
    const groups = getPartnerGrantGroups(WOMEN, GRANTS, {}, 'micro-skilling');
    expect(groups.map((g) => g.districts.length)).toEqual([1, 2, 2, 1]);
    for (const { total, districts } of groups) {
      expect(districts.reduce((n, d) => n + d.figures.women.value!, 0)).toBe(total.women.value);
      expect(districts.reduce((n, d) => n + d.figures.committed.value!, 0)).toBe(total.committed.value);
      for (const f of [total, ...districts.map((d) => d.figures)]) {
        const implied = f.pricePerWoman.value! / f.success.value!;
        expect(Math.abs(implied / f.cost.value! - 1)).toBeLessThan(0.01);
      }
    }
  });
});

describe('Warnings compare against all partners', () => {
  it('keeps amber on success and cost when only that partner is filtered', () => {
    const filters = { partnerIds: ['magic-bus' as const] };
    const filtered = buildAreaModel(
      WOMEN,
      filterWomen(WOMEN, filters),
      resolvePlace(null),
      filters,
      true
    );
    const all = buildAreaModel(WOMEN, WOMEN, resolvePlace(null), {}, false);
    expect(filtered.baselines.successMs).toEqual(all.baselines.successMs);
    expect(filtered.baselines.costMs).toEqual(all.baselines.costMs);
    expect(filtered.parentRow.successMsStatus.tone).toBe('amber');
    expect(filtered.parentRow.costMsStatus.tone).toBe('amber');
    // flags still follow the partner filter
    expect(filtered.baselines.flags.every((f) => f.partnerId === 'magic-bus')).toBe(true);
  });
});

describe('Comparison in the address', () => {
  it('keeps the chosen NGOs and districts', () => {
    const state = parseUrlState('?screen=ngo&cmp=pratham,magic-bus+mh%2Fthane');
    expect(state.compare).toEqual(['pratham', 'magic-bus mh/thane']);
    expect(parseUrlState(serializeUrlState(state))).toEqual(state);
  });
});

describe('NGO Partners page data', () => {
  it('gives the same figures as the metrics Pulse uses', () => {
    const page = getComparison({ women: WOMEN, grants: GRANTS, tranches: TRANCHES, issues: [] }, 'micro-skilling');
    const magicBus = page.orgs.find((u) => u.ngoId === 'magic-bus')!;
    const filters = { programme: 'micro-skilling' as const, partnerIds: ['magic-bus' as const] };
    const rows = filterWomen(WOMEN, filters);
    expect(magicBus.name).toBe('Magic Bus');
    expect(magicBus.women).toBe(rows.length);
    expect(magicBus.followUp!).toBeCloseTo(getFollowUpCoverage(rows).value! * 100, 1);
    expect(magicBus.costPerSuccess).toBe(getCostPerSuccessfulWoman(WOMEN, GRANTS, filters, 'micro-skilling').value);
    expect(page.totals.women).toBe(28400);
  });

  it('has a comparison group that rises, so net of it is below the gross gain', () => {
    const source = { women: WOMEN, grants: GRANTS, tranches: TRANCHES, issues: [] };
    for (const programme of ['micro-skilling', 'literacy'] as const) {
      const { orgs, branches } = getComparison(source, programme);
      for (const unit of [...orgs, ...branches]) {
        unit.series.forEach((series, i) => {
          expect(netLift(series, unit.control[i])!, `${unit.name} ${i}`).toBeLessThan(gain(series)!);
        });
      }
    }
  });
});
