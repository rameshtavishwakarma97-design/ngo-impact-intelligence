import {
  type CohortNumber,
  type PartnerId,
  type ProgrammeId,
  type Trade,
  CONSENT_HIDDEN_SHARE,
  PRICE_RISE,
  REAL_INCOME_RISE_FOR_SUCCESS,
  SEED,
  TRADES,
  ZERO_M0_INCOME_SHARE,
  addDaysUtc,
} from './config';
import {
  BATCHES,
  CENTRES,
  DISTRICTS,
  STATES,
  BLOCKS,
  type CentreRecord,
} from './reference';
import { addExtraAnswers } from './comparison';

export type AgeBand = '18-25' | '26-35' | '36-45' | '46+';

export interface Round {
  date: string;
  method: 'field visit' | 'phone';
  officerId: string;
  atCentre: boolean;
  clusterId: string | null;
  monthlyIncome: number;
  businessActive: boolean;
  usesUpi: boolean;
  upiUnaided: boolean;
  readsPassbookUnaided: boolean;
  passesReadingNumbers: boolean;
  managesHouseholdMoney: boolean;
  hasBankAccount: boolean;
  hasFormalCredit: boolean;
  // Mock answers, not collected yet (see comparison.ts). Count of UPI payments in 30
  // days from payment messages; null where the woman did not agree to share it.
  upiTxns30d?: number | null;
  canCover3000?: boolean;
  keepsRecords?: boolean;
}

export interface Woman {
  id: string;
  consentFunderView: boolean;
  partnerId: PartnerId;
  programme: ProgrammeId;
  state: string;
  district: string;
  block: string;
  centreId: string;
  batchId: string;
  cohort: CohortNumber;
  ageBand: AgeBand;
  hasSmartphone: boolean;
  trade: Trade | null;
  attendancePct: number;
  completed: boolean | null;
  m0: Round;
  m3: Round | null;
  m6: Round | null;
}

interface PartnerDistrictTarget {
  m0MedianIncome: number;
  m6MedianIncome: number;
  businessActiveM0: number;
  businessActiveM6: number;
  upiM0: number;
  upiM6: number;
  bankM0: number;
  bankM6: number;
  creditM0: number;
  creditM6: number;
  completionRate: number;
  followupRate: number;
  readingM0: number;
  readingM6: number;
  upiUnaidedM0: number;
  upiUnaidedM6: number;
  passbookM0: number;
  passbookM6: number;
  householdMoneyM0: number;
  householdMoneyM6: number;
  smartphoneRate: number;
}

// Section 6.4 generator targets keyed by `${partnerId}:${districtName}`
const TARGETS: Record<string, PartnerDistrictTarget> = {
  'pratham:Pune': {
    m0MedianIncome: 5200,
    m6MedianIncome: 6800,
    businessActiveM0: 0.44,
    businessActiveM6: 0.81,
    upiM0: 0.26,
    upiM6: 0.79,
    bankM0: 0.64,
    bankM6: 0.96,
    creditM0: 0.16,
    creditM6: 0.38,
    completionRate: 0.94,
    followupRate: 0.92,
    readingM0: 0.55,
    readingM6: 0.85,
    upiUnaidedM0: 0.26,
    upiUnaidedM6: 0.79,
    passbookM0: 0.45,
    passbookM6: 0.85,
    householdMoneyM0: 0.52,
    householdMoneyM6: 0.84,
    smartphoneRate: 0.76,
  },
  'smile:Coimbatore': {
    m0MedianIncome: 4650,
    m6MedianIncome: 6180,
    businessActiveM0: 0.40,
    businessActiveM6: 0.75,
    upiM0: 0.25,
    upiM6: 0.65,
    bankM0: 0.58,
    bankM6: 0.93,
    creditM0: 0.12,
    creditM6: 0.31,
    completionRate: 0.93,
    followupRate: 0.90,
    readingM0: 0.50,
    readingM6: 0.80,
    upiUnaidedM0: 0.25,
    upiUnaidedM6: 0.65,
    passbookM0: 0.40,
    passbookM6: 0.76,
    householdMoneyM0: 0.48,
    householdMoneyM6: 0.78,
    smartphoneRate: 0.68,
  },
  'smile:Pune': {
    m0MedianIncome: 4450,
    m6MedianIncome: 6060,
    businessActiveM0: 0.43,
    businessActiveM6: 0.79,
    upiM0: 0.21,
    upiM6: 0.61,
    bankM0: 0.58,
    bankM6: 0.93,
    creditM0: 0.12,
    creditM6: 0.31,
    completionRate: 0.93,
    followupRate: 0.89,
    readingM0: 0.48,
    readingM6: 0.78,
    upiUnaidedM0: 0.21,
    upiUnaidedM6: 0.61,
    passbookM0: 0.38,
    passbookM6: 0.74,
    householdMoneyM0: 0.45,
    householdMoneyM6: 0.76,
    smartphoneRate: 0.60,
  },
  'goonj:Chhindwara': {
    m0MedianIncome: 3400,
    m6MedianIncome: 5200,
    businessActiveM0: 0.38,
    businessActiveM6: 0.84,
    upiM0: 0.11,
    upiM6: 0.49,
    bankM0: 0.42,
    bankM6: 0.88,
    creditM0: 0.08,
    creditM6: 0.27,
    completionRate: 0.96,
    followupRate: 0.91,
    readingM0: 0.35,
    readingM6: 0.72,
    upiUnaidedM0: 0.11,
    upiUnaidedM6: 0.49,
    passbookM0: 0.28,
    passbookM6: 0.68,
    householdMoneyM0: 0.42,
    householdMoneyM6: 0.80,
    smartphoneRate: 0.48,
  },
  'magic-bus:Thane': {
    m0MedianIncome: 4850,
    m6MedianIncome: 5620,
    businessActiveM0: 0.39,
    businessActiveM6: 0.54,
    upiM0: 0.24,
    upiM6: 0.45,
    bankM0: 0.61,
    bankM6: 0.82,
    creditM0: 0.14,
    creditM6: 0.19,
    completionRate: 0.82,
    followupRate: 0.76,
    readingM0: 0.50,
    readingM6: 0.65,
    upiUnaidedM0: 0.24,
    upiUnaidedM6: 0.45,
    passbookM0: 0.38,
    passbookM6: 0.60,
    householdMoneyM0: 0.46,
    householdMoneyM6: 0.62,
    smartphoneRate: 0.66,
  },
  'magic-bus:Pune': {
    m0MedianIncome: 4680,
    m6MedianIncome: 6100,
    businessActiveM0: 0.43,
    businessActiveM6: 0.84,
    upiM0: 0.28,
    upiM6: 0.67,
    bankM0: 0.61,
    bankM6: 0.82,
    creditM0: 0.14,
    creditM6: 0.19,
    completionRate: 0.93,
    followupRate: 0.90,
    readingM0: 0.52,
    readingM6: 0.80,
    upiUnaidedM0: 0.28,
    upiUnaidedM6: 0.67,
    passbookM0: 0.42,
    passbookM6: 0.78,
    householdMoneyM0: 0.48,
    householdMoneyM6: 0.78,
    smartphoneRate: 0.70,
  },
  'educate-girls:Jabalpur': {
    m0MedianIncome: 2900,
    m6MedianIncome: 3600,
    businessActiveM0: 0.16,
    businessActiveM6: 0.28,
    upiM0: 0.08,
    upiM6: 0.74,
    bankM0: 0.46,
    bankM6: 0.90,
    creditM0: 0.05,
    creditM6: 0.16,
    completionRate: 0.95,
    followupRate: 0.92,
    readingM0: 0.18,
    readingM6: 0.84,
    upiUnaidedM0: 0.08,
    upiUnaidedM6: 0.74,
    passbookM0: 0.10,
    passbookM6: 0.72,
    householdMoneyM0: 0.21,
    householdMoneyM6: 0.79,
    smartphoneRate: 0.54,
  },
  'room-to-read:Nashik': {
    m0MedianIncome: 3150,
    m6MedianIncome: 3800,
    businessActiveM0: 0.18,
    businessActiveM6: 0.29,
    upiM0: 0.11,
    upiM6: 0.70,
    bankM0: 0.49,
    bankM6: 0.88,
    creditM0: 0.07,
    creditM6: 0.18,
    completionRate: 0.93,
    followupRate: 0.88,
    readingM0: 0.19,
    readingM6: 0.80,
    upiUnaidedM0: 0.11,
    upiUnaidedM6: 0.70,
    passbookM0: 0.12,
    passbookM6: 0.68,
    householdMoneyM0: 0.24,
    householdMoneyM6: 0.75,
    smartphoneRate: 0.58,
  },
};

function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildDateRange(startIso: string, count: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(addDaysUtc(startIso, i));
  }
  return out;
}

const C1_M0_DATES = buildDateRange('2025-08-05', 45);
const C2_M0_DATES = buildDateRange('2026-04-05', 45);
const C3_M0_DATES = buildDateRange('2026-10-05', 38); // stays <= 2026-11-11 (even safe for 16-day stale sync centre)
const C1_M3_DATES = buildDateRange('2026-04-20', 21);
const C2_M3_DATES = buildDateRange('2026-11-01', 12); // stays <= 2026-11-12 (safe for Pollachi 2026-11-14)
const C1_M6_DATES = buildDateRange('2026-07-30', 24);
const KALWA_CLUSTER_DATES = buildDateRange('2026-08-03', 7); // Strictly 7-day window (2026-08-03 .. 2026-08-09)

function pickAgeBand(r: number): AgeBand {
  if (r < 0.24) return '18-25';
  if (r < 0.62) return '26-35';
  if (r < 0.88) return '36-45';
  return '46+';
}

function pickTrade(r: number): Trade {
  return TRADES[Math.floor(r * TRADES.length) % TRADES.length];
}

// Helper for monotonic boolean transitions M0 -> M3 -> M6 while hitting M6 population rate
function evolveFlag(m0Flag: boolean, m0Rate: number, m6TargetRate: number, rand: number): boolean {
  if (m0Flag) {
    // Small retention loss possible (~4%) unless m6 >= m0
    return rand < 0.96;
  }
  if (m6TargetRate <= m0Rate) return rand < m6TargetRate;
  const neededConversion = (m6TargetRate - m0Rate * 0.96) / Math.max(0.01, 1 - m0Rate);
  return rand < Math.min(0.98, Math.max(0, neededConversion));
}

// ─── THE 3-MONTH ROUND ───────────────────────────────────────────────────────
// Her 3-month answers lie on the way from intake to 6 months: an answer that is the
// same at both ends stays the same, and one that differs changes only once. The
// shares below are invented for the simulation.

const BUSINESS_STARTED_BY_M3 = 0.4; // of women who have a business at 6 months but not at intake
const BUSINESS_CLOSED_AFTER_M3 = 0.5; // of intake businesses closed by 6 months, still open at 3
const BUSINESS_TRIED_AND_CLOSED = 0.25; // no business at either end, but one at 3 months
const CHANGED_BY_M3 = 0.5; // any other answer that differs between the two ends

const ON_THE_PATH = [
  'usesUpi',
  'upiUnaided',
  'readsPassbookUnaided',
  'passesReadingNumbers',
  'managesHouseholdMoney',
  'hasBankAccount',
  'hasFormalCredit',
] as const;

function placeBetween(
  m0: Round,
  m3: Round,
  m6: Round,
  programme: ProgrammeId,
  rand: () => number
): Round {
  const placed: Round = { ...m3 };

  for (const key of ON_THE_PATH) {
    placed[key] = m0[key] === m6[key] ? m0[key] : rand() < CHANGED_BY_M3 ? m6[key] : m0[key];
  }
  if (programme === 'literacy') placed.usesUpi = placed.upiUnaided;
  // Formal credit needs a bank account
  placed.hasFormalCredit = placed.hasFormalCredit && placed.hasBankAccount;

  if (m0.businessActive) {
    placed.businessActive = m6.businessActive || rand() < BUSINESS_CLOSED_AFTER_M3;
  } else {
    placed.businessActive =
      rand() < (m6.businessActive ? BUSINESS_STARTED_BY_M3 : BUSINESS_TRIED_AND_CLOSED);
  }

  const progress = 0.3 + rand() * 0.3; // averages 0.45 of the way
  const between = m0.monthlyIncome + (m6.monthlyIncome - m0.monthlyIncome) * progress;
  placed.monthlyIncome =
    m0.monthlyIncome === 0 && !placed.businessActive ? 0 : Math.round(between / 50) * 50;

  return placed;
}

export function generateWomen(seed: number = SEED): Woman[] {
  const rand = mulberry32(seed);
  // Separate stream, so placing 3-month rounds leaves intake and 6-month data unchanged
  const pathRand = mulberry32(seed ^ 0x3d5a1c7b);
  const unseenRand = mulberry32(seed ^ 0x5b2f9e31);

  const stateById = new Map(STATES.map((s) => [s.id, s]));
  const districtById = new Map(DISTRICTS.map((d) => [d.id, d]));
  const blockById = new Map(BLOCKS.map((b) => [b.id, b]));
  const centreById = new Map<string, CentreRecord>(CENTRES.map((c) => [c.id, c]));

  const women: Woman[] = [];
  const districtCounters: Record<string, number> = {};
  let kalwaClusterPlaced = 0;

  for (let bIdx = 0; bIdx < BATCHES.length; bIdx++) {
    const batch = BATCHES[bIdx];
    const stateRec = stateById.get(batch.stateId)!;
    const distRec = districtById.get(batch.districtId)!;
    const blockRec = blockById.get(batch.blockId)!;
    const centreRec = centreById.get(batch.centreId)!;

    const target = TARGETS[`${batch.partnerId}:${distRec.name}`];
    const cohort = batch.cohort;
    const cohortDates =
      cohort === 1 ? C1_M0_DATES : cohort === 2 ? C2_M0_DATES : C3_M0_DATES;

    // Centre-specific modulation for Kalwa planted problems (<80% follow-up, <85% completion)
    // vs Mumbra so Thane combined hits ~82% completion and ~76% follow-up
    const isKalwa = batch.centreId === 'cnt-magicbus-kalwa';
    const isMumbra = batch.centreId === 'cnt-magicbus-mumbra';
    const completionTarget = isKalwa ? 0.785 : isMumbra ? 0.868 : target.completionRate;
    const followupTarget = isKalwa ? 0.735 : isMumbra ? 0.794 : target.followupRate;

    // Conditional follow-up probability for dropouts (~30%) vs completers calibrated so aggregate hits followupTarget
    const dropoutFollowupProb = 0.30;
    const completerFollowupProb = Math.min(
      0.99,
      Math.max(
        0.50,
        (followupTarget - (1 - completionTarget) * dropoutFollowupProb) / completionTarget
      )
    );

    const distKey = `${stateRec.code}-${distRec.code}`;
    let seq = districtCounters[distKey] ?? 0;

    for (let i = 0; i < batch.enrolled; i++) {
      seq += 1;
      const id = `${distKey}-${String(seq).padStart(6, '0')}`;
      const consentFunderView = rand() >= CONSENT_HIDDEN_SHARE;
      const ageBand = pickAgeBand(rand());
      const hasSmartphone = rand() < target.smartphoneRate;
      const trade = batch.programme === 'micro-skilling' ? pickTrade(rand()) : null;

      // Completion (null for Cohort 3 still in training)
      let completed: boolean | null = null;
      let attendancePct: number;
      if (cohort === 3) {
        completed = null;
        attendancePct = Math.round(74 + rand() * 24);
      } else {
        const isCompleted = rand() < completionTarget;
        completed = isCompleted;
        attendancePct = isCompleted
          ? Math.round(78 + rand() * 21)
          : Math.round(35 + rand() * 38);
      }

      // ── M0 INTAKE ROUND ──
      const isZeroM0 = batch.programme === 'micro-skilling' && rand() < ZERO_M0_INCOME_SHARE;
      // Centered distribution around m0MedianIncome
      const m0Spread = (rand() + rand() - 1) * 0.42; // triangular in [-0.42, +0.42]
      const m0Income = isZeroM0
        ? 0
        : Math.max(800, Math.round((target.m0MedianIncome * (1 + m0Spread)) / 50) * 50);

      const m0Biz = rand() < target.businessActiveM0;
      const m0Upi = hasSmartphone && rand() < target.upiM0 / Math.max(0.25, target.smartphoneRate);
      const m0UpiUnaided =
        hasSmartphone && rand() < target.upiUnaidedM0 / Math.max(0.25, target.smartphoneRate);
      const m0Passbook = rand() < target.passbookM0;
      const m0Reading = rand() < target.readingM0;
      const m0Household = rand() < target.householdMoneyM0;
      const m0Bank = rand() < target.bankM0;
      const m0Credit = m0Bank && rand() < target.creditM0 / Math.max(0.2, target.bankM0);

      const m0Date = cohortDates[Math.floor(rand() * cohortDates.length)];
      const m0: Round = {
        date: m0Date <= centreRec.lastSyncDate ? m0Date : centreRec.lastSyncDate,
        method: rand() < 0.72 ? 'field visit' : 'phone',
        officerId: batch.officerId,
        atCentre: rand() < 0.58,
        clusterId: null,
        monthlyIncome: m0Income,
        businessActive: m0Biz,
        usesUpi: batch.programme === 'literacy' ? m0UpiUnaided : m0Upi,
        upiUnaided: m0UpiUnaided,
        readsPassbookUnaided: m0Passbook,
        passesReadingNumbers: m0Reading,
        managesHouseholdMoney: m0Household,
        hasBankAccount: m0Bank,
        hasFormalCredit: m0Credit,
      };

      // ── M3 ROUND (Cohort 1 & 2) ──
      let m3: Round | null = null;
      if (cohort === 1 || cohort === 2) {
        const m3Dates = cohort === 1 ? C1_M3_DATES : C2_M3_DATES;
        const m3DateRaw = m3Dates[Math.floor(rand() * m3Dates.length)];
        const m3Date = m3DateRaw <= centreRec.lastSyncDate ? m3DateRaw : centreRec.lastSyncDate;
        const midBizTarget = (target.businessActiveM0 + target.businessActiveM6) * 0.5;
        const m3Biz = evolveFlag(m0Biz, target.businessActiveM0, midBizTarget, rand());
        const midIncomeRatio =
          (target.m6MedianIncome / target.m0MedianIncome - 1) * 0.45 + 1;
        const m3Income =
          m0Income === 0
            ? m3Biz
              ? Math.round((target.m0MedianIncome * 0.45) / 50) * 50
              : 0
            : Math.round((m0Income * (midIncomeRatio + (rand() - 0.5) * 0.14)) / 50) * 50;

        m3 = {
          date: m3Date,
          method: rand() < 0.60 ? 'field visit' : 'phone',
          officerId: batch.officerId,
          atCentre: rand() < 0.45,
          clusterId: null,
          monthlyIncome: m3Income,
          businessActive: m3Biz,
          usesUpi: m0.usesUpi || rand() < (target.upiM0 + target.upiM6) * 0.35,
          upiUnaided: m0.upiUnaided || rand() < (target.upiUnaidedM0 + target.upiUnaidedM6) * 0.35,
          readsPassbookUnaided:
            m0.readsPassbookUnaided || rand() < (target.passbookM0 + target.passbookM6) * 0.35,
          passesReadingNumbers:
            m0.passesReadingNumbers || rand() < (target.readingM0 + target.readingM6) * 0.40,
          managesHouseholdMoney:
            m0.managesHouseholdMoney ||
            rand() < (target.householdMoneyM0 + target.householdMoneyM6) * 0.40,
          hasBankAccount: m0.hasBankAccount || rand() < (target.bankM0 + target.bankM6) * 0.40,
          hasFormalCredit: m0.hasFormalCredit || rand() < target.creditM6 * 0.35,
        };
      }

      // Where she stands six months on. Only the random stream differs between a
      // survey that was collected and one that was not (or is not yet due).
      const sixMonthsOn = (draw: () => number) => {
      // Adjust outcome probability cleanly for completers vs dropouts
      const statusScale = completed ? 1.04 : 0.45;
      const m6Biz = evolveFlag(
        m0Biz,
        target.businessActiveM0,
        Math.min(0.95, target.businessActiveM6 * statusScale),
        draw()
      );

      let m6Income: number;
      const priceFactor = 1 + PRICE_RISE[1];
      const minSuccessRatio = priceFactor * (1 + REAL_INCOME_RISE_FOR_SUCCESS); // ~1.1495

      if (m0Income === 0) {
        m6Income = m6Biz
          ? Math.round((target.m6MedianIncome * (0.55 + draw() * 0.40)) / 50) * 50
          : Math.round((draw() < 0.4 ? 0 : 1200 + draw() * 1400) / 50) * 50;
      } else if (m6Biz) {
        // Active business draws around target ratio (scaled up so combined active+closed hits target m6MedianIncome)
        const targetOverallRatio = target.m6MedianIncome / target.m0MedianIncome;
        const activeRatioBoost =
          (targetOverallRatio - (1 - target.businessActiveM6) * 0.94) /
          Math.max(0.2, target.businessActiveM6);
        const jitter = (draw() + draw() - 1) * 0.24;
        const realizedRatio = Math.max(
          isKalwa ? 0.96 : minSuccessRatio * 0.98,
          activeRatioBoost + jitter
        );
        m6Income = Math.max(1000, Math.round((m0Income * realizedRatio) / 50) * 50);
      } else {
        // Spec Section 6.4 line 176: "Women whose business has closed draw lower M6 incomes."
        const closedRatio = 0.80 + draw() * 0.24; // [0.80, 1.04], always below M6 active & below 15% lift threshold
        m6Income = Math.max(500, Math.round((m0Income * closedRatio) / 50) * 50);
      }

      // Literacy & financial indicators at M6
      const m6Reading = evolveFlag(
        m0Reading,
        target.readingM0,
        Math.min(0.96, target.readingM6 * (completed ? 1.02 : 0.40)),
        draw()
      );
      const m6UpiUnaided = evolveFlag(
        m0UpiUnaided,
        target.upiUnaidedM0,
        Math.min(0.95, target.upiUnaidedM6 * (completed ? 1.02 : 0.35)),
        draw()
      );
      const m6Passbook = evolveFlag(
        m0Passbook,
        target.passbookM0,
        Math.min(0.95, target.passbookM6 * (completed ? 1.02 : 0.38)),
        draw()
      );
      const m6Household = evolveFlag(
        m0Household,
        target.householdMoneyM0,
        Math.min(0.95, target.householdMoneyM6 * (completed ? 1.02 : 0.45)),
        draw()
      );
      const m6Upi =
        batch.programme === 'literacy'
          ? m6UpiUnaided
          : evolveFlag(
              m0Upi,
              target.upiM0,
              Math.min(0.95, target.upiM6 * (completed ? 1.02 : 0.40)),
              draw()
            );
      const m6Bank = evolveFlag(m0Bank, target.bankM0, target.bankM6, draw());
      const m6Credit = m6Bank && evolveFlag(m0Credit, target.creditM0, target.creditM6, draw());

        return {
          monthlyIncome: m6Income,
          businessActive: m6Biz,
          usesUpi: m6Upi,
          upiUnaided: m6UpiUnaided,
          readsPassbookUnaided: m6Passbook,
          passesReadingNumbers: m6Reading,
          managesHouseholdMoney: m6Household,
          hasBankAccount: m6Bank,
          hasFormalCredit: m6Credit,
        };
      };

      // ── M6 ROUND (Cohort 1 only, past M6_OFFSET_DAYS) ──
      let m6: Round | null = null;
      if (cohort === 1) {
        const reachProb = completed ? completerFollowupProb : dropoutFollowupProb;
        if (rand() < reachProb) {
          const answers = sixMonthsOn(rand);

          // Planted problem (Section 6.4 line 180):
          // "magic-bus, Kalwa: ... 142 surveys by one officer within 10 m of a point away from the centre."
          const isPlantedKalwaCluster =
            isKalwa &&
            batch.officerId === 'off-magicbus-kalwa-1' &&
            kalwaClusterPlaced < 142;

          let m6Date: string;
          let atCentre: boolean;
          let clusterId: string | null;
          let method: 'field visit' | 'phone';

          if (isPlantedKalwaCluster) {
            kalwaClusterPlaced += 1;
            m6Date = KALWA_CLUSTER_DATES[kalwaClusterPlaced % KALWA_CLUSTER_DATES.length];
            atCentre = false;
            clusterId = 'cluster-kalwa-01';
            method = 'field visit';
          } else {
            m6Date = C1_M6_DATES[Math.floor(rand() * C1_M6_DATES.length)];
            method = rand() < 0.65 ? 'field visit' : 'phone';
            atCentre = rand() < 0.35;
            clusterId = null;
          }

          m6 = {
            date: m6Date,
            method,
            officerId: batch.officerId,
            atCentre,
            clusterId,
            ...answers,
          };
        }
      }

      // Every 3-month round is made the same way, so cohorts can be compared. Where no
      // 6-month survey exists, the end point is drawn, used and thrown away.
      const placed3 = !m3
        ? null
        : m6
          ? placeBetween(m0, m3, m6, batch.programme, pathRand)
          : placeBetween(m0, m3, { ...m3, ...sixMonthsOn(unseenRand) }, batch.programme, unseenRand);

      women.push({
        id,
        consentFunderView,
        partnerId: batch.partnerId,
        programme: batch.programme,
        state: stateRec.name,
        district: distRec.name,
        block: blockRec.name,
        centreId: batch.centreId,
        batchId: batch.id,
        cohort,
        ageBand,
        hasSmartphone,
        trade,
        attendancePct,
        completed,
        m0,
        m3: placed3,
        m6,
      });
    }

    districtCounters[distKey] = seq;
  }

  addExtraAnswers(women, seed); // its own random stream, so nothing above changes
  return women;
}
