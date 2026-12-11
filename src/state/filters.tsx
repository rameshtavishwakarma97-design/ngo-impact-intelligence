import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  type CohortNumber,
  PARTNERS,
  type PartnerId,
  type ProgrammeId,
  SEED,
  TRADES,
  type Trade,
} from '../data/config';
import { generateWomen, type AgeBand, type Woman } from '../data/generate';
import type { IncomeBandFilter, PulseFilters } from '../data/metrics';
import { BATCHES, BLOCKS, CENTRES, DISTRICTS, STATES } from '../data/reference';

export type PlaceLevel = 'india' | 'state' | 'district' | 'block' | 'centre' | 'batch';

export interface ResolvedPlace {
  raw: string | null;
  level: PlaceLevel;
  label: string;
  stateId: string | null;
  districtId: string | null;
  blockId: string | null;
  centreId: string | null;
  batchId: string | null;
}

export interface BreadcrumbItem {
  place: string | null;
  label: string;
  level: PlaceLevel;
}

export interface FilterState {
  programme: 'all' | ProgrammeId;
  partnerIds: PartnerId[];
  cohorts: CohortNumber[];
  trade: Trade | null;
  incomeBand: IncomeBandFilter | null;
  ageBand: AgeBand | null;
  hasSmartphone: boolean | null;
}

export const DEFAULT_FILTER_STATE: FilterState = {
  programme: 'all',
  partnerIds: [],
  cohorts: [],
  trade: null,
  incomeBand: null,
  ageBand: null,
  hasSmartphone: null,
};

const VALID_PARTNERS = new Set<string>(Object.keys(PARTNERS));
const VALID_TRADES = new Set<string>(TRADES);
const VALID_INCOMES = new Set<string>(['below_4000', '4000_6000', 'above_6000']);
const VALID_AGES = new Set<string>(['18-25', '26-35', '36-45', '46+']);

export function resolvePlace(place: string | null | undefined): ResolvedPlace {
  if (!place) {
    return {
      raw: null,
      level: 'india',
      label: 'India',
      stateId: null,
      districtId: null,
      blockId: null,
      centreId: null,
      batchId: null,
    };
  }

  const state = STATES.find((s) => s.id === place);
  if (state) {
    return {
      raw: state.id,
      level: 'state',
      label: state.name,
      stateId: state.id,
      districtId: null,
      blockId: null,
      centreId: null,
      batchId: null,
    };
  }

  const district = DISTRICTS.find((d) => d.id === place);
  if (district) {
    return {
      raw: district.id,
      level: 'district',
      label: district.name,
      stateId: district.stateId,
      districtId: district.id,
      blockId: null,
      centreId: null,
      batchId: null,
    };
  }

  const block = BLOCKS.find((b) => b.id === place && !b.isUnreached);
  if (block) {
    return {
      raw: block.id,
      level: 'block',
      label: block.name,
      stateId: block.stateId,
      districtId: block.districtId,
      blockId: block.id,
      centreId: null,
      batchId: null,
    };
  }

  const centre = CENTRES.find((c) => c.id === place);
  if (centre) {
    return {
      raw: centre.id,
      level: 'centre',
      label: centre.name,
      stateId: centre.stateId,
      districtId: centre.districtId,
      blockId: centre.blockId,
      centreId: centre.id,
      batchId: null,
    };
  }

  const batch = BATCHES.find((b) => b.id === place);
  if (batch) {
    return {
      raw: batch.id,
      level: 'batch',
      label: batch.name,
      stateId: batch.stateId,
      districtId: batch.districtId,
      blockId: batch.blockId,
      centreId: batch.centreId,
      batchId: batch.id,
    };
  }

  return {
    raw: null,
    level: 'india',
    label: 'India',
    stateId: null,
    districtId: null,
    blockId: null,
    centreId: null,
    batchId: null,
  };
}

export function getBreadcrumbsForPlace(place: string | null | undefined): BreadcrumbItem[] {
  const resolved = resolvePlace(place);
  const crumbs: BreadcrumbItem[] = [{ place: null, label: 'India', level: 'india' }];

  if (resolved.stateId) {
    const s = STATES.find((item) => item.id === resolved.stateId);
    if (s) crumbs.push({ place: s.id, label: s.name, level: 'state' });
  }
  if (resolved.districtId) {
    const d = DISTRICTS.find((item) => item.id === resolved.districtId);
    if (d) crumbs.push({ place: d.id, label: d.name, level: 'district' });
  }
  if (resolved.blockId) {
    const b = BLOCKS.find((item) => item.id === resolved.blockId);
    if (b) crumbs.push({ place: b.id, label: b.name, level: 'block' });
  }
  if (resolved.centreId) {
    const c = CENTRES.find((item) => item.id === resolved.centreId);
    if (c) crumbs.push({ place: c.id, label: c.name, level: 'centre' });
  }
  if (resolved.batchId) {
    const bat = BATCHES.find((item) => item.id === resolved.batchId);
    if (bat) crumbs.push({ place: bat.id, label: bat.name, level: 'batch' });
  }

  return crumbs;
}

export function combinePlaceAndFilters(
  place: string | null | undefined,
  filters: FilterState
): PulseFilters {
  const resolved = resolvePlace(place);
  return {
    programme: filters.programme,
    state: resolved.stateId,
    district: resolved.districtId,
    block: resolved.blockId,
    centreId: resolved.centreId,
    batchId: resolved.batchId,
    partnerIds: filters.partnerIds,
    cohorts: filters.cohorts,
    trade: filters.programme === 'literacy' ? null : filters.trade,
    incomeBand: filters.incomeBand,
    ageBand: filters.ageBand,
    hasSmartphone: filters.hasSmartphone,
  };
}

export type PulseView = 'map' | 'table' | 'attention';

export interface NgoViewState {
  mode?: 'across' | 'self';
  unit?: string;
  area?: string;
  none?: boolean;
  lens?: 'range' | 'net' | 'checkpoints';
  view?: 'matrix' | 'cost' | 'simulator';
  reference?: 'control' | 'portfolio';
  time?: 'pair' | 'checkpoints';
}

interface ParsedUrlState {
  ngoState?: NgoViewState;
  screen: string;
  place: string | null;
  view: PulseView | null;
  filters: FilterState;
  /** The NGO opened on NGO Partners. */
  ngo?: PartnerId | null;
  /** NGO Partners: the NGOs and district grants chosen to show (none means all NGOs). */
  compare?: (string | null)[];
}

const VALID_VIEWS = new Set<string>(['map', 'table', 'attention']);

export function parseUrlState(search: string, hash = ''): ParsedUrlState {
  const params = new URLSearchParams(search);
  const hashScreen = hash ? hash.replace('#', '') : '';
  const screen = params.get('screen') || hashScreen || 'geographic';
  const resolvedPlace = resolvePlace(params.get('place'));
  const viewRaw = params.get('view');
  const view: PulseView | null = viewRaw && VALID_VIEWS.has(viewRaw) ? (viewRaw as PulseView) : null;

  const progParam = params.get('programme');
  const programme: FilterState['programme'] =
    progParam === 'micro-skilling' || progParam === 'literacy' ? progParam : 'all';

  const partnerRaw = params.get('partner');
  const partnerIds: PartnerId[] = partnerRaw
    ? (Array.from(
        new Set(partnerRaw.split(',').filter((id) => VALID_PARTNERS.has(id)))
      ) as PartnerId[])
    : [];

  const cohortRaw = params.get('cohort');
  const cohorts: CohortNumber[] = cohortRaw
    ? (Array.from(
        new Set(
          cohortRaw
            .split(',')
            .map((v) => Number(v))
            .filter((n) => n === 1 || n === 2 || n === 3)
        )
      ).sort((a, b) => a - b) as CohortNumber[])
    : [];

  const tradeRaw = params.get('trade');
  const trade: Trade | null =
    programme !== 'literacy' && tradeRaw && VALID_TRADES.has(tradeRaw) ? (tradeRaw as Trade) : null;

  const incomeRaw = params.get('income');
  const incomeBand: IncomeBandFilter | null =
    incomeRaw && VALID_INCOMES.has(incomeRaw) ? (incomeRaw as IncomeBandFilter) : null;

  const ageRaw = params.get('age');
  const ageBand: AgeBand | null = ageRaw && VALID_AGES.has(ageRaw) ? (ageRaw as AgeBand) : null;

  const smartphoneRaw = params.get('smartphone');
  const hasSmartphone: boolean | null =
    smartphoneRaw === 'yes' ? true : smartphoneRaw === 'no' ? false : null;

  const ngoParam = params.get('ngo');
  const ngo = ngoParam && ngoParam in PARTNERS ? (ngoParam as PartnerId) : null;

  return {
    screen,
    ngoState: {
      mode: params.get('ngoMode') === 'self' ? 'self' : 'across',
      unit: params.get('ngoUnit') ?? '',
      area: params.get('ngoArea') ?? 'all',
      none: params.get('ngoNone') === '1',
      lens: params.get('ngoLens') === 'net' ? 'net' : params.get('ngoLens') === 'checkpoints' ? 'checkpoints' : 'range',
      view: params.get('ngoView') === 'cost' ? 'cost' : params.get('ngoView') === 'simulator' ? 'simulator' : 'matrix',
      reference: params.get('ngoRef') === 'portfolio' ? 'portfolio' : 'control',
      time: params.get('ngoTime') === 'checkpoints' ? 'checkpoints' : 'pair',
    },
    ngo,
    compare: (params.get('cmp') ?? '').split(',').slice(0, 4).map((key) => key || null),
    place: resolvedPlace.raw,
    view,
    filters: {
      programme,
      partnerIds,
      cohorts,
      trade,
      incomeBand,
      ageBand,
      hasSmartphone,
    },
  };
}

export function serializeUrlState(state: ParsedUrlState): string {
  const params = new URLSearchParams();
  if (state.screen) {
    params.set('screen', state.screen);
  }
  if (state.place) {
    params.set('place', state.place);
  }
  if (state.view) {
    params.set('view', state.view);
  }
  if (state.screen === 'ngo' && state.ngo) {
    params.set('ngo', state.ngo);
  }
  if (state.screen === 'ngo' && state.compare?.some(Boolean)) {
    params.set('cmp', state.compare.map((key) => key ?? '').join(','));
  }
  if (state.screen === 'ngo' && state.ngoState) {
    const v = state.ngoState;
    if (v.mode === 'self') params.set('ngoMode', 'self');
    if (v.unit) params.set('ngoUnit', v.unit);
    if (v.area && v.area !== 'all') params.set('ngoArea', v.area);
    if (v.none) params.set('ngoNone', '1');
    if (v.lens && v.lens !== 'range') params.set('ngoLens', v.lens);
    if (v.view && v.view !== 'matrix') params.set('ngoView', v.view);
    if (v.reference === 'portfolio') params.set('ngoRef', 'portfolio');
    if (v.time === 'checkpoints') params.set('ngoTime', 'checkpoints');
  }
  if (state.filters.programme !== 'all') {
    params.set('programme', state.filters.programme);
  }
  if (state.filters.partnerIds.length > 0) {
    params.set('partner', [...state.filters.partnerIds].sort().join(','));
  }
  if (state.filters.cohorts.length > 0) {
    params.set('cohort', [...state.filters.cohorts].sort((a, b) => a - b).join(','));
  }
  if (state.filters.trade && state.filters.programme !== 'literacy') {
    params.set('trade', state.filters.trade);
  }
  if (state.filters.incomeBand) {
    params.set('income', state.filters.incomeBand);
  }
  if (state.filters.ageBand) {
    params.set('age', state.filters.ageBand);
  }
  if (state.filters.hasSmartphone !== null) {
    params.set('smartphone', state.filters.hasSmartphone ? 'yes' : 'no');
  }

  const query = params.toString();
  return query ? `?${query}` : window.location.pathname;
}

export interface FiltersContextValue {
  ngoState: NgoViewState;
  updateNgoState: (patch: NgoViewState, scope?: { filters?: Partial<FilterState>; place?: string | null }) => void;
  screen: string;
  setScreen: (screen: string) => void;
  place: string | null;
  view: PulseView;
  setView: (view: PulseView) => void;
  resolvedPlace: ResolvedPlace;
  breadcrumbs: BreadcrumbItem[];
  filters: FilterState;
  pulseFilters: PulseFilters;
  hasActiveFilters: boolean;
  drillToPlace: (nextPlace: string | null, nextView?: PulseView) => void;
  updateFilters: (patch: Partial<FilterState>) => void;
  togglePartner: (partnerId: PartnerId) => void;
  toggleCohort: (cohort: CohortNumber) => void;
  resetFilters: () => void;
  women: Woman[] | null;
  isLoadingWomen: boolean;
  ngo: PartnerId | null;
  openNgo: (partnerId: PartnerId | null) => void;
  compare: (string | null)[];
  setCompare: (compare: (string | null)[]) => void;
  /** Another tab, narrowed to one NGO and place, as a single history entry. */
  openIn: (screen: string, target: { partnerId: PartnerId; place: string | null; view?: PulseView }) => void;
}

const FiltersContext = createContext<FiltersContextValue | null>(null);

// Cached once per session in browser memory so 42,850 rows do not re-generate on tab switch
let cachedWomen: Woman[] | null = null;
function getOrGenerateWomen(): Woman[] {
  if (!cachedWomen) {
    cachedWomen = generateWomen(SEED);
  }
  return cachedWomen;
}

export const FiltersProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [urlState, setUrlState] = useState<ParsedUrlState>(() => {
    if (typeof window === 'undefined') {
      return { screen: 'geographic', place: null, view: null, filters: DEFAULT_FILTER_STATE };
    }
    return parseUrlState(window.location.search, window.location.hash);
  });

  const [isNarrowViewport, setIsNarrowViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const onResize = () => setIsNarrowViewport(window.innerWidth < 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const urlStateRef = useRef<ParsedUrlState>(urlState);

  useEffect(() => {
    urlStateRef.current = urlState;
  }, [urlState]);

  const [women, setWomen] = useState<Woman[] | null>(() => cachedWomen);

  useEffect(() => {
    if (women) return;
    // Let initial skeleton frame paint cleanly, then generate deterministically from SEED
    const timer = window.setTimeout(() => {
      setWomen(getOrGenerateWomen());
    }, 0);
    return () => window.clearTimeout(timer);
  }, [women]);

  // Listen to Browser Back / Forward navigation
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseUrlState(window.location.search, window.location.hash);
      urlStateRef.current = parsed;
      setUrlState(parsed);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const commitUrl = useCallback((next: ParsedUrlState, mode: 'push' | 'replace') => {
    urlStateRef.current = next;
    setUrlState(next);
    if (typeof window === 'undefined') return;
    const nextSearch = serializeUrlState(next);
    const targetUrl = nextSearch.startsWith('?')
      ? `${window.location.pathname}${nextSearch}`
      : nextSearch;
    if (mode === 'push') {
      window.history.pushState(null, '', targetUrl);
    } else {
      window.history.replaceState(null, '', targetUrl);
    }
  }, []);

  const updateNgoState: FiltersContextValue['updateNgoState'] = useCallback((patch, scope = {}) => {
    const prev = urlStateRef.current;
    commitUrl({
      ...prev,
      ngoState: { ...prev.ngoState, ...patch },
      place: scope.place === undefined ? prev.place : resolvePlace(scope.place).raw,
      filters: { ...prev.filters, ...scope.filters },
    }, 'push');
  }, [commitUrl]);

  const setScreen = useCallback(
    (nextScreen: string) => {
      const prev = urlStateRef.current;
      if (prev.screen === nextScreen) return;
      commitUrl({ ...prev, screen: nextScreen, ngo: null, ngoState: nextScreen === 'ngo' ? {} : prev.ngoState }, 'push');
    },
    [commitUrl]
  );

  // Drilling adds a history entry (pushState)
  const drillToPlace = useCallback(
    (nextPlace: string | null, nextView?: PulseView) => {
      const prev = urlStateRef.current;
      const normalized = resolvePlace(nextPlace).raw;
      const resolvedNextView = nextView ?? prev.view;
      if (prev.place === normalized && prev.view === resolvedNextView) return;
      commitUrl({ ...prev, place: normalized, view: resolvedNextView }, 'push');
    },
    [commitUrl]
  );

  const openNgo = useCallback(
    (partnerId: PartnerId | null) => {
      commitUrl({ ...urlStateRef.current, ngo: partnerId }, 'push');
    },
    [commitUrl]
  );

  const setCompare = useCallback(
    (compare: (string | null)[]) => commitUrl({ ...urlStateRef.current, compare }, 'replace'),
    [commitUrl]
  );

  const openIn = useCallback<FiltersContextValue['openIn']>(
    (screen, { partnerId, place, view }) => {
      const prev = urlStateRef.current;
      commitUrl(
        {
          ...prev,
          screen,
          ngoState: {},
          ngo: null,
          place: resolvePlace(place).raw,
          view: view ?? prev.view,
          filters: { ...prev.filters, partnerIds: [partnerId] },
        },
        'push'
      );
    },
    [commitUrl]
  );

  const setView = useCallback(
    (nextView: PulseView) => {
      const prev = urlStateRef.current;
      if (prev.view === nextView) return;
      commitUrl({ ...prev, view: nextView }, 'push');
    },
    [commitUrl]
  );

  // Changing filters replaces the current history entry (replaceState)
  const updateFilters = useCallback(
    (patch: Partial<FilterState>) => {
      const prev = urlStateRef.current;
      const mergedProgramme = patch.programme ?? prev.filters.programme;
      const mergedTrade =
        mergedProgramme === 'literacy'
          ? null
          : patch.trade !== undefined
          ? patch.trade
          : prev.filters.trade;
      const nextFilters: FilterState = {
        ...prev.filters,
        ...patch,
        programme: mergedProgramme,
        trade: mergedTrade,
      };
      commitUrl({ ...prev, filters: nextFilters }, 'replace');
    },
    [commitUrl]
  );

  const togglePartner = useCallback(
    (partnerId: PartnerId) => {
      const prev = urlStateRef.current;
      const exists = prev.filters.partnerIds.includes(partnerId);
      const nextPartners = exists
        ? prev.filters.partnerIds.filter((id) => id !== partnerId)
        : [...prev.filters.partnerIds, partnerId];
      commitUrl(
        {
          ...prev,
          filters: { ...prev.filters, partnerIds: nextPartners },
        },
        'replace'
      );
    },
    [commitUrl]
  );

  const toggleCohort = useCallback(
    (cohort: CohortNumber) => {
      const prev = urlStateRef.current;
      const exists = prev.filters.cohorts.includes(cohort);
      const nextCohorts = (exists
        ? prev.filters.cohorts.filter((c) => c !== cohort)
        : [...prev.filters.cohorts, cohort]
      ).sort((a, b) => a - b) as CohortNumber[];
      commitUrl(
        {
          ...prev,
          filters: { ...prev.filters, cohorts: nextCohorts },
        },
        'replace'
      );
    },
    [commitUrl]
  );

  const resetFilters = useCallback(() => {
    const prev = urlStateRef.current;
    commitUrl({ ...prev, filters: DEFAULT_FILTER_STATE }, 'replace');
  }, [commitUrl]);

  const resolvedPlace = useMemo(() => resolvePlace(urlState.place), [urlState.place]);
  const breadcrumbs = useMemo(() => getBreadcrumbsForPlace(urlState.place), [urlState.place]);
  const pulseFilters = useMemo(
    () => combinePlaceAndFilters(urlState.place, urlState.filters),
    [urlState.place, urlState.filters]
  );

  const hasActiveFilters = useMemo(
    () =>
      urlState.filters.programme !== 'all' ||
      urlState.filters.partnerIds.length > 0 ||
      urlState.filters.cohorts.length > 0 ||
      urlState.filters.trade !== null ||
      urlState.filters.incomeBand !== null ||
      urlState.filters.ageBand !== null ||
      urlState.filters.hasSmartphone !== null,
    [urlState.filters]
  );

  const activeView: PulseView = urlState.view ?? (isNarrowViewport ? 'table' : 'map');

  const value: FiltersContextValue = {
    screen: urlState.screen,
    ngoState: urlState.ngoState ?? {},
    updateNgoState,
    setScreen,
    ngo: urlState.ngo ?? null,
    openNgo,
    openIn,
    compare: urlState.compare ?? [],
    setCompare,
    place: urlState.place,
    view: activeView,
    setView,
    resolvedPlace,
    breadcrumbs,
    filters: urlState.filters,
    pulseFilters,
    hasActiveFilters,
    drillToPlace,
    updateFilters,
    togglePartner,
    toggleCohort,
    resetFilters,
    women,
    isLoadingWomen: women === null,
  };

  return <FiltersContext.Provider value={value}>{children}</FiltersContext.Provider>;
};

export function useFilters(): FiltersContextValue {
  const ctx = useContext(FiltersContext);
  if (!ctx) {
    throw new Error('useFilters must be used inside FiltersProvider');
  }
  return ctx;
}
