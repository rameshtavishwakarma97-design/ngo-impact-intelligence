// What changed for the same women between intake and 6 months, row for row with
// "Grant and result": each cell is both numbers, a line on a shared scale and the change.

import React, { useMemo } from 'react';
import type { Woman } from '../../data/generate';
import {
  type BeforeAfter,
  type IndicatorKey,
  type MetricResult,
  getBusinessEntry,
  getBusinessSurvival,
  getFollowedUp,
  getIncomeBeforeAfter,
  getIndicatorBeforeAfter,
} from '../../data/metrics';
import { formatCount, formatInrExact, formatPct } from '../../pages/pulse/format';
import { DEFINITIONS, InfoButton } from '../programmes/parts';
import { formatChange } from '../programmes/values';
import { ChangeMark, DOT, TICK, unavailable } from './marks';
import { type PartnerColumn, PartnerTable } from './PartnerTable';
import { Key, NameCell, type Row, SECONDARY, Section, Sub, womenOf } from './shared';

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
          const own = womenOf(women, row);
          // Every measure compares the followed-up women, so scan only them. With none,
          // keep all rows so the reason (not due, or no women) can still be told.
          const followed = getFollowedUp(own);
          const same = followed.length ? followed : own;
          return {
            row,
            changed: {
              compared: followed.length,
              values: Object.fromEntries(
                measures.map(({ key }) => [
                  key,
                  key === 'income' ? getIncomeBeforeAfter(same) : getIndicatorBeforeAfter(same, key),
                ])
              ),
              survival: getBusinessSurvival(same),
              entry: getBusinessEntry(same),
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
