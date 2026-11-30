// Before and after by three areas, partner against partner. Observed change only.

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { type PartnerId, TRADES } from '../data/config';
import type { Woman } from '../data/generate';
import {
  type BeforeAfter,
  type IndicatorKey,
  getCompletion,
  getFollowUpCoverage,
  getIncomeBeforeAfter,
  getIndicatorBeforeAfter,
} from '../data/metrics';
import { CENTRES } from '../data/reference';
import { buildTableCsv, downloadCsv } from '../pages/pulse/pulseCsv';
import { formatCount } from '../pages/pulse/format';
import { useFilters } from '../state/filters';
import { type PartnerData, partnerName } from './partners/usePartnerData';
import { MetricTable } from './programmes/MetricTable';
import { DEFINITIONS, Dumbbell, Panel } from './programmes/parts';
import {
  type ValueKind,
  StatusValue,
  comparedWomen,
  formatChange,
  formatValue,
} from './programmes/values';

interface Measure {
  key: IndicatorKey | 'income';
  label: string;
  short: string;
  kind: ValueKind;
}

interface Area {
  id: string;
  name: string;
  measures: Measure[];
}

const pct = (key: IndicatorKey, label: string, short = label): Measure => ({ key, label, short, kind: 'pct' });

const MICRO_AREAS: Area[] = [
  {
    id: 'earnings',
    name: 'Earnings',
    measures: [{ key: 'income', label: 'Median monthly income', short: 'Income', kind: 'inr' }],
  },
  { id: 'enterprise', name: 'Enterprise', measures: [pct('businessActive', 'Business active', 'Business')] },
  {
    id: 'financial',
    name: 'Financial and digital',
    measures: [
      pct('usesUpi', 'Uses UPI', 'UPI'),
      pct('hasBankAccount', 'Bank account'),
      pct('hasFormalCredit', 'Formal credit'),
    ],
  },
];

const LITERACY_AREAS: Area[] = [
  { id: 'reading', name: 'Reading and numbers', measures: [pct('passesReadingNumbers', 'Passes reading and numbers', 'Reading')] },
  {
    id: 'digital',
    name: 'Digital money',
    measures: [pct('upiUnaided', 'UPI payment unaided', 'UPI unaided'), pct('readsPassbookUnaided', 'Reads passbook unaided')],
  },
  {
    id: 'household',
    name: 'Account and household',
    measures: [pct('hasBankAccount', 'Bank account', 'Bank'), pct('managesHouseholdMoney', 'Manages household money')],
  },
];

const compute = (rows: readonly Woman[], measure: Measure): BeforeAfter =>
  measure.key === 'income' ? getIncomeBeforeAfter(rows) : getIndicatorBeforeAfter(rows, measure.key);

const chip = (active: boolean) =>
  `rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
    active ? 'bg-[#0B4A7D] text-white' : 'border border-[#E5DFD3] text-[#48443D]'
  }`;

interface AreaRow {
  id: string;
  name: string;
  rows: Woman[];
}

const MeasureTable: React.FC<{ measure: Measure; groups: AreaRow[]; sort: 'change' | 'latest' }> = ({
  measure,
  groups,
  sort,
}) => {
  const rows = groups.map((g) => ({ ...g, value: compute(g.rows, measure), coverage: getFollowUpCoverage(g.rows) }));
  const rank = (r: (typeof rows)[number]) =>
    (sort === 'change' ? r.value.change : r.value.m6.value) ?? -Infinity;
  const partners = rows.filter((r) => r.id !== 'all').sort((x, y) => rank(y) - rank(x));
  const ordered = [...partners, ...rows.filter((r) => r.id === 'all')];
  const max =
    measure.kind === 'pct' ? 1 : Math.max(0, ...rows.flatMap((r) => [r.value.m0.value ?? 0, r.value.m6.value ?? 0]));

  return (
    <div className="space-y-1">
      <h3 className="text-xs font-semibold">{measure.label}</h3>
      <MetricTable
        caption={`${measure.label} by partner`}
        testId={`area-${measure.key}`}
        rows={ordered}
        rowKey={(r) => r.id}
        columns={[
          { label: 'Partner', render: (r) => <span className={r.id === 'all' ? 'text-[#646058]' : 'font-medium'}>{r.name}</span> },
          { label: 'Intake', align: 'right', render: (r) => formatValue(r.value.m0, measure.kind) },
          { label: '6 months', align: 'right', render: (r) => formatValue(r.value.m6, measure.kind) },
          { label: 'Intake → 6 months', render: (r) => <Dumbbell before={r.value.m0} after={r.value.m6} max={max} /> },
          { label: 'Change', align: 'right', render: (r) => formatChange(r.value.change, measure.kind) },
          { label: 'Women compared', align: 'right', render: (r) => comparedWomen(r.value) },
          { label: 'Follow-up', align: 'right', render: (r) => <StatusValue measure="coverage" result={r.coverage} /> },
        ]}
      />
    </div>
  );
};

type Level = 'district' | 'centre' | 'trade';

interface ExplorerRow {
  key: string;
  name: string;
  second: string;
  centreId?: string;
  rows: Woman[];
}

function explorerRows(level: Level, scoped: readonly Woman[]): ExplorerRow[] {
  const groups = new Map<string, ExplorerRow>();
  for (const w of scoped) {
    const key = `${w.partnerId}|${level === 'district' ? w.district : level === 'centre' ? w.centreId : w.trade}`;
    let group = groups.get(key);
    if (!group) {
      const partner = partnerName(w.partnerId);
      group =
        level === 'district'
          ? { key, name: partner, second: w.district, rows: [] }
          : level === 'centre'
          ? { key, name: CENTRES.find((c) => c.id === w.centreId)!.name, second: partner, centreId: w.centreId, rows: [] }
          : { key, name: w.trade!, second: partner, rows: [] };
      groups.set(key, group);
    }
    group.rows.push(w);
  }
  const list = [...groups.values()];
  return level === 'trade'
    ? list.sort((a, b) => TRADES.indexOf(a.name as never) - TRADES.indexOf(b.name as never) || a.second.localeCompare(b.second))
    : list.sort((a, b) => a.second.localeCompare(b.second) || a.name.localeCompare(b.name));
}

const Explorer: React.FC<{ data: PartnerData; areas: Area[] }> = ({ data, areas }) => {
  const { setScreen, drillToPlace, breadcrumbs, filters } = useFilters();
  const [picked, setPicked] = useState<Level>('district');
  const level: Level = picked === 'trade' && !data.isMicro ? 'district' : picked;
  const measures = areas.map((area) => area.measures[0]);
  const labels = level === 'district' ? ['Partner', 'District'] : level === 'centre' ? ['Centre', 'Partner'] : ['Trade', 'Partner'];

  const rows = explorerRows(level, data.scoped).map((row) => ({
    ...row,
    values: measures.map((m) => compute(row.rows, m).m6),
    completion: getCompletion(row.rows),
  }));

  const openInPulse = (centreId: string) => {
    setScreen('geographic');
    drillToPlace(centreId, 'table');
  };

  const exportCsv = () => {
    const csv = buildTableCsv({
      meta: { placePath: breadcrumbs.map((c) => c.label).join(' > '), filters },
      columns: [
        ...labels,
        'Women',
        ...measures.flatMap((m) => [`${m.label} at 6 months`, `${m.short} base (women)`]),
        'Completion %',
        'Completed',
        'Completion base',
      ],
      rows: rows.map((r) => [
        r.name,
        r.second,
        r.rows.length,
        ...r.values.flatMap((v, i) => [
          v.status === 'ok' ? (measures[i].kind === 'pct' ? (v.value! * 100).toFixed(1) : v.value) : formatValue(v, measures[i].kind),
          v.denominator,
        ]),
        r.completion.status === 'ok' ? (r.completion.value! * 100).toFixed(1) : formatValue(r.completion, 'pct'),
        r.completion.numerator,
        r.completion.denominator,
      ]),
    });
    downloadCsv(`partners-by-${level}-simulated.csv`, csv);
  };

  return (
    <Panel title="Underlying figures" info={[DEFINITIONS.compared]}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Level" className="flex gap-1.5">
          {(['district', 'centre', ...(data.isMicro ? ['trade'] : [])] as Level[]).map((id) => (
            <button key={id} type="button" aria-pressed={level === id} onClick={() => setPicked(id)} className={chip(level === id)}>
              {id === 'district' ? 'District' : id === 'centre' ? 'Centre' : 'Trade'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5DFD3] px-2.5 py-1 text-xs font-medium text-[#0B4A7D] hover:border-[#0B4A7D] cursor-pointer"
        >
          <Download size={13} aria-hidden="true" />
          Export CSV
        </button>
      </div>
      <MetricTable
        caption={`Figures by ${level}`}
        testId="explorer-table"
        rows={rows}
        rowKey={(r) => r.key}
        columns={[
          {
            label: labels[0],
            render: (r) =>
              r.centreId ? (
                <button type="button" onClick={() => openInPulse(r.centreId!)} className="font-medium text-[#0B4A7D] hover:underline text-left cursor-pointer" title="Open in Pulse">
                  {r.name}
                </button>
              ) : (
                <span className="font-medium">{r.name}</span>
              ),
          },
          { label: labels[1], render: (r) => r.second },
          { label: 'Women', align: 'right', render: (r) => formatCount(r.rows.length) },
          ...measures.map((m, i) => ({
            label: m.short,
            align: 'right' as const,
            render: (r: (typeof rows)[number]) => formatValue(r.values[i], m.kind),
          })),
          { label: 'Completion', align: 'right', render: (r) => <StatusValue measure="completion" result={r.completion} /> },
        ]}
      />
    </Panel>
  );
};

export const VerticalCompareWorkbench: React.FC<{ data: PartnerData }> = ({ data }) => {
  const areas = data.isMicro ? MICRO_AREAS : LITERACY_AREAS;
  const [hidden, setHidden] = useState<string[]>([]);
  const [sort, setSort] = useState<'change' | 'latest'>('change');
  const shown = areas.filter((a) => !hidden.includes(a.id));

  const womenOf = (id: PartnerId) => data.scoped.filter((w) => w.partnerId === id);
  const single = data.partnerIds.length === 1;
  const groups: AreaRow[] = [
    ...data.partnerIds.map((id) => ({ id, name: partnerName(id), rows: womenOf(id) })),
    { id: 'all', name: 'All shown', rows: data.scoped },
  ];

  const singleRows = areas.flatMap((area) =>
    area.measures.map((m) => ({ ...m, area: area.name, value: compute(data.scoped, m) }))
  );
  const coverage = getFollowUpCoverage(data.scoped);

  return (
    <div className="space-y-5">
      {single ? (
        <Panel
          title={`${partnerName(data.partnerIds[0])}: before and after`}
          note={
            <span>
              Follow-up <StatusValue measure="coverage" result={coverage} />
            </span>
          }
          info={[DEFINITIONS.compared]}
        >
          <MetricTable
            caption="One partner at intake and 6 months"
            testId="single-partner"
            rows={singleRows}
            rowKey={(r) => r.key}
            columns={[
              { label: 'Area', render: (r) => r.area },
              { label: 'Outcome', render: (r) => <span className="font-medium">{r.label}</span> },
              { label: 'Intake', align: 'right', render: (r) => formatValue(r.value.m0, r.kind) },
              { label: '6 months', align: 'right', render: (r) => formatValue(r.value.m6, r.kind) },
              { label: 'Change', align: 'right', render: (r) => formatChange(r.value.change, r.kind) },
              { label: 'Women compared', align: 'right', render: (r) => comparedWomen(r.value) },
            ]}
          />
        </Panel>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Areas" className="flex flex-wrap gap-1.5">
              {areas.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={!hidden.includes(a.id)}
                  onClick={() => setHidden((prev) => (prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]))}
                  className={chip(!hidden.includes(a.id))}
                >
                  {a.name}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Sort" className="flex gap-1.5">
              <button type="button" aria-pressed={sort === 'change'} onClick={() => setSort('change')} className={chip(sort === 'change')}>
                Biggest change
              </button>
              <button type="button" aria-pressed={sort === 'latest'} onClick={() => setSort('latest')} className={chip(sort === 'latest')}>
                Highest at 6 months
              </button>
            </div>
          </div>
          {shown.map((area) => (
            <Panel key={area.id} title={area.name} info={[DEFINITIONS.compared]}>
              {area.measures.map((measure) => (
                <MeasureTable key={measure.key} measure={measure} groups={groups} sort={sort} />
              ))}
            </Panel>
          ))}
        </>
      )}
      <Explorer data={data} areas={areas} />
    </div>
  );
};
