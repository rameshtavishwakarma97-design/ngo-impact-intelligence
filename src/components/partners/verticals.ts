// The three verticals, per programme, and the figures for one set of women. The same
// function is used for an NGO, a district grant, all NGOs and the comparison group.

import type { ProgrammeId } from '../../data/config';
import { UPI_ACTIVE_MIN } from '../../data/comparison';
import { MIN_N } from '../../data/config';
import type { Round, Woman } from '../../data/generate';
import {
  type MetricResult,
  getBusinessSurvival,
  getFollowedUp,
  getIncomeBeforeAfter,
} from '../../data/metrics';
import { STATE_LABELS, formatInrExact, formatMetricResult, formatPct } from '../../pages/pulse/format';

export type Format = 'pct' | 'inr';
export type Stage = 'm0' | 'm3' | 'm6';
export const STAGES: { key: Stage; label: string }[] = [
  { key: 'm0', label: 'Intake' },
  { key: 'm3', label: '3 months' },
  { key: 'm6', label: '6 months' },
];

export type Trajectory = Record<Stage, MetricResult>;

export interface Measure {
  id: string;
  label: string;
  format: Format;
  info?: string;
  /** A path through the three rounds, or one figure. */
  kind: 'path' | 'single';
}

export interface Vertical {
  id: 'earnings' | 'enterprise' | 'financial';
  title: string;
  primary: Measure;
  others: Measure[];
}

const path = (id: string, label: string, info?: string, format: Format = 'pct'): Measure => ({
  id,
  label,
  format,
  info,
  kind: 'path',
});
const single = (id: string, label: string, info?: string, format: Format = 'pct'): Measure => ({
  id,
  label,
  format,
  info,
  kind: 'single',
});

const MICRO: Vertical[] = [
  {
    id: 'earnings',
    title: 'Earnings and income',
    primary: path('income', 'Median monthly income', undefined, 'inr'),
    others: [
      single('rose', 'Earning 10% or more above intake', 'Of followed-up women, before adjusting for price rises.'),
      single('fell', 'Earning less than at intake'),
      path('canCover3000', 'Can raise ₹3,000 in a week', 'Mock data: not collected yet.'),
    ],
  },
  {
    id: 'enterprise',
    title: 'Enterprise and survival',
    primary: path('businessActive', 'Running a business', 'Own business with sales in the last 30 days.'),
    others: [
      single('survival', 'Still open from 3 to 6 months'),
      single('completionGap', 'Finished training but no business at 6 months'),
      path('keepsRecords', 'Keeps sales and cost records', 'Mock data: not collected yet.'),
    ],
  },
  {
    id: 'financial',
    title: 'Financial and digital',
    primary: path(
      'upiActive',
      'Actively using UPI',
      `Mock data. ${UPI_ACTIVE_MIN} or more payments in 30 days, among women who agreed to share a count from their payment messages.`
    ),
    others: [
      path('hasBankAccount', 'Has own bank account'),
      path('hasFormalCredit', 'Has formal credit'),
      path('upiUnaided', 'Makes a UPI payment unaided'),
    ],
  },
];

const LITERACY: Vertical[] = [
  {
    id: 'earnings',
    title: 'Reading and numbers',
    primary: path('passesReadingNumbers', 'Passes the reading and numbers test'),
    others: [path('readsPassbookUnaided', 'Reads her passbook unaided')],
  },
  {
    id: 'enterprise',
    title: 'Household and money',
    primary: path('managesHouseholdMoney', 'Manages household money'),
    others: [path('canCover3000', 'Can raise ₹3,000 in a week', 'Mock data: not collected yet.')],
  },
  {
    id: 'financial',
    title: 'Financial and digital',
    primary: path('upiUnaided', 'Makes a UPI payment unaided'),
    others: [path('hasBankAccount', 'Has own bank account'), path('upiActive', 'Actively using UPI', 'Mock data.')],
  },
];

export const verticalsFor = (programme: ProgrammeId) => (programme === 'literacy' ? LITERACY : MICRO);

export interface Figures {
  compared: number;
  paths: Record<string, Trajectory>;
  singles: Record<string, MetricResult>;
}

const none = (status: MetricResult['status'], numerator = 0, denominator = 0): MetricResult => ({
  value: null,
  numerator,
  denominator,
  status,
});

const share = (yes: number, base: number, empty: MetricResult['status']): MetricResult => {
  if (base === 0) return none(empty);
  if (base < MIN_N) return none('too_few', yes, base);
  return { value: yes / base, numerator: yes, denominator: base, status: 'ok' };
};

/** Yes-share at each round among the same followed-up women; `undefined` means not answered. */
function trajectory(
  followed: Woman[],
  answer: (round: Round) => boolean | undefined,
  empty: MetricResult['status']
): Trajectory {
  const at = (stage: Stage) => {
    let yes = 0;
    let base = 0;
    for (const w of followed) {
      const round = w[stage];
      const value = round ? answer(round) : undefined;
      if (value === undefined) continue;
      base++;
      if (value) yes++;
    }
    return share(yes, base, empty);
  };
  return { m0: at('m0'), m3: at('m3'), m6: at('m6') };
}

export function figuresFor(women: readonly Woman[], programme: ProgrammeId): Figures {
  const followed = getFollowedUp(women);
  const empty: MetricResult['status'] =
    women.length > 0 && !women.some((w) => w.cohort === 1) ? 'not_due' : 'none';
  const paths: Figures['paths'] = {};
  const singles: Figures['singles'] = {};

  for (const vertical of verticalsFor(programme)) {
    for (const m of [vertical.primary, ...vertical.others]) {
      if (m.kind !== 'path') continue;
      if (m.id === 'income') {
        const income = getIncomeBeforeAfter(followed.length ? followed : women);
        paths.income = { m0: income.m0, m3: income.m3, m6: income.m6 };
      } else if (m.id === 'upiActive') {
        paths.upiActive = trajectory(
          followed,
          (r) => (r.upiTxns30d == null ? undefined : r.upiTxns30d >= UPI_ACTIVE_MIN),
          empty
        );
      } else {
        paths[m.id] = trajectory(followed, (r) => r[m.id as 'businessActive'], empty);
      }
    }
  }

  let rose = 0;
  let fell = 0;
  let completed = 0;
  let completedNoBusiness = 0;
  for (const w of followed) {
    const before = w.m0.monthlyIncome;
    const after = w.m6!.monthlyIncome;
    if (after > before && after >= before * 1.1) rose++;
    if (after < before) fell++;
    if (w.completed) {
      completed++;
      if (!w.m6!.businessActive) completedNoBusiness++;
    }
  }
  singles.rose = share(rose, followed.length, empty);
  singles.fell = share(fell, followed.length, empty);
  singles.completionGap = share(completedNoBusiness, completed, empty);
  singles.survival = getBusinessSurvival(followed.length ? followed : women);

  return { compared: followed.length, paths, singles };
}

export const numberOf = (result?: MetricResult): number | null =>
  result && result.status === 'ok' ? result.value : null;

export const formatNumber = (value: number, format: Format) =>
  format === 'inr' ? formatInrExact(value) : formatPct(value);

/** The figure, or the reason there is none. */
export const formatResult = (result: MetricResult, format: Format) =>
  formatMetricResult(result, (v) => formatNumber(v, format), STATE_LABELS.noWomenMatch);

/** Change from intake to 6 months. */
export function changeOf(t: Trajectory): number | null {
  const [before, after] = [numberOf(t.m0), numberOf(t.m6)];
  return before === null || after === null ? null : after - before;
}

/** How much further than the comparison group, over the same months. */
export function beyond(own: Trajectory, comparison: Trajectory): number | null {
  const [a, b] = [changeOf(own), changeOf(comparison)];
  return a === null || b === null ? null : a - b;
}

export function signed(change: number, format: Format): string {
  const rounded = format === 'pct' ? Math.round(change * 1000) : Math.round(change);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  const size = Math.abs(change);
  return format === 'pct' ? `${sign}${(size * 100).toFixed(1)} pts` : `${sign}${formatInrExact(size)}`;
}

export function verticalCsv(
  programme: ProgrammeId,
  columns: { label: string; figures: Figures }[]
): string {
  const cell = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const line = (cells: string[]) => cells.map(cell).join(',');
  const rows = verticalsFor(programme).flatMap((v) =>
    [v.primary, ...v.others].flatMap((m) =>
      m.kind === 'single'
        ? [line([v.title, m.label, ...columns.map((c) => formatResult(c.figures.singles[m.id], m.format))])]
        : STAGES.map((s) =>
            line([v.title, `${m.label} (${s.label})`, ...columns.map((c) => formatResult(c.figures.paths[m.id][s.key], m.format))])
          )
    )
  );
  return [
    line([`Simulated data · ${programme} · comparison group is mock data`]),
    line(['Vertical', 'Measure', ...columns.map((c) => c.label)]),
    ...rows,
  ].join('\r\n');
}
