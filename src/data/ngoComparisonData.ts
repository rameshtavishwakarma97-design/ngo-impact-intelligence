// The single source for the NGO Partners page. All figures are simulated.
// Money, women and SROI are read from impactStore. Cost per success is the canonical
// figure in verticalMetrics (the one Pulse shows for districts); impactStore holds
// different costs for Smile, Goonj and Magic Bus. It is not grant ÷ successful women.
// Intake (M0) and 6-month (M6) figures, sub-measures, districts and centres come from
// verticalMetrics.ts. Three-month (M3) figures exist only where they were supplied:
// the four micro-skilling NGOs, the comparison group, and literacy reading. Nothing
// else is interpolated. District midlines were supplied separately.

import { CANONICAL_NGOS, getNgoColor, type ProgramType } from './impactStore';
import {
  CENTRE_DRILL_RECORDS,
  DISTRICT_BRANCH_RECORDS,
  PROGRAM_VERTICALS,
  TRADE_INCOME_SLICES,
  type StartingIncomeBand,
  type TradeCategory,
} from './verticalMetrics';

export type Programme = ProgramType;
export type Wave = 'all' | 'c1' | 'c2';

export interface Filters {
  /** Chosen NGOs, or null for all of them. */
  ngos: string[] | null;
  /** 'all', 'area:Hard Rural', 'state:Maharashtra' or 'district:Thane'. */
  area: string;
  wave: Wave;
  band: 'all' | StartingIncomeBand;
  trade: 'all' | TradeCategory;
}

export const NO_FILTERS: Filters = { ngos: null, area: 'all', wave: 'all', band: 'all', trade: 'all' };

export const AREA_TYPES = ['Big City', 'Mid-Size Town', 'Hard Rural'];

export interface Series {
  m0: number | null;
  m3: number | null;
  m6: number | null;
}

export interface SubMetric {
  id: string;
  label: string;
  unit: '₹/mo' | '%' | 'pts';
  m0: number | null;
  m6: number | null;
  lowerIsBetter?: boolean;
}

export interface Vertical {
  title: string;
  measure: string;
  format: 'inr' | 'pct';
  accent: string;
}

export const VERTICALS: Record<Programme, Vertical[]> = {
  'micro-skilling': [
    { title: 'Earnings & Income', measure: 'Median monthly earnings', format: 'inr', accent: '#0B4A7D' },
    { title: 'Enterprise & Survival', measure: 'Women with an active shop', format: 'pct', accent: '#2E6B4E' },
    { title: 'Financial & Digital', measure: 'Women actively using UPI', format: 'pct', accent: '#B5532A' },
  ],
  literacy: [
    { title: 'Reading & Math', measure: 'Passes the reading test', format: 'pct', accent: '#0B4A7D' },
    { title: 'Phone & UPI Independence', measure: 'Pays by UPI on her own', format: 'pct', accent: '#2E6B4E' },
    { title: 'Household Financial Control', measure: 'Manages household money', format: 'pct', accent: '#B5532A' },
  ],
};

export const PROGRAMMES: { id: Programme; label: string }[] = [
  { id: 'micro-skilling', label: 'Micro-Skilling · 4 NGOs' },
  { id: 'literacy', label: 'Women’s Literacy · 2 NGOs' },
];

/** One NGO, or one of its district grants. */
export interface Unit {
  id: string;
  ngoId: string;
  branchId: string | null;
  name: string;
  short: string;
  place: string;
  area: string;
  /** The districts this unit works in, as [state, district]. */
  places: [string, string][];
  women: number;
  /** Canonical SROI, rupees returned per rupee, from impactStore. */
  sroi: number | null;
  costPerSuccess: number | null;
  /** Committed grant in rupees; null where money is not recorded for the selection. */
  grant: number | null;
  /** Share of women followed up at 6 months, 0 to 100. */
  followUp: number | null;
  series: Series[];
  subs: SubMetric[][];
  /** Share who finished classes and share with a shop open at 6 months. */
  classes?: { completed: number; open: number };
  color: string;
  /** Separates partners that share a colour. */
  dash?: string;
  onHold: boolean;
}

const CRORE = 10_000_000;
const s = (m0: number | null, m3: number | null, m6: number | null): Series => ({ m0, m3, m6 });

const CONTROL: Record<Programme, Series[]> = {
  'micro-skilling': [s(5400, 5610, 5820), s(40, 43, 46), s(22, 28, 34)],
  literacy: [s(17, null, 39), s(null, null, 28), s(null, null, 34)],
};

interface Seed {
  state?: string;
  district?: string;
  id: string;
  ngoId: string;
  branchId: string | null;
  name: string;
  short: string;
  place: string;
  area: string;
  women: number;
  crore: number;
  followUp: number;
  series: Series[];
  dash?: string;
  /** District used for the partner colour. */
  tone?: string;
  onHold?: boolean;
}

const storeRecord = (ngoId: string) => CANONICAL_NGOS.find((n) => n.ngoId === ngoId)!;

const followedUpShare = (ngoId: string) => {
  const record = CANONICAL_NGOS.find((n) => n.ngoId === ngoId)!;
  return Math.round((record.retained / record.enrolled) * 1000) / 10;
};

const ORGS: Record<Programme, Seed[]> = {
  'micro-skilling': [
    { id: 'pratham', state: 'Maharashtra', district: 'Pune', ngoId: 'pratham', branchId: null, name: 'Pratham Foundation', short: 'Pratham', place: 'Pune', area: 'Big City', women: 9200, crore: 8.2, followUp: 92.6, series: [s(5200, 6100, 6800), s(44, 69, 81), s(26, 54, 79)] },
    { id: 'smile', ngoId: 'smile', branchId: null, name: 'Smile Foundation', short: 'Smile', place: 'Coimbatore & Pune Rural', area: 'Mid-Size Town', women: 10100, crore: 9.0, followUp: 90.1, series: [s(4600, 5450, 6150), s(41, 64, 76), s(24, 47, 64)] },
    { id: 'goonj', state: 'Madhya Pradesh', district: 'Chhindwara', ngoId: 'goonj', branchId: null, name: 'Goonj', short: 'Goonj', place: 'Chhindwara', area: 'Hard Rural', women: 3900, crore: 4.8, followUp: 91.4, series: [s(3400, 4350, 5200), s(38, 66, 84), s(11, 30, 49)] },
    { id: 'magic-bus', ngoId: 'magic-bus', branchId: null, name: 'Magic Bus', short: 'Magic Bus', place: 'Thane & Pune Industrial', area: 'Big City', women: 5200, crore: 6.0, followUp: 77.9, series: [s(4800, 5350, 5750), s(40, 58, 62), s(25, 42, 51)], tone: 'thane', onHold: true },
  ],
  literacy: [
    { id: 'educate-girls', state: 'Madhya Pradesh', district: 'Jabalpur', ngoId: 'educate-girls', branchId: null, name: 'Educate Girls', short: 'Educate Girls', place: 'Jabalpur', area: 'Hard Rural', women: 8100, crore: 7.5, followUp: followedUpShare('educate-girls'), series: [s(18, 52, 84), s(8, null, 74), s(21, null, 79)] },
    { id: 'room-to-read', state: 'Maharashtra', district: 'Nashik', ngoId: 'room-to-read', branchId: null, name: 'Room to Read', short: 'Room to Read', place: 'Nashik', area: 'Mid-Size Town', women: 6350, crore: 6.5, followUp: followedUpShare('room-to-read'), series: [s(19, 49, 80), s(11, null, 70), s(24, null, 75)], dash: '7 4' },
  ],
};

// District follow-up is set so that the two districts average to the NGO's figure.
const BRANCHES: Seed[] = [
  { id: 'br-smile-coimbatore', state: 'Tamil Nadu', district: 'Coimbatore', ngoId: 'smile', branchId: 'br-smile-coimbatore', name: 'Smile · Coimbatore', short: 'Smile · Coimbatore', place: 'Coimbatore', area: 'Mid-Size Town', women: 7600, crore: 6.8, followUp: 90.9, series: [s(4650, 5420, 6110), s(40, 62, 74), s(25, 48, 65)] },
  { id: 'br-smile-pune-rural', state: 'Maharashtra', district: 'Pune', ngoId: 'smile', branchId: 'br-smile-pune-rural', name: 'Smile · Pune Rural', short: 'Smile · Pune Rural', place: 'Pune Rural', area: 'Mid-Size Town', women: 2500, crore: 2.2, followUp: 87.7, series: [s(4450, 5540, 6250), s(43, 70, 81), s(21, 44, 61)], dash: '7 4' },
  { id: 'br-magicbus-thane', state: 'Maharashtra', district: 'Thane', ngoId: 'magic-bus', branchId: 'br-magicbus-thane', name: 'Magic Bus · Thane', short: 'Magic Bus · Thane', place: 'Thane', area: 'Big City', women: 3800, crore: 4.4, followUp: 73.7, series: [s(4800, 5180, 5400), s(39, 51, 54), s(24, 37, 45)], tone: 'thane', onHold: true },
  { id: 'br-magicbus-pune', state: 'Maharashtra', district: 'Pune', ngoId: 'magic-bus', branchId: 'br-magicbus-pune', name: 'Magic Bus · Pune Industrial', short: 'Magic Bus · Pune', place: 'Pune Industrial', area: 'Big City', women: 1400, crore: 1.6, followUp: 89.4, series: [s(4800, 5720, 6450), s(43, 68, 84), s(28, 50, 67)], tone: 'pune' },
];

export type Checkpoint = 'm3' | 'm6';

/** The latest checkpoint with a figure: 6 months, else 3. */
export const latestOf = (series: Series): Checkpoint => (series.m6 !== null ? 'm6' : 'm3');

export function gain(series: Series, at: Checkpoint = latestOf(series)): number | null {
  return series.m0 === null || series[at] === null ? null : series[at]! - series.m0;
}

/** Difference in differences: the NGO's gain minus the control group's over the same months. */
export function netLift(series: Series, control: Series): number | null {
  const at = latestOf(series);
  const [own, other] = [gain(series, at), gain(control, at)];
  return own === null || other === null ? null : own - other;
}

function subMetrics(programme: Programme, seed: Seed): SubMetric[][] {
  if (seed.branchId) return [[], [], []];
  const verticals = PROGRAM_VERTICALS[programme];
  return verticals.map((vertical, index) => {
    const own = vertical.ngoMetrics.find((n) => n.ngoId === seed.ngoId);
    const rows: SubMetric[] = (own?.subMetrics ?? []).map((m) => ({
      id: m.id,
      label: m.label,
      unit: m.unit,
      m0: m.m0,
      m6: m.m6,
      lowerIsBetter: m.lowerIsBetter,
    }));
    const find = (id: string) => (own?.subMetrics ?? []).findIndex((m) => m.id === id);

    if (programme === 'micro-skilling' && index === 0) {
      // Recomputed from the series, so it agrees with the comparison group's figures
      const at = find('sm-net');
      if (at >= 0) rows[at] = { id: 'sm-net', label: 'Net lift vs. control (₹/mo)', unit: '₹/mo', m0: null, m6: netLift(seed.series[0], CONTROL[programme][0]) };
    }
    if (programme === 'micro-skilling' && index === 1) {
      const at = find('sm-gap');
      // m0 holds the share who finished classes and m6 the share with a shop open
      if (at >= 0) rows[at] = { id: 'sm-gap', label: 'Finished classes vs. open gap (pts)', unit: 'pts', m0: null, m6: rows[at].m0! - rows[at].m6!, lowerIsBetter: true };
    }
    if (programme === 'micro-skilling' && index === 2) {
      rows.splice(1, 0, { id: 'upi', label: 'Active UPI / QR', unit: '%', m0: seed.series[2].m0, m6: seed.series[2].m6 });
    }
    return rows;
  });
}

function classesOf(programme: Programme, seed: Seed) {
  if (programme !== 'micro-skilling' || seed.branchId) return undefined;
  const gap = PROGRAM_VERTICALS[programme][1].ngoMetrics.find((n) => n.ngoId === seed.ngoId)?.subMetrics.find((m) => m.id === 'sm-gap');
  return gap && { completed: gap.m0, open: gap.m6 };
}

function toUnit(programme: Programme, seed: Seed): Unit {
  return {
    id: seed.id,
    ngoId: seed.ngoId,
    branchId: seed.branchId,
    name: seed.name,
    short: seed.short,
    place: seed.place,
    area: seed.area,
    places: seed.district
      ? [[seed.state!, seed.district]]
      : BRANCHES.filter((b) => b.ngoId === seed.ngoId).map((b) => [b.state!, b.district!]),
    women: seed.women,
    sroi: storeRecord(seed.ngoId).sroiMultiplier,
    costPerSuccess: seed.branchId
      ? DISTRICT_BRANCH_RECORDS.find((b) => b.id === seed.branchId)!.costPerSuccess
      : PROGRAM_VERTICALS[programme][0].ngoMetrics.find((n) => n.ngoId === seed.ngoId)!.costPerSuccess,
    grant: Math.round(seed.crore * CRORE),
    followUp: seed.followUp,
    series: seed.series,
    subs: subMetrics(programme, seed),
    classes: classesOf(programme, seed),
    color: getNgoColor(seed.ngoId, seed.tone),
    dash: seed.dash,
    onHold: Boolean(seed.onHold),
  };
}

/** Narrows a unit to the chosen cohort wave, starting income or trade. */
function narrow(unit: Unit, programme: Programme, filters: Filters): Unit {
  let next = unit;
  if (filters.band !== 'all' || filters.trade !== 'all') {
    const district = BRANCHES.find((b) => b.id === unit.branchId)?.place;
    const slices = TRADE_INCOME_SLICES.filter(
      (slice) =>
        slice.program === programme &&
        slice.ngoId === unit.ngoId &&
        (!district || slice.district === district) &&
        (filters.band === 'all' || slice.m0Band === filters.band) &&
        (filters.trade === 'all' || slice.trade === filters.trade)
    );
    const women = slices.reduce((sum, x) => sum + x.womenCount, 0);
    const mean = (key: 'v1M0' | 'v1M6' | 'v2M0' | 'v2M6' | 'v3M0' | 'v3M6') =>
      women ? Math.round(slices.reduce((sum, x) => sum + x[key] * x.womenCount, 0) / women) : null;
    next = {
      ...unit,
      women,
      // Money, follow-up, midline and sub-measures are not recorded by slice
      grant: null,
      sroi: null,
      costPerSuccess: null,
      followUp: null,
      series: [s(mean('v1M0'), null, mean('v1M6')), s(mean('v2M0'), null, mean('v2M6')), s(mean('v3M0'), null, mean('v3M6'))],
      subs: [[], [], []],
      classes: undefined,
    };
  }
  if (filters.wave === 'c2') {
    // This wave has reached its midline only
    next = {
      ...next,
      followUp: null,
      sroi: null,
      costPerSuccess: null,
      series: next.series.map((x) => ({ ...x, m6: null })),
      subs: next.subs.map((rows) => rows.map((r) => ({ ...r, m6: null }))),
      classes: undefined,
    };
  }
  return next;
}

function weighted(units: Unit[], index: number): Series {
  const at = (key: keyof Series) => {
    const have = units.filter((u) => u.series[index][key] !== null && u.women > 0);
    // A midline average over only some partners would not compare with the others
    if (have.length === 0 || have.length < units.filter((u) => u.women > 0).length) return null;
    const women = have.reduce((sum, u) => sum + u.women, 0);
    return Math.round(have.reduce((sum, u) => sum + u.series[index][key]! * u.women, 0) / women);
  };
  return { m0: at('m0'), m3: at('m3'), m6: at('m6') };
}

export interface Comparison {
  /** One per NGO, or the single district grant the filter asks for. */
  orgs: Unit[];
  /** District grants of the NGOs that have two. */
  branches: Unit[];
  control: Series[];
  portfolio: Series[];
}

export function getComparison(programme: Programme, filters: Filters = NO_FILTERS): Comparison {
  const [kind, value] = filters.area.split(':');
  const here = (unit: Unit) =>
    filters.area === 'all' ||
    (kind === 'area' ? unit.area === value : unit.places.some(([state, district]) => (kind === 'state' ? state : district) === value));

  const allBranches = (programme === 'micro-skilling' ? BRANCHES : []).map((b) => narrow(toUnit(programme, b), programme, filters));
  const orgs: Unit[] = [];
  const branches: Unit[] = [];
  for (const seed of ORGS[programme]) {
    if (filters.ngos && !filters.ngos.includes(seed.ngoId)) continue;
    const org = narrow(toUnit(programme, seed), programme, filters);
    const own = allBranches.filter((b) => b.ngoId === seed.ngoId);
    if (kind === 'area') {
      if (!here(org)) continue;
    } else if (filters.area !== 'all') {
      // A state or district can hold only part of an NGO: show that part alone
      const inside = own.filter(here);
      if (own.length && inside.length < own.length) {
        orgs.push(...inside);
        continue;
      }
      if (!own.length && !here(org)) continue;
    }
    orgs.push(org);
    branches.push(...own);
  }

  return {
    orgs,
    branches,
    control: CONTROL[programme].map((x) => (filters.wave === 'c2' ? { ...x, m6: null } : x)),
    portfolio: [0, 1, 2].map((index) => weighted(orgs, index)),
  };
}

/** Every NGO of a programme, whatever the filters: for the pickers. */
export function ngoOptions(programme: Programme) {
  return ORGS[programme].map((seed) => ({
    id: seed.ngoId,
    name: seed.name,
    area: seed.area,
    flagged: Boolean(seed.onHold) || seed.followUp < 80,
  }));
}

export function geographyOptions(programme: Programme) {
  const places = ORGS[programme].flatMap((seed) => toUnit(programme, seed).places);
  const unique = (values: string[]) => [...new Set(values)].sort();
  return { states: unique(places.map((p) => p[0])), districts: unique(places.map((p) => p[1])) };
}

/** The measure that counts as success: an open shop, or passing the reading test. */
const successIndex = (programme: Programme) => (programme === 'micro-skilling' ? 1 : 0);

/** Share of all enrolled women who succeeded; a woman not surveyed does not count. */
export function successShare(unit: Unit, programme: Programme): number | null {
  const passed = unit.series[successIndex(programme)].m6;
  return passed === null || unit.followUp === null ? null : (passed * unit.followUp) / 100;
}

/** A district's share of its NGO's disbursement follows its share of the commitment. */
export function disbursedFor(unit: Unit): number | null {
  if (unit.grant === null) return null;
  const record = storeRecord(unit.ngoId);
  return record.grantDisbursed * (unit.grant / record.grantAllocated);
}

export interface Totals {
  grant: number | null;
  disbursed: number | null;
  women: number;
  followUp: number | null;
  /** SROI weighted by disbursed money. */
  sroi: number | null;
  costPerSuccess: number | null;
}

export function getTotals({ orgs }: Comparison): Totals {
  const women = orgs.reduce((sum, u) => sum + u.women, 0);
  const sum = (of: (u: Unit) => number | null, weight: (u: Unit) => number) => {
    if (!orgs.length || orgs.some((u) => of(u) === null)) return null;
    return orgs.reduce((total, u) => total + of(u)! * weight(u), 0);
  };
  const disbursed = sum(disbursedFor, () => 1);
  const followUp = sum((u) => u.followUp, (u) => u.women);
  const sroi = sum((u) => u.sroi, (u) => disbursedFor(u) ?? 0);
  const cost = sum((u) => u.costPerSuccess, (u) => u.women);
  return {
    grant: sum((u) => u.grant, () => 1),
    disbursed,
    women,
    followUp: followUp === null || !women ? null : followUp / women,
    sroi: sroi === null || !disbursed ? null : sroi / disbursed,
    costPerSuccess: cost === null || !women ? null : cost / women,
  };
}

/** Whole-programme figures the budget simulator starts from. */
export function simulatorRows(programme: Programme) {
  return ORGS[programme].map((seed) => {
    const unit = toUnit(programme, seed);
    return {
      unit,
      crore: seed.crore,
      cost: unit.costPerSuccess!,
      sroi: unit.sroi!,
      extraMonthly: programme === 'micro-skilling' ? gain(seed.series[0])! : null,
    };
  });
}

export function centresFor(programme: Programme, unit: Unit) {
  return CENTRE_DRILL_RECORDS.filter(
    (c) => c.program === programme && c.ngoId === unit.ngoId && (!unit.branchId || c.branchId === unit.branchId)
  );
}

export const TRADES: TradeCategory[] = ['Tailoring', 'Food & Culinary', 'Dairy', 'Retail / Kirana'];
export const BANDS: StartingIncomeBand[] = ['< ₹4,000/mo', '₹4,000–₹6,000/mo', '> ₹6,000/mo'];

export function formatValue(value: number | null, format: 'inr' | 'pct' | 'pts' | '₹/mo' | '%'): string {
  if (value === null) return '—';
  const n = Math.round(value);
  if (format === 'inr' || format === '₹/mo') return `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`;
  if (format === 'pts') return `${n} pts`;
  return `${n}%`;
}

export function formatDelta(value: number | null, format: 'inr' | 'pct'): string {
  if (value === null) return '—';
  const n = Math.round(value);
  const sign = n > 0 ? '+' : n < 0 ? '−' : '±';
  return format === 'inr' ? `${sign}₹${Math.abs(n).toLocaleString('en-IN')}` : `${sign}${Math.abs(n)} pts`;
}

export function formatCrore(rupees: number): string {
  return `₹${(rupees / CRORE).toFixed(1)} Cr`;
}

export function toCsv(rows: (string | number | null)[][]): string {
  return rows
    .map((row) => row.map((cell) => `"${String(cell ?? 'Not available').replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
}
