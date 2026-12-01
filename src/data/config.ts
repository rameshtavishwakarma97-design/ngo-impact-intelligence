// Pulse Build Spec — Section 5: Settings & Constants

export type ProgrammeId = 'micro-skilling' | 'literacy';

export type PartnerId =
  | 'pratham'
  | 'smile'
  | 'magic-bus'
  | 'goonj'
  | 'educate-girls'
  | 'room-to-read';

export type CohortNumber = 1 | 2 | 3;

export const AS_OF = '2026-11-30';

export const GRANT_PERIOD = {
  start: '2025-08-01',
  end: '2027-03-31',
} as const;

export const M6_OFFSET_DAYS = 180;
export const FOLLOWUP_GRACE_DAYS = 30;
export const MIN_N = 20;

export const NEAR_LIMIT_POINTS = 0.03;
export const SUCCESS_BELOW_AVERAGE_POINTS = 0.05;
export const COST_ABOVE_AVERAGE_SHARE = 0.15;

export const REAL_INCOME_RISE_FOR_SUCCESS = 0.10;

export const PRICE_RISE: Record<CohortNumber, number> = {
  1: 0.045, // Provisional MoSPI CPI reference for cohort 1 survey window
  2: 0.045, // Placeholder until cohort 2 M6 window CPI is confirmed
  3: 0.045, // Placeholder until cohort 3 M6 window CPI is confirmed
};

export const CORPUS_CR = 42.0;
export const INR_PER_CR = 10_000_000;
export const CORPUS_INR = 420_000_000;

export const SEED = 20261130;

export const AUDITOR_DISPLAY_NAME = 'Independent auditor';
export const CONSENT_HIDDEN_SHARE = 0.03;
export const ZERO_M0_INCOME_SHARE = 0.05;

export const TRADES = [
  'Tailoring',
  'Veg Vending',
  'Mobile Repair',
  'Dairy/Livestock',
  'Grocery/Kirana',
] as const;

export type Trade = (typeof TRADES)[number];

export interface PartnerMeta {
  id: PartnerId;
  displayName: string;
  shortName: string;
  colour: string;
  programme: ProgrammeId;
}

export const PARTNERS: Record<PartnerId, PartnerMeta> = {
  pratham: {
    id: 'pratham',
    displayName: 'Pratham Foundation',
    shortName: 'Pratham',
    colour: '#0B4A7D',
    programme: 'micro-skilling',
  },
  smile: {
    id: 'smile',
    displayName: 'Smile Foundation',
    shortName: 'Smile',
    colour: '#B5532A',
    programme: 'micro-skilling',
  },
  'magic-bus': {
    id: 'magic-bus',
    displayName: 'Magic Bus',
    shortName: 'Magic Bus',
    colour: '#A86414',
    programme: 'micro-skilling',
  },
  goonj: {
    id: 'goonj',
    displayName: 'Goonj',
    shortName: 'Goonj',
    colour: '#2E6B4E',
    programme: 'micro-skilling',
  },
  'educate-girls': {
    id: 'educate-girls',
    displayName: 'Educate Girls',
    shortName: 'Educate Girls',
    colour: '#2E6B4E',
    programme: 'literacy',
  },
  'room-to-read': {
    id: 'room-to-read',
    displayName: 'Room to Read',
    shortName: 'Room to Read',
    colour: '#0B4A7D',
    programme: 'literacy',
  },
};

export const FLAG_RULES = {
  lowFollowupCoverageLimit: 0.80,
  lowFollowupMinDue: 20,
  lowCompletionLimit: 0.85,
  spendBehindPointsLimit: 0.10,
  noRecentDataDaysLimit: 14,
  issueWaitingDaysLimit: 7,
  surveyClusterMinSurveys: 20,
  surveyClusterWindowDays: 7,
  surveyClusterMaxRadiusMeters: 10,
  surveyClusterMinDistanceFromCentreMeters: 100,
} as const;

export function parseIsoDateUtc(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDaysUtc(isoDate: string, days: number): string {
  const ms = parseIsoDateUtc(isoDate) + days * 86_400_000;
  return new Date(ms).toISOString().slice(0, 10);
}

export function diffDaysUtc(fromIsoDate: string, toIsoDate: string): number {
  return Math.round((parseIsoDateUtc(toIsoDate) - parseIsoDateUtc(fromIsoDate)) / 86_400_000);
}
