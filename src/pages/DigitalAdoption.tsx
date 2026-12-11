import React from 'react';
import {
  type IndicatorKey,
  getCountsByDistrict,
  getFollowUpCoverage,
  getFollowedUp,
  getIndicatorBeforeAfter,
} from '../data/metrics';
import { MetricTable } from '../components/programmes/MetricTable';
import {
  DEFINITIONS,
  Dumbbell,
  FigureRow,
  OutcomeScreen,
  Panel,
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
import { figuresFor } from '../data/verticals';
import { UPI_ACTIVE_MIN } from '../data/comparison';

const MICRO_ROWS: { key: IndicatorKey; label: string }[] = [
  { key: 'hasBankAccount', label: 'Bank account' },
  { key: 'usesUpi', label: 'Reported UPI use' },
  { key: 'hasFormalCredit', label: 'Formal credit' },
];

const LITERACY_ROWS: { key: IndicatorKey; label: string }[] = [
  { key: 'readsPassbookUnaided', label: 'Reads passbook unaided' },
  { key: 'upiUnaided', label: 'UPI payment unaided' },
  { key: 'hasBankAccount', label: 'Bank account' },
];

const Digital: React.FC<{ data: ProgrammeData }> = ({ data }) => {
  const rows = (data.isMicro ? MICRO_ROWS : LITERACY_ROWS).map((row) => ({
    ...row,
    value: getIndicatorBeforeAfter(data.scoped, row.key),
  }));
  const coverage = getFollowUpCoverage(data.scoped);
  const upiKey: IndicatorKey = data.isMicro ? 'usesUpi' : 'upiUnaided';
  const gapTitle = data.isMicro ? 'No reported UPI use at 6 months' : 'No unaided UPI payment at 6 months';
  const without = getCountsByDistrict(data.scoped, (w) => !w.m6![upiKey]);
  const withoutTotal = without.reduce((sum, d) => sum + d.count, 0);
  const followedUp = getFollowedUp(data.scoped).length;

  return (
    <>
      <FigureRow
        figures={[
          ...rows.map((row) => beforeAfterFigure(row.label, row.value, 'pct', [DEFINITIONS.compared])),
          {
            label: 'Follow-up coverage',
            value: <StatusValue measure="coverage" result={coverage} />,
            note: coverage.status === 'ok' ? `${countOf(coverage)} due` : undefined,
            info: [DEFINITIONS.coverage],
          },
        ]}
      />

      {data.isMicro && (() => {
        const t = figuresFor(data.scoped, 'micro-skilling').paths.upiActive;
        const active = { ...t, change: t.m0.value === null || t.m6.value === null ? null : t.m6.value - t.m0.value };
        return <Panel title="Active UPI use" note={`${comparedWomen(active)} women with activity data`} info={[
          `At least ${UPI_ACTIVE_MIN} payment transactions in the last 30 days, using mock SMS-derived counts.`,
          'Only women with activity data at intake and six months are compared. Missing activity data is excluded, not counted as no use.',
          'Reported UPI use above is a separate survey measure and has a different denominator.',
        ]}>
          <div className="mb-2 text-sm tabular-nums">{formatValue(t.m0, 'pct')} → {formatValue(t.m6, 'pct')} · {formatChange(active.change, 'pct')}</div>
          <Dumbbell before={t.m0} after={t.m6} max={1} />
        </Panel>;
      })()}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel
          className="lg:col-span-7"
          title="Intake to 6 months"
          note={`${comparedWomen(rows[0].value)} women`}
          info={[DEFINITIONS.compared]}
        >
          <ul data-testid="access-ladder" className="divide-y divide-[#DCE3E7]">
            {rows.map((row) => (
              <li key={row.key} className="py-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">{row.label}</span>
                  <span className="tabular-nums">
                    <span className="text-[#5D6B72]">{formatValue(row.value.m0, 'pct')} → </span>
                    <span className="font-semibold">{formatValue(row.value.m6, 'pct')}</span>
                    <span className="ml-1.5 text-xs text-[#5D6B72]">
                      {formatChange(row.value.change, 'pct')}
                    </span>
                  </span>
                </div>
                <Dumbbell before={row.value.m0} after={row.value.m6} max={1} />
              </li>
            ))}
          </ul>
          <div className="text-xs text-[#5D6B72]">Hollow: intake · Solid: 6 months</div>
        </Panel>

        <Panel
          className="lg:col-span-5"
          title={gapTitle}
          note={followedUp > 0 ? `${formatCount(withoutTotal)} of ${formatCount(followedUp)}` : undefined}
        >
          {followedUp === 0 ? (
            <div className="py-6 text-center text-xs text-[#5D6B72]">{formatValue(rows[0].value.m6, 'pct')}</div>
          ) : (
            <MetricTable
              caption={`${gapTitle}, by district`}
              testId="no-upi-districts"
              rows={without}
              rowKey={(r) => r.district}
              columns={[
                { label: 'District', render: (r) => r.district },
                { label: 'Women', align: 'right', render: (r) => formatCount(r.count) },
                { label: 'Of followed up', align: 'right', render: (r) => formatValue(r.share, 'pct') },
              ]}
            />
          )}
        </Panel>
      </section>
    </>
  );
};

export const DigitalAdoption: React.FC = () => {
  const data = useProgrammeData();
  return (
    <OutcomeScreen title={data.isMicro ? 'Financial and digital' : 'Banking and UPI'} data={data}>
      <Digital data={data} />
    </OutcomeScreen>
  );
};
