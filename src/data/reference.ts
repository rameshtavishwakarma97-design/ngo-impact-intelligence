import {
  type CohortNumber,
  type PartnerId,
  type ProgrammeId,
  AS_OF,
  FOLLOWUP_GRACE_DAYS,
  M6_OFFSET_DAYS,
  addDaysUtc,
  INR_PER_CR,
} from './config';

// ─── 6.3 COHORTS ─────────────────────────────────────────────────────────────

export interface CohortMeta {
  cohort: CohortNumber;
  share: number;
  enrolledWindow: string;
  intakeStartDate: string;
  intakeEndDate: string;
  trainingEndDate: string;
  m3Date: string;
  m6DueDate: string;
  graceEndDate: string;
  stateOnAsOf: string;
}

function buildCohortMeta(
  cohort: CohortNumber,
  share: number,
  enrolledWindow: string,
  intakeStartDate: string,
  intakeEndDate: string,
  trainingEndDate: string,
  m3Date: string,
  stateOnAsOf: string
): CohortMeta {
  const m6DueDate = addDaysUtc(trainingEndDate, M6_OFFSET_DAYS);
  const graceEndDate = addDaysUtc(m6DueDate, FOLLOWUP_GRACE_DAYS);
  return {
    cohort,
    share,
    enrolledWindow,
    intakeStartDate,
    intakeEndDate,
    trainingEndDate,
    m3Date,
    m6DueDate,
    graceEndDate,
    stateOnAsOf,
  };
}

export const COHORTS: Record<CohortNumber, CohortMeta> = {
  1: buildCohortMeta(
    1,
    0.50,
    'Aug–Sep 2025',
    '2025-08-05',
    '2025-09-25',
    '2026-01-31',
    '2026-04-30',
    '6-month follow-up due'
  ),
  2: buildCohortMeta(
    2,
    0.30,
    'Apr–May 2026',
    '2026-04-05',
    '2026-05-25',
    '2026-08-31',
    '2026-11-26',
    '3-month round done, 6-month not due'
  ),
  3: buildCohortMeta(
    3,
    0.20,
    'Oct–Nov 2026',
    '2026-10-05',
    '2026-11-24',
    '2027-01-31',
    '2027-04-30',
    'In training, intake data only'
  ),
};

// ─── 6.1 PLACE HIERARCHY ─────────────────────────────────────────────────────

export interface StateRecord {
  id: string;
  code: string;
  name: string;
}

export interface DistrictRecord {
  id: string;
  code: string;
  stateId: string;
  stateName: string;
  name: string;
}

export interface BlockRecord {
  id: string;
  stateId: string;
  districtId: string;
  districtName: string;
  name: string;
  isCityZone: boolean;
  isUnreached: boolean;
  unreachedEstimate: number | null; // Estimate count for unreached blocks only
  lat: number | null; // Own coordinate for unreached blocks; reached blocks average centre coords
  lng: number | null;
}

export interface CentreRecord {
  id: string;
  name: string;
  partnerId: PartnerId;
  programme: ProgrammeId;
  stateId: string;
  stateName: string;
  districtId: string;
  districtName: string;
  blockId: string;
  blockName: string;
  lat: number;
  lng: number;
  enrolled: number;
  lastSyncDate: string; // Planted problem: one centre has 16 days before AS_OF (2026-11-14)
}

export interface FieldOfficerRecord {
  id: string;
  name: string;
  centreId: string;
  partnerId: PartnerId;
}

export interface BatchRecord {
  id: string;
  name: string;
  cohort: CohortNumber;
  partnerId: PartnerId;
  programme: ProgrammeId;
  stateId: string;
  districtId: string;
  blockId: string;
  centreId: string;
  officerId: string;
  enrolled: number; // Strictly 30 to 40 women
}

export const STATES: StateRecord[] = [
  { id: 'mh', code: 'MH', name: 'Maharashtra' },
  { id: 'mp', code: 'MP', name: 'Madhya Pradesh' },
  { id: 'tn', code: 'TN', name: 'Tamil Nadu' },
];

export const DISTRICTS: DistrictRecord[] = [
  { id: 'mh/pune', code: 'PUN', stateId: 'mh', stateName: 'Maharashtra', name: 'Pune' },
  { id: 'mh/thane', code: 'THA', stateId: 'mh', stateName: 'Maharashtra', name: 'Thane' },
  { id: 'mh/nashik', code: 'NAS', stateId: 'mh', stateName: 'Maharashtra', name: 'Nashik' },
  { id: 'mp/chhindwara', code: 'CHH', stateId: 'mp', stateName: 'Madhya Pradesh', name: 'Chhindwara' },
  { id: 'mp/jabalpur', code: 'JAB', stateId: 'mp', stateName: 'Madhya Pradesh', name: 'Jabalpur' },
  { id: 'tn/coimbatore', code: 'COI', stateId: 'tn', stateName: 'Tamil Nadu', name: 'Coimbatore' },
];

export const BLOCKS: BlockRecord[] = [
  // Pune reached blocks / city zones
  { id: 'mh/pune/pune-city', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Pune City', isCityZone: true, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mh/pune/pimpri-chinchwad', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Pimpri-Chinchwad', isCityZone: true, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mh/pune/khed', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Khed', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mh/pune/baramati', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Baramati', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mh/pune/shirur', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Shirur', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  // Pune unreached blocks (CANONICAL_SERVICE_GAP_BLOCKS coordinates)
  { id: 'mh/pune/velhe', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Velhe', isCityZone: false, isUnreached: true, unreachedEstimate: 1850, lat: 18.2974, lng: 73.6352 },
  { id: 'mh/pune/junnar', stateId: 'mh', districtId: 'mh/pune', districtName: 'Pune', name: 'Junnar', isCityZone: false, isUnreached: true, unreachedEstimate: 2200, lat: 19.2089, lng: 73.8757 },

  // Thane reached block
  { id: 'mh/thane/thane', stateId: 'mh', districtId: 'mh/thane', districtName: 'Thane', name: 'Thane', isCityZone: true, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },

  // Nashik reached blocks
  { id: 'mh/nashik/igatpuri', stateId: 'mh', districtId: 'mh/nashik', districtName: 'Nashik', name: 'Igatpuri', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mh/nashik/sinnar', stateId: 'mh', districtId: 'mh/nashik', districtName: 'Nashik', name: 'Sinnar', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },

  // Chhindwara reached + unreached blocks
  { id: 'mp/chhindwara/tamia', stateId: 'mp', districtId: 'mp/chhindwara', districtName: 'Chhindwara', name: 'Tamia', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mp/chhindwara/parasia', stateId: 'mp', districtId: 'mp/chhindwara', districtName: 'Chhindwara', name: 'Parasia', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mp/chhindwara/harrai', stateId: 'mp', districtId: 'mp/chhindwara', districtName: 'Chhindwara', name: 'Harrai', isCityZone: false, isUnreached: true, unreachedEstimate: 1400, lat: 22.6167, lng: 79.2167 },

  // Jabalpur reached blocks
  { id: 'mp/jabalpur/patan', stateId: 'mp', districtId: 'mp/jabalpur', districtName: 'Jabalpur', name: 'Patan', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'mp/jabalpur/sihora', stateId: 'mp', districtId: 'mp/jabalpur', districtName: 'Jabalpur', name: 'Sihora', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },

  // Coimbatore reached + unreached blocks
  { id: 'tn/coimbatore/coimbatore-city', stateId: 'tn', districtId: 'tn/coimbatore', districtName: 'Coimbatore', name: 'Coimbatore City', isCityZone: true, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'tn/coimbatore/pollachi', stateId: 'tn', districtId: 'tn/coimbatore', districtName: 'Coimbatore', name: 'Pollachi', isCityZone: false, isUnreached: false, unreachedEstimate: null, lat: null, lng: null },
  { id: 'tn/coimbatore/valparai', stateId: 'tn', districtId: 'tn/coimbatore', districtName: 'Coimbatore', name: 'Valparai', isCityZone: false, isUnreached: true, unreachedEstimate: 1150, lat: 10.3270, lng: 76.9554 },
];

export const CENTRES: CentreRecord[] = [
  // Pratham Foundation (Pune · 6 centres · 9,200 women)
  { id: 'cnt-pratham-kothrud', name: 'Kothrud Centre', partnerId: 'pratham', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pune-city', blockName: 'Pune City', lat: 18.5074, lng: 73.8077, enrolled: 2100, lastSyncDate: '2026-11-29' },
  { id: 'cnt-pratham-hadapsar', name: 'Hadapsar Centre', partnerId: 'pratham', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pune-city', blockName: 'Pune City', lat: 18.5089, lng: 73.9260, enrolled: 1850, lastSyncDate: '2026-11-28' },
  { id: 'cnt-pratham-sinhagad', name: 'Sinhagad Rd Centre', partnerId: 'pratham', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pune-city', blockName: 'Pune City', lat: 18.4772, lng: 73.8253, enrolled: 1450, lastSyncDate: '2026-11-29' },
  { id: 'cnt-pratham-shivajinagar', name: 'Shivajinagar Centre', partnerId: 'pratham', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pune-city', blockName: 'Pune City', lat: 18.5308, lng: 73.8475, enrolled: 1300, lastSyncDate: '2026-11-28' },
  { id: 'cnt-pratham-pcmc', name: 'Pimpri-Chinchwad Centre', partnerId: 'pratham', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pimpri-chinchwad', blockName: 'Pimpri-Chinchwad', lat: 18.6298, lng: 73.7997, enrolled: 1350, lastSyncDate: '2026-11-27' },
  { id: 'cnt-pratham-wakad', name: 'Wakad Centre', partnerId: 'pratham', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pimpri-chinchwad', blockName: 'Pimpri-Chinchwad', lat: 18.5987, lng: 73.7688, enrolled: 1150, lastSyncDate: '2026-11-28' },

  // Smile Foundation (Coimbatore · 2 centres · 7,600 women)
  { id: 'cnt-smile-peelamedu', name: 'Peelamedu Textile Hub', partnerId: 'smile', programme: 'micro-skilling', stateId: 'tn', stateName: 'Tamil Nadu', districtId: 'tn/coimbatore', districtName: 'Coimbatore', blockId: 'tn/coimbatore/coimbatore-city', blockName: 'Coimbatore City', lat: 11.0283, lng: 77.0273, enrolled: 4200, lastSyncDate: '2026-11-28' },
  // Planted problem (Section 6.4): One centre with no data for 16 days before AS_OF (2026-11-30) -> 2026-11-14
  { id: 'cnt-smile-pollachi', name: 'Pollachi Agro-Enterprise Centre', partnerId: 'smile', programme: 'micro-skilling', stateId: 'tn', stateName: 'Tamil Nadu', districtId: 'tn/coimbatore', districtName: 'Coimbatore', blockId: 'tn/coimbatore/pollachi', blockName: 'Pollachi', lat: 10.6583, lng: 77.0085, enrolled: 3400, lastSyncDate: addDaysUtc(AS_OF, -16) },

  // Smile Foundation (Pune · 2 centres · 2,500 women)
  { id: 'cnt-smile-baramati', name: 'Baramati Cluster Hub', partnerId: 'smile', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/baramati', blockName: 'Baramati', lat: 18.1517, lng: 74.5768, enrolled: 1400, lastSyncDate: '2026-11-27' },
  { id: 'cnt-smile-shirur', name: 'Shirur Rural Hub', partnerId: 'smile', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/shirur', blockName: 'Shirur', lat: 18.8271, lng: 74.3752, enrolled: 1100, lastSyncDate: '2026-11-26' },

  // Partner D (magic-bus, Thane · 2 centres · 3,800 women)
  { id: 'cnt-magicbus-kalwa', name: 'Kalwa Tailoring Hub', partnerId: 'magic-bus', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/thane', districtName: 'Thane', blockId: 'mh/thane/thane', blockName: 'Thane', lat: 19.1981, lng: 72.9996, enrolled: 2200, lastSyncDate: '2026-11-25' },
  { id: 'cnt-magicbus-mumbra', name: 'Mumbra Outreach Centre', partnerId: 'magic-bus', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/thane', districtName: 'Thane', blockId: 'mh/thane/thane', blockName: 'Thane', lat: 19.1760, lng: 73.0229, enrolled: 1600, lastSyncDate: '2026-11-27' },

  // Partner D (magic-bus, Pune · 2 centres · 1,400 women)
  { id: 'cnt-magicbus-chakan', name: 'Chakan Industrial Belt', partnerId: 'magic-bus', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/khed', blockName: 'Khed', lat: 18.7606, lng: 73.8636, enrolled: 800, lastSyncDate: '2026-11-28' },
  { id: 'cnt-magicbus-bhosari', name: 'Bhosari Cluster Centre', partnerId: 'magic-bus', programme: 'micro-skilling', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/pune', districtName: 'Pune', blockId: 'mh/pune/pimpri-chinchwad', blockName: 'Pimpri-Chinchwad', lat: 18.6279, lng: 73.8482, enrolled: 600, lastSyncDate: '2026-11-28' },

  // Goonj (Chhindwara · 2 centres · 3,900 women)
  { id: 'cnt-goonj-tamia', name: 'Tamia Rural Centre', partnerId: 'goonj', programme: 'micro-skilling', stateId: 'mp', stateName: 'Madhya Pradesh', districtId: 'mp/chhindwara', districtName: 'Chhindwara', blockId: 'mp/chhindwara/tamia', blockName: 'Tamia', lat: 22.3456, lng: 78.6650, enrolled: 2100, lastSyncDate: '2026-11-28' },
  { id: 'cnt-goonj-parasia', name: 'Parasia Hub', partnerId: 'goonj', programme: 'micro-skilling', stateId: 'mp', stateName: 'Madhya Pradesh', districtId: 'mp/chhindwara', districtName: 'Chhindwara', blockId: 'mp/chhindwara/parasia', blockName: 'Parasia', lat: 22.1995, lng: 78.7586, enrolled: 1800, lastSyncDate: '2026-11-27' },

  // Educate Girls (Jabalpur · 2 centres · 8,100 women)
  { id: 'cnt-educategirls-patan', name: 'Patan Block Centre', partnerId: 'educate-girls', programme: 'literacy', stateId: 'mp', stateName: 'Madhya Pradesh', districtId: 'mp/jabalpur', districtName: 'Jabalpur', blockId: 'mp/jabalpur/patan', blockName: 'Patan', lat: 23.2839, lng: 79.6606, enrolled: 4500, lastSyncDate: '2026-11-28' },
  { id: 'cnt-educategirls-sihora', name: 'Sihora Rural Centre', partnerId: 'educate-girls', programme: 'literacy', stateId: 'mp', stateName: 'Madhya Pradesh', districtId: 'mp/jabalpur', districtName: 'Jabalpur', blockId: 'mp/jabalpur/sihora', blockName: 'Sihora', lat: 23.4856, lng: 80.1042, enrolled: 3600, lastSyncDate: '2026-11-27' },

  // Room to Read (Nashik · 2 centres · 6,350 women)
  { id: 'cnt-roomtoread-igatpuri', name: 'Igatpuri Cluster Centre', partnerId: 'room-to-read', programme: 'literacy', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/nashik', districtName: 'Nashik', blockId: 'mh/nashik/igatpuri', blockName: 'Igatpuri', lat: 19.6956, lng: 73.5626, enrolled: 3450, lastSyncDate: '2026-11-29' },
  { id: 'cnt-roomtoread-sinnar', name: 'Sinnar Block Centre', partnerId: 'room-to-read', programme: 'literacy', stateId: 'mh', stateName: 'Maharashtra', districtId: 'mh/nashik', districtName: 'Nashik', blockId: 'mh/nashik/sinnar', blockName: 'Sinnar', lat: 19.8450, lng: 73.9978, enrolled: 2900, lastSyncDate: '2026-11-27' },
];

// Deterministic partitioning of N >= 90 women into batches strictly of size 30..40
function partitionIntoBatches(total: number): number[] {
  const minBatches = Math.ceil(total / 40);
  const maxBatches = Math.floor(total / 30);
  const targetBatches = Math.min(maxBatches, Math.max(minBatches, Math.round(total / 35)));
  const baseSize = Math.floor(total / targetBatches);
  const remainder = total % targetBatches;
  const sizes: number[] = [];
  for (let i = 0; i < targetBatches; i++) {
    sizes.push(i < remainder ? baseSize + 1 : baseSize);
  }
  return sizes;
}

const OFFICER_FIRST_NAMES = [
  'Mithun', 'Sneha', 'Kavitha', 'Arjun', 'Rakesh', 'Deepak', 'Pooja', 'Suresh',
  'Pallavi', 'Nikhil', 'Aarti', 'Rohan', 'Sunita', 'Mahesh', 'Anjali', 'Farhan',
  'Prashant', 'Seema', 'Vandana', 'Komal', 'Meera', 'Vikram', 'Neha', 'Sandeep',
];
const OFFICER_LAST_INITIALS = ['K.', 'D.', 'N.', 'P.', 'S.', 'C.', 'T.', 'W.', 'J.', 'B.', 'G.', 'M.'];

function generateOfficersAndBatches(): {
  officers: FieldOfficerRecord[];
  batches: BatchRecord[];
} {
  const officers: FieldOfficerRecord[] = [];
  const batches: BatchRecord[] = [];
  const cohortList: CohortNumber[] = [1, 2, 3];

  CENTRES.forEach((centre, cIdx) => {
    // 4 officers per centre (deterministic IDs so planted problems target first officer cleanly)
    const centreOfficers: FieldOfficerRecord[] = [];
    for (let o = 0; o < 4; o++) {
      const fName = OFFICER_FIRST_NAMES[(cIdx * 4 + o) % OFFICER_FIRST_NAMES.length];
      const lInit = OFFICER_LAST_INITIALS[(cIdx * 3 + o) % OFFICER_LAST_INITIALS.length];
      const off: FieldOfficerRecord = {
        id: `off-${centre.id.replace('cnt-', '')}-${o + 1}`,
        name: `${fName} ${lInit}`,
        centreId: centre.id,
        partnerId: centre.partnerId,
      };
      officers.push(off);
      centreOfficers.push(off);
    }

    for (const cohort of cohortList) {
      const cohortWomen = Math.round(centre.enrolled * COHORTS[cohort].share);
      const batchSizes = partitionIntoBatches(cohortWomen);

      batchSizes.forEach((size, bIdx) => {
        // Assign at Kalwa Cohort 1 first 8 batches (~280 women >= 142) to officer 0 cleanly
        const officerIndex =
          centre.id === 'cnt-magicbus-kalwa' && cohort === 1 && bIdx < 8
            ? 0
            : bIdx % centreOfficers.length;

        batches.push({
          id: `bat-${centre.id.replace('cnt-', '')}-c${cohort}-${String(bIdx + 1).padStart(2, '0')}`,
          name: `${centre.name.replace(/ Centre| Hub/, '')} · C${cohort}-${String(bIdx + 1).padStart(2, '0')}`,
          cohort,
          partnerId: centre.partnerId,
          programme: centre.programme,
          stateId: centre.stateId,
          districtId: centre.districtId,
          blockId: centre.blockId,
          centreId: centre.id,
          officerId: centreOfficers[officerIndex].id,
          enrolled: size,
        });
      });
    }
  });

  return { officers, batches };
}

const generatedHierarchy = generateOfficersAndBatches();
export const FIELD_OFFICERS: FieldOfficerRecord[] = generatedHierarchy.officers;
export const BATCHES: BatchRecord[] = generatedHierarchy.batches;

// ─── 6.2 GRANTS & TRANCHES ───────────────────────────────────────────────────

export interface CohortGrantSplit {
  cohort: CohortNumber;
  committedInr: number;
  releasedInr: number;
  utilisedInr: number;
}

export interface GrantRecord {
  id: string;
  partnerId: PartnerId;
  stateId: string;
  districtId: string;
  districtName: string;
  programme: ProgrammeId;
  enrolledWomen: number;
  committedInr: number;
  releasedInr: number;
  utilisedInr: number; // 65% for educate-girls, 75%..84% for others; always utilised <= released <= committed
  cohorts: Record<CohortNumber, CohortGrantSplit>;
}

export interface TrancheRecord {
  id: string;
  grantId: string;
  partnerId: PartnerId;
  districtId: string;
  programme: ProgrammeId;
  cohort: CohortNumber;
  amountInr: number;
  status: 'released' | 'held' | 'pending';
  date: string;
  note: string;
}

function buildGrant(
  id: string,
  partnerId: PartnerId,
  stateId: string,
  districtId: string,
  districtName: string,
  programme: ProgrammeId,
  enrolledWomen: number,
  committedCr: number,
  releasedCr: number,
  utilisedPctOfCommitted: number
): GrantRecord {
  const committedInr = Math.round(committedCr * INR_PER_CR);
  const releasedInr = Math.round(releasedCr * INR_PER_CR);
  const utilisedInr = Math.round(committedInr * utilisedPctOfCommitted);

  // Committed splits 50/30/20 across cohorts 1, 2, 3
  const c1Comm = Math.round(committedInr * 0.50);
  const c2Comm = Math.round(committedInr * 0.30);
  const c3Comm = committedInr - c1Comm - c2Comm;

  // Cohort 1 is fully released; rest of released spreads over cohorts 2 & 3 in proportion (30:20 = 3:2)
  const c1Rel = c1Comm;
  const remRel = releasedInr - c1Rel;
  const c2Rel = Math.round(remRel * (3 / 5));
  const c3Rel = remRel - c2Rel;

  // Cohort 1 is fully utilised; rest of utilised spreads proportionally over cohorts 2 & 3 (never exceeding released)
  const c1Util = c1Rel;
  const remUtil = utilisedInr - c1Util;
  let c2Util = Math.min(c2Rel, Math.round(remUtil * (3 / 5)));
  let c3Util = remUtil - c2Util;
  if (c3Util > c3Rel) {
    c2Util += c3Util - c3Rel;
    c3Util = c3Rel;
  }

  return {
    id,
    partnerId,
    stateId,
    districtId,
    districtName,
    programme,
    enrolledWomen,
    committedInr,
    releasedInr,
    utilisedInr,
    cohorts: {
      1: { cohort: 1, committedInr: c1Comm, releasedInr: c1Rel, utilisedInr: c1Util },
      2: { cohort: 2, committedInr: c2Comm, releasedInr: c2Rel, utilisedInr: c2Util },
      3: { cohort: 3, committedInr: c3Comm, releasedInr: c3Rel, utilisedInr: c3Util },
    },
  };
}

export const GRANTS: GrantRecord[] = [
  buildGrant('grant-pratham-pune', 'pratham', 'mh', 'mh/pune', 'Pune', 'micro-skilling', 9200, 8.2, 7.8, 0.82),
  buildGrant('grant-smile-coimbatore', 'smile', 'tn', 'tn/coimbatore', 'Coimbatore', 'micro-skilling', 7600, 6.8, 6.5, 0.80),
  buildGrant('grant-smile-pune', 'smile', 'mh', 'mh/pune', 'Pune', 'micro-skilling', 2500, 2.2, 2.1, 0.81),
  buildGrant('grant-magicbus-thane', 'magic-bus', 'mh', 'mh/thane', 'Thane', 'micro-skilling', 3800, 4.4, 4.0, 0.76),
  buildGrant('grant-magicbus-pune', 'magic-bus', 'mh', 'mh/pune', 'Pune', 'micro-skilling', 1400, 1.6, 1.5, 0.80),
  buildGrant('grant-goonj-chhindwara', 'goonj', 'mp', 'mp/chhindwara', 'Chhindwara', 'micro-skilling', 3900, 4.8, 4.5, 0.84),
  // Planted problem (Section 6.4): educate-girls utilised 65% of committed
  buildGrant('grant-educategirls-jabalpur', 'educate-girls', 'mp', 'mp/jabalpur', 'Jabalpur', 'literacy', 8100, 7.5, 6.5, 0.65),
  buildGrant('grant-roomtoread-nashik', 'room-to-read', 'mh', 'mh/nashik', 'Nashik', 'literacy', 6350, 6.5, 5.5, 0.79),
];

function buildTranches(): TrancheRecord[] {
  const list: TrancheRecord[] = [];

  for (const grant of GRANTS) {
    // Released tranches per cohort
    for (const c of [1, 2, 3] as CohortNumber[]) {
      const split = grant.cohorts[c];
      if (split.releasedInr > 0) {
        list.push({
          id: `trn-${grant.id}-c${c}-rel`,
          grantId: grant.id,
          partnerId: grant.partnerId,
          districtId: grant.districtId,
          programme: grant.programme,
          cohort: c,
          amountInr: split.releasedInr,
          status: 'released',
          date: c === 1 ? '2025-08-15' : c === 2 ? '2026-04-15' : '2026-10-15',
          note: `Cohort ${c} released disbursement`,
        });
      }
    }

    // Held vs pending unreleased tranches
    if (grant.id === 'grant-magicbus-thane') {
      // Total unreleased = ₹40 L (₹24 L C2 + ₹16 L C3); ₹35 L held (₹24 L C2 + ₹11 L C3) + ₹5 L pending (C3)
      const c2Held = grant.cohorts[2].committedInr - grant.cohorts[2].releasedInr; // ₹24 L
      const totalHeldTarget = 3_500_000; // ₹35 L
      const c3Held = totalHeldTarget - c2Held; // ₹11 L
      const c3Unreleased = grant.cohorts[3].committedInr - grant.cohorts[3].releasedInr; // ₹16 L
      const c3Pending = c3Unreleased - c3Held; // ₹5 L

      list.push({
        id: 'trn-magicbus-thane-c2-held',
        grantId: grant.id,
        partnerId: 'magic-bus',
        districtId: 'mh/thane',
        programme: 'micro-skilling',
        cohort: 2,
        amountInr: c2Held,
        status: 'held',
        date: '2026-11-18',
        note: 'Audit hold on Thane cluster verification (part 1/2)',
      });
      list.push({
        id: 'trn-magicbus-thane-c3-held',
        grantId: grant.id,
        partnerId: 'magic-bus',
        districtId: 'mh/thane',
        programme: 'micro-skilling',
        cohort: 3,
        amountInr: c3Held,
        status: 'held',
        date: '2026-11-18',
        note: 'Audit hold on Thane cluster verification (part 2/2)',
      });
      if (c3Pending > 0) {
        list.push({
          id: 'trn-magicbus-thane-c3-pend',
          grantId: grant.id,
          partnerId: 'magic-bus',
          districtId: 'mh/thane',
          programme: 'micro-skilling',
          cohort: 3,
          amountInr: c3Pending,
          status: 'pending',
          date: '2026-11-25',
          note: 'Cohort 3 milestone pending verification',
        });
      }
    } else {
      for (const c of [2, 3] as CohortNumber[]) {
        const split = grant.cohorts[c];
        const pendingAmt = split.committedInr - split.releasedInr;
        if (pendingAmt > 0) {
          list.push({
            id: `trn-${grant.id}-c${c}-pend`,
            grantId: grant.id,
            partnerId: grant.partnerId,
            districtId: grant.districtId,
            programme: grant.programme,
            cohort: c,
            amountInr: pendingAmt,
            status: 'pending',
            date: '2026-11-25',
            note: `Cohort ${c} next milestone tranche`,
          });
        }
      }
    }
  }

  return list;
}

export const TRANCHES: TrancheRecord[] = buildTranches();

// ─── PARTNER ISSUES (WITH PLANTED 9-DAY OPEN ISSUE) ──────────────────────────

export interface PartnerIssueRecord {
  id: string;
  partnerId: PartnerId;
  districtId: string;
  category: string;
  title: string;
  openedDate: string; // ISO UTC date
  daysOpenOnAsOf: number;
  status: 'open' | 'resolved';
}

export const PARTNER_ISSUES: PartnerIssueRecord[] = [
  // Planted problem (Section 6.4): One partner issue open for 9 days (> 7-day limit in Section 11)
  {
    id: 'issue-rtr-1',
    partnerId: 'room-to-read',
    districtId: 'mh/nashik',
    category: 'Government / Permits',
    title: 'District school library permit delayed 3 weeks',
    openedDate: addDaysUtc(AS_OF, -9),
    daysOpenOnAsOf: 9,
    status: 'open',
  },
  {
    id: 'issue-smile-1',
    partnerId: 'smile',
    districtId: 'tn/coimbatore',
    category: 'Banking / Escrow',
    title: 'Local bank branches delaying small business loans',
    openedDate: addDaysUtc(AS_OF, -4),
    daysOpenOnAsOf: 4,
    status: 'open',
  },
];
