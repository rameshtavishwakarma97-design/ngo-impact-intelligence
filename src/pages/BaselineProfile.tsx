// Intake profile: who the women were before training.

import React from 'react';
import { PARTNERS, TRADES, type PartnerId } from '../data/config';
import type { Woman } from '../data/generate';
import {
  getMedianMonthlyIncome,
  getShareOfWomen,
  matchesIncomeBand,
  type IncomeBandFilter,
} from '../data/metrics';
import { MetricTable } from '../components/programmes/MetricTable';
import { SharedFilters } from '../components/programmes/SharedFilters';
import { FigureRow, OutcomeScreen, Panel } from '../components/programmes/parts';
import { useProgrammeData } from '../components/programmes/useProgrammeData';
import { formatValue } from '../components/programmes/values';
import { formatCount } from './pulse/format';

interface Slice {
  label: string;
  matches: (w: Woman) => boolean;
}

const AGE_SLICES: Slice[] = ['18-25', '26-35', '36-45', '46+'].map((band) => ({
  label: band.replace('-', '–'),
  matches: (w) => w.ageBand === band,
}));

const INCOME_SLICES: Slice[] = (
  [
    ['below_4000', 'Below ₹4,000'],
    ['4000_6000', '₹4,000–6,000'],
    ['above_6000', 'Above ₹6,000'],
  ] as [IncomeBandFilter, string][]
).map(([band, label]) => ({ label, matches: (w) => matchesIncomeBand(w.m0.monthlyIncome, band) }));

const TRADE_SLICES: Slice[] = TRADES.map((trade) => ({ label: trade, matches: (w) => w.trade === trade }));

const MICRO_ANSWERS: Slice[] = [
  { label: 'Business active', matches: (w) => w.m0.businessActive },
  { label: 'Bank account', matches: (w) => w.m0.hasBankAccount },
  { label: 'Reported UPI use', matches: (w) => w.m0.usesUpi },
  { label: 'Smartphone', matches: (w) => w.hasSmartphone },
];

const LITERACY_ANSWERS: Slice[] = [
  { label: 'Passes reading', matches: (w) => w.m0.passesReadingNumbers },
  { label: 'Reads passbook', matches: (w) => w.m0.readsPassbookUnaided },
  { label: 'Bank account', matches: (w) => w.m0.hasBankAccount },
  { label: 'Smartphone', matches: (w) => w.hasSmartphone },
];

const Distribution: React.FC<{ title: string; heading: string; slices: Slice[]; women: Woman[] }> = ({
  title,
  heading,
  slices,
  women,
}) => (
  <Panel title={title}>
    <MetricTable<Slice>
      caption={title}
      rows={slices}
      rowKey={(s) => s.label}
      columns={[
        { label: heading, render: (s) => <span className="font-medium">{s.label}</span> },
        { label: 'Women', align: 'right', render: (s) => formatCount(women.filter(s.matches).length) },
        { label: 'Share', align: 'right', render: (s) => formatValue(getShareOfWomen(women, s.matches), 'pct') },
      ]}
    />
  </Panel>
);

export const BaselineProfile: React.FC = () => {
  const data = useProgrammeData();
  const { scoped, isMicro } = data;
  const answers = isMicro ? MICRO_ANSWERS : LITERACY_ANSWERS;
  const partners = (Object.keys(PARTNERS) as PartnerId[])
    .map((id) => ({ id, rows: scoped.filter((w) => w.partnerId === id) }))
    .filter((p) => p.rows.length > 0);

  return (
    <div className="space-y-4">
      <section aria-label="Intake filters" className="bg-[#FFFFFF] border border-[#DCE3E7] rounded-2xl px-4 py-3 shadow-2xs">
        <SharedFilters programme={data.programme} />
      </section>
      <OutcomeScreen title="Intake baseline" data={data}>
        <FigureRow
          figures={[
            { label: 'Women', value: formatCount(scoped.length) },
            ...(isMicro
              ? [{ label: 'Median monthly income', value: formatValue(getMedianMonthlyIncome(scoped, 'm0'), 'inr') }]
              : []),
            ...answers.map((a) => ({ label: a.label, value: formatValue(getShareOfWomen(scoped, a.matches), 'pct') })),
          ]}
        />
        <section className={`grid grid-cols-1 ${isMicro ? 'lg:grid-cols-3' : ''} gap-5 items-start`}>
          <Distribution title="Age" heading="Age band" slices={AGE_SLICES} women={scoped} />
          {isMicro && (
            <>
              <Distribution title="Starting income" heading="Monthly" slices={INCOME_SLICES} women={scoped} />
              <Distribution title="Trade" heading="Trade" slices={TRADE_SLICES} women={scoped} />
            </>
          )}
        </section>
        <Panel title="By partner, at intake">
          <MetricTable
            caption="Intake figures by partner"
            testId="baseline-partners"
            rows={partners}
            rowKey={(p) => p.id}
            columns={[
              { label: 'Partner', render: (p) => <span className="font-medium">{PARTNERS[p.id].displayName}</span> },
              { label: 'Women', align: 'right', render: (p) => formatCount(p.rows.length) },
              ...(isMicro
                ? [
                    {
                      label: 'Median income',
                      align: 'right' as const,
                      render: (p: (typeof partners)[number]) => formatValue(getMedianMonthlyIncome(p.rows, 'm0'), 'inr'),
                    },
                  ]
                : []),
              ...answers.map((a) => ({
                label: a.label,
                align: 'right' as const,
                render: (p: (typeof partners)[number]) => formatValue(getShareOfWomen(p.rows, a.matches), 'pct'),
              })),
            ]}
          />
        </Panel>
      </OutcomeScreen>
    </div>
  );
};
