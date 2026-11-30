import type { ProgramType } from './impactStore';

export type VerticalId = 'vertical_1' | 'vertical_2' | 'vertical_3';

export type StartingIncomeBand = '< ₹4,000/mo' | '₹4,000–₹6,000/mo' | '> ₹6,000/mo';

export type TradeCategory =
  | 'Tailoring'
  | 'Food & Culinary'
  | 'Dairy'
  | 'Retail / Kirana'
  | 'Reading & Numeracy'
  | 'Digital & Banking';

export interface SubMetricValue {
  id: string;
  label: string;
  unit: '₹/mo' | '%' | 'pts';
  m0: number;
  m6: number;
  lowerIsBetter?: boolean;
}

export interface VerticalNgoPerformance {
  ngoId: string;
  ngoName: string;
  districtLabel: string;
  areaType: 'Hard Rural' | 'Big City' | 'Mid-Size Town' | 'Mixed Rural & Urban';
  womenCount: number;
  m0: number;
  m6: number;
  netLiftVsControl: number;
  costPerSuccess: number;
  portfolioAvgM6: number;
  extraStatLabel?: string; // e.g., "1-Yr Staying Power 68% · Finished 95%"
  subMetrics: SubMetricValue[];
}

export interface VerticalDefinition {
  id: VerticalId;
  name: string;
  metricTitle: string;
  accentHex: string;
  unit: '₹/mo' | '%';
  domainMin: number;
  domainMax: number;
  controlAvgM6: number;
  controlLabel: string;
  defaultTargetGate: number;
  targetMin: number;
  targetMax: number;
  targetStep: number;
  defaultCostCap: number;
  ngoMetrics: VerticalNgoPerformance[];
}

export interface DistrictBranchRecord {
  id: string;
  program: ProgramType;
  ngoId: string;
  ngoName: string;
  districtName: string;
  branchName: string;
  areaType: string;
  womenCount: number;
  statusFlag?: 'flagged' | 'clean';
  statusNote?: string;
  // Vertical 1 (Earnings / Reading)
  v1M0: number;
  v1M6: number;
  // Vertical 2 (Enterprise Survival / UPI)
  v2M0: number;
  v2M6: number;
  // Vertical 3 (Digital / Financial Control)
  v3M0: number;
  v3M6: number;
  costPerSuccess: number;
}

export interface CentreDrillRecord {
  id: string;
  program: ProgramType;
  ngoId: string;
  ngoName: string;
  branchId: string;
  branchName: string;
  district: string;
  centreName: string;
  fieldOfficer: string;
  womenCount: number;
  status: 'active' | 'flagged';
  v1M0: number;
  v1M6: number;
  v2M0: number;
  v2M6: number;
  v3M0: number;
  v3M6: number;
  completionPct: number;
}

export interface TradeIncomeSliceRecord {
  id: string;
  program: ProgramType;
  ngoId: string;
  ngoName: string;
  district: string;
  trade: TradeCategory;
  m0Band: StartingIncomeBand;
  womenCount: number;
  v1M0: number;
  v1M6: number;
  v2M0: number;
  v2M6: number;
  v3M0: number;
  v3M6: number;
}

export interface SampledWomanRecord {
  tokenId: string; // Strict DPDP Token ID e.g. #MH-PUN-0841 — ZERO names, ZERO Gov ID digits
  program: ProgramType;
  ngoId: string;
  ngoName: string;
  branchId: string;
  district: string;
  centreId: string;
  centreName: string;
  trade: TradeCategory;
  m0Band: StartingIncomeBand;
  m0Value: number;
  m6Value: number;
  netDelta: number;
  valueUnit: '₹/mo' | '%';
  shopOrHabitStatus: string;
  upiActive: boolean;
  bankLoan: boolean;
  emergencyReady: boolean;
}

// ─── PROGRAMME METADATA & 3-VERTICAL DEFINITIONS ─────────────────────────────

export const PROGRAM_VERTICALS: Record<ProgramType, VerticalDefinition[]> = {
  'micro-skilling': [
    {
      id: 'vertical_1',
      name: 'Earnings & Income',
      metricTitle: 'Monthly Cash (M0 → M6)',
      accentHex: '#0B4A7D',
      unit: '₹/mo',
      domainMin: 2500,
      domainMax: 7500,
      controlAvgM6: 5820,
      controlLabel: 'Control Avg: ₹5,820',
      defaultTargetGate: 6000,
      targetMin: 4500,
      targetMax: 7200,
      targetStep: 100,
      defaultCostCap: 7500,
      ngoMetrics: [
        {
          ngoId: 'goonj',
          ngoName: 'Goonj',
          districtLabel: 'Chhindwara · Hard Rural',
          areaType: 'Hard Rural',
          womenCount: 3900,
          m0: 3400,
          m6: 5200,
          netLiftVsControl: 1400,
          costPerSuccess: 6400,
          portfolioAvgM6: 6150,
          extraStatLabel: 'Cost/Success ₹6,400 · Net Lift +₹1,400',
          subMetrics: [
            { id: 'sm-net', label: 'Extra Above Non-Joiners', unit: '₹/mo', m0: 0, m6: 1400 },
            { id: 'sm-10pct', label: 'Women Earning ≥10% More', unit: '%', m0: 14, m6: 86 },
            { id: 'sm-declined', label: 'Women Who Declined', unit: '%', m0: 0, m6: 4, lowerIsBetter: true },
            { id: 'sm-emerg', label: 'Can Handle ₹3,000 Emergency', unit: '%', m0: 18, m6: 68 },
          ],
        },
        {
          ngoId: 'pratham',
          ngoName: 'Pratham Foundation',
          districtLabel: 'Pune · Big City',
          areaType: 'Big City',
          womenCount: 9200,
          m0: 5200,
          m6: 6800,
          netLiftVsControl: 1200,
          costPerSuccess: 6250,
          portfolioAvgM6: 6150,
          extraStatLabel: 'Cost/Success ₹6,250 · Net Lift +₹1,200',
          subMetrics: [
            { id: 'sm-net', label: 'Extra Above Non-Joiners', unit: '₹/mo', m0: 0, m6: 1200 },
            { id: 'sm-10pct', label: 'Women Earning ≥10% More', unit: '%', m0: 16, m6: 82 },
            { id: 'sm-declined', label: 'Women Who Declined', unit: '%', m0: 0, m6: 6, lowerIsBetter: true },
            { id: 'sm-emerg', label: 'Can Handle ₹3,000 Emergency', unit: '%', m0: 28, m6: 74 },
          ],
        },
        {
          ngoId: 'smile',
          ngoName: 'Smile Foundation',
          districtLabel: 'Coimbatore & Pune Rural',
          areaType: 'Mid-Size Town',
          womenCount: 10100,
          m0: 4600,
          m6: 6150,
          netLiftVsControl: 1100,
          costPerSuccess: 6890,
          portfolioAvgM6: 6150,
          extraStatLabel: 'Cost/Success ₹6,890 · Net Lift +₹1,100',
          subMetrics: [
            { id: 'sm-net', label: 'Extra Above Non-Joiners', unit: '₹/mo', m0: 0, m6: 1100 },
            { id: 'sm-10pct', label: 'Women Earning ≥10% More', unit: '%', m0: 15, m6: 78 },
            { id: 'sm-declined', label: 'Women Who Declined', unit: '%', m0: 0, m6: 7, lowerIsBetter: true },
            { id: 'sm-emerg', label: 'Can Handle ₹3,000 Emergency', unit: '%', m0: 24, m6: 66 },
          ],
        },
        {
          ngoId: 'magic-bus',
          ngoName: 'Partner D',
          districtLabel: 'Thane & Pune Ind.',
          areaType: 'Big City',
          womenCount: 5200,
          m0: 4800,
          m6: 5750,
          netLiftVsControl: 420,
          costPerSuccess: 9450,
          portfolioAvgM6: 6150,
          extraStatLabel: 'Cost/Success ₹9,450 · Net Lift +₹420',
          subMetrics: [
            { id: 'sm-net', label: 'Extra Above Non-Joiners', unit: '₹/mo', m0: 0, m6: 420 },
            { id: 'sm-10pct', label: 'Women Earning ≥10% More', unit: '%', m0: 15, m6: 54 },
            { id: 'sm-declined', label: 'Women Who Declined', unit: '%', m0: 0, m6: 16, lowerIsBetter: true },
            { id: 'sm-emerg', label: 'Can Handle ₹3,000 Emergency', unit: '%', m0: 25, m6: 46 },
          ],
        },
      ],
    },
    {
      id: 'vertical_2',
      name: 'Enterprise & Survival',
      metricTitle: 'Active Shops (M0 → M6)',
      accentHex: '#2E6B4E',
      unit: '%',
      domainMin: 0,
      domainMax: 100,
      controlAvgM6: 46,
      controlLabel: 'Control Avg: 46%',
      defaultTargetGate: 75,
      targetMin: 40,
      targetMax: 95,
      targetStep: 5,
      defaultCostCap: 7500,
      ngoMetrics: [
        {
          ngoId: 'goonj',
          ngoName: 'Goonj',
          districtLabel: 'Chhindwara · Hard Rural',
          areaType: 'Hard Rural',
          womenCount: 3900,
          m0: 38,
          m6: 84,
          netLiftVsControl: 38,
          costPerSuccess: 6400,
          portfolioAvgM6: 76,
          extraStatLabel: '1-Yr Staying Power 68% · Finished 95%',
          subMetrics: [
            { id: 'sm-6m', label: 'Still Open at 6 Months', unit: '%', m0: 38, m6: 84 },
            { id: 'sm-1y', label: 'Still Earning More at 1 Year', unit: '%', m0: 30, m6: 68 },
            { id: 'sm-gap', label: 'Finished vs. Stayed Open Gap', unit: 'pts', m0: 95, m6: 84 },
            { id: 'sm-closed', label: 'Closed / Paused Rate', unit: '%', m0: 0, m6: 11, lowerIsBetter: true },
          ],
        },
        {
          ngoId: 'pratham',
          ngoName: 'Pratham Foundation',
          districtLabel: 'Pune · Big City',
          areaType: 'Big City',
          womenCount: 9200,
          m0: 44,
          m6: 81,
          netLiftVsControl: 35,
          costPerSuccess: 6250,
          portfolioAvgM6: 76,
          extraStatLabel: '1-Yr Staying Power 64% · Finished 94%',
          subMetrics: [
            { id: 'sm-6m', label: 'Still Open at 6 Months', unit: '%', m0: 44, m6: 81 },
            { id: 'sm-1y', label: 'Still Earning More at 1 Year', unit: '%', m0: 34, m6: 64 },
            { id: 'sm-gap', label: 'Finished vs. Stayed Open Gap', unit: 'pts', m0: 94, m6: 81 },
            { id: 'sm-closed', label: 'Closed / Paused Rate', unit: '%', m0: 0, m6: 13, lowerIsBetter: true },
          ],
        },
        {
          ngoId: 'smile',
          ngoName: 'Smile Foundation',
          districtLabel: 'Coimbatore & Pune Rural',
          areaType: 'Mid-Size Town',
          womenCount: 10100,
          m0: 41,
          m6: 76,
          netLiftVsControl: 30,
          costPerSuccess: 6890,
          portfolioAvgM6: 76,
          extraStatLabel: '1-Yr Staying Power 59% · Finished 91%',
          subMetrics: [
            { id: 'sm-6m', label: 'Still Open at 6 Months', unit: '%', m0: 41, m6: 76 },
            { id: 'sm-1y', label: 'Still Earning More at 1 Year', unit: '%', m0: 31, m6: 59 },
            { id: 'sm-gap', label: 'Finished vs. Stayed Open Gap', unit: 'pts', m0: 91, m6: 76 },
            { id: 'sm-closed', label: 'Closed / Paused Rate', unit: '%', m0: 0, m6: 15, lowerIsBetter: true },
          ],
        },
        {
          ngoId: 'magic-bus',
          ngoName: 'Partner D',
          districtLabel: 'Thane & Pune Ind.',
          areaType: 'Big City',
          womenCount: 5200,
          m0: 40,
          m6: 62,
          netLiftVsControl: 16,
          costPerSuccess: 9450,
          portfolioAvgM6: 76,
          extraStatLabel: '1-Yr Staying Power 41% · Finished 78%',
          subMetrics: [
            { id: 'sm-6m', label: 'Still Open at 6 Months', unit: '%', m0: 40, m6: 62 },
            { id: 'sm-1y', label: 'Still Earning More at 1 Year', unit: '%', m0: 28, m6: 41 },
            { id: 'sm-gap', label: 'Finished vs. Stayed Open Gap', unit: 'pts', m0: 78, m6: 62 },
            { id: 'sm-closed', label: 'Closed / Paused Rate', unit: '%', m0: 0, m6: 24, lowerIsBetter: true },
          ],
        },
      ],
    },
    {
      id: 'vertical_3',
      name: 'Financial & Digital',
      metricTitle: 'Active UPI / QR (M0 → M6)',
      accentHex: '#B5532A',
      unit: '%',
      domainMin: 0,
      domainMax: 100,
      controlAvgM6: 34,
      controlLabel: 'Control Avg: 34%',
      defaultTargetGate: 65,
      targetMin: 35,
      targetMax: 90,
      targetStep: 5,
      defaultCostCap: 7500,
      ngoMetrics: [
        {
          ngoId: 'pratham',
          ngoName: 'Pratham Foundation',
          districtLabel: 'Pune · Big City',
          areaType: 'Big City',
          womenCount: 9200,
          m0: 26,
          m6: 79,
          netLiftVsControl: 45,
          costPerSuccess: 6250,
          portfolioAvgM6: 64,
          extraStatLabel: 'Formal Bank/Mudra Loan 38%',
          subMetrics: [
            { id: 'sm-bank', label: 'Own Bank Account', unit: '%', m0: 64, m6: 96 },
            { id: 'sm-loan', label: 'Formal Bank / Mudra Loan', unit: '%', m0: 16, m6: 38 },
            { id: 'sm-book', label: 'Digital Bookkeeping', unit: '%', m0: 12, m6: 68 },
          ],
        },
        {
          ngoId: 'smile',
          ngoName: 'Smile Foundation',
          districtLabel: 'Coimbatore & Pune Rural',
          areaType: 'Mid-Size Town',
          womenCount: 10100,
          m0: 24,
          m6: 64,
          netLiftVsControl: 30,
          costPerSuccess: 6890,
          portfolioAvgM6: 64,
          extraStatLabel: 'Formal Bank/Mudra Loan 31%',
          subMetrics: [
            { id: 'sm-bank', label: 'Own Bank Account', unit: '%', m0: 58, m6: 93 },
            { id: 'sm-loan', label: 'Formal Bank / Mudra Loan', unit: '%', m0: 12, m6: 31 },
            { id: 'sm-book', label: 'Digital Bookkeeping', unit: '%', m0: 10, m6: 54 },
          ],
        },
        {
          ngoId: 'goonj',
          ngoName: 'Goonj',
          districtLabel: 'Chhindwara · Hard Rural',
          areaType: 'Hard Rural',
          womenCount: 3900,
          m0: 11,
          m6: 49,
          netLiftVsControl: 27,
          costPerSuccess: 6400,
          portfolioAvgM6: 64,
          extraStatLabel: 'Rural telecom baseline 11%',
          subMetrics: [
            { id: 'sm-bank', label: 'Own Bank Account', unit: '%', m0: 42, m6: 88 },
            { id: 'sm-loan', label: 'Formal Bank / Mudra Loan', unit: '%', m0: 8, m6: 27 },
            { id: 'sm-book', label: 'Digital Bookkeeping', unit: '%', m0: 4, m6: 36 },
          ],
        },
        {
          ngoId: 'magic-bus',
          ngoName: 'Partner D',
          districtLabel: 'Thane & Pune Ind.',
          areaType: 'Big City',
          womenCount: 5200,
          m0: 25,
          m6: 51,
          netLiftVsControl: 17,
          costPerSuccess: 9450,
          portfolioAvgM6: 64,
          extraStatLabel: 'Formal Bank/Mudra Loan 19%',
          subMetrics: [
            { id: 'sm-bank', label: 'Own Bank Account', unit: '%', m0: 61, m6: 82 },
            { id: 'sm-loan', label: 'Formal Bank / Mudra Loan', unit: '%', m0: 14, m6: 19 },
            { id: 'sm-book', label: 'Digital Bookkeeping', unit: '%', m0: 11, m6: 32 },
          ],
        },
      ],
    },
  ],

  literacy: [
    {
      id: 'vertical_1',
      name: 'Reading & Math',
      metricTitle: '% Reading Bills & Basics (M0 → M6)',
      accentHex: '#0B4A7D',
      unit: '%',
      domainMin: 0,
      domainMax: 100,
      controlAvgM6: 39,
      controlLabel: 'Control Avg: 39%',
      defaultTargetGate: 80,
      targetMin: 50,
      targetMax: 95,
      targetStep: 5,
      defaultCostCap: 6000,
      ngoMetrics: [
        {
          ngoId: 'educate-girls',
          ngoName: 'Educate Girls',
          districtLabel: 'Jabalpur · Hard Rural',
          areaType: 'Hard Rural',
          womenCount: 8100,
          m0: 18,
          m6: 84,
          netLiftVsControl: 45,
          costPerSuccess: 4800,
          portfolioAvgM6: 82,
          extraStatLabel: 'Cost/Success ₹4,800 · FLN Level 3',
          subMetrics: [
            { id: 'sm-fln3', label: 'ASER Grade 3 Fluency', unit: '%', m0: 18, m6: 84 },
            { id: 'sm-math', label: 'Daily Arithmetic & Bills', unit: '%', m0: 15, m6: 78 },
            { id: 'sm-passbook', label: 'Bank Passbook Reading', unit: '%', m0: 11, m6: 74 },
          ],
        },
        {
          ngoId: 'room-to-read',
          ngoName: 'Room to Read',
          districtLabel: 'Nashik · Mid-Size Town',
          areaType: 'Mid-Size Town',
          womenCount: 6350,
          m0: 19,
          m6: 80,
          netLiftVsControl: 41,
          costPerSuccess: 5200,
          portfolioAvgM6: 82,
          extraStatLabel: 'Cost/Success ₹5,200 · FLN Level 3',
          subMetrics: [
            { id: 'sm-fln3', label: 'ASER Grade 3 Fluency', unit: '%', m0: 19, m6: 80 },
            { id: 'sm-math', label: 'Daily Arithmetic & Bills', unit: '%', m0: 14, m6: 74 },
            { id: 'sm-passbook', label: 'Bank Passbook Reading', unit: '%', m0: 12, m6: 68 },
          ],
        },
      ],
    },
    {
      id: 'vertical_2',
      name: 'Phone & UPI Independence',
      metricTitle: '% Independent UPI Use (M0 → M6)',
      accentHex: '#2E6B4E',
      unit: '%',
      domainMin: 0,
      domainMax: 100,
      controlAvgM6: 28,
      controlLabel: 'Control Avg: 28%',
      defaultTargetGate: 65,
      targetMin: 40,
      targetMax: 90,
      targetStep: 5,
      defaultCostCap: 6000,
      ngoMetrics: [
        {
          ngoId: 'educate-girls',
          ngoName: 'Educate Girls',
          districtLabel: 'Jabalpur · Hard Rural',
          areaType: 'Hard Rural',
          womenCount: 8100,
          m0: 8,
          m6: 74,
          netLiftVsControl: 46,
          costPerSuccess: 4800,
          portfolioAvgM6: 72,
          extraStatLabel: 'Scam & OTP Check 88%',
          subMetrics: [
            { id: 'sm-otp', label: 'Reads OTP & SMS Alerts', unit: '%', m0: 14, m6: 86 },
            { id: 'sm-pay', label: 'Independent UPI Payment', unit: '%', m0: 8, m6: 74 },
            { id: 'sm-scam', label: 'Fraud Shield Score', unit: '%', m0: 18, m6: 88 },
          ],
        },
        {
          ngoId: 'room-to-read',
          ngoName: 'Room to Read',
          districtLabel: 'Nashik · Mid-Size Town',
          areaType: 'Mid-Size Town',
          womenCount: 6350,
          m0: 11,
          m6: 70,
          netLiftVsControl: 42,
          costPerSuccess: 5200,
          portfolioAvgM6: 72,
          extraStatLabel: 'Scam & OTP Check 84%',
          subMetrics: [
            { id: 'sm-otp', label: 'Reads OTP & SMS Alerts', unit: '%', m0: 16, m6: 82 },
            { id: 'sm-pay', label: 'Independent UPI Payment', unit: '%', m0: 11, m6: 70 },
            { id: 'sm-scam', label: 'Fraud Shield Score', unit: '%', m0: 20, m6: 84 },
          ],
        },
      ],
    },
    {
      id: 'vertical_3',
      name: 'Household Financial Control',
      metricTitle: '% Managing Savings & Budget (M0 → M6)',
      accentHex: '#B5532A',
      unit: '%',
      domainMin: 0,
      domainMax: 100,
      controlAvgM6: 34,
      controlLabel: 'Control Avg: 34%',
      defaultTargetGate: 70,
      targetMin: 40,
      targetMax: 90,
      targetStep: 5,
      defaultCostCap: 6000,
      ngoMetrics: [
        {
          ngoId: 'educate-girls',
          ngoName: 'Educate Girls',
          districtLabel: 'Jabalpur · Hard Rural',
          areaType: 'Hard Rural',
          womenCount: 8100,
          m0: 21,
          m6: 79,
          netLiftVsControl: 45,
          costPerSuccess: 4800,
          portfolioAvgM6: 77,
          extraStatLabel: 'Active Savings Buffer 62%',
          subMetrics: [
            { id: 'sm-acct', label: 'Active Personal Account', unit: '%', m0: 46, m6: 91 },
            { id: 'sm-ledger', label: 'Weekly Expense Book', unit: '%', m0: 12, m6: 71 },
            { id: 'sm-agency', label: 'Household Budget Voice', unit: '%', m0: 21, m6: 79 },
          ],
        },
        {
          ngoId: 'room-to-read',
          ngoName: 'Room to Read',
          districtLabel: 'Nashik · Mid-Size Town',
          areaType: 'Mid-Size Town',
          womenCount: 6350,
          m0: 24,
          m6: 75,
          netLiftVsControl: 41,
          costPerSuccess: 5200,
          portfolioAvgM6: 77,
          extraStatLabel: 'Active Savings Buffer 59%',
          subMetrics: [
            { id: 'sm-acct', label: 'Active Personal Account', unit: '%', m0: 49, m6: 88 },
            { id: 'sm-ledger', label: 'Weekly Expense Book', unit: '%', m0: 15, m6: 66 },
            { id: 'sm-agency', label: 'Household Budget Voice', unit: '%', m0: 24, m6: 75 },
          ],
        },
      ],
    },
  ],
};

// ─── LEVEL 1: DISTRICT / BRANCH SPLIT RECORDS (SUMS TO EXACT 42,850 WOMEN) ─────

export const DISTRICT_BRANCH_RECORDS: DistrictBranchRecord[] = [
  // Micro-Skilling (28,400 women across 6 branch clusters)
  {
    id: 'br-pratham-pune',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    districtName: 'Pune',
    branchName: 'Pratham · Pune Urban',
    areaType: 'Big City',
    womenCount: 9200,
    statusFlag: 'clean',
    v1M0: 5200,
    v1M6: 6800,
    v2M0: 44,
    v2M6: 81,
    v3M0: 26,
    v3M6: 79,
    costPerSuccess: 6250,
  },
  {
    id: 'br-smile-coimbatore',
    program: 'micro-skilling',
    ngoId: 'smile',
    ngoName: 'Smile Foundation',
    districtName: 'Coimbatore',
    branchName: 'Smile · Coimbatore',
    areaType: 'Mid-Size Town',
    womenCount: 7600,
    statusFlag: 'clean',
    v1M0: 4650,
    v1M6: 6180,
    v2M0: 40,
    v2M6: 75,
    v3M0: 25,
    v3M6: 65,
    costPerSuccess: 7100,
  },
  {
    id: 'br-smile-pune-rural',
    program: 'micro-skilling',
    ngoId: 'smile',
    ngoName: 'Smile Foundation',
    districtName: 'Pune Rural',
    branchName: 'Smile · Pune Rural',
    areaType: 'Hard Rural',
    womenCount: 2500,
    statusFlag: 'clean',
    v1M0: 4450,
    v1M6: 6060,
    v2M0: 43,
    v2M6: 79,
    v3M0: 21,
    v3M6: 61,
    costPerSuccess: 6550,
  },
  {
    id: 'br-goonj-chhindwara',
    program: 'micro-skilling',
    ngoId: 'goonj',
    ngoName: 'Goonj',
    districtName: 'Chhindwara',
    branchName: 'Goonj · Chhindwara',
    areaType: 'Hard Rural',
    womenCount: 3900,
    statusFlag: 'clean',
    v1M0: 3400,
    v1M6: 5200,
    v2M0: 38,
    v2M6: 84,
    v3M0: 11,
    v3M6: 49,
    costPerSuccess: 6400,
  },
  {
    id: 'br-magicbus-thane',
    program: 'micro-skilling',
    ngoId: 'magic-bus',
    ngoName: 'Partner D',
    districtName: 'Thane',
    branchName: 'Partner D · Thane Kalwa',
    areaType: 'Big City',
    womenCount: 3800,
    statusFlag: 'flagged',
    statusNote: 'Audit Hold · 54% Survival · 142 GPS anomalies',
    v1M0: 4850,
    v1M6: 5620,
    v2M0: 39,
    v2M6: 54,
    v3M0: 24,
    v3M6: 45,
    costPerSuccess: 10200,
  },
  {
    id: 'br-magicbus-pune',
    program: 'micro-skilling',
    ngoId: 'magic-bus',
    ngoName: 'Partner D',
    districtName: 'Pune Industrial',
    branchName: 'Partner D · Pune Industrial',
    areaType: 'Mid-Size Town',
    womenCount: 1400,
    statusFlag: 'clean',
    statusNote: 'Clean Manufacturing Cluster · 84% Survival',
    v1M0: 4680,
    v1M6: 6100,
    v2M0: 43,
    v2M6: 84,
    v3M0: 28,
    v3M6: 67,
    costPerSuccess: 7400,
  },

  // Foundational Literacy (14,450 women across 2 branch clusters)
  {
    id: 'br-eg-jabalpur',
    program: 'literacy',
    ngoId: 'educate-girls',
    ngoName: 'Educate Girls',
    districtName: 'Jabalpur',
    branchName: 'Educate Girls · Jabalpur',
    areaType: 'Hard Rural',
    womenCount: 8100,
    statusFlag: 'clean',
    v1M0: 18,
    v1M6: 84,
    v2M0: 8,
    v2M6: 74,
    v3M0: 21,
    v3M6: 79,
    costPerSuccess: 4800,
  },
  {
    id: 'br-rtr-nashik',
    program: 'literacy',
    ngoId: 'room-to-read',
    ngoName: 'Room to Read',
    districtName: 'Nashik',
    branchName: 'Room to Read · Nashik',
    areaType: 'Mid-Size Town',
    womenCount: 6350,
    statusFlag: 'clean',
    v1M0: 19,
    v1M6: 80,
    v2M0: 11,
    v2M6: 70,
    v3M0: 24,
    v3M6: 75,
    costPerSuccess: 5200,
  },
];

// ─── LEVEL 2: OPERATIONAL CENTRES (20 CANONICAL HUBS) ────────────────────────

export const CENTRE_DRILL_RECORDS: CentreDrillRecord[] = [
  // Pratham Pune Urban (6 centres = 9,200)
  {
    id: 'cnt-pratham-kothrud',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    branchId: 'br-pratham-pune',
    branchName: 'Pratham · Pune Urban',
    district: 'Pune',
    centreName: 'Kothrud Centre',
    fieldOfficer: 'Mithun Kulkarni',
    womenCount: 2100,
    status: 'active',
    v1M0: 5200,
    v1M6: 7050,
    v2M0: 46,
    v2M6: 84,
    v3M0: 28,
    v3M6: 83,
    completionPct: 95.2,
  },
  {
    id: 'cnt-pratham-hadapsar',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    branchId: 'br-pratham-pune',
    branchName: 'Pratham · Pune Urban',
    district: 'Pune',
    centreName: 'Hadapsar Centre',
    fieldOfficer: 'Sneha Deshmukh',
    womenCount: 1850,
    status: 'active',
    v1M0: 5150,
    v1M6: 6820,
    v2M0: 44,
    v2M6: 82,
    v3M0: 27,
    v3M6: 80,
    completionPct: 94.8,
  },
  {
    id: 'cnt-pratham-sinhagad',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    branchId: 'br-pratham-pune',
    branchName: 'Pratham · Pune Urban',
    district: 'Pune',
    centreName: 'Sinhagad Rd Centre',
    fieldOfficer: 'Pallavi Joshi',
    womenCount: 1450,
    status: 'active',
    v1M0: 5250,
    v1M6: 6760,
    v2M0: 43,
    v2M6: 79,
    v3M0: 25,
    v3M6: 78,
    completionPct: 93.6,
  },
  {
    id: 'cnt-pratham-shivajinagar',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    branchId: 'br-pratham-pune',
    branchName: 'Pratham · Pune Urban',
    district: 'Pune',
    centreName: 'Shivajinagar Centre',
    fieldOfficer: 'Nikhil Bhosale',
    womenCount: 1300,
    status: 'active',
    v1M0: 5300,
    v1M6: 6900,
    v2M0: 45,
    v2M6: 81,
    v3M0: 29,
    v3M6: 81,
    completionPct: 95.0,
  },
  {
    id: 'cnt-pratham-pcmc',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    branchId: 'br-pratham-pune',
    branchName: 'Pratham · Pune Urban',
    district: 'Pune',
    centreName: 'Pimpri-Chinchwad Centre',
    fieldOfficer: 'Aarti Gaikwad',
    womenCount: 1350,
    status: 'active',
    v1M0: 5100,
    v1M6: 6620,
    v2M0: 42,
    v2M6: 78,
    v3M0: 23,
    v3M6: 75,
    completionPct: 94.1,
  },
  {
    id: 'cnt-pratham-wakad',
    program: 'micro-skilling',
    ngoId: 'pratham',
    ngoName: 'Pratham Foundation',
    branchId: 'br-pratham-pune',
    branchName: 'Pratham · Pune Urban',
    district: 'Pune',
    centreName: 'Wakad Centre',
    fieldOfficer: 'Rohan Kale',
    womenCount: 1150,
    status: 'active',
    v1M0: 5180,
    v1M6: 6580,
    v2M0: 43,
    v2M6: 79,
    v3M0: 24,
    v3M6: 74,
    completionPct: 93.8,
  },

  // Smile Coimbatore & Pune Rural (4 centres = 10,100)
  {
    id: 'cnt-smile-peelamedu',
    program: 'micro-skilling',
    ngoId: 'smile',
    ngoName: 'Smile Foundation',
    branchId: 'br-smile-coimbatore',
    branchName: 'Smile · Coimbatore',
    district: 'Coimbatore',
    centreName: 'Peelamedu Textile Hub',
    fieldOfficer: 'Kavitha Nair',
    womenCount: 4200,
    status: 'active',
    v1M0: 4700,
    v1M6: 6260,
    v2M0: 41,
    v2M6: 77,
    v3M0: 26,
    v3M6: 67,
    completionPct: 91.5,
  },
  {
    id: 'cnt-smile-pollachi',
    program: 'micro-skilling',
    ngoId: 'smile',
    ngoName: 'Smile Foundation',
    branchId: 'br-smile-coimbatore',
    branchName: 'Smile · Coimbatore',
    district: 'Coimbatore',
    centreName: 'Pollachi Agro-Enterprise Centre',
    fieldOfficer: 'Arjun Pandian',
    womenCount: 3400,
    status: 'active',
    v1M0: 4590,
    v1M6: 6080,
    v2M0: 39,
    v2M6: 73,
    v3M0: 23,
    v3M6: 62,
    completionPct: 89.8,
  },
  {
    id: 'cnt-smile-baramati',
    program: 'micro-skilling',
    ngoId: 'smile',
    ngoName: 'Smile Foundation',
    branchId: 'br-smile-pune-rural',
    branchName: 'Smile · Pune Rural',
    district: 'Pune Rural',
    centreName: 'Baramati Cluster Hub',
    fieldOfficer: 'Sunita Pawar',
    womenCount: 1400,
    status: 'active',
    v1M0: 4500,
    v1M6: 6150,
    v2M0: 44,
    v2M6: 80,
    v3M0: 22,
    v3M6: 63,
    completionPct: 94.0,
  },
  {
    id: 'cnt-smile-shirur',
    program: 'micro-skilling',
    ngoId: 'smile',
    ngoName: 'Smile Foundation',
    branchId: 'br-smile-pune-rural',
    branchName: 'Smile · Pune Rural',
    district: 'Pune Rural',
    centreName: 'Shirur Rural Hub',
    fieldOfficer: 'Mahesh Jagtap',
    womenCount: 1100,
    status: 'active',
    v1M0: 4390,
    v1M6: 5950,
    v2M0: 42,
    v2M6: 77,
    v3M0: 20,
    v3M6: 59,
    completionPct: 93.2,
  },

  // Goonj Chhindwara (2 centres = 3,900)
  {
    id: 'cnt-goonj-tamia',
    program: 'micro-skilling',
    ngoId: 'goonj',
    ngoName: 'Goonj',
    branchId: 'br-goonj-chhindwara',
    branchName: 'Goonj · Chhindwara',
    district: 'Chhindwara',
    centreName: 'Tamia Rural Centre',
    fieldOfficer: 'Deepak Chouhan',
    womenCount: 2100,
    status: 'active',
    v1M0: 3350,
    v1M6: 5250,
    v2M0: 39,
    v2M6: 86,
    v3M0: 10,
    v3M6: 51,
    completionPct: 95.8,
  },
  {
    id: 'cnt-goonj-parasia',
    program: 'micro-skilling',
    ngoId: 'goonj',
    ngoName: 'Goonj',
    branchId: 'br-goonj-chhindwara',
    branchName: 'Goonj · Chhindwara',
    district: 'Chhindwara',
    centreName: 'Parasia Hub',
    fieldOfficer: 'Anjali Verma',
    womenCount: 1800,
    status: 'active',
    v1M0: 3460,
    v1M6: 5140,
    v2M0: 37,
    v2M6: 82,
    v3M0: 12,
    v3M6: 47,
    completionPct: 94.1,
  },

  // Partner D Thane & Pune Industrial (4 centres = 5,200)
  {
    id: 'cnt-magicbus-kalwa',
    program: 'micro-skilling',
    ngoId: 'magic-bus',
    ngoName: 'Partner D',
    branchId: 'br-magicbus-thane',
    branchName: 'Partner D · Thane Kalwa',
    district: 'Thane',
    centreName: 'Kalwa Tailoring Hub',
    fieldOfficer: 'Rakesh Shinde',
    womenCount: 2200,
    status: 'flagged',
    v1M0: 4900,
    v1M6: 5580,
    v2M0: 38,
    v2M6: 51,
    v3M0: 23,
    v3M6: 42,
    completionPct: 74.5,
  },
  {
    id: 'cnt-magicbus-mumbra',
    program: 'micro-skilling',
    ngoId: 'magic-bus',
    ngoName: 'Partner D',
    branchId: 'br-magicbus-thane',
    branchName: 'Partner D · Thane Kalwa',
    district: 'Thane',
    centreName: 'Mumbra Outreach Centre',
    fieldOfficer: 'Farhan Shaikh',
    womenCount: 1600,
    status: 'flagged',
    v1M0: 4780,
    v1M6: 5675,
    v2M0: 40,
    v2M6: 58,
    v3M0: 25,
    v3M6: 49,
    completionPct: 79.0,
  },
  {
    id: 'cnt-magicbus-chakan',
    program: 'micro-skilling',
    ngoId: 'magic-bus',
    ngoName: 'Partner D',
    branchId: 'br-magicbus-pune',
    branchName: 'Partner D · Pune Industrial',
    district: 'Pune Industrial',
    centreName: 'Chakan Industrial Belt',
    fieldOfficer: 'Prashant More',
    womenCount: 800,
    status: 'active',
    v1M0: 4700,
    v1M6: 6180,
    v2M0: 44,
    v2M6: 86,
    v3M0: 29,
    v3M6: 69,
    completionPct: 89.2,
  },
  {
    id: 'cnt-magicbus-bhosari',
    program: 'micro-skilling',
    ngoId: 'magic-bus',
    ngoName: 'Partner D',
    branchId: 'br-magicbus-pune',
    branchName: 'Partner D · Pune Industrial',
    district: 'Pune Industrial',
    centreName: 'Bhosari Cluster Centre',
    fieldOfficer: 'Seema Salvi',
    womenCount: 600,
    status: 'active',
    v1M0: 4650,
    v1M6: 5990,
    v2M0: 42,
    v2M6: 81,
    v3M0: 27,
    v3M6: 64,
    completionPct: 87.5,
  },

  // Educate Girls Jabalpur (2 centres = 8,100)
  {
    id: 'cnt-educategirls-patan',
    program: 'literacy',
    ngoId: 'educate-girls',
    ngoName: 'Educate Girls',
    branchId: 'br-eg-jabalpur',
    branchName: 'Educate Girls · Jabalpur',
    district: 'Jabalpur',
    centreName: 'Patan Block Centre',
    fieldOfficer: 'Pooja Tiwari',
    womenCount: 4500,
    status: 'active',
    v1M0: 17,
    v1M6: 85,
    v2M0: 7,
    v2M6: 76,
    v3M0: 20,
    v3M6: 81,
    completionPct: 94.2,
  },
  {
    id: 'cnt-educategirls-sihora',
    program: 'literacy',
    ngoId: 'educate-girls',
    ngoName: 'Educate Girls',
    branchId: 'br-eg-jabalpur',
    branchName: 'Educate Girls · Jabalpur',
    district: 'Jabalpur',
    centreName: 'Sihora Rural Centre',
    fieldOfficer: 'Vandana Patel',
    womenCount: 3600,
    status: 'active',
    v1M0: 19,
    v1M6: 83,
    v2M0: 9,
    v2M6: 72,
    v3M0: 22,
    v3M6: 77,
    completionPct: 93.5,
  },

  // Room to Read Nashik (2 centres = 6,350)
  {
    id: 'cnt-roomtoread-igatpuri',
    program: 'literacy',
    ngoId: 'room-to-read',
    ngoName: 'Room to Read',
    branchId: 'br-rtr-nashik',
    branchName: 'Room to Read · Nashik',
    district: 'Nashik',
    centreName: 'Igatpuri Cluster Centre',
    fieldOfficer: 'Suresh Pawar',
    womenCount: 3450,
    status: 'active',
    v1M0: 18,
    v1M6: 81,
    v2M0: 10,
    v2M6: 71,
    v3M0: 23,
    v3M6: 76,
    completionPct: 93.8,
  },
  {
    id: 'cnt-roomtoread-sinnar',
    program: 'literacy',
    ngoId: 'room-to-read',
    ngoName: 'Room to Read',
    branchId: 'br-rtr-nashik',
    branchName: 'Room to Read · Nashik',
    district: 'Nashik',
    centreName: 'Sinnar Block Centre',
    fieldOfficer: 'Komal Wagh',
    womenCount: 2900,
    status: 'active',
    v1M0: 20,
    v1M6: 79,
    v2M0: 12,
    v2M6: 69,
    v3M0: 25,
    v3M6: 74,
    completionPct: 92.1,
  },
];

// ─── LEVEL 3: TRADE & M0 INCOME BAND SLICES ──────────────────────────────────

export const TRADE_INCOME_SLICES: TradeIncomeSliceRecord[] = [
  // Pratham (Tailoring, Food, Dairy, Retail across starting income bands)
  { id: 'sl-pr-1', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', district: 'Pune', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', womenCount: 3800, v1M0: 5100, v1M6: 6950, v2M0: 46, v2M6: 84, v3M0: 28, v3M6: 82 },
  { id: 'sl-pr-2', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', district: 'Pune', trade: 'Food & Culinary', m0Band: '< ₹4,000/mo', womenCount: 2100, v1M0: 3800, v1M6: 5900, v2M0: 39, v2M6: 78, v3M0: 19, v3M6: 74 },
  { id: 'sl-pr-3', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', district: 'Pune', trade: 'Retail / Kirana', m0Band: '> ₹6,000/mo', womenCount: 2050, v1M0: 6350, v1M6: 7750, v2M0: 48, v2M6: 82, v3M0: 34, v3M6: 85 },
  { id: 'sl-pr-4', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', district: 'Pune', trade: 'Dairy', m0Band: '₹4,000–₹6,000/mo', womenCount: 1250, v1M0: 4950, v1M6: 6350, v2M0: 41, v2M6: 76, v3M0: 21, v3M6: 71 },

  // Smile (Tailoring, Food, Dairy, Retail)
  { id: 'sl-sm-1', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', district: 'Coimbatore', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', womenCount: 4400, v1M0: 4650, v1M6: 6300, v2M0: 43, v2M6: 79, v3M0: 26, v3M6: 68 },
  { id: 'sl-sm-2', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', district: 'Coimbatore', trade: 'Retail / Kirana', m0Band: '> ₹6,000/mo', womenCount: 1800, v1M0: 6150, v1M6: 7450, v2M0: 45, v2M6: 77, v3M0: 29, v3M6: 72 },
  { id: 'sl-sm-3', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', district: 'Pune Rural', trade: 'Dairy', m0Band: '< ₹4,000/mo', womenCount: 2200, v1M0: 3650, v1M6: 5450, v2M0: 38, v2M6: 75, v3M0: 17, v3M6: 56 },
  { id: 'sl-sm-4', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', district: 'Pune Rural', trade: 'Food & Culinary', m0Band: '₹4,000–₹6,000/mo', womenCount: 1700, v1M0: 4350, v1M6: 5820, v2M0: 39, v2M6: 71, v3M0: 21, v3M6: 60 },

  // Goonj (Chhindwara Hard Rural)
  { id: 'sl-gj-1', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', district: 'Chhindwara', trade: 'Dairy', m0Band: '< ₹4,000/mo', womenCount: 1850, v1M0: 3250, v1M6: 5150, v2M0: 36, v2M6: 86, v3M0: 9, v3M6: 46 },
  { id: 'sl-gj-2', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', district: 'Chhindwara', trade: 'Food & Culinary', m0Band: '< ₹4,000/mo', womenCount: 1200, v1M0: 3350, v1M6: 5100, v2M0: 39, v2M6: 83, v3M0: 11, v3M6: 50 },
  { id: 'sl-gj-3', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', district: 'Chhindwara', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', womenCount: 850, v1M0: 3900, v1M6: 5520, v2M0: 41, v2M6: 81, v3M0: 15, v3M6: 55 },

  // Partner D (Thane vs Pune Industrial)
  { id: 'sl-mb-1', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', district: 'Thane', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', womenCount: 2300, v1M0: 4850, v1M6: 5520, v2M0: 38, v2M6: 52, v3M0: 23, v3M6: 44 },
  { id: 'sl-mb-2', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', district: 'Thane', trade: 'Retail / Kirana', m0Band: '> ₹6,000/mo', womenCount: 1500, v1M0: 6100, v1M6: 6650, v2M0: 42, v2M6: 59, v3M0: 29, v3M6: 51 },
  { id: 'sl-mb-3', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', district: 'Pune Industrial', trade: 'Food & Culinary', m0Band: '< ₹4,000/mo', womenCount: 750, v1M0: 3850, v1M6: 5450, v2M0: 40, v2M6: 82, v3M0: 22, v3M6: 63 },
  { id: 'sl-mb-4', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', district: 'Pune Industrial', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', womenCount: 650, v1M0: 4950, v1M6: 6500, v2M0: 45, v2M6: 86, v3M0: 31, v3M6: 71 },

  // Educate Girls (Jabalpur)
  { id: 'sl-eg-1', program: 'literacy', ngoId: 'educate-girls', ngoName: 'Educate Girls', district: 'Jabalpur', trade: 'Reading & Numeracy', m0Band: '< ₹4,000/mo', womenCount: 4900, v1M0: 16, v1M6: 83, v2M0: 6, v2M6: 72, v3M0: 19, v3M6: 78 },
  { id: 'sl-eg-2', program: 'literacy', ngoId: 'educate-girls', ngoName: 'Educate Girls', district: 'Jabalpur', trade: 'Digital & Banking', m0Band: '₹4,000–₹6,000/mo', womenCount: 3200, v1M0: 21, v1M6: 86, v2M0: 11, v2M6: 77, v3M0: 24, v3M6: 81 },

  // Room to Read (Nashik)
  { id: 'sl-rr-1', program: 'literacy', ngoId: 'room-to-read', ngoName: 'Room to Read', district: 'Nashik', trade: 'Reading & Numeracy', m0Band: '< ₹4,000/mo', womenCount: 3650, v1M0: 18, v1M6: 79, v2M0: 9, v2M6: 68, v3M0: 22, v3M6: 73 },
  { id: 'sl-rr-2', program: 'literacy', ngoId: 'room-to-read', ngoName: 'Room to Read', district: 'Nashik', trade: 'Digital & Banking', m0Band: '₹4,000–₹6,000/mo', womenCount: 2700, v1M0: 21, v1M6: 82, v2M0: 14, v2M6: 73, v3M0: 27, v3M6: 78 },
];

// ─── LEVEL 4: SAMPLED WOMEN LEDGER (STRICT DPDP TOKEN IDS ONLY — ZERO NAMES/AADHAAR DIGITS) ─

export const SAMPLED_WOMEN_LEDGER: SampledWomanRecord[] = [
  // Pratham Pune Urban
  { tokenId: '#MH-PUN-0841', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', branchId: 'br-pratham-pune', district: 'Pune', centreId: 'cnt-pratham-kothrud', centreName: 'Kothrud Centre', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', m0Value: 5200, m6Value: 7100, netDelta: 1900, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: true, emergencyReady: true },
  { tokenId: '#MH-PUN-0849', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', branchId: 'br-pratham-pune', district: 'Pune', centreId: 'cnt-pratham-kothrud', centreName: 'Kothrud Centre', trade: 'Food & Culinary', m0Band: '< ₹4,000/mo', m0Value: 3900, m6Value: 6150, netDelta: 2250, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MH-PUN-1102', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', branchId: 'br-pratham-pune', district: 'Pune', centreId: 'cnt-pratham-hadapsar', centreName: 'Hadapsar Centre', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', m0Value: 4900, m6Value: 6850, netDelta: 1950, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: true, emergencyReady: true },
  { tokenId: '#MH-PUN-1204', program: 'micro-skilling', ngoId: 'pratham', ngoName: 'Pratham Foundation', branchId: 'br-pratham-pune', district: 'Pune', centreId: 'cnt-pratham-shivajinagar', centreName: 'Shivajinagar Centre', trade: 'Retail / Kirana', m0Band: '> ₹6,000/mo', m0Value: 6300, m6Value: 7900, netDelta: 1600, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: true, emergencyReady: true },

  // Smile Coimbatore & Pune Rural
  { tokenId: '#TN-CJB-0312', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', branchId: 'br-smile-coimbatore', district: 'Coimbatore', centreId: 'cnt-smile-peelamedu', centreName: 'Peelamedu Textile Hub', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', m0Value: 4700, m6Value: 6450, netDelta: 1750, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: true, emergencyReady: true },
  { tokenId: '#TN-CJB-0408', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', branchId: 'br-smile-coimbatore', district: 'Coimbatore', centreId: 'cnt-smile-pollachi', centreName: 'Pollachi Agro-Enterprise Centre', trade: 'Retail / Kirana', m0Band: '> ₹6,000/mo', m0Value: 6150, m6Value: 7400, netDelta: 1250, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MH-BAR-0190', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', branchId: 'br-smile-pune-rural', district: 'Pune Rural', centreId: 'cnt-smile-baramati', centreName: 'Baramati Cluster Hub', trade: 'Dairy', m0Band: '< ₹4,000/mo', m0Value: 3750, m6Value: 5600, netDelta: 1850, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MH-SHI-0205', program: 'micro-skilling', ngoId: 'smile', ngoName: 'Smile Foundation', branchId: 'br-smile-pune-rural', district: 'Pune Rural', centreId: 'cnt-smile-shirur', centreName: 'Shirur Rural Hub', trade: 'Food & Culinary', m0Band: '₹4,000–₹6,000/mo', m0Value: 4400, m6Value: 5900, netDelta: 1500, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: false, bankLoan: false, emergencyReady: false },

  // Goonj Chhindwara
  { tokenId: '#MP-CHH-0701', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', branchId: 'br-goonj-chhindwara', district: 'Chhindwara', centreId: 'cnt-goonj-tamia', centreName: 'Tamia Rural Centre', trade: 'Dairy', m0Band: '< ₹4,000/mo', m0Value: 3200, m6Value: 5250, netDelta: 2050, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (1-Yr Tracked)', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MP-CHH-0735', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', branchId: 'br-goonj-chhindwara', district: 'Chhindwara', centreId: 'cnt-goonj-tamia', centreName: 'Tamia Rural Centre', trade: 'Food & Culinary', m0Band: '< ₹4,000/mo', m0Value: 3450, m6Value: 5300, netDelta: 1850, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (1-Yr Tracked)', upiActive: false, bankLoan: true, emergencyReady: true },
  { tokenId: '#MP-CHH-0788', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', branchId: 'br-goonj-chhindwara', district: 'Chhindwara', centreId: 'cnt-goonj-parasia', centreName: 'Parasia Hub', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', m0Value: 4100, m6Value: 5750, netDelta: 1650, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MP-CHH-0812', program: 'micro-skilling', ngoId: 'goonj', ngoName: 'Goonj', branchId: 'br-goonj-chhindwara', district: 'Chhindwara', centreId: 'cnt-goonj-parasia', centreName: 'Parasia Hub', trade: 'Dairy', m0Band: '< ₹4,000/mo', m0Value: 3150, m6Value: 4950, netDelta: 1800, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (M6 Verified)', upiActive: false, bankLoan: false, emergencyReady: false },

  // Partner D Thane vs Pune Industrial
  { tokenId: '#MH-THA-0402', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', branchId: 'br-magicbus-thane', district: 'Thane', centreId: 'cnt-magicbus-kalwa', centreName: 'Kalwa Tailoring Hub', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', m0Value: 4850, m6Value: 5400, netDelta: 550, valueUnit: '₹/mo', shopOrHabitStatus: 'Paused (Audit Hold)', upiActive: false, bankLoan: false, emergencyReady: false },
  { tokenId: '#MH-THA-0419', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', branchId: 'br-magicbus-thane', district: 'Thane', centreId: 'cnt-magicbus-mumbra', centreName: 'Mumbra Outreach Centre', trade: 'Retail / Kirana', m0Band: '> ₹6,000/mo', m0Value: 6150, m6Value: 6450, netDelta: 300, valueUnit: '₹/mo', shopOrHabitStatus: 'Closed at M4', upiActive: true, bankLoan: false, emergencyReady: false },
  { tokenId: '#MH-CHK-0118', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', branchId: 'br-magicbus-pune', district: 'Pune Industrial', centreId: 'cnt-magicbus-chakan', centreName: 'Chakan Industrial Belt', trade: 'Tailoring', m0Band: '₹4,000–₹6,000/mo', m0Value: 4900, m6Value: 6450, netDelta: 1550, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (Clean Cluster)', upiActive: true, bankLoan: true, emergencyReady: true },
  { tokenId: '#MH-BHO-0144', program: 'micro-skilling', ngoId: 'magic-bus', ngoName: 'Partner D', branchId: 'br-magicbus-pune', district: 'Pune Industrial', centreId: 'cnt-magicbus-bhosari', centreName: 'Bhosari Cluster Centre', trade: 'Food & Culinary', m0Band: '< ₹4,000/mo', m0Value: 3850, m6Value: 5500, netDelta: 1650, valueUnit: '₹/mo', shopOrHabitStatus: 'Active Shop (Clean Cluster)', upiActive: true, bankLoan: false, emergencyReady: true },

  // Educate Girls Jabalpur (Literacy)
  { tokenId: '#MP-JAB-0501', program: 'literacy', ngoId: 'educate-girls', ngoName: 'Educate Girls', branchId: 'br-eg-jabalpur', district: 'Jabalpur', centreId: 'cnt-educategirls-patan', centreName: 'Patan Block Centre', trade: 'Reading & Numeracy', m0Band: '< ₹4,000/mo', m0Value: 16, m6Value: 86, netDelta: 70, valueUnit: '%', shopOrHabitStatus: 'FLN Level 3 Passed', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MP-JAB-0529', program: 'literacy', ngoId: 'educate-girls', ngoName: 'Educate Girls', branchId: 'br-eg-jabalpur', district: 'Jabalpur', centreId: 'cnt-educategirls-patan', centreName: 'Patan Block Centre', trade: 'Digital & Banking', m0Band: '₹4,000–₹6,000/mo', m0Value: 20, m6Value: 88, netDelta: 68, valueUnit: '%', shopOrHabitStatus: 'Independent UPI User', upiActive: true, bankLoan: true, emergencyReady: true },
  { tokenId: '#MP-JAB-0584', program: 'literacy', ngoId: 'educate-girls', ngoName: 'Educate Girls', branchId: 'br-eg-jabalpur', district: 'Jabalpur', centreId: 'cnt-educategirls-sihora', centreName: 'Sihora Rural Centre', trade: 'Reading & Numeracy', m0Band: '< ₹4,000/mo', m0Value: 18, m6Value: 82, netDelta: 64, valueUnit: '%', shopOrHabitStatus: 'FLN Level 3 Passed', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MP-JAB-0610', program: 'literacy', ngoId: 'educate-girls', ngoName: 'Educate Girls', branchId: 'br-eg-jabalpur', district: 'Jabalpur', centreId: 'cnt-educategirls-sihora', centreName: 'Sihora Rural Centre', trade: 'Digital & Banking', m0Band: '₹4,000–₹6,000/mo', m0Value: 22, m6Value: 84, netDelta: 62, valueUnit: '%', shopOrHabitStatus: 'Weekly Budget Kept', upiActive: false, bankLoan: false, emergencyReady: true },

  // Room to Read Nashik (Literacy)
  { tokenId: '#MH-NAS-0903', program: 'literacy', ngoId: 'room-to-read', ngoName: 'Room to Read', branchId: 'br-rtr-nashik', district: 'Nashik', centreId: 'cnt-roomtoread-igatpuri', centreName: 'Igatpuri Cluster Centre', trade: 'Reading & Numeracy', m0Band: '< ₹4,000/mo', m0Value: 18, m6Value: 82, netDelta: 64, valueUnit: '%', shopOrHabitStatus: 'FLN Level 3 Passed', upiActive: true, bankLoan: false, emergencyReady: true },
  { tokenId: '#MH-NAS-0947', program: 'literacy', ngoId: 'room-to-read', ngoName: 'Room to Read', branchId: 'br-rtr-nashik', district: 'Nashik', centreId: 'cnt-roomtoread-igatpuri', centreName: 'Igatpuri Cluster Centre', trade: 'Digital & Banking', m0Band: '₹4,000–₹6,000/mo', m0Value: 21, m6Value: 80, netDelta: 59, valueUnit: '%', shopOrHabitStatus: 'Independent UPI User', upiActive: true, bankLoan: true, emergencyReady: true },
  { tokenId: '#MH-NAS-0982', program: 'literacy', ngoId: 'room-to-read', ngoName: 'Room to Read', branchId: 'br-rtr-nashik', district: 'Nashik', centreId: 'cnt-roomtoread-sinnar', centreName: 'Sinnar Block Centre', trade: 'Reading & Numeracy', m0Band: '< ₹4,000/mo', m0Value: 19, m6Value: 78, netDelta: 59, valueUnit: '%', shopOrHabitStatus: 'FLN Level 3 Passed', upiActive: false, bankLoan: false, emergencyReady: false },
  { tokenId: '#MH-NAS-1015', program: 'literacy', ngoId: 'room-to-read', ngoName: 'Room to Read', branchId: 'br-rtr-nashik', district: 'Nashik', centreId: 'cnt-roomtoread-sinnar', centreName: 'Sinnar Block Centre', trade: 'Digital & Banking', m0Band: '₹4,000–₹6,000/mo', m0Value: 20, m6Value: 79, netDelta: 59, valueUnit: '%', shopOrHabitStatus: 'Weekly Budget Kept', upiActive: true, bankLoan: false, emergencyReady: true },
];
