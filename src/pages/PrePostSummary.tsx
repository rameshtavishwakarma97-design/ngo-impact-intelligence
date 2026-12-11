import React from 'react';
import {
  type BeforeAfter,
  type IndicatorKey,
  type MetricResult,
  getBusinessSurvival,
  getCompletion,
  getEnrolled,
  getFollowUpCoverage,
  getIncomeBeforeAfter,
  getIndicatorBeforeAfter,
  getSuccessLiteracy,
  getSuccessMicroSkilling,
} from '../data/metrics';
import { MetricTable } from '../components/programmes/MetricTable';
import { DEFINITIONS, FigureRow, OutcomeScreen, Panel } from '../components/programmes/parts';
import { type ProgrammeData, useProgrammeData } from '../components/programmes/useProgrammeData';
import {
  type ValueKind,
  StatusValue,
  countOf,
  formatChange,
  formatValue,
} from '../components/programmes/values';
import { formatCount } from './pulse/format';

interface ScoreRow {
  label: string;
  kind: ValueKind;
  before: MetricResult | null; // null where there is no intake value
  after: MetricResult;
  change: number | null;
}

const fromBeforeAfter = (label: string, kind: ValueKind, v: BeforeAfter): ScoreRow => ({
  label,
  kind,
  before: v.m0,
  after: v.m6,
  change: v.change,
});

function scoreRows(data: ProgrammeData): ScoreRow[] {
  const indicator = (label: string, key: IndicatorKey) =>
    fromBeforeAfter(label, 'pct', getIndicatorBeforeAfter(data.scoped, key));

  if (data.isMicro) {
    return [
      fromBeforeAfter('Median monthly income', 'inr', getIncomeBeforeAfter(data.scoped)),
      indicator('Business active', 'businessActive'),
      {
        label: 'Still active, 3 to 6 months',
        kind: 'pct',
        before: null,
        after: getBusinessSurvival(data.scoped),
        change: null,
      },
      indicator('Reported UPI use', 'usesUpi'),
      indicator('Bank account', 'hasBankAccount'),
      indicator('Formal credit', 'hasFormalCredit'),
    ];
  }
  return [
    indicator('Passes reading and numbers test', 'passesReadingNumbers'),
    indicator('Reads passbook unaided', 'readsPassbookUnaided'),
    indicator('UPI payment unaided', 'upiUnaided'),
    indicator('Manages household money', 'managesHouseholdMoney'),
    indicator('Bank account', 'hasBankAccount'),
  ];
}

const Scorecard: React.FC<{ data: ProgrammeData }> = ({ data }) => {
  const enrolled = getEnrolled(data.scoped);
  const coverage = getFollowUpCoverage(data.scoped);
  const completion = getCompletion(data.scoped);
  const success = data.isMicro
    ? getSuccessMicroSkilling(data.scoped)
    : getSuccessLiteracy(data.scoped);

  return (
    <>
      <FigureRow
        figures={[
          { label: 'Women', value: formatCount(enrolled.value) },
          {
            label: 'Followed up',
            value: coverage.status === 'not_due' ? '—' : formatCount(coverage.numerator),
            note: coverage.status === 'not_due' ? undefined : `of ${formatCount(coverage.denominator)} due`,
          },
          {
            label: 'Follow-up coverage',
            value: <StatusValue measure="coverage" result={coverage} />,
            info: [DEFINITIONS.coverage],
          },
          {
            label: 'Completion',
            value: <StatusValue measure="completion" result={completion} />,
            note: completion.status === 'ok' ? countOf(completion) : undefined,
          },
          {
            label: 'Met success mark',
            value: <StatusValue measure="success" result={success} baseline={data.successBaseline} />,
            note: success.status === 'ok' ? `${countOf(success)} due` : undefined,
            info: [data.isMicro ? DEFINITIONS.successMicro : DEFINITIONS.successLiteracy],
          },
        ]}
      />

      <Panel
        title="Intake and 6 months"
        info={[DEFINITIONS.compared, DEFINITIONS.business, DEFINITIONS.survival]}
      >
        <MetricTable<ScoreRow>
          caption="Outcomes at intake and 6 months"
          testId="scorecard-table"
          rows={scoreRows(data)}
          rowKey={(r) => r.label}
          columns={[
            { label: 'Outcome', render: (r) => <span className="font-medium">{r.label}</span> },
            { label: 'Intake', align: 'right', render: (r) => (r.before ? formatValue(r.before, r.kind) : '—') },
            { label: '6 months', align: 'right', render: (r) => formatValue(r.after, r.kind) },
            { label: 'Change', align: 'right', render: (r) => formatChange(r.change, r.kind) },
            {
              label: 'Women compared',
              align: 'right',
              render: (r) => (r.after.denominator ? formatCount(r.after.denominator) : '—'),
            },
          ]}
        />
      </Panel>
    </>
  );
};

export const PrePostSummary: React.FC = () => {
  const data = useProgrammeData();
  return (
    <OutcomeScreen title="Before and after" data={data}>
      <Scorecard data={data} />
    </OutcomeScreen>
  );
};
