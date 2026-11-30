import React, { useState } from 'react';
import {
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import type { PartnerId } from '../data/config';
import {
  type IndicatorKey,
  type PartnerSummary,
  BATCH_COMPLETION_BANDS,
  filterGrants,
  getBatchCompletionBands,
  getCompletion,
  getCostPerSuccessfulWoman,
  getFollowUpCoverage,
  getIncomeBeforeAfter,
  getIndicatorBeforeAfter,
  getProjectedSuccesses,
  getReleasedMoney,
  getStagesOfDue,
  getSuccess,
  getUtilisedMoney,
} from '../data/metrics';
import { VerticalCompareWorkbench } from '../components/VerticalCompareWorkbench';
import {
  CostValue,
  FlagCount,
  type PartnerData,
  partnerName,
  usePartnerData,
} from '../components/partners/usePartnerData';
import { MetricTable } from '../components/programmes/MetricTable';
import { SharedFilters } from '../components/programmes/SharedFilters';
import {
  DEFINITIONS,
  FigureRow,
  OutcomeScreen,
  Panel,
  TrendChart,
} from '../components/programmes/parts';
import {
  StatusValue,
  countOf,
  formatChange,
  formatValue,
} from '../components/programmes/values';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatInrShort,
  formatMetricResult,
  formatPct,
} from './pulse/format';

const COST_NOTE =
  'Money released to cohort 1 divided by the women in cohort 1 who met the success mark.';
const STAGES_NOTE =
  'Every stage is a share of the women due for the 6-month survey. For literacy, the success mark leaves out women who met it at intake.';
const WHATIF_NOTE =
  'An assumption, not a forecast: it holds each partner’s cohort 1 cost per successful woman at any budget. Partners work in different districts, so money cannot simply move between them.';

const money = (result: ReturnType<typeof getReleasedMoney>) =>
  formatMetricResult(result, formatInrShort, STATE_LABELS.noWomenMatch);

const TREND_MEASURES: Record<'micro' | 'literacy', { key: IndicatorKey | 'income'; label: string }[]> = {
  micro: [
    { key: 'income', label: 'Median monthly income' },
    { key: 'businessActive', label: 'Business active' },
    { key: 'usesUpi', label: 'Uses UPI' },
  ],
  literacy: [
    { key: 'passesReadingNumbers', label: 'Passes reading and numbers' },
    { key: 'readsPassbookUnaided', label: 'Reads passbook unaided' },
    { key: 'upiUnaided', label: 'UPI payment unaided' },
  ],
};

/** Cost per successful woman against the main outcome change, one circle per partner. */
const CostOutcomeChart: React.FC<{ data: PartnerData }> = ({ data }) => {
  const { isMicro } = data;
  const points = data.summaries
    .map((s) => {
      const outcome = isMicro
        ? s.income
        : getIndicatorBeforeAfter(
            data.scoped.filter((w) => w.partnerId === s.partnerId),
            'passesReadingNumbers'
          );
      return s.cost.status === 'ok' && outcome.change !== null
        ? {
            name: partnerName(s.partnerId),
            cost: Math.round(s.cost.value!),
            change: isMicro ? outcome.change : Math.round(outcome.change * 1000) / 10,
            women: s.women.value ?? 0,
          }
        : null;
    })
    .filter((p) => p !== null);

  if (points.length === 0) {
    const cost = data.summaries[0]?.cost;
    return (
      <div className="py-10 text-center text-xs text-[#646058]">
        {cost ? formatMetricResult(cost, formatInrExact, STATE_LABELS.noWomenMatch) : STATE_LABELS.noWomenMatch}
      </div>
    );
  }

  const yLabel = isMicro ? 'Median income change (₹)' : 'Reading pass change (pts)';
  return (
    <div className="space-y-1">
      <div className="text-[11px] text-[#646058]">↑ {yLabel} · → Cost per successful woman · Circle: women</div>
      <div className="h-72 w-full" data-testid="cost-outcome-chart">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 40, left: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#E5DFD3" />
            <XAxis
              type="number"
              dataKey="cost"
              name="Cost per successful woman"
              domain={[
                (min: number) => Math.floor((min - 1000) / 2000) * 2000,
                (max: number) => Math.ceil((max + 1000) / 2000) * 2000,
              ]}
              tickFormatter={(v: number) => formatInrExact(v)}
              tick={{ fontSize: 11, fill: '#646058' }}
            />
            <YAxis
              type="number"
              dataKey="change"
              name={yLabel}
              domain={[0, 'auto']}
              tick={{ fontSize: 11, fill: '#646058' }}
              width={52}
            />
            <ZAxis type="number" dataKey="women" name="Women" range={[120, 900]} />
            <Tooltip
              cursor={{ strokeDasharray: '3 3' }}
              contentStyle={{ background: '#FCFBF8', border: '1px solid #D5CEC0', borderRadius: 10, fontSize: 12 }}
            />
            <Scatter data={points} isAnimationActive={false} fill="#0B4A7D" fillOpacity={0.65}>
              <LabelList dataKey="name" position="top" fontSize={11} fill="#181D24" />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

const PartnerSelect: React.FC<{
  label: string;
  value: PartnerId;
  options: PartnerId[];
  onChange: (id: PartnerId) => void;
}> = ({ label, value, options, onChange }) => (
  <label className="flex items-center gap-1.5 text-xs">
    <span className="text-[#646058]">{label}</span>
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value as PartnerId)}
      className="min-h-[32px] rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] px-2 text-xs font-medium cursor-pointer"
    >
      {options.map((id) => (
        <option key={id} value={id}>
          {partnerName(id)}
        </option>
      ))}
    </select>
  </label>
);

const WhatIf: React.FC<{ data: PartnerData }> = ({ data }) => {
  const [edits, setEdits] = useState<Partial<Record<PartnerId, number>>>({});
  const rows = data.summaries.map((s) => {
    const committed = filterGrants(data.ledger.grants, { ...data.filters, partnerIds: [s.partnerId] }).reduce(
      (sum, g) => sum + g.committedInr,
      0
    );
    const budget = edits[s.partnerId] ?? committed;
    return {
      ...s,
      committed,
      budget,
      now: getProjectedSuccesses(committed, s.cost),
      projected: getProjectedSuccesses(budget, s.cost),
    };
  });
  const usable = rows.every((r) => r.projected !== null);
  const totalCommitted = rows.reduce((sum, r) => sum + r.committed, 0);
  const totalBudget = rows.reduce((sum, r) => sum + r.budget, 0);
  const totalNow = rows.reduce((sum, r) => sum + (r.now ?? 0), 0);
  const totalProjected = rows.reduce((sum, r) => sum + (r.projected ?? 0), 0);
  const signed = (n: number) => `${n > 0 ? '+' : ''}${formatCount(n)}`;

  return (
    <Panel title="What-if budget" info={[WHATIF_NOTE, COST_NOTE]}>
      {!usable ? (
        <div className="py-6 text-center text-xs text-[#646058]">
          {formatMetricResult(rows[0].cost, formatInrExact, STATE_LABELS.noWomenMatch)}
        </div>
      ) : (
        <>
          <MetricTable
            caption="Budget what-if by partner"
            testId="whatif-table"
            rows={rows}
            rowKey={(r) => r.partnerId}
            columns={[
              { label: 'Partner', render: (r) => <span className="font-medium">{partnerName(r.partnerId)}</span> },
              { label: 'Cost per success', align: 'right', render: (r) => formatInrExact(r.cost.value!) },
              {
                label: 'Budget',
                render: (r) => (
                  <span className="flex items-center gap-2">
                    <input
                      type="range"
                      aria-label={`Budget for ${partnerName(r.partnerId)}`}
                      min={0}
                      max={r.committed * 2}
                      step={1_000_000}
                      value={r.budget}
                      onChange={(e) => setEdits((prev) => ({ ...prev, [r.partnerId]: Number(e.target.value) }))}
                      className="w-full accent-[#0B4A7D]"
                    />
                    <span className="w-16 text-right whitespace-nowrap">{formatInrShort(r.budget)}</span>
                  </span>
                ),
              },
              { label: 'Successful women', align: 'right', render: (r) => formatCount(r.projected) },
              { label: 'Against current', align: 'right', render: (r) => signed(r.projected! - r.now!) },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums" data-testid="whatif-total">
            <span>
              Total {formatInrShort(totalBudget)} · Committed {formatInrShort(totalCommitted)} ·{' '}
              <span className="font-semibold">{formatCount(totalProjected)} successful women</span> ({signed(totalProjected - totalNow)})
            </span>
            <button
              type="button"
              onClick={() => setEdits({})}
              className="rounded-lg border border-[#E5DFD3] px-2.5 py-1 font-medium text-[#0B4A7D] hover:border-[#0B4A7D] cursor-pointer"
            >
              Reset budget
            </button>
          </div>
        </>
      )}
    </Panel>
  );
};

const Summary: React.FC<{ data: PartnerData }> = ({ data }) => {
  const { summaries, partnerIds, isMicro, programme, filters } = data;
  const [pickA, setPickA] = useState<PartnerId | null>(null);
  const [pickB, setPickB] = useState<PartnerId | null>(null);
  const [trendKey, setTrendKey] = useState<string | null>(null);

  const a = pickA && partnerIds.includes(pickA) ? pickA : partnerIds[0];
  const b = pickB && partnerIds.includes(pickB) ? pickB : partnerIds.find((id) => id !== a) ?? a;
  const pair = a === b ? [a] : [a, b];
  const womenOf = (id: PartnerId) => data.scoped.filter((w) => w.partnerId === id);
  const summaryOf = (id: PartnerId) => summaries.find((s) => s.partnerId === id)!;

  const completion = getCompletion(data.scoped);
  const coverage = getFollowUpCoverage(data.scoped);
  const success = getSuccess(data.scoped, programme);
  const released = getReleasedMoney(data.ledger.grants, filters);
  const utilised = getUtilisedMoney(data.ledger.grants, filters);
  const cost = getCostPerSuccessfulWoman(data.women ?? [], data.ledger.grants, filters, programme);

  const success$ = (s: PartnerSummary) => (
    <StatusValue measure="success" result={s.success} baseline={data.successBaseline} />
  );

  const measures = TREND_MEASURES[isMicro ? 'micro' : 'literacy'];
  const trend = measures.find((m) => m.key === trendKey) ?? measures[0];
  const series = pair.map((id) => ({
    name: partnerName(id),
    value:
      trend.key === 'income'
        ? getIncomeBeforeAfter(womenOf(id))
        : getIndicatorBeforeAfter(womenOf(id), trend.key),
  }));

  const headToHead: { label: string; render: (id: PartnerId) => React.ReactNode }[] = [
    { label: 'Districts', render: (id) => data.districtsOf(id) },
    { label: 'Women', render: (id) => formatCount(summaryOf(id).women.value) },
    { label: 'Money released', render: (id) => money(summaryOf(id).released) },
    { label: 'Money utilised', render: (id) => money(summaryOf(id).utilised) },
    { label: 'Completion', render: (id) => <StatusValue measure="completion" result={summaryOf(id).completion} /> },
    { label: 'Follow-up coverage', render: (id) => <StatusValue measure="coverage" result={summaryOf(id).coverage} /> },
    { label: 'Met success mark', render: (id) => success$(summaryOf(id)) },
    { label: 'Cost per successful woman', render: (id) => <CostValue result={summaryOf(id).cost} baseline={data.costBaseline} /> },
    ...(isMicro
      ? [
          {
            label: 'Median income, intake → 6 months',
            render: (id: PartnerId) => {
              const v = summaryOf(id).income;
              return v.m6.status === 'ok'
                ? `${formatValue(v.m0, 'inr')} → ${formatValue(v.m6, 'inr')} (${formatChange(v.change, 'inr')})`
                : formatValue(v.m6, 'inr');
            },
          },
        ]
      : []),
    { label: 'Open flags', render: (id) => <FlagCount rollup={data.flagsFor(id)} /> },
  ];

  const stages = new Map(pair.map((id) => [id, getStagesOfDue(womenOf(id), programme)]));
  const bands = new Map(pair.map((id) => [id, getBatchCompletionBands(womenOf(id))]));
  const flagRows = pair.flatMap((id) => data.flagsFor(id).flags);

  return (
    <div className="space-y-5">
      <FigureRow
        figures={[
          { label: 'Women', value: formatCount(data.scoped.length) },
          {
            label: 'Money released',
            value:
              released.status === 'ok' ? money(released) : <span className="text-sm text-[#646058]">{money(released)}</span>,
            note: utilised.status === 'ok' ? `Utilised ${money(utilised)}` : undefined,
          },
          { label: 'Completion', value: <StatusValue measure="completion" result={completion} /> },
          {
            label: 'Follow-up coverage',
            value: <StatusValue measure="coverage" result={coverage} />,
            info: [DEFINITIONS.coverage],
          },
          {
            label: 'Met success mark',
            value: <StatusValue measure="success" result={success} baseline={data.successBaseline} />,
            note: success.status === 'ok' ? `${countOf(success)} due` : undefined,
            info: [isMicro ? DEFINITIONS.successMicro : DEFINITIONS.successLiteracy],
          },
          {
            label: 'Cost per successful woman',
            value: <CostValue result={cost} baseline={data.costBaseline} />,
            note: 'Cohort 1',
            info: [COST_NOTE],
          },
        ]}
      />

      <Panel title="Partners" info={[COST_NOTE, DEFINITIONS.coverage]}>
        <MetricTable<PartnerSummary>
          caption="Figures by partner"
          testId="partner-table"
          rows={summaries}
          rowKey={(s) => s.partnerId}
          columns={[
            {
              label: 'Partner',
              render: (s) => (
                <span>
                  <span className="font-medium">{partnerName(s.partnerId)}</span>
                  <span className="block text-[11px] text-[#646058]">{data.districtsOf(s.partnerId)}</span>
                </span>
              ),
            },
            { label: 'Women', align: 'right', render: (s) => formatCount(s.women.value) },
            { label: 'Completion', align: 'right', render: (s) => <StatusValue measure="completion" result={s.completion} /> },
            { label: 'Follow-up', align: 'right', render: (s) => <StatusValue measure="coverage" result={s.coverage} /> },
            { label: 'Met success mark', align: 'right', render: success$ },
            { label: 'Cost per success', align: 'right', render: (s) => <CostValue result={s.cost} baseline={data.costBaseline} /> },
            { label: 'Flags', align: 'right', render: (s) => <FlagCount rollup={data.flagsFor(s.partnerId)} /> },
          ]}
        />
      </Panel>

      <Panel title="Cost and outcome" info={[COST_NOTE, DEFINITIONS.compared]}>
        <CostOutcomeChart data={data} />
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-narrative text-lg">Two partners</h2>
        <PartnerSelect label="Partner A" value={a} options={partnerIds} onChange={setPickA} />
        <PartnerSelect label="Partner B" value={b} options={partnerIds} onChange={setPickB} />
      </div>

      <Panel title="Side by side">
        <MetricTable
          caption="Two partners side by side"
          testId="head-to-head"
          rows={headToHead}
          rowKey={(r) => r.label}
          columns={[
            { label: 'Measure', render: (r) => <span className="font-medium">{r.label}</span> },
            ...pair.map((id) => ({ label: partnerName(id), render: (r: (typeof headToHead)[number]) => r.render(id) })),
          ]}
        />
      </Panel>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel className="lg:col-span-7" title="Intake to 6 months" info={[DEFINITIONS.compared]}>
          <div role="group" aria-label="Measure" className="flex flex-wrap gap-1.5">
            {measures.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={m.key === trend.key}
                onClick={() => setTrendKey(m.key)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  m.key === trend.key ? 'bg-[#0B4A7D] text-white' : 'border border-[#E5DFD3] text-[#48443D]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <TrendChart kind={trend.key === 'income' ? 'inr' : 'pct'} series={series} />
          <div className="text-[11px] text-[#646058] tabular-nums">
            {pair.map((id) => {
              const cov = summaryOf(id).coverage;
              return `${partnerName(id)} follow-up ${cov.status === 'ok' ? formatPct(cov.value!) : formatValue(cov, 'pct')}`;
            }).join(' · ')}
          </div>
        </Panel>

        <Panel className="lg:col-span-5" title="Stages" info={[STAGES_NOTE]}>
          <MetricTable
            caption="Stages as a share of women due"
            testId="stages-table"
            rows={getStagesOfDue([], programme).map((s, index) => ({ ...s, index }))}
            rowKey={(s) => s.key}
            columns={[
              { label: 'Stage', render: (s) => <span className="font-medium">{s.label}</span> },
              ...pair.map((id) => ({
                label: partnerName(id),
                align: 'right' as const,
                render: (s: { index: number }) => {
                  const result = stages.get(id)![s.index].result;
                  return result.status === 'ok' ? (
                    <span>
                      {formatPct(result.value!)}
                      <span className="block text-[11px] text-[#646058]">{formatCount(result.numerator)}</span>
                    </span>
                  ) : (
                    <span className="text-[#646058]">{formatValue(result, 'pct')}</span>
                  );
                },
              })),
            ]}
          />
        </Panel>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Panel className="lg:col-span-5" title="Batches by completion">
          <MetricTable
            caption="Number of batches in each completion range"
            testId="batch-bands"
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
              ...pair.map((id) => ({
                label: partnerName(id),
                align: 'right' as const,
                render: (band: (typeof BATCH_COMPLETION_BANDS)[number]) =>
                  formatCount(bands.get(id)!.counts[band.key]),
              })),
            ]}
          />
        </Panel>

        <Panel className="lg:col-span-7" title="Flags">
          <MetricTable
            caption="Open flags for the two partners"
            testId="partner-flags"
            rows={flagRows}
            rowKey={(f) => f.id}
            columns={[
              { label: 'Partner', render: (f) => partnerName(f.partnerId) },
              {
                label: 'Rule',
                render: (f) => (
                  <span
                    className={`inline-flex items-center gap-1 font-medium ${
                      f.severity === 'red' ? 'text-[var(--risk-crimson)]' : 'text-[var(--caution-ochre)]'
                    }`}
                  >
                    <span aria-hidden="true">{f.severity === 'red' ? '▲' : '●'}</span>
                    {f.rule}
                  </span>
                ),
              },
              { label: 'Where', render: (f) => f.where },
              { label: 'Value', align: 'right', render: (f) => f.valueLabel },
            ]}
          />
        </Panel>
      </section>

      <WhatIf data={data} />
    </div>
  );
};

export const NGOPerformance: React.FC = () => {
  const data = usePartnerData();
  const [tab, setTab] = useState<'summary' | 'compare'>('summary');

  return (
    <div className="space-y-4">
      <section
        aria-label="Partner filters"
        className="bg-[#FCFBF8] border border-[#E5DFD3] rounded-2xl px-4 py-3 shadow-2xs md:sticky md:top-14 z-20 space-y-2.5"
      >
        <SharedFilters programme={data.programme} />
        <div role="tablist" aria-label="NGO Partners" className="flex flex-wrap gap-1.5 border-t border-[#E5DFD3]/80 pt-2">
          {(
            [
              ['summary', 'Partner summary'],
              ['compare', 'Before and after, by area'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                tab === id ? 'bg-[#0B4A7D] text-white' : 'text-[#6B655C] hover:bg-[#F7F4ED]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <OutcomeScreen title="NGO partners" data={data}>
        {tab === 'summary' ? <Summary data={data} /> : <VerticalCompareWorkbench data={data} />}
      </OutcomeScreen>
    </div>
  );
};
