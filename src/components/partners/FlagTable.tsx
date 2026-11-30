// Open flags, grouped by NGO. Inside one NGO the NGO column is dropped.

import React from 'react';
import { PARTNERS } from '../../data/config';
import type { AttentionFlag } from '../../data/metrics';
import { type PartnerColumn, PartnerTable } from './PartnerTable';
import { MARK, SECONDARY } from './shared';

export const FlagTable: React.FC<{ flags: AttentionFlag[]; withNgo?: boolean }> = ({ flags, withNgo }) => {
  if (flags.length === 0) return <div className={`text-[13px] ${SECONDARY}`}>None</div>;

  // Red first inside each NGO
  const groups = [...new Set(flags.map((f) => f.partnerId))].map((partnerId) => ({
    key: partnerId,
    rows: flags
      .filter((f) => f.partnerId === partnerId)
      .sort((a, b) => Number(b.severity === 'red') - Number(a.severity === 'red')),
  }));

  const columns: PartnerColumn<AttentionFlag>[] = [
    ...(withNgo
      ? [
          {
            label: 'NGO',
            width: '20%',
            render: (f: AttentionFlag) => <span className="font-semibold">{PARTNERS[f.partnerId].displayName}</span>,
          },
        ]
      : []),
    {
      label: 'Flag',
      width: '22%',
      render: (f) => (
        <span className={`rounded px-1.5 py-0.5 font-medium ${MARK[f.severity].className}`}>
          <span aria-hidden="true">{MARK[f.severity].symbol} </span>
          {f.rule}
        </span>
      ),
    },
    { label: 'Where', width: '26%', render: (f) => f.where },
    { label: 'Value', align: 'right', width: '11%', render: (f) => f.valueLabel },
    { label: 'Limit', align: 'right', width: '12%', render: (f) => <span className={SECONDARY}>{f.limitLabel}</span> },
    { label: 'Days open', align: 'right', width: '9%', render: (f) => `${f.daysOpen}${f.daysOpenIsMinimum ? '+' : ''}` },
  ];

  return (
    <PartnerTable
      caption={withNgo ? 'Open flags by NGO' : 'Open flags'}
      testId="partner-flags"
      columns={columns}
      groups={groups}
      rowKey={(f) => f.id}
    />
  );
};
