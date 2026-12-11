// Training: completion, attendance and what the 3-month survey shows.

import React, { useMemo, useRef, useState } from 'react';
import { BATCHES, CENTRES, FIELD_OFFICERS } from '../data/reference';
import { useFilters } from '../state/filters';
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
  const shared = useFilters();
  const scopeKey = JSON.stringify({ ...shared.pulseFilters, programme: data.programme });
  const [selection, setSelection] = useState<{ scope: string; band: string; page: number } | null>(null);
  const selected = selection?.scope === scopeKey ? selection : null;
  const batchRef = useRef<HTMLDivElement>(null);
  const batchRows = useMemo(() => {
    const groups = new Map<string, Woman[]>();
    for (const woman of scoped) {
      if (!isTrainingEnded(woman.cohort)) continue;
      const rows = groups.get(woman.batchId) ?? [];
      rows.push(woman);
      groups.set(woman.batchId, rows);
    }
    return [...groups.entries()].flatMap(([id, rows]) => {
      const completion = getCompletion(rows);
      const batch = BATCHES.find((b) => b.id === id);
      return batch && completion.status === 'ok' ? [{ batch, rows, completion }] : [];
    }).sort((a, b) => a.completion.value! - b.completion.value! || a.batch.name.localeCompare(b.batch.name));
  }, [scoped]);
  const selectedBand = BATCH_COMPLETION_BANDS.find((band) => band.key === selected?.band);
  const matchingBatches = selectedBand ? batchRows.filter((r) => r.completion.value! >= selectedBand.min && r.completion.value! < selectedBand.max) : [];
  const page = selected?.page ?? 0;
  const pageRows = matchingBatches.slice(page * 20, (page + 1) * 20);
  const openBand = (band: string) => {
    setSelection({ scope: scopeKey, band, page: 0 });
    requestAnimationFrame(() => { batchRef.current?.focus(); batchRef.current?.scrollIntoView({ block: 'nearest', behavior: 'instant' }); });
  };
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
          <span className="text-[#5D6B72]">In training</span>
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
      <section aria-label="Training filters" className="bg-[#FFFFFF] border border-[#DCE3E7] rounded-2xl px-4 py-3 shadow-2xs">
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
                  band.max <= 0.85 && bands.counts[band.key] > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[var(--risk-crimson)] font-medium">
                      <span aria-hidden="true">▼</span>
                      {band.label}
                    </span>
                  ) : (
                    band.label
                  ),
              },
              { label: 'Batches', align: 'right', render: (band) => formatCount(bands.counts[band.key]) },
              { label: 'Action', align: 'right', render: (band) => (
                <button type="button" disabled={bands.counts[band.key] === 0} aria-label={`View batches: ${band.label}`} aria-expanded={selected?.band === band.key} aria-controls="training-batch-results" onClick={() => openBand(band.key)} className="rounded px-2 py-1 font-semibold text-[#0B4A7D] disabled:text-[#5D6B72] disabled:opacity-50 disabled:cursor-default">
                  View batches →
                </button>
              ) },
            ]}
          />
        </Panel>
        {selectedBand && <div id="training-batch-results" ref={batchRef} tabIndex={-1} className="rounded-xl focus-visible:ring-2 focus-visible:ring-[#0B4A7D]">
          <Panel title={`Batches · ${selectedBand.label}`} note={`${formatCount(matchingBatches.length)} in current filters`}>
            <div className="mb-3 flex items-center justify-between gap-3 text-xs">
              <p role="status">{matchingBatches.length ? `${page * 20 + 1}–${Math.min((page + 1) * 20, matchingBatches.length)} of ${matchingBatches.length}` : 'No matching batches in the current filters.'}</p>
              <button type="button" onClick={() => setSelection(null)} className="rounded px-2 py-1 font-semibold text-[#0B4A7D]">Close batch list</button>
            </div>
            <MetricTable caption={`Batches with completion ${selectedBand.label}`} rows={pageRows} rowKey={(r) => r.batch.id} columns={[
              { label: 'Batch', render: (r) => <span className="font-medium">{r.batch.name}<span className="block text-[#5D6B72]">Cohort {r.batch.cohort}</span></span> },
              { label: 'Partner / centre', render: (r) => <span>{PARTNERS[r.batch.partnerId].displayName}<span className="block text-[#5D6B72]">{CENTRES.find((c) => c.id === r.batch.centreId)?.name}</span></span> },
              { label: 'Field officer', render: (r) => FIELD_OFFICERS.find((o) => o.id === r.batch.officerId)?.name ?? 'Not recorded' },
              { label: 'Women', align: 'right', render: (r) => formatCount(r.rows.length) },
              { label: 'Completion', align: 'right', render: (r) => <StatusValue measure="completion" result={r.completion} /> },
              { label: 'Action', align: 'right', render: (r) => <button type="button" aria-label={`Open women in ${r.batch.name}`} className="rounded px-2 py-1 font-semibold text-[#0B4A7D]" onClick={() => shared.openIn('geographic', { partnerId: r.batch.partnerId, place: r.batch.id, view: 'table' })}>Open women →</button> },
            ]} />
            {matchingBatches.length > 20 && <div className="mt-3 flex justify-end gap-3">
              <button type="button" disabled={page === 0} onClick={() => setSelection({ scope: scopeKey, band: selectedBand.key, page: page - 1 })} className="rounded px-3 py-2 text-sm text-[#0B4A7D] disabled:opacity-40">Previous batches</button>
              <button type="button" disabled={(page + 1) * 20 >= matchingBatches.length} onClick={() => setSelection({ scope: scopeKey, band: selectedBand.key, page: page + 1 })} className="rounded px-3 py-2 text-sm text-[#0B4A7D] disabled:opacity-40">Next batches</button>
            </div>}
          </Panel>
        </div>}
        <details className="rounded-xl border border-[#DCE3E7] bg-white p-4">
          <summary className="cursor-pointer py-1 font-semibold text-[#0B4A7D]">Partner and cohort breakdown</summary>
          <div className="mt-4 space-y-4">
            <Panel title="By partner">
              <MetricTable<Group> caption="Training by partner" testId="training-partners" rows={partners} rowKey={(g) => g.key} columns={columns('Partner')} />
            </Panel>
            <Panel title="By cohort">
              <MetricTable<Group> caption="Training by cohort" testId="training-cohorts" rows={cohorts} rowKey={(g) => g.key} columns={columns('Cohort')} />
            </Panel>
          </div>
        </details>
      </OutcomeScreen>
    </div>
  );
};
