import { describe, expect, it } from 'vitest';
import { SEED } from '../config';
import { generateWomen, type Woman } from '../generate';
import {
  filterWomen,
  getBatchCompletionBands,
  getCompletion,
  getCostPerSuccessfulWoman,
  getFollowUpCoverage,
  getPartnerSummary,
  getProjectedSuccesses,
  getStagesOfDue,
  getSuccessMicroSkilling,
} from '../metrics';
import { GRANTS } from '../reference';
import { buildAreaModel } from '../../pages/pulse/pulseAreas';
import { resolvePlace } from '../../state/filters';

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

  it('projects nothing when cost is unavailable', () => {
    expect(getProjectedSuccesses(1e7, { value: null, numerator: 0, denominator: 0, status: 'not_tracked' })).toBeNull();
    expect(getProjectedSuccesses(1e7, { value: 10000, numerator: 1, denominator: 1, status: 'ok' })).toBe(1000);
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
