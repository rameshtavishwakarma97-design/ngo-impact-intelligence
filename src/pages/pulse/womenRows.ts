// Section 9.3 / 9.5: pure model for the woman-level table (level 7).
// Women without funder-view consent count in totals and are never listed.

import { AS_OF } from '../../data/config';
import type { Round, Woman } from '../../data/generate';
import {
  type FollowUpState,
  type MetricResult,
  type RoundKey,
  getCompletion,
  getFollowUpCoverage,
  getMedianMonthlyIncome,
  getWomanFollowUpState,
} from '../../data/metrics';
import { MIN_N } from '../../data/config';

export const ROUND_KEYS: readonly RoundKey[] = ['m0', 'm3', 'm6'];
export const ROUND_LABELS: Record<RoundKey, string> = { m0: 'M0', m3: 'M3', m6: 'M6' };

export type IndicatorKey =
  | 'passesReadingNumbers'
  | 'upiUnaided'
  | 'readsPassbookUnaided'
  | 'managesHouseholdMoney';

export type WomenSortKey = 'id' | 'income' | 'attendance' | 'followup';

export interface WomenSortState {
  key: WomenSortKey;
  dir: 'asc' | 'desc';
}

export function latestRound(woman: Woman): { key: RoundKey; round: Round } {
  if (woman.m6) return { key: 'm6', round: woman.m6 };
  if (woman.m3) return { key: 'm3', round: woman.m3 };
  return { key: 'm0', round: woman.m0 };
}

export function moneyAccessList(round: Round): string[] {
  const held: string[] = [];
  if (round.usesUpi) held.push('UPI');
  if (round.hasBankAccount) held.push('Bank');
  if (round.hasFormalCredit) held.push('Credit');
  return held;
}

const FOLLOWUP_ORDER: Record<FollowUpState, number> = {
  overdue: 0,
  due: 1,
  not_due: 2,
  done: 3,
};

export interface WomenTableModel {
  listed: Woman[];
  notListedCount: number;
  totalCount: number;
}

export function buildWomenTableModel(
  women: readonly Woman[],
  sort: WomenSortState = { key: 'id', dir: 'asc' },
  asOf: string = AS_OF
): WomenTableModel {
  const consented = women.filter((w) => w.consentFunderView);
  const dir = sort.dir === 'asc' ? 1 : -1;
  const listed = [...consented].sort((a, b) => {
    let diff = 0;
    if (sort.key === 'income') {
      diff = latestRound(a).round.monthlyIncome - latestRound(b).round.monthlyIncome;
    } else if (sort.key === 'attendance') {
      diff = a.attendancePct - b.attendancePct;
    } else if (sort.key === 'followup') {
      diff =
        FOLLOWUP_ORDER[getWomanFollowUpState(a, asOf)] -
        FOLLOWUP_ORDER[getWomanFollowUpState(b, asOf)];
    }
    return diff !== 0 ? diff * dir : a.id.localeCompare(b.id) * (sort.key === 'id' ? dir : 1);
  });
  return {
    listed,
    notListedCount: women.length - consented.length,
    totalCount: women.length,
  };
}

// ─── TOTAL ROW (all women, listed or not) ────────────────────────────────────

function share(rounds: Round[], test: (r: Round) => boolean): MetricResult {
  const n = rounds.length;
  if (n === 0) return { value: null, numerator: 0, denominator: 0, status: 'none' };
  const yes = rounds.filter(test).length;
  if (n < MIN_N) return { value: null, numerator: yes, denominator: n, status: 'too_few' };
  return { value: yes / n, numerator: yes, denominator: n, status: 'ok' };
}

function collected(women: readonly Woman[], key: RoundKey): Round[] {
  const rounds: Round[] = [];
  for (const w of women) {
    const r = w[key];
    if (r) rounds.push(r);
  }
  return rounds;
}

/** Most recent round that anyone in the group has. */
function latestCollectedKey(women: readonly Woman[]): RoundKey {
  if (women.some((w) => w.m6)) return 'm6';
  if (women.some((w) => w.m3)) return 'm3';
  return 'm0';
}

export function buildWomenTotals(women: readonly Woman[], asOf: string = AS_OF) {
  const latestKey = latestCollectedKey(women);
  const latest = collected(women, latestKey);
  const attendanceSum = women.reduce((s, w) => s + w.attendancePct, 0);

  const income = ROUND_KEYS.map((key) => getMedianMonthlyIncome(women, key));
  const indicator = (field: IndicatorKey) =>
    ROUND_KEYS.map((key) => share(collected(women, key), (r) => r[field]));

  return {
    count: women.length,
    income,
    latestKey,
    latestSurveyed: latest.length,
    businessActive: latest.filter((r) => r.businessActive).length,
    usesUpi: latest.filter((r) => r.usesUpi).length,
    hasBank: latest.filter((r) => r.hasBankAccount).length,
    hasCredit: latest.filter((r) => r.hasFormalCredit).length,
    indicators: {
      passesReadingNumbers: indicator('passesReadingNumbers'),
      upiUnaided: indicator('upiUnaided'),
      readsPassbookUnaided: indicator('readsPassbookUnaided'),
      managesHouseholdMoney: indicator('managesHouseholdMoney'),
    },
    attendancePct: women.length > 0 ? attendanceSum / women.length : null,
    completion: getCompletion(women, asOf),
    coverage: getFollowUpCoverage(women, asOf),
  };
}
