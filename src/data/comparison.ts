// Mock data that no one has collected yet:
//  1. three extra survey answers (payment messages, ₹3,000 in a week, records kept);
//  2. a comparison group: women not in the programme, matched to each grant at intake
//     and asked the same questions at intake, 3 months and 6 months.
// The comparison rows are a separate list and are never counted as enrolled women.
// Its drift is invented, so any difference from it is invented too.

import { SEED } from './config';
import type { Round, Woman } from './generate';

/** Payment transactions in 30 days that count as actively using UPI. */
export const UPI_ACTIVE_MIN = 4;
const SMS_SHARING_RATE = 0.78;
const COMPARISON_PER_GRANT = 600;
const COMPARISON_FOLLOW_UP = 0.85;

function stream(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/**
 * Adds the extra answers to one woman's rounds. Each woman keeps the same personal
 * draw across rounds, so an answer changes only because her situation did.
 */
function addAnswers(woman: Woman, rand: () => number, inProgramme: boolean) {
  const shares = woman.hasSmartphone && rand() < SMS_SHARING_RATE;
  const [activity, volume, shock, records] = [rand(), rand(), rand(), rand()];
  const stuck = inProgramme && woman.completed === false;

  const add = (round: Round | null, activeShare: number, recordShare: number) => {
    if (!round) return;
    const active = activity < activeShare;
    round.upiTxns30d = !shares
      ? null
      : !round.usesUpi
        ? 0
        : active
          ? UPI_ACTIVE_MIN + Math.floor(volume * 26)
          : 1 + Math.floor(volume * (UPI_ACTIVE_MIN - 1));
    round.canCover3000 = shock < clamp((round.monthlyIncome - 2500) / 6000, 0.05, 0.8);
    round.keepsRecords = round.businessActive && records < recordShare;
  };

  const grows = inProgramme && !stuck;
  add(woman.m0, 0.45, 0.12);
  add(woman.m3, grows ? 0.6 : 0.47, grows ? 0.35 : 0.12);
  add(woman.m6, grows ? 0.72 : 0.5, grows ? 0.46 : 0.13);
}

export function addExtraAnswers(women: Woman[], seed: number = SEED): void {
  const rand = stream(seed ^ 0x71c4a9d3);
  for (const woman of women) addAnswers(woman, rand, true);
}

/** Women not in the programme, drawn to look like each grant's women at intake. */
function buildComparison(enrolled: readonly Woman[], seed: number): Woman[] {
  const rand = stream(seed ^ 0x2e8b57f1);
  const grants = new Map<string, Woman[]>();
  for (const w of enrolled) {
    if (w.cohort !== 1) continue;
    const key = `${w.partnerId}|${w.district}|${w.programme}`;
    const list = grants.get(key);
    if (list) list.push(w);
    else grants.set(key, [w]);
  }

  const rows: Woman[] = [];
  // A flag that was off turns on for this share of women by 6 months, half of them by 3.
  const drift = (before: boolean, share: number): [boolean, boolean] => {
    const draw = rand();
    return [before || draw < share / 2, before || draw < share];
  };

  for (const [key, women] of grants) {
    for (let i = 0; i < COMPARISON_PER_GRANT; i++) {
      const twin = women[Math.floor(rand() * women.length)];
      const m0: Round = { ...twin.m0, clusterId: null };
      // Prices rose 4.5%; incomes without the programme roughly kept pace.
      const growth = 1.045 + (rand() + rand() - 1) * 0.14;
      const income = (share: number) => Math.round((m0.monthlyIncome * (1 + (growth - 1) * share)) / 50) * 50;
      // Some businesses close and a few open between each survey.
      const open3 = m0.businessActive ? rand() < 0.94 : rand() < 0.05;
      const open6 = open3 ? rand() < 0.93 : rand() < 0.03;
      const [upi3, upi6] = drift(m0.usesUpi, 0.1);
      const [unaided3, unaided6] = drift(m0.upiUnaided, 0.05);
      const [pass3, pass6] = drift(m0.readsPassbookUnaided, 0.03);
      const [read3, read6] = drift(m0.passesReadingNumbers, 0.03);
      const [house3, house6] = drift(m0.managesHouseholdMoney, 0.04);
      const [bank3, bank6] = drift(m0.hasBankAccount, 0.08);
      const [credit3, credit6] = drift(m0.hasFormalCredit, 0.02);
      const followedUp = rand() < COMPARISON_FOLLOW_UP;

      const later = (share: number, open: boolean, flags: boolean[]): Round => ({
        ...m0,
        monthlyIncome: income(share),
        businessActive: open,
        usesUpi: flags[0],
        upiUnaided: flags[1],
        readsPassbookUnaided: flags[2],
        passesReadingNumbers: flags[3],
        managesHouseholdMoney: flags[4],
        hasBankAccount: flags[5],
        hasFormalCredit: flags[6],
      });

      const woman: Woman = {
        ...twin,
        id: `CMP-${key}-${i}`,
        completed: false,
        attendancePct: 0,
        trade: null,
        m0,
        m3: later(0.5, open3, [upi3, unaided3, pass3, read3, house3, bank3, credit3]),
        m6: followedUp ? later(1, open6, [upi6, unaided6, pass6, read6, house6, bank6, credit6]) : null,
      };
      addAnswers(woman, rand, false);
      rows.push(woman);
    }
  }
  return rows;
}

const cache = new WeakMap<readonly Woman[], Woman[]>();

export function comparisonWomen(enrolled: readonly Woman[], seed: number = SEED): Woman[] {
  let rows = cache.get(enrolled);
  if (!rows) cache.set(enrolled, (rows = buildComparison(enrolled, seed)));
  return rows;
}
