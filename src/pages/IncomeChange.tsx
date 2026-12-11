import React from 'react';
import {
  type IndicatorKey,
  type TradeOutcomeRow,
  getCountsByDistrict,
  getFollowUpCoverage,
  getIncomeBand,
  getIncomeBeforeAfter,
  getIncomeChangeBands,
  getIndicatorBeforeAfter,
  getLiteracyOutcomes,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
  getTradeBreakdown,
} from '../data/metrics';
import { MetricTable } from '../components/programmes/MetricTable';
import {
  DEFINITIONS,
  Dumbbell,
  FigureRow,
  OutcomeScreen,
  Panel,
  ShareBars,
  TrendChart,
  beforeAfterFigure,
} from '../components/programmes/parts';
import { type ProgrammeData, useProgrammeData } from '../components/programmes/useProgrammeData';
import {
  StatusValue,
  comparedWomen,
  countOf,
  formatChange,
  formatValue,
} from '../components/programmes/values';
import { formatCount } from './pulse/format';

function successAndCoverage(data: ProgrammeData) {
  const success = data.isMicro
    ? getSuccessMicroSkilling(data.scoped)
    : getSuccessLiteracy(data.scoped);
  const coverage = getFollowUpCoverage(data.scoped);
  return [
    {
      label: 'Met success mark',
      value: <StatusValue measure="success" result={success} baseline={data.successBaseline} />,
      note: success.status === 'ok' ? `${countOf(success)} due` : undefined,
      info: [data.isMicro ? DEFINITIONS.successMicro : DEFINITIONS.successLiteracy],
    },
    {
      label: 'Follow-up coverage',
      value: <StatusValue measure="coverage" result={coverage} />,
      note: coverage.status === 'ok' ? `${countOf(coverage)} due` : undefined,
      info: [DEFINITIONS.coverage],
    },
  ];
}

const MicroEarnings: React.FC<{ data: ProgrammeData }> = ({ data }) => {
  const income = getIncomeBeforeAfter(data.scoped);
  const bands = getIncomeChangeBands(data.scoped);
  const downByDistrict = getCountsByDistrict(data.scoped, (w) => getIncomeBand(w) === 'down');
  const trades = getTradeBreakdown(data.scoped).filter((row) => row.women > 0);
  const maxIncome = Math.max(0, ...trades.flatMap((r) => [r.income.m0.value ?? 0, r.income.m6.value ?? 0]));

  return (
    <>
      <FigureRow
        figures={[
          {
            label: 'Median monthly income · intake',
            value: formatValue(income.m0, 'inr'),
            note: `${comparedWomen(income)} women compared`,
            info: [DEFINITIONS.compared],
          },
          beforeAfterFigure('Median monthly income', income, 'inr'),
          ...successAndCoverage(data),
        ]}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel
          className="lg:col-span-7"
          title="Median monthly income"
          note={`${comparedWomen(income)} women`}
          info={[DEFINITIONS.compared]}
        >
          <TrendChart kind="inr" series={[{ name: 'Median income', value: income }]} />
        </Panel>

        <Panel
          className="lg:col-span-5"
          title="Income change, intake to 6 months"
          note={`${formatCount(bands.followedUp)} women`}
          info={[DEFINITIONS.incomeBands]}
        >
          <ShareBars
            testId="income-bands"
            items={bands.bands.map((b) => ({
              key: b.key,
              label: b.label,
              count: b.count,
              share: b.share.value,
            }))}
          />
          <h3 className="pt-2 text-xs font-semibold">Down over 10%, by district</h3>
          <MetricTable
            caption="Women whose income fell more than 10%, by district"
            testId="income-down-districts"
            rows={downByDistrict}
            rowKey={(r) => r.district}
            columns={[
              { label: 'District', render: (r) => r.district },
              { label: 'Women', align: 'right', render: (r) => formatCount(r.count) },
              { label: 'Share', align: 'right', render: (r) => formatValue(r.share, 'pct') },
            ]}
          />
        </Panel>
      </section>

      <Panel title="By trade">
        <MetricTable<TradeOutcomeRow>
          caption="Income and success by trade"
          testId="trade-table"
          rows={trades}
          rowKey={(r) => r.trade}
          columns={[
            { label: 'Trade', render: (r) => <span className="font-medium">{r.trade}</span> },
            { label: 'Women', align: 'right', render: (r) => formatCount(r.women) },
            {
              label: 'Follow-up',
              align: 'right',
              render: (r) => <StatusValue measure="coverage" result={r.coverage} />,
            },
            {
              label: 'Median income, intake → 6 months',
              render: (r) =>
                r.income.m6.status === 'ok' ? (
                  <div className="space-y-0.5">
                    <div className="whitespace-nowrap">
                      {formatValue(r.income.m0, 'inr')} → {formatValue(r.income.m6, 'inr')}
                    </div>
                    <Dumbbell before={r.income.m0} after={r.income.m6} max={maxIncome} />
                  </div>
                ) : (
                  <span className="text-[#5D6B72]">{formatValue(r.income.m6, 'inr')}</span>
                ),
            },
            { label: 'Change', align: 'right', render: (r) => formatChange(r.income.change, 'inr') },
            {
              label: 'Met success mark',
              align: 'right',
              render: (r) => (
                <StatusValue measure="success" result={r.success} baseline={data.successBaseline} />
              ),
            },
          ]}
        />
      </Panel>
    </>
  );
};

const SKILLS: { key: IndicatorKey; label: string }[] = [
  { key: 'passesReadingNumbers', label: 'Passes reading and numbers test' },
  { key: 'readsPassbookUnaided', label: 'Reads passbook unaided' },
  { key: 'upiUnaided', label: 'Makes UPI payment unaided' },
  { key: 'managesHouseholdMoney', label: 'Manages household money' },
];

const LiteracyReading: React.FC<{ data: ProgrammeData }> = ({ data }) => {
  const reading = getIndicatorBeforeAfter(data.scoped, 'passesReadingNumbers');
  const outcomes = getLiteracyOutcomes(data.scoped);
  const skills = SKILLS.map((s) => ({ ...s, value: getIndicatorBeforeAfter(data.scoped, s.key) }));
  const share = (count: number) => (outcomes.due >= 20 ? count / outcomes.due : null);

  return (
    <>
      <FigureRow
        figures={[
          {
            label: 'Passes reading and numbers · intake',
            value: formatValue(reading.m0, 'pct'),
            note: `${comparedWomen(reading)} women compared`,
            info: [DEFINITIONS.compared],
          },
          beforeAfterFigure('Passes reading and numbers', reading, 'pct'),
          ...successAndCoverage(data),
        ]}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel
          className="lg:col-span-7"
          title="Passes reading and numbers test"
          note={`${comparedWomen(reading)} women`}
          info={[DEFINITIONS.compared]}
        >
          <TrendChart kind="pct" series={[{ name: 'Passes test', value: reading }]} />
        </Panel>

        <Panel
          className="lg:col-span-5"
          title="Success mark, women due"
          note={`${formatCount(outcomes.due)} women`}
          info={[DEFINITIONS.successLiteracy]}
        >
          {outcomes.due === 0 ? (
            <div className="py-6 text-center text-xs text-[#5D6B72]">Follow-up not due</div>
          ) : (
            <ShareBars
              testId="literacy-outcomes"
              items={[
                { key: 'intake', label: 'Met at intake', count: outcomes.metAtIntake, share: share(outcomes.metAtIntake) },
                { key: 'new', label: 'Newly met', count: outcomes.newlyMet, share: share(outcomes.newlyMet) },
                { key: 'not', label: 'Not met', count: outcomes.notMet, share: share(outcomes.notMet) },
                { key: 'none', label: 'Not surveyed', count: outcomes.notSurveyed, share: share(outcomes.notSurveyed) },
              ]}
            />
          )}
        </Panel>
      </section>

      <Panel title="Skills" info={[DEFINITIONS.compared]}>
        <MetricTable
          caption="Skills at intake and 6 months"
          testId="skills-table"
          rows={skills}
          rowKey={(r) => r.key}
          columns={[
            { label: 'Skill', render: (r) => <span className="font-medium">{r.label}</span> },
            { label: 'Intake', align: 'right', render: (r) => formatValue(r.value.m0, 'pct') },
            { label: '6 months', align: 'right', render: (r) => formatValue(r.value.m6, 'pct') },
            { label: 'Intake → 6 months', render: (r) => <Dumbbell before={r.value.m0} after={r.value.m6} max={1} /> },
            { label: 'Change', align: 'right', render: (r) => formatChange(r.value.change, 'pct') },
            { label: 'Women compared', align: 'right', render: (r) => comparedWomen(r.value) },
          ]}
        />
      </Panel>
    </>
  );
};

export const IncomeChange: React.FC = () => {
  const data = useProgrammeData();
  return (
    <OutcomeScreen title={data.isMicro ? 'Earnings' : 'Reading and numbers'} data={data}>
      {data.isMicro ? <MicroEarnings data={data} /> : <LiteracyReading data={data} />}
    </OutcomeScreen>
  );
};
