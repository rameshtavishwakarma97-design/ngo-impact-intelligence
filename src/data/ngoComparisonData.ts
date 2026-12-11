// NGO Partners' view of the shared data. Every figure comes from the same rows and
// metric functions as Pulse, Programmes and Audit & Payments, so the tabs agree.
// All figures are simulated; the comparison group and some answers are mock data.

import { PARTNERS, TRADES, type PartnerId, type Trade } from './config';
import { comparisonWomen } from './comparison';
import type { Woman } from './generate';
import { getNgoColor } from './impactStore';
import {
  type IncomeBandFilter,
  type PulseFilters,
  filterWomen,
  getCommittedMoney,
  getCostPerSuccessfulWoman,
  getFlags,
  getIncomeBeforeAfter,
  getFollowUpCoverage,
  getFollowedUp,
  getReleasedMoney,
  getShareAtThreeMonths,
  getShareOfWomen,
  getSuccess,
  type IndicatorKey,
} from './metrics';
import {
  CENTRES,
  FIELD_OFFICERS,
  type GrantRecord,
  type PartnerIssueRecord,
  type TrancheRecord,
} from './reference';
import { type Figures, figuresFor } from './verticals';

export type Programme = 'micro-skilling' | 'literacy';
export type Wave = 'all' | 'c1' | 'c2' | 'c3' | 'custom';

/** The shared rows and money records the figures are worked out from. */
export interface Source {
  women: Woman[];
  grants: readonly GrantRecord[];
  tranches: readonly TrancheRecord[];
  issues: readonly PartnerIssueRecord[];
}

export interface Filters {
  /** Chosen NGOs, or null for all of them. */
  ngos: string[] | null;
  /** Shared place and demographic filters, including centre/batch scope. */
  scope?: PulseFilters;
  /** 'all', 'area:Hard Rural', 'state:Maharashtra' or 'district:Thane'. */
  area: string;
  wave: Wave;
  band: 'all' | string;
  trade: 'all' | string;
}

export const NO_FILTERS: Filters = { ngos: null, area: 'all', wave: 'all', band: 'all', trade: 'all' };

export const AREA_TYPES = ['Big City', 'Mid-Size Town', 'Hard Rural'];
const AREA_OF: Record<PartnerId, string> = {
  pratham: 'Big City',
  smile: 'Mid-Size Town',
  goonj: 'Hard Rural',
  'magic-bus': 'Big City',
  'educate-girls': 'Hard Rural',
  'room-to-read': 'Mid-Size Town',
};

const BAND_IDS: Record<string, IncomeBandFilter> = {
  'Below ₹4,000': 'below_4000',
  '₹4,000 to ₹6,000': '4000_6000',
  'Above ₹6,000': 'above_6000',
};
export const BANDS = Object.keys(BAND_IDS);
export { TRADES };

export interface Series {
  m0: number | null;
  m3: number | null;
  m6: number | null;
}

export interface SubMetric {
  id: string;
  label: string;
  unit: '%';
  m0: number | null;
  m6: number | null;
}

export interface Vertical {
  title: string;
  measure: string;
  format: 'inr' | 'pct';
  accent: string;
  /** The trajectory this vertical is read from. */
  path: string;
}

export const VERTICALS: Record<Programme, Vertical[]> = {
  'micro-skilling': [
    { title: 'Earnings & Income', measure: 'Median monthly earnings', format: 'inr', accent: '#0B4A7D', path: 'income' },
    { title: 'Enterprise & Survival', measure: 'Women running a business', format: 'pct', accent: '#2E6B4E', path: 'businessActive' },
    { title: 'Financial & Digital', measure: 'Active UPI use (≥4 transactions in 30 days; activity data available)', format: 'pct', accent: '#B5532A', path: 'upiActive' },
  ],
  literacy: [
    { title: 'Reading & Math', measure: 'Passes the reading and numbers test', format: 'pct', accent: '#0B4A7D', path: 'passesReadingNumbers' },
    { title: 'Phone & UPI Independence', measure: 'Pays by UPI on her own', format: 'pct', accent: '#2E6B4E', path: 'upiUnaided' },
    { title: 'Household Financial Control', measure: 'Manages household money', format: 'pct', accent: '#B5532A', path: 'managesHouseholdMoney' },
  ],
};

export const PROGRAMMES: { id: Programme; label: string }[] = [
  { id: 'micro-skilling', label: 'Micro-Skilling · 4 NGOs' },
  { id: 'literacy', label: 'Women’s Literacy · 2 NGOs' },
];

/** One NGO, or one of its district grants. */
export interface Unit {
  id: string;
  ngoId: PartnerId;
  branchId: string | null;
  name: string;
  short: string;
  place: string;
  area: string;
  /** The districts this unit works in, as [state, district]. */
  places: [string, string][];
  women: number;
  grant: number | null;
  released: number | null;
  /** Released money for cohort 1 divided by its successful women. */
  costPerSuccess: number | null;
  /** Successful women out of all women due, 0 to 100. */
  success: number | null;
  followUp: number | null;
  series: Series[];
  /** The comparison group matched to this unit, vertical by vertical. */
  control: Series[];
  subs: SubMetric[][];
  /** Share who finished classes and share running a business at 6 months. */
  classes?: { completed: number; open: number };
  color: string;
  dash?: string;
  onHold: boolean;
  scope: PulseFilters;
  sampleSizes: (number | null)[];
  followedUp: number | null;
  due: number | null;
  successes: number | null;
  successEligible: number | null;
}

const round = (v: number) => Math.round(v * 10) / 10;
const asNumber = (result: { status: string; value: number | null } | undefined, format: 'inr' | 'pct') =>
  !result || result.status !== 'ok' || result.value === null
    ? null
    : format === 'pct'
      ? round(result.value * 100)
      : result.value;

/** Cohort, income band and trade, in the shared filter's terms. */
function slice(filters: Filters): PulseFilters {
  return {
    ...filters.scope,
    cohorts: filters.wave === 'c1' ? [1] : filters.wave === 'c2' ? [2] : filters.wave === 'c3' ? [3] : filters.scope?.cohorts ?? [],
    incomeBand: filters.band === 'all' ? filters.scope?.incomeBand ?? null : BAND_IDS[filters.band],
    trade: filters.trade === 'all' ? filters.scope?.trade ?? null : (filters.trade as Trade),
  };
}

/** Intake, 3 and 6 months for each vertical. Cohort 2 has reached 3 months only. */
function seriesFor(rows: Woman[], figures: Figures, programme: Programme): Series[] {
  const followed = getFollowedUp(rows).length > 0;
  return VERTICALS[programme].map((v) => {
    if (followed) {
      const t = figures.paths[v.path];
      return { m0: asNumber(t.m0, v.format), m3: asNumber(t.m3, v.format), m6: asNumber(t.m6, v.format) };
    }
    const midway = rows.filter((w) => w.m3 !== null);
    if (v.path === 'income') {
      const median = (key: 'm0' | 'm3') => {
        const values = midway.map((w) => w[key]!.monthlyIncome).sort((a, b) => a - b);
        return values.length < 20 ? null : values[Math.floor(values.length / 2)];
      };
      return { m0: median('m0'), m3: median('m3'), m6: null };
    }
    if (v.path === 'upiActive') return { m0: null, m3: null, m6: null };
    const key = v.path as IndicatorKey;
    return {
      m0: asNumber(getShareOfWomen(midway, (w) => w.m0[key]), 'pct'),
      m3: asNumber(getShareAtThreeMonths(rows, key), 'pct'),
      m6: null,
    };
  });
}

function subMetrics(figures: Figures, programme: Programme): SubMetric[][] {
  const path = (id: string, label: string): SubMetric => ({
    id,
    label,
    unit: '%',
    m0: asNumber(figures.paths[id]?.m0, 'pct'),
    m6: asNumber(figures.paths[id]?.m6, 'pct'),
  });
  const single = (id: string, key: string, label: string): SubMetric => ({
    id,
    label,
    unit: '%',
    m0: null,
    m6: asNumber(figures.singles[key], 'pct'),
  });
  if (programme === 'literacy') {
    return [
      [path('readsPassbookUnaided', 'Reads her passbook unaided')],
      [path('upiActive', 'Actively using UPI')],
      [path('hasBankAccount', 'Has own bank account'), path('canCover3000', 'Can raise ₹3,000 in a week')],
    ];
  }
  return [
    [
      { ...path('canCover3000', 'Can handle a ₹3,000 emergency'), id: 'sm-emerg' },
      single('sm-10pct', 'rose', 'Women earning ≥10% more'),
      single('sm-declined', 'fell', 'Women who declined below M0'),
    ],
    [
      single('sm-1y', 'survival', 'Still open from 3 to 6 months'),
      single('sm-closed', 'completionGap', 'Finished training, no business'),
    ],
    [
      { ...path('hasBankAccount', 'Own bank account'), id: 'sm-bank' },
      { ...path('hasFormalCredit', 'Formal credit'), id: 'sm-loan' },
      { ...path('keepsRecords', 'Keeps sales and cost records'), id: 'sm-book' },
    ],
  ];
}

interface Scope {
  partnerId?: PartnerId;
  district?: string;
}

export function comparisonScope(programme: Programme, filters: Filters): PulseFilters {
  const [kind, value] = filters.area.split(':');
  return {
    ...slice(filters),
    programme,
    partnerIds: (filters.ngos ?? []) as PartnerId[],
    ...(kind === 'state' ? { state: value } : {}),
    ...(kind === 'district' ? { district: value } : {}),
  };
}

function figuresOf(source: Source, programme: Programme, scope: Scope, filters: Filters) {
  const where: PulseFilters = {
    ...comparisonScope(programme, filters),
    partnerIds: scope.partnerId ? [scope.partnerId] : (filters.ngos ?? []) as PartnerId[],
    ...(scope.district ? { district: scope.district } : {}),
  };
  const rows = filterWomen(source.women, where);
  const figures = figuresFor(rows, programme);
  // The comparison group learns no trade, so a trade filter leaves it as it is
  const others = filterWomen(comparisonWomen(source.women), { ...where, trade: null });
  return {
    where,
    rows,
    figures,
    series: seriesFor(rows, figures, programme),
    control: seriesFor(others, figuresFor(others, programme), programme),
  };
}

function toUnit(source: Source, programme: Programme, filters: Filters, partnerId: PartnerId, districtId?: string): Unit {
  const grants = source.grants.filter((g) => g.programme === programme && g.partnerId === partnerId);
  const own = districtId ? grants.filter((g) => g.districtId === districtId) : grants;
  const district = districtId ? own[0].districtName : undefined;
  const scope: Scope = { partnerId, district };
  const { where, rows, figures, series, control } = figuresOf(source, programme, scope, filters);

  const money = (result: { status: string; value: number | null }) => (result.status === 'ok' ? result.value : null);
  const share = (result: { status: string; value: number | null }) =>
    result.status === 'ok' && result.value !== null ? round(result.value * 100) : null;
  const cost = getCostPerSuccessfulWoman(source.women, source.grants, where, programme);
  const completed = share(getShareOfWomen(getFollowedUp(rows), (w) => w.completed === true));
  const open = series[1].m6;
  const meta = PARTNERS[partnerId];
  const isThane = partnerId === 'magic-bus' && district !== 'Pune';

  return {
    id: districtId ? `${partnerId} ${districtId}` : partnerId,
    ngoId: partnerId,
    branchId: districtId ? `${partnerId} ${districtId}` : null,
    name: district ? `${meta.shortName} · ${district}` : meta.displayName,
    short: district ? `${meta.shortName} · ${district}` : meta.shortName,
    place: district ?? own.map((g) => g.districtName).join(' & '),
    area: AREA_OF[partnerId],
    places: own.map((g) => [CENTRES.find((c) => c.districtId === g.districtId)!.stateName, g.districtName]),
    women: rows.length,
    grant: money(getCommittedMoney(source.grants, where)),
    released: money(getReleasedMoney(source.grants, where)),
    costPerSuccess: money(cost),
    success: share(getSuccess(rows, programme)),
    followUp: share(getFollowUpCoverage(rows)),
    series,
    control,
    subs: subMetrics(figures, programme),
    classes: programme === 'micro-skilling' && completed !== null && open !== null ? { completed, open } : undefined,
    color: getNgoColor(partnerId, partnerId === 'magic-bus' ? (isThane ? 'thane' : 'pune') : undefined).replace('#0D7480', '#0B4A7D'),
    dash: partnerId === 'room-to-read' || (partnerId === 'smile' && district === 'Pune') ? '7 4' : undefined,
    scope: where,
    sampleSizes: VERTICALS[programme].map((v) => figures.paths[v.path]?.m6.denominator ?? null),
    followedUp: getFollowUpCoverage(rows).numerator,
    due: getFollowUpCoverage(rows).denominator,
    successes: getSuccess(rows, programme).numerator,
    successEligible: getSuccess(rows, programme).denominator,
    onHold: source.tranches.some(
      (t) => t.status === 'held' && t.partnerId === partnerId && (!districtId || t.districtId === districtId)
    ),
  };
}

export type Checkpoint = 'm3' | 'm6';

/** The latest checkpoint with a figure: 6 months, else 3. */
export const latestOf = (series: Series): Checkpoint => (series.m6 !== null ? 'm6' : 'm3');

export function gain(series: Series, at: Checkpoint = latestOf(series)): number | null {
  return series.m0 === null || series[at] === null ? null : series[at]! - series.m0;
}

/** Difference in differences: the NGO's gain minus the comparison group's over the same months. */
export function netLift(series: Series, control: Series): number | null {
  const at = latestOf(series);
  const [own, other] = [gain(series, at), gain(control, at)];
  return own === null || other === null ? null : own - other;
}

export interface Comparison {
  /** One per NGO, or the part of it the area filter asks for. */
  orgs: Unit[];
  /** District grants of the NGOs that have two. */
  branches: Unit[];
  /** The whole comparison group. */
  control: Series[];
  /** All women of the NGOs shown, taken together. */
  portfolio: Series[];
  portfolioSubs: SubMetric[][];
  earningsScaleMax: number;
  totals: Totals;
  /** Cost per successful woman across every NGO, the yardstick for a high cost. */
  averageCost: number | null;
}

export interface Totals {
  grant: number | null;
  released: number | null;
  women: number;
  followUp: number | null;
  costPerSuccess: number | null;
}

const earningsScales = new WeakMap<Woman[], number>();
function earningsScale(source: Source): number {
  const cached = earningsScales.get(source.women);
  if (cached) return cached;
  const groups = new Map<string, Woman[]>();
  for (const w of source.women) {
    if (w.programme !== 'micro-skilling') continue;
    const key = `${w.centreId}:${w.trade ?? ''}`;
    const rows = groups.get(key) ?? [];
    rows.push(w); groups.set(key, rows);
  }
  const medians = [...groups.values()].flatMap((rows) => {
    const income = getIncomeBeforeAfter(rows);
    return [income.m0.value ?? 0, income.m3.value ?? 0, income.m6.value ?? 0];
  });
  const maximum = Math.ceil(Math.max(7500, ...medians) * 1.1 / 500) * 500;
  earningsScales.set(source.women, maximum);
  return maximum;
}

const partnersOf = (source: Source, programme: Programme) =>
  (Object.keys(PARTNERS) as PartnerId[]).filter((id) => source.grants.some((g) => g.programme === programme && g.partnerId === id));

export function getComparison(source: Source, programme: Programme, filters: Filters = NO_FILTERS): Comparison {
  const [kind, value] = filters.area.split(':');
  const here = ([state, district]: [string, string]) => (kind === 'state' ? state : district) === value;

  const orgs: Unit[] = [];
  const branches: Unit[] = [];
  for (const partnerId of partnersOf(source, programme)) {
    if (filters.ngos && !filters.ngos.includes(partnerId)) continue;
    if (kind === 'area' && AREA_OF[partnerId] !== value) continue;
    const geographicScope = comparisonScope(programme, filters);
    if ((geographicScope.block || geographicScope.centreId || geographicScope.batchId) &&
      !filterWomen(source.women, { ...geographicScope, partnerIds: [partnerId], cohorts: [], incomeBand: null, trade: null, ageBand: null, hasSmartphone: null }).length) continue;
    const grants = source.grants.filter((g) => g.programme === programme && g.partnerId === partnerId);
    const own = grants.length > 1 ? grants.map((g) => toUnit(source, programme, filters, partnerId, g.districtId)) : [];
    if (kind === 'state' || kind === 'district') {
      // A state or district can hold only part of an NGO: show that part alone
      const inside = own.filter((u) => u.places.some(here));
      if (own.length && inside.length < own.length) {
        orgs.push(...inside);
        continue;
      }
    }
    const org = toUnit(source, programme, filters, partnerId);
    if ((kind === 'state' || kind === 'district') && !own.length && !org.places.some(here)) continue;
    orgs.push(org);
    branches.push(...own);
  }

  const shown = new Set(orgs.map((u) => u.ngoId));
  const ids = [...shown];
  const together: PulseFilters = { ...comparisonScope(programme, filters), partnerIds: ids };
  const rows = ids.length ? filterWomen(source.women, together) : [];
  const allPartnerIds = partnersOf(source, programme).filter((id) => kind !== 'area' || AREA_OF[id] === value);
  const portfolioRows = filterWomen(source.women, { ...together, partnerIds: allPartnerIds });
  const portfolio = seriesFor(portfolioRows, figuresFor(portfolioRows, programme), programme);

  // Money and follow-up for exactly what is shown, from the same records as Pulse
  const sum = (pick: (u: Unit) => number | null) =>
    orgs.length && orgs.every((u) => pick(u) !== null) ? orgs.reduce((total, u) => total + pick(u)!, 0) : null;
  const women = orgs.reduce((total, u) => total + u.women, 0);
  const coverage = getFollowUpCoverage(rows);
  const overall = getCostPerSuccessfulWoman(source.women, source.grants, { programme, ...slice({ ...filters, scope: undefined }) }, programme);
  const chosenCost = getCostPerSuccessfulWoman(source.women, source.grants, together, programme);

  return {
    orgs,
    branches,
    control: figuresOf(source, programme, {}, { ...filters, ngos: ids }).control,
    portfolio,
    earningsScaleMax: earningsScale(source),
    portfolioSubs: subMetrics(figuresFor(portfolioRows, programme), programme),
    totals: {
      grant: sum((u) => u.grant),
      released: sum((u) => u.released),
      women,
      followUp: coverage.status === 'ok' ? round(coverage.value! * 100) : null,
      costPerSuccess: ids.length && chosenCost.status === 'ok' ? chosenCost.value : null,
    },
    averageCost: overall.status === 'ok' ? overall.value : null,
  };
}

/** Every NGO of a programme, whatever the filters: for the pickers. */
export function ngoOptions(source: Source, programme: Programme) {
  return partnersOf(source, programme).map((id) => {
    const coverage = getFollowUpCoverage(filterWomen(source.women, { programme, partnerIds: [id] }));
    const held = source.tranches.some((t) => t.status === 'held' && t.partnerId === id);
    return {
      id,
      name: PARTNERS[id].displayName,
      area: AREA_OF[id],
      flagged: held || (coverage.status === 'ok' && coverage.value! < 0.8),
    };
  });
}

export function geographyOptions(source: Source, programme: Programme) {
  const grants = source.grants.filter((g) => g.programme === programme);
  const unique = (values: string[]) => [...new Set(values)].sort();
  return {
    states: unique(grants.map((g) => CENTRES.find((c) => c.districtId === g.districtId)!.stateName)),
    districts: unique(grants.map((g) => g.districtName)),
  };
}

export interface CentreRow {
  id: string;
  centreName: string;
  fieldOfficer: string;
  womenCount: number;
  openFlags: number;
  v1M0: number | null;
  v1M6: number | null;
  v2M6: number | null;
  v3M6: number | null;
  completionPct: number | null;
  followUpPct: number | null;
}

export function reviewUnit(data: Comparison, id: string): Unit | undefined {
  const units = data.orgs.flatMap((org) => [org, ...data.branches.filter((b) => b.ngoId === org.ngoId)]);
  return units.find((u) => u.id === id) ?? units[0];
}

/** Export the same units, matched controls and denominators shown in the view. */
export function comparisonCsv(programme: Programme, data: Comparison, units?: Unit[], context: { mode?: string; reference?: string; scope?: string } = {}): string {
  const chosen = units ?? data.orgs.flatMap((org) => [org, ...data.branches.filter((b) => b.ngoId === org.ngoId)]);
  const isPortfolio = context.reference === 'portfolio';
  return toCsv([
    ['Simulated data', programme], ['View', context.mode ?? 'across'],
    ['Scope', context.scope ?? 'Current selection'],
    ['Reference', isPortfolio ? 'All NGOs in the same geographic and demographic scope' : 'Matched non-programme comparison group for each row'],
    ['Partner', 'Area', 'Women enrolled', ...VERTICALS[programme].flatMap((v) => [
      'Measure', 'M0', 'M3', 'M6', 'Gross gain', 'Reference M0', 'Reference M3', 'Reference M6', 'Net gain vs reference', 'Women compared at M6',
    ].map((h) => `${v.title}: ${h}`)), 'Success % of eligible women due', 'Cost per successful woman (Cohort 1 released money / successes)', 'Follow-up % of women due', 'Followed up', 'Women due', 'Successful women', 'Eligible for success'],
    ...chosen.map((u) => [u.name, u.area, u.women,
      ...u.series.flatMap((s, i) => {
        const control = isPortfolio ? data.portfolio[i] : u.control[i];
        return [VERTICALS[programme][i].measure, s.m0, s.m3, s.m6, gain(s), control.m0, control.m3, control.m6, netLift(s, control), u.sampleSizes[i]];
      }), u.success, u.costPerSuccess === null ? null : Math.round(u.costPerSuccess), u.followUp, u.followedUp, u.due, u.successes, u.successEligible]),
  ]);
}

export function centresFor(source: Source, programme: Programme, unit: Unit): CentreRow[] {
  const districts = new Set(unit.places.map((p) => p[1]));
  const eligibleCentres = new Set(filterWomen(source.women, unit.scope).map((w) => w.centreId));
  const flags = getFlags(source.women, CENTRES, source.grants, source.issues, source.tranches, {
    ...unit.scope, programme,
    partnerIds: [unit.ngoId],
  });
  return CENTRES.filter((c) => c.programme === programme && c.partnerId === unit.ngoId && districts.has(c.districtName) && eligibleCentres.has(c.id)).map(
    (centre) => {
      const rows = filterWomen(source.women, { ...unit.scope, programme, partnerIds: [unit.ngoId], centreId: centre.id });
      const series = seriesFor(rows, figuresFor(rows, programme), programme);
      const officers = FIELD_OFFICERS.filter((o) => o.centreId === centre.id).map((o) => o.name);
      const share = (result: { status: string; value: number | null }) =>
        result.status === 'ok' ? round(result.value! * 100) : null;
      return {
        id: centre.id,
        centreName: centre.name,
        fieldOfficer: officers.length > 2 ? `${officers.slice(0, 2).join(', ')} +${officers.length - 2}` : officers.join(', '),
        womenCount: rows.length,
        openFlags: flags.filter((f) => f.centreId === centre.id).length,
        v1M0: series[0].m0,
        v1M6: series[0].m6,
        v2M6: series[1].m6,
        v3M6: series[2].m6,
        completionPct: share(getShareOfWomen(rows.filter((w) => w.completed !== null), (w) => w.completed === true)),
        followUpPct: share(getFollowUpCoverage(rows)),
      };
    }
  );
}

/** Whole-programme figures the budget simulator starts from. */
export function simulatorRows(source: Source, programme: Programme) {
  return partnersOf(source, programme).map((partnerId) => {
    const unit = toUnit(source, programme, NO_FILTERS, partnerId);
    return {
      unit,
      crore: Math.round((unit.grant! / 10_000_000) * 10) / 10,
      cost: unit.costPerSuccess!,
      extraMonthly: programme === 'micro-skilling' ? gain(unit.series[0]) : null,
    };
  });
}

export function formatValue(value: number | null, format: 'inr' | 'pct' | 'pts' | '%'): string {
  if (value === null) return '—';
  if (format === 'inr') {
    const n = Math.round(value);
    return `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN')}`;
  }
  // One decimal, as on Pulse and Programmes
  const n = value.toFixed(1);
  return format === 'pts' ? `${n} pts` : `${n}%`;
}

export function formatDelta(value: number | null, format: 'inr' | 'pct'): string {
  if (value === null) return '—';
  const n = format === 'inr' ? Math.round(value) : round(value);
  const sign = n > 0 ? '+' : n < 0 ? '−' : '±';
  return format === 'inr' ? `${sign}₹${Math.abs(n).toLocaleString('en-IN')}` : `${sign}${Math.abs(n).toFixed(1)} pts`;
}

export function formatCrore(rupees: number): string {
  return `₹${(rupees / 10_000_000).toFixed(1)} Cr`;
}

export function toCsv(rows: (string | number | null)[][]): string {
  return rows
    .map((row) => row.map((cell) => `"${String(cell ?? 'Not available').replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
}
