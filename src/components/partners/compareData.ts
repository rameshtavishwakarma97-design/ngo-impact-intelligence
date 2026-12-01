// Every comparison measure for every NGO and district grant, from the same metric
// functions as the tables, so a chart and a table can never disagree.

import type { ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  type IndicatorKey,
  type MetricResult,
  getBusinessSurvival,
  getCompletion,
  getFollowUpCoverage,
  getFollowedUp,
  getIncomeBeforeAfter,
  getIndicatorBeforeAfter,
  getMeanAttendance,
  getShareAtThreeMonths,
} from '../../data/metrics';
import { STATE_LABELS, formatInrExact, formatMetricResult, formatPct } from '../../pages/pulse/format';
import { type Row, womenOf } from './rows';

export type Format = 'pct' | 'inr' | 'count';

export interface CompareMeasure {
  id: string;
  label: string;
  group: 'Money' | 'Result' | 'Intake to 6 months' | 'Delivery';
  /** 'change' runs intake to 6 months, 'cohort' runs cohort 1 to cohort 2. */
  kind: 'one' | 'change' | 'cohort';
  format: Format;
  hint?: string;
}

export interface Value {
  from?: MetricResult;
  to: MetricResult;
}

export interface Entity {
  key: string;
  row: Row;
  ngo: string;
  label: string;
  /** One district grant: a point on the price chart. */
  grant: boolean;
  values: Record<string, Value>;
}

const CHANGE: Record<ProgrammeId, [IndicatorKey | 'income', string][]> = {
  'micro-skilling': [
    ['income', 'Median monthly income'],
    ['businessActive', 'Business active'],
    ['usesUpi', 'Uses UPI'],
    ['hasBankAccount', 'Bank account'],
    ['hasFormalCredit', 'Formal credit'],
  ],
  literacy: [
    ['passesReadingNumbers', 'Reading and numbers'],
    ['upiUnaided', 'UPI payment unaided'],
    ['readsPassbookUnaided', 'Reads passbook unaided'],
    ['managesHouseholdMoney', 'Manages household money'],
    ['hasBankAccount', 'Bank account'],
  ],
};

const AT_THREE: Record<ProgrammeId, [IndicatorKey, string][]> = {
  'micro-skilling': [
    ['businessActive', 'Business active at 3 months'],
    ['usesUpi', 'Uses UPI at 3 months'],
  ],
  literacy: [
    ['passesReadingNumbers', 'Reading at 3 months'],
    ['upiUnaided', 'UPI unaided at 3 months'],
  ],
};

export function compareMeasures(programme: ProgrammeId): CompareMeasure[] {
  const m = (
    id: string,
    label: string,
    group: CompareMeasure['group'],
    kind: CompareMeasure['kind'] = 'one',
    format: Format = 'pct',
    hint?: string
  ): CompareMeasure => ({ id, label, group, kind, format, hint });
  return [
    m('success', 'Success, of all women due', 'Result'),
    m('surveyed', 'Success, of women surveyed', 'Result'),
    ...(programme === 'micro-skilling' ? [m('survival', 'Business survival, 3 to 6 months', 'Result')] : []),
    m('price', 'Price per woman', 'Money', 'one', 'inr', 'lower is cheaper'),
    m('utilised', 'Money utilised', 'Money'),
    m('cost', 'Cost per successful woman', 'Money', 'one', 'inr', 'lower is cheaper'),
    ...CHANGE[programme].map(([id, label]) =>
      m(id, label, 'Intake to 6 months', 'change', id === 'income' ? 'inr' : 'pct')
    ),
    m('completion', 'Completion', 'Delivery', 'cohort'),
    m('attendance', 'Attendance', 'Delivery', 'cohort'),
    m('followUp', 'Follow-up, cohort 1', 'Delivery'),
    ...AT_THREE[programme].map(([key, label]) => m(`m3_${key}`, label, 'Delivery', 'cohort')),
    m('flags', 'Open flags', 'Delivery', 'one', 'count', 'fewer is better'),
  ].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
}

const GROUPS: CompareMeasure['group'][] = ['Money', 'Result', 'Intake to 6 months', 'Delivery'];

export function compareValues(women: Woman[], row: Row, programme: ProgrammeId): Record<string, Value> {
  const own = womenOf(women, row);
  const followed = getFollowedUp(own);
  // Before and after only looks at followed-up women. With none, keep all, so the reason shows.
  const same = followed.length ? followed : own;
  const one = own.filter((w) => w.cohort === 1);
  const two = own.filter((w) => w.cohort === 2);
  const cohorts = (of: (rows: Woman[]) => MetricResult): Value => ({ from: of(one), to: of(two) });
  const f = row.figures;
  const flags = row.flags.length;

  const values: Record<string, Value> = {
    price: { to: f.pricePerWoman },
    utilised: { to: f.utilisedShare },
    cost: { to: f.cost },
    success: { to: f.success },
    surveyed: { to: f.successSurveyed },
    completion: cohorts((rows) => getCompletion(rows)),
    attendance: cohorts(getMeanAttendance),
    followUp: { to: getFollowUpCoverage(own) },
    flags: { to: { value: flags, numerator: flags, denominator: null, status: 'ok' } },
  };
  if (programme === 'micro-skilling') values.survival = { to: getBusinessSurvival(same) };
  for (const [key] of CHANGE[programme]) {
    const b = key === 'income' ? getIncomeBeforeAfter(same) : getIndicatorBeforeAfter(same, key);
    values[key] = { from: b.m0, to: b.m6 };
  }
  for (const [key] of AT_THREE[programme]) values[`m3_${key}`] = cohorts((rows) => getShareAtThreeMonths(rows, key));
  return values;
}

export function formatNumber(value: number, format: Format): string {
  return format === 'inr' ? formatInrExact(value) : format === 'pct' ? formatPct(value) : String(value);
}

/** The figure, or the reason there is none. */
export function formatResult(result: MetricResult, format: Format): string {
  return formatMetricResult(result, (v) => formatNumber(v, format), STATE_LABELS.noWomenMatch);
}

export const numberOf = (result?: MetricResult): number | null =>
  result && result.status === 'ok' ? result.value : null;

/** The whole of one scale: percentages run 0 to 100, other figures from zero to the largest. */
export function scaleMax(measure: CompareMeasure, entities: readonly Entity[]): number {
  if (measure.format === 'pct') return 1;
  const all = entities.flatMap((e) => [numberOf(e.values[measure.id].from), numberOf(e.values[measure.id].to)]);
  return Math.max(1, ...all.map((v) => v ?? 0)) * 1.06;
}

export function comparisonCsv(programme: ProgrammeId, columns: readonly Entity[]): string {
  const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const line = (cells: string[]) => cells.map(cell).join(',');
  const rows = compareMeasures(programme).flatMap((m) => {
    const part = (suffix: string, side: 'from' | 'to') =>
      line([`${m.label}${suffix}`, ...columns.map((e) => formatResult(e.values[m.id][side]!, m.format))]);
    if (m.kind === 'change') return [part(' (intake)', 'from'), part(' (6 months)', 'to')];
    if (m.kind === 'cohort') return [part(' (cohort 1)', 'from'), part(' (cohort 2)', 'to')];
    return [part('', 'to')];
  });
  return [line([`Simulated data · ${programme}`]), line(['Measure', ...columns.map((e) => e.label)]), ...rows].join(
    '\r\n'
  );
}
