// Training: completion, attendance and what the 3-month survey shows.

import React from 'react';
import { PARTNERS, type CohortNumber, type PartnerId } from '../data/config';
import type { Woman } from '../data/generate';
import {
  BATCH_COMPLETION_BANDS,
  getBatchCompletionBands,
  getCompletion,
  getMeanAttendance,
  getShareAtThreeMonths,
  isTrainingEnded,
} from '../data/metrics';
import { MetricTable } from '../components/programmes/MetricTable';
import { SharedFilters } from '../components/programmes/SharedFilters';
import { FigureRow, OutcomeScreen, Panel } from '../components/programmes/parts';
import { useProgrammeData } from '../components/programmes/useProgrammeData';
import { StatusValue, countOf, formatValue } from '../components/programmes/values';
import { formatCount } from './pulse/format';

interface Group {
  key: string;
  name: string;
  rows: Woman[];
}

export const TrainingEarlySignals: React.FC = () => {
  const data = useProgrammeData();
  const { scoped, isMicro } = data;
  const signal = isMicro ? 'businessActive' : 'passesReadingNumbers';
  const signalLabel = isMicro ? 'Business active at 3 months' : 'Passes reading at 3 months';

  const partners: Group[] = (Object.keys(PARTNERS) as PartnerId[])
    .map((id) => ({ key: id, name: PARTNERS[id].displayName, rows: scoped.filter((w) => w.partnerId === id) }))
    .filter((g) => g.rows.length > 0);
  const cohorts: Group[] = ([1, 2, 3] as CohortNumber[])
    .map((c) => ({ key: String(c), name: `Cohort ${c}`, rows: scoped.filter((w) => w.cohort === c) }))
    .filter((g) => g.rows.length > 0);

  const completion = getCompletion(scoped);
  const attendance = getMeanAttendance(scoped);
  const early = getShareAtThreeMonths(scoped, signal);
  const bands = getBatchCompletionBands(scoped);

  const columns = (label: string) => [
    { label, render: (g: Group) => <span className="font-medium">{g.name}</span> },
    { label: 'Women', align: 'right' as const, render: (g: Group) => formatCount(g.rows.length) },
    {
      label: 'Completion',
      align: 'right' as const,
      render: (g: Group) =>
        g.rows.some((w) => isTrainingEnded(w.cohort)) ? (
          <StatusValue measure="completion" result={getCompletion(g.rows)} />
        ) : (
          <span className="text-[#646058]">In training</span>
        ),
    },
    { label: 'Mean attendance', align: 'right' as const, render: (g: Group) => formatValue(getMeanAttendance(g.rows), 'pct') },
    {
      label: signalLabel,
      align: 'right' as const,
      render: (g: Group) => formatValue(getShareAtThreeMonths(g.rows, signal), 'pct'),
    },
  ];

  return (
    <div className="space-y-4">
      <section aria-label="Training filters" className="bg-[#FCFBF8] border border-[#E5DFD3] rounded-2xl px-4 py-3 shadow-2xs">
        <SharedFilters programme={data.programme} />
      </section>
      <OutcomeScreen title="Training" data={data}>
        <FigureRow
          figures={[
            { label: 'Women', value: formatCount(scoped.length) },
            {
              label: 'Completion',
              value: <StatusValue measure="completion" result={completion} />,
              note: completion.status === 'ok' ? countOf(completion) : undefined,
            },
            { label: 'Mean attendance', value: formatValue(attendance, 'pct') },
            {
              label: signalLabel,
              value: formatValue(early, 'pct'),
              note: early.status === 'ok' ? `${countOf(early)} surveyed` : undefined,
            },
          ]}
        />
        <Panel title="By partner">
          <MetricTable<Group> caption="Training by partner" testId="training-partners" rows={partners} rowKey={(g) => g.key} columns={columns('Partner')} />
        </Panel>
        <Panel title="By cohort">
          <MetricTable<Group> caption="Training by cohort" testId="training-cohorts" rows={cohorts} rowKey={(g) => g.key} columns={columns('Cohort')} />
        </Panel>
        <Panel title="Batches by completion" note={`${formatCount(bands.batches)} batches`}>
          <MetricTable
            caption="Number of batches in each completion range"
            testId="training-bands"
            rows={[...BATCH_COMPLETION_BANDS]}
            rowKey={(band) => band.key}
            columns={[
              {
                label: 'Completion',
                render: (band) =>
                  band.max <= 0.85 ? (
                    <span className="inline-flex items-center gap-1 text-[var(--risk-crimson)] font-medium">
                      <span aria-hidden="true">▼</span>
                      {band.label}
                    </span>
                  ) : (
                    band.label
                  ),
              },
              { label: 'Batches', align: 'right', render: (band) => formatCount(bands.counts[band.key]) },
            ]}
          />
        </Panel>
      </OutcomeScreen>
    </div>
  );
};
