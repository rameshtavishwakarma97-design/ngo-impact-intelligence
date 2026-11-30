// What changed for the same women between intake and 6 months, row for row with
// "Grant and result": each cell is both numbers, a line on a shared scale and the change.

import React, { useMemo } from 'react';
import type { Woman } from '../../data/generate';
import {
  type BeforeAfter,
  type IndicatorKey,
  type MetricResult,
  filterWomen,
  getBusinessEntry,
  getBusinessSurvival,
  getFollowedUp,
  getIncomeBeforeAfter,
  getIndicatorBeforeAfter,
} from '../../data/metrics';
import { STATE_LABELS, formatCount, formatInrExact, formatMetricResult, formatPct } from '../../pages/pulse/format';
import { DEFINITIONS, InfoButton } from '../programmes/parts';
import { formatChange } from '../programmes/values';
import { type PartnerColumn, PartnerTable } from './PartnerTable';
import { Key, NameCell, type Row, SECONDARY, Section, Sub } from './shared';

type Measure = IndicatorKey | 'income';

const MICRO: { key: Measure; label: string }[] = [
  { key: 'income', label: 'Median income' },
  { key: 'businessActive', label: 'Business active' },
  { key: 'usesUpi', label: 'Uses UPI' },
  { key: 'hasBankAccount', label: 'Bank account' },
  { key: 'hasFormalCredit', label: 'Formal credit' },
];

const LITERACY: { key: Measure; label: string }[] = [
  { key: 'passesReadingNumbers', label: 'Reading and numbers' },
  { key: 'upiUnaided', label: 'UPI unaided' },
  { key: 'readsPassbookUnaided', label: 'Passbook unaided' },
  { key: 'managesHouseholdMoney', label: 'Household money' },
  { key: 'hasBankAccount', label: 'Bank account' },
];

interface Changed {
  compared: number;
  values: Partial<Record<Measure, BeforeAfter>>;
  survival: MetricResult;
  entry: MetricResult;
}

interface ChangeRow {
  row: Row;
  changed: Changed;
}

const DOT = {
  before: 'h-2.5 w-2.5 rounded-full border-2 border-[var(--text-secondary)] bg-[var(--surface-card)]',
  after: 'h-2.5 w-2.5 rounded-full bg-[var(--accent)]',
} as const;
const TICK = 'h-3 w-0.5 bg-[var(--text-secondary)]';

/** Intake (open) to 6 months (filled) from zero to `max`, with where all NGOs end. */
const ChangeMark: React.FC<{ from?: number; to: number; all: number | null; max: number }> = ({
  from,
  to,
  all,
  max,
}) => {
  const at = (v: number) => Math.max(0, Math.min(100, (v / max) * 100));
  return (
    <span aria-hidden="true" className="relative my-1 block h-3 w-full">
      <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--border-visible)]" />
      {from !== undefined && (
        <span
          className="absolute top-1/2 h-[3px] -translate-y-1/2 bg-[var(--accent)] opacity-40"
          style={{ left: `${Math.min(at(from), at(to))}%`, width: `${Math.abs(at(to) - at(from))}%` }}
        />
      )}
      {all !== null && <span className={`absolute top-0 -translate-x-1/2 ${TICK}`} style={{ left: `${at(all)}%` }} />}
      {from !== undefined && (
        <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${DOT.before}`} style={{ left: `${at(from)}%` }} />
      )}
      <span className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 ${DOT.after}`} style={{ left: `${at(to)}%` }} />
    </span>
  );
};

const unavailable = (result: MetricResult) => (
  <span className={SECONDARY}>{formatMetricResult(result, String, STATE_LABELS.noWomenMatch)}</span>
);

export const BeforeAfterBlock: React.FC<{
  women: Woman[];
  groups: { key: string; rows: Row[] }[];
  isMicro: boolean;
}> = ({ women, groups, isMicro }) => {
  const measures = isMicro ? MICRO : LITERACY;

  const changeGroups = useMemo(
    () =>
      groups.map((group) => ({
        key: group.key,
        rows: group.rows.map((row): ChangeRow => {
          const own = filterWomen(women, row.filters);
          return {
            row,
            changed: {
              compared: getFollowedUp(own).length,
              values: Object.fromEntries(
                measures.map(({ key }) => [
                  key,
                  key === 'income' ? getIncomeBeforeAfter(own) : getIndicatorBeforeAfter(own, key),
                ])
              ),
              survival: getBusinessSurvival(own),
              entry: getBusinessEntry(own),
            },
          };
        }),
      })),
    [women, groups, measures]
  );

  const rows = changeGroups.flatMap((g) => g.rows);
  const all = rows.find((r) => r.row.level === 'reference')?.changed;
  const incomeMax = Math.max(
    1,
    ...rows.flatMap(({ changed }) => [changed.values.income?.m0.value ?? 0, changed.values.income?.m6.value ?? 0])
  );

  const measureColumn = ({ key, label }: { key: Measure; label: string }): PartnerColumn<ChangeRow> => {
    const isIncome = key === 'income';
    const show = (v: number) => (isIncome ? formatInrExact(v) : formatPct(v, 0));
    return {
      label,
      info:
        key === 'businessActive' ? (
          <InfoButton
            label={label}
            lines={[DEFINITIONS.business, '“Started” is the share of women with no business at intake who run one at 6 months.']}
          />
        ) : undefined,
      render: ({ changed }) => {
        const value = changed.values[key]!;
        if (value.m6.status !== 'ok' || value.m0.status !== 'ok') return unavailable(value.m6);
        const from = value.m0.value!;
        const to = value.m6.value!;
        return (
          <span className="block">
            <span className="flex flex-wrap items-baseline gap-x-1">
              <span className={`whitespace-nowrap ${SECONDARY}`}>
                <span className="sr-only">Intake </span>
                {show(from)}
              </span>
              <span className="whitespace-nowrap font-medium">
                <span aria-hidden="true">→ </span>
                <span className="sr-only">, 6 months </span>
                {show(to)}
              </span>
            </span>
            <ChangeMark from={from} to={to} all={all?.values[key]?.m6.value ?? null} max={isIncome ? incomeMax : 1} />
            <Sub>{formatChange(value.change, isIncome ? 'inr' : 'pct')}</Sub>
            {key === 'businessActive' && changed.entry.status === 'ok' && (
              <Sub>{formatPct(changed.entry.value!, 0)} started</Sub>
            )}
          </span>
        );
      },
    };
  };

  const survivalColumn: PartnerColumn<ChangeRow> = {
    label: 'Survival, 3 to 6 months',
    info: <InfoButton label="Business survival" lines={[DEFINITIONS.survival]} />,
    render: ({ changed: { survival } }) =>
      survival.status === 'ok' ? (
        <span className="block">
          <span className="font-medium">{formatPct(survival.value!, 0)}</span>
          <ChangeMark to={survival.value!} all={all?.survival.value ?? null} max={1} />
        </span>
      ) : (
        unavailable(survival)
      ),
  };

  const [first, second, ...others] = measures.map(measureColumn);
  const measured = isMicro ? [first, second, survivalColumn, ...others] : [first, second, ...others];
  const columns: PartnerColumn<ChangeRow>[] = [
    {
      label: 'NGO and district',
      width: isMicro ? '19%' : '22%',
      render: ({ row, changed }) => <NameCell row={row} extra={`${formatCount(changed.compared)} compared`} />,
    },
    ...measured.map((col) => ({ ...col, width: `${(isMicro ? 81 : 78) / measured.length}%` })),
  ];

  return (
    <Section
      id="before-after"
      title="Same women, intake to 6 months"
      legend={
        <>
          <Key mark={<span className={`block ${DOT.before}`} />} label="Intake" />
          <Key mark={<span className={`block ${DOT.after}`} />} label="6 months" />
          <Key mark={<span className={`block ${TICK}`} />} label="All NGOs at 6 months" />
          <InfoButton label="Same women" lines={[DEFINITIONS.compared, 'Only cohort 1 has reached 6 months.']} />
        </>
      }
    >
      {!all?.compared ? (
        <div className={`text-[13px] ${SECONDARY}`}>
          {unavailable(all?.values[measures[0].key]?.m6 ?? { value: null, numerator: 0, denominator: 0, status: 'none' })}
        </div>
      ) : (
        <PartnerTable
          caption="Change from intake to 6 months by NGO and district"
          testId="change-table"
          columns={columns}
          groups={changeGroups}
          rowKey={(r) => r.row.key}
          isReference={(r) => r.row.level === 'reference'}
        />
      )}
    </Section>
  );
};
