import { describe, expect, it } from 'vitest';
import { SEED } from '../config';
import { generateWomen, type Woman } from '../generate';
import {
  filterWomen,
  getFlags,
  getHeldTranches,
  getRulesIncludingWoman,
  getWomanFollowUpState,
} from '../metrics';
import { BATCHES, BLOCKS, CENTRES, DISTRICTS, GRANTS, PARTNER_ISSUES, STATES, TRANCHES } from '../reference';
import { buildAreaModel, buildBatchRowsModel, extractMapValueFromRow } from '../../pages/pulse/pulseAreas';
import { buildAreaCsv, buildBatchCsv } from '../../pages/pulse/pulseCsv';
import { buildWomenTableModel, buildWomenTotals } from '../../pages/pulse/womenRows';
import {
  DEFAULT_FILTER_STATE,
  type FilterState,
  combinePlaceAndFilters,
  resolvePlace,
} from '../../state/filters';

const WOMEN: Woman[] = generateWomen(SEED);
const FLAGS = getFlags(WOMEN, CENTRES, GRANTS, PARTNER_ISSUES, TRANCHES, {});

function modelFor(place: string | null, filters: FilterState = DEFAULT_FILTER_STATE) {
  const pulseFilters = combinePlaceAndFilters(place, filters);
  const active = filters !== DEFAULT_FILTER_STATE;
  return buildAreaModel(WOMEN, filterWomen(WOMEN, pulseFilters), resolvePlace(place), pulseFilters, active);
}

describe('Phase 3B — every attention rule fires, and where', () => {
  it('raises exactly these seven flags on the seeded data', () => {
    const fired = FLAGS.map((f) => `${f.rule} @ ${f.where} = ${f.valueLabel}`).sort();
    expect(fired).toEqual(
      [
        'Issue waiting @ Nashik · Room to Read = 9 days',
        'Low completion @ Kalwa Tailoring Hub · Cohort 1 = 78.3%',
        'Low completion @ Kalwa Tailoring Hub · Cohort 2 = 77.4%',
        'Low follow-up @ Kalwa Tailoring Hub · Thane = 74.9%',
        'No recent data @ Pollachi Agro-Enterprise Centre · Coimbatore = 16 days',
        'Spend behind @ Jabalpur · Educate Girls = 65% utilised',
        'Survey location cluster @ Kalwa Tailoring Hub · Prashant T. = 142 surveys',
      ].sort()
    );
    expect(new Set(FLAGS.map((f) => f.rule)).size).toBe(6);
    expect(FLAGS.length).toBeLessThanOrEqual(25);
  });

  it('takes held money from tranche records, not from the flag rows', () => {
    expect(getHeldTranches(TRANCHES).value).toBe(3_500_000);
    // The same tranche repeats across rows, so summing the column would be four times too big
    expect(FLAGS.reduce((s, f) => s + f.heldInr, 0)).toBe(14_000_000);
    expect(modelFor(null).held.value).toBe(3_500_000);
    expect(modelFor('mh/thane').held.value).toBe(3_500_000);
  });
});

describe('Spend behind — days open', () => {
  const spend = (asOf?: string) =>
    getFlags(WOMEN, CENTRES, GRANTS, PARTNER_ISSUES, TRANCHES, {}, asOf).find(
      (f) => f.rule === 'Spend behind' && f.districtId === 'mp/jabalpur'
    );

  it('counts from the day the limit passed the utilised share, not from the grant start', () => {
    expect(spend()).toMatchObject({ daysOpen: 30, daysOpenIsMinimum: true });
    // 31 Oct 2026 is day 456 of the grant: the first day the rule fires at 65% utilised
    expect(spend('2026-10-31')?.daysOpen).toBe(0);
    expect(spend('2026-10-30')).toBeUndefined();
  });
});

describe('Check 16 — map, card, table and attention view agree', () => {
  const places: (string | null)[] = [
    null,
    ...STATES.map((s) => s.id),
    ...DISTRICTS.map((d) => d.id),
    ...BLOCKS.filter((b) => !b.isUnreached).map((b) => b.id),
    ...CENTRES.map((c) => c.id),
  ];
  const filterSets: [string, FilterState][] = [
    ['no filters', DEFAULT_FILTER_STATE],
    ['micro-skilling', { ...DEFAULT_FILTER_STATE, programme: 'micro-skilling' }],
    ['cohort 2', { ...DEFAULT_FILTER_STATE, cohorts: [2] }],
    ['Magic Bus', { ...DEFAULT_FILTER_STATE, partnerIds: ['magic-bus'] }],
  ];

  it.each(filterSets)('agrees on flag count and status at every place (%s)', (_name, filters) => {
    for (const place of places) {
      const model = modelFor(place, filters);
      for (const row of model.children) {
        if (row.isUnreached) continue;
        const mapValue = extractMapValueFromRow(row, 'flags', 'micro-skilling', false, false);
        const opened = modelFor(row.drillPlace, filters).parentRow.flagsRollup;
        const context = `${place ?? 'india'} → ${row.id}`;
        expect(mapValue.flagCount, context).toBe(row.flagsRollup.count);
        expect(opened.count, context).toBe(row.flagsRollup.count);
        expect(opened.flags.length, context).toBe(row.flagsRollup.count);
        expect(opened.status, context).toBe(row.flagsRollup.status);
      }
    }
  });
});

describe('Phase 3B — women table and panel', () => {
  const batch = BATCHES.find((b) => b.centreId === 'cnt-magicbus-kalwa' && b.cohort === 1)!;
  const batchWomen = filterWomen(WOMEN, { batchId: batch.id });

  it('counts women without consent but never lists them', () => {
    const anyHidden = BATCHES.find((b) =>
      filterWomen(WOMEN, { batchId: b.id }).some((w) => !w.consentFunderView)
    )!;
    const all = filterWomen(WOMEN, { batchId: anyHidden.id });
    const model = buildWomenTableModel(all);
    expect(model.notListedCount).toBeGreaterThan(0);
    expect(model.listed.every((w) => w.consentFunderView)).toBe(true);
    expect(model.listed.length + model.notListedCount).toBe(all.length);
    expect(buildWomenTotals(all).count).toBe(all.length);
  });

  it('holds no name, phone, address or location field on a woman record', () => {
    const keys = Object.keys(WOMEN[0]).concat(Object.keys(WOMEN[0].m0));
    const personal = keys.filter(
      (k) => k !== 'hasSmartphone' && /name|phone|mobile|address|lat|lng|coord|home/i.test(k)
    );
    expect(personal).toEqual([]);
  });

  it('shows the follow-up state of one woman', () => {
    const done = batchWomen.find((w) => w.m6)!;
    const overdue = batchWomen.find((w) => !w.m6)!;
    const notDue = WOMEN.find((w) => w.cohort === 2)!;
    expect(getWomanFollowUpState(done)).toBe('done');
    expect(getWomanFollowUpState(overdue)).toBe('overdue');
    expect(getWomanFollowUpState(notDue)).toBe('not_due');
  });

  it('lists only the rules computed from her own rows', () => {
    const clustered = batchWomen.find((w) => w.m6?.clusterId)!;
    const rules = getRulesIncludingWoman(clustered, FLAGS);
    expect(rules.map((r) => r.flag.rule).sort()).toEqual(
      ['Low completion', 'Low follow-up', 'Survey location cluster'].sort()
    );
    expect(rules.find((r) => r.flag.rule === 'Survey location cluster')!.rounds).toEqual(['m6']);

    // Grant and sync rules are not about a woman
    const jabalpur = WOMEN.find((w) => w.district === 'Jabalpur')!;
    const pollachi = WOMEN.find((w) => w.centreId === 'cnt-smile-pollachi')!;
    expect(getRulesIncludingWoman(jabalpur, FLAGS)).toEqual([]);
    expect(getRulesIncludingWoman(pollachi, FLAGS)).toEqual([]);

    // Follow-up cannot include a woman who is not due
    const cohort2 = WOMEN.find((w) => w.centreId === 'cnt-magicbus-kalwa' && w.cohort === 2)!;
    expect(getRulesIncludingWoman(cohort2, FLAGS).map((r) => r.flag.rule)).toEqual(['Low completion']);
  });
});

describe('Phase 3B — CSV of aggregate tables', () => {
  const meta = { placePath: 'India', filters: DEFAULT_FILTER_STATE };

  it('carries the Simulated data label, numerators and denominators', () => {
    const model = modelFor(null);
    const csv = buildAreaCsv({
      meta,
      parentRow: model.parentRow,
      rows: model.children.map((row) => ({ row, inside: '' })),
      programme: 'micro-skilling',
      showCost: true,
      moneyUntracked: false,
    });
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('Simulated data');
    expect(lines).toContain('Filters,None');
    expect(csv).toContain('Completed,Completion base');
    expect(csv).toContain('Followed up,Follow-up due');
    const thane = modelFor('mh/thane').parentRow;
    const maharashtra = lines.find((l) => l.startsWith('Maharashtra,'))!;
    expect(maharashtra.split(',')[2]).toBe('5');
    expect(thane.coverage.denominator).toBeGreaterThan(0);
    // header block (4) + blank + columns + total + three states
    expect(lines.length).toBe(4 + 1 + 1 + 1 + 3);
  });

  it('exports batches without any woman ID', () => {
    const model = modelFor('cnt-magicbus-kalwa');
    const rows = buildBatchRowsModel(
      filterWomen(WOMEN, combinePlaceAndFilters('cnt-magicbus-kalwa', DEFAULT_FILTER_STATE)),
      model.selectedPlace,
      model.effectiveCentreId,
      [],
      false
    );
    const csv = buildBatchCsv({ meta, parentRow: rows.parentRow, rows: rows.children });
    expect(csv.startsWith('Simulated data')).toBe(true);
    expect(csv).toContain('Surveys done,Surveys due');
    expect(csv).not.toMatch(/MH-[A-Z]{3}-\d{6}/);
  });
});
