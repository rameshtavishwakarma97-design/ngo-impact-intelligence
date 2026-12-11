import React from 'react';
import {
  getBusinessSurvival,
  getBusinessTransitions,
  getCountsByDistrict,
  getFollowUpCoverage,
  getIndicatorBeforeAfter,
  isBusinessClosed,
} from '../data/metrics';
import { MetricTable } from '../components/programmes/MetricTable';
import {
  DEFINITIONS,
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
  formatValue,
} from '../components/programmes/values';
import { formatCount } from './pulse/format';

function coverageFigure(data: ProgrammeData) {
  const coverage = getFollowUpCoverage(data.scoped);
  return {
    label: 'Follow-up coverage',
    value: <StatusValue measure="coverage" result={coverage} />,
    note: coverage.status === 'ok' ? `${countOf(coverage)} due` : undefined,
    info: [DEFINITIONS.coverage],
  };
}

const MicroEnterprise: React.FC<{ data: ProgrammeData }> = ({ data }) => {
  const active = getIndicatorBeforeAfter(data.scoped, 'businessActive');
  const flow = getBusinessTransitions(data.scoped);
  const survival = getBusinessSurvival(data.scoped);
  const closedByDistrict = getCountsByDistrict(data.scoped, isBusinessClosed);
  const share = (count: number) => (flow.followedUp >= 20 ? count / flow.followedUp : null);
  const netNew =
    flow.followedUp === 0
      ? formatValue(active.m6, 'pct')
      : `${flow.netNew > 0 ? '+' : ''}${formatCount(flow.netNew)}`;

  return (
    <>
      <FigureRow
        figures={[
          beforeAfterFigure('Business active', active, 'pct', [DEFINITIONS.business, DEFINITIONS.compared]),
          {
            label: 'Net new businesses',
            value: <span className={flow.followedUp === 0 ? 'text-sm text-[#5D6B72]' : ''}>{netNew}</span>,
            note:
              flow.followedUp > 0
                ? `${formatCount(flow.started)} started · ${formatCount(flow.closed)} closed`
                : undefined,
            info: [DEFINITIONS.netNew],
          },
          {
            label: 'Still active, 3 to 6 months',
            value: formatValue(survival, 'pct'),
            note: survival.status === 'ok' ? `${countOf(survival)} active at 3 months` : undefined,
            info: [DEFINITIONS.survival],
          },
          coverageFigure(data),
        ]}
      />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel
          className="lg:col-span-7"
          title="Business, intake to 6 months"
          note={`${formatCount(flow.followedUp)} women`}
          info={[DEFINITIONS.business, DEFINITIONS.compared]}
        >
          {flow.followedUp === 0 ? (
            <div className="py-6 text-center text-xs text-[#5D6B72]">{formatValue(active.m6, 'pct')}</div>
          ) : (
            <ShareBars
              testId="business-flow"
              items={[
                { key: 'kept', label: 'Active at intake and 6 months', count: flow.kept, share: share(flow.kept) },
                { key: 'started', label: 'Started after intake', count: flow.started, share: share(flow.started) },
                { key: 'closed', label: 'Active at intake, closed by 6 months', count: flow.closed, share: share(flow.closed) },
                { key: 'never', label: 'No business at either survey', count: flow.never, share: share(flow.never) },
              ]}
            />
          )}
        </Panel>

        <div className="lg:col-span-5 min-w-0">
          <Panel
            title="Business active"
            note={`${comparedWomen(active)} women`}
            info={[DEFINITIONS.compared]}
          >
            <TrendChart kind="pct" series={[{ name: 'Business active', value: active }]} />
          </Panel>
        </div>
        <Panel className="lg:col-span-12" title="Closed businesses, by district">
            <MetricTable
              caption="Businesses active at intake and closed at 6 months, by district"
              testId="closed-districts"
              rows={closedByDistrict}
              rowKey={(r) => r.district}
              columns={[
                { label: 'District', render: (r) => r.district },
                { label: 'Closed', align: 'right', render: (r) => formatCount(r.count) },
                { label: 'Of followed up', align: 'right', render: (r) => formatValue(r.share, 'pct') },
              ]}
            />
          </Panel>
      </section>
    </>
  );
};

const LiteracyHousehold: React.FC<{ data: ProgrammeData }> = ({ data }) => {
  const household = getIndicatorBeforeAfter(data.scoped, 'managesHouseholdMoney');
  const bank = getIndicatorBeforeAfter(data.scoped, 'hasBankAccount');

  return (
    <>
      <FigureRow
        figures={[
          beforeAfterFigure('Manages household money', household, 'pct', [DEFINITIONS.compared]),
          beforeAfterFigure('Bank account', bank, 'pct'),
          coverageFigure(data),
        ]}
      />
      <Panel
        title="Household money and bank account"
        note={`${comparedWomen(household)} women`}
        info={[DEFINITIONS.compared]}
      >
        <TrendChart
          kind="pct"
          series={[
            { name: 'Manages household money', value: household },
            { name: 'Bank account', value: bank },
          ]}
        />
      </Panel>
    </>
  );
};

export const Entrepreneurship: React.FC = () => {
  const data = useProgrammeData();
  return (
    <OutcomeScreen title={data.isMicro ? 'Enterprise' : 'Household money and bank'} data={data}>
      {data.isMicro ? <MicroEnterprise data={data} /> : <LiteracyHousehold data={data} />}
    </OutcomeScreen>
  );
};
