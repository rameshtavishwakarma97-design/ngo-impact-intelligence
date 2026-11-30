// Delivery, and each NGO against its own earlier cohort, row for row with the
// blocks above: open dot = cohort 1, filled dot = cohort 2.

import React, { useMemo } from 'react';
import type { Woman } from '../../data/generate';
import {
  type IndicatorKey,
  type MetricResult,
  filterWomen,
  getCompletion,
  getFollowUpCoverage,
  getMeanAttendance,
  getMeasureStatus,
  getShareAtThreeMonths,
} from '../../data/metrics';
import { formatCount, formatPct } from '../../pages/pulse/format';
import { DEFINITIONS, InfoButton } from '../programmes/parts';
import { formatChange } from '../programmes/values';
import { ChangeMark, DOT, TICK, unavailable } from './marks';
import { type PartnerColumn, PartnerTable } from './PartnerTable';
import { Key, MARK, NameCell, type Row, Section, Sub } from './shared';

interface Pair {
  c1: MetricResult;
  c2: MetricResult;
}

interface DeliveryRow {
  row: Row;
  cohortSizes: [number, number];
  completion: Pair;
  attendance: Pair;
  followUp: MetricResult;
  threeMonths: Pair[];
}

const AT_THREE: Record<'micro' | 'literacy', { key: IndicatorKey; label: string }[]> = {
  micro: [
    { key: 'businessActive', label: 'Business at 3 months' },
    { key: 'usesUpi', label: 'UPI at 3 months' },
  ],
  literacy: [
    { key: 'passesReadingNumbers', label: 'Reading at 3 months' },
    { key: 'upiUnaided', label: 'UPI unaided at 3 months' },
  ],
};

/** A value, with the red or amber mark of the rule for it where one exists. */
const Value: React.FC<{ result: MetricResult; rule?: 'completion' | 'coverage' }> = ({ result, rule }) => {
  const tone = rule ? getMeasureStatus(rule, result).tone : 'neutral';
  const mark = tone === 'red' || tone === 'amber' ? MARK[tone] : null;
  return (
    <span className={`whitespace-nowrap font-medium ${mark ? `rounded px-1 ${mark.className}` : ''}`}>
      {mark && (
        <>
          <span aria-hidden="true">{mark.symbol} </span>
          <span className="sr-only">{tone === 'red' ? 'Limit broken: ' : 'Worth a look: '}</span>
        </>
      )}
      {formatPct(result.value!)}
    </span>
  );
};

const CohortCell: React.FC<{ pair: Pair; all: number | null; rule?: 'completion' }> = ({ pair, all, rule }) => {
  const { c1, c2 } = pair;
  const before = c1.status === 'ok' ? c1.value! : null;
  const after = c2.status === 'ok' ? c2.value! : null;
  if (before === null && after === null) return unavailable(c2.status === 'none' ? c1 : c2);
  if (before === null || after === null) {
    return (
      <span className="block">
        <Value result={after === null ? c1 : c2} rule={rule} />
        <Sub>cohort {after === null ? 1 : 2} only</Sub>
      </span>
    );
  }
  return (
    <span className="block">
      <span className="flex flex-wrap items-baseline gap-x-1">
        <span className="whitespace-nowrap text-[var(--text-secondary)]">
          <span className="sr-only">Cohort 1 </span>
          {formatPct(before)}
        </span>
        <span className="whitespace-nowrap">
          <span aria-hidden="true">→ </span>
          <span className="sr-only">, cohort 2 </span>
          <Value result={c2} rule={rule} />
        </span>
      </span>
      <ChangeMark from={before} to={after} all={all} max={1} />
      <Sub>{formatChange(after - before, 'pct')}</Sub>
    </span>
  );
};

export const DeliveryBlock: React.FC<{
  women: Woman[];
  groups: { key: string; rows: Row[] }[];
  isMicro: boolean;
}> = ({ women, groups, isMicro }) => {
  const atThree = AT_THREE[isMicro ? 'micro' : 'literacy'];

  const deliveryGroups = useMemo(
    () =>
      groups.map((group) => ({
        key: group.key,
        rows: group.rows.map((row): DeliveryRow => {
          const own = filterWomen(women, row.filters);
          const one = own.filter((w) => w.cohort === 1);
          const two = own.filter((w) => w.cohort === 2);
          const pair = (of: (rows: Woman[]) => MetricResult): Pair => ({ c1: of(one), c2: of(two) });
          return {
            row,
            cohortSizes: [one.length, two.length],
            completion: pair((rows) => getCompletion(rows)),
            attendance: pair(getMeanAttendance),
            followUp: getFollowUpCoverage(own),
            threeMonths: atThree.map(({ key }) => pair((rows) => getShareAtThreeMonths(rows, key))),
          };
        }),
      })),
    [women, groups, atThree]
  );

  const all = deliveryGroups.flatMap((g) => g.rows).find((r) => r.row.level === 'reference');
  const latest = (pair?: Pair) => pair?.c2.value ?? null;

  const columns: PartnerColumn<DeliveryRow>[] = [
    {
      label: 'NGO and district',
      width: '20%',
      render: ({ row, cohortSizes: [one, two] }) => (
        <NameCell row={row} extra={`${formatCount(one)} and ${formatCount(two)} women`} />
      ),
    },
    {
      label: 'Completion',
      width: '16%',
      render: (r) => <CohortCell pair={r.completion} all={latest(all?.completion)} rule="completion" />,
    },
    {
      label: 'Attendance',
      width: '16%',
      render: (r) => <CohortCell pair={r.attendance} all={latest(all?.attendance)} />,
    },
    {
      label: 'Follow-up, cohort 1',
      width: '16%',
      info: <InfoButton label="Follow-up" lines={[DEFINITIONS.coverage]} />,
      render: ({ followUp }) =>
        followUp.status === 'ok' ? (
          <span className="block">
            <Value result={followUp} rule="coverage" />
            <ChangeMark to={followUp.value!} all={all?.followUp.value ?? null} max={1} />
          </span>
        ) : (
          unavailable(followUp)
        ),
    },
    ...atThree.map(
      ({ label }, i): PartnerColumn<DeliveryRow> => ({
        label,
        width: '16%',
        render: (r) => <CohortCell pair={r.threeMonths[i]} all={latest(all?.threeMonths[i])} />,
      })
    ),
  ];

  return (
    <Section
      id="delivery"
      title="Delivery, cohort 1 to cohort 2"
      legend={
        <>
          <Key mark={<span className={`block ${DOT.before}`} />} label="Cohort 1" />
          <Key mark={<span className={`block ${DOT.after}`} />} label="Cohort 2" />
          <Key mark={<span className={`block ${TICK}`} />} label="All NGOs, latest" />
          <Key mark={<span className="text-[var(--red)]">▲</span>} label="Limit broken" />
          <Key mark={<span className="text-[var(--gold)]">●</span>} label="Worth a look" />
          <InfoButton
            label="Cohorts"
            lines={[
              'The number under each name is the women in cohort 1 and cohort 2.',
              'Cohort 3 is still in training and is not shown. Only cohort 1 is due for a 6-month survey.',
            ]}
          />
        </>
      }
    >
      <PartnerTable
        caption="Delivery by NGO and district, cohort 1 and cohort 2"
        testId="delivery-table"
        columns={columns}
        groups={deliveryGroups}
        rowKey={(r) => r.row.key}
        isReference={(r) => r.row.level === 'reference'}
      />
    </Section>
  );
};
