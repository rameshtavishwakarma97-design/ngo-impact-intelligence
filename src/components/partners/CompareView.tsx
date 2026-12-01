// NGO Partners overview: everyone at a glance, the three verticals from intake to
// 6 months, then price against result. Every NGO shows by default; district grants
// can be swapped in to compare them.

import React, { useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import { type MetricResult, getFollowUpCoverage, getMeasureStatus } from '../../data/metrics';
import { STATE_LABELS, formatCount, formatInrExact, formatMetricResult, formatPct } from '../../pages/pulse/format';
import { useFilters } from '../../state/filters';
import { InfoButton } from '../programmes/parts';
import { type PartnerColumn, PartnerTable } from './PartnerTable';
import { Mark, colourOf } from './pickMarks';
import { PriceResultChart } from './PriceResultChart';
import { MARK, NameCell, type Row, SECONDARY, Section, Sub } from './shared';
import { type Entity, useEntities } from './useEntities';
import { VerticalSection } from './VerticalSection';
import { beyond, formatResult, numberOf, signed, verticalCsv, verticalsFor } from './verticals';

const MAX_SHOWN = 4;
const BUTTON =
  'inline-flex min-h-8 pointer-coarse:min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]';
const PLAIN = `${BUTTON} border-[var(--border-visible)] bg-[var(--surface-card)]`;

interface ScoreRow {
  e: Entity;
  /** The comparison group's own line in the table. */
  isComparison?: boolean;
}

const marked = (rule: 'cost' | 'coverage', result: MetricResult, all: MetricResult | undefined, text: string) => {
  const tone = getMeasureStatus(rule, result, all).tone;
  const mark = tone === 'red' || tone === 'amber' ? MARK[tone] : null;
  return mark ? (
    <span className={`whitespace-nowrap rounded px-1.5 py-0.5 font-medium ${mark.className}`}>
      <span aria-hidden="true">{mark.symbol} </span>
      <span className="sr-only">{tone === 'red' ? 'Limit broken: ' : 'Worth a look: '}</span>
      {text}
    </span>
  ) : (
    text
  );
};

const unavailable = (result: MetricResult) => (
  <span className={SECONDARY}>{formatMetricResult(result, formatPct, STATE_LABELS.noWomenMatch)}</span>
);

export const CompareView: React.FC<{
  women: Woman[];
  programme: ProgrammeId;
  groups: { key: string; rows: Row[] }[];
}> = ({ women, programme, groups }) => {
  const { compare, setCompare, openIn, openNgo } = useFilters();
  const [full, setFull] = useState(false);
  const { all, entities } = useEntities(women, programme, groups);
  if (!all) return null;

  const verticals = verticalsFor(programme);
  const [first] = verticals;
  const isMicro = programme === 'micro-skilling';
  const ngoGroups = groups.filter((g) => g.key !== 'all');

  // Nothing chosen means every NGO.
  const byDefault = entities.filter((e) => e.row.level === 'total').map((e) => e.key);
  const chosen = compare.filter((key): key is string => entities.some((e) => e.key === key));
  const shownKeys = chosen.length ? chosen : byDefault.slice(0, MAX_SHOWN);
  const shown = entities.filter((e) => shownKeys.includes(e.key));
  const toggle = (key: string) => {
    const next = shownKeys.includes(key) ? shownKeys.filter((k) => k !== key) : [...shownKeys, key];
    if (next.length > MAX_SHOWN) return setFull(true);
    setFull(false);
    setCompare(next);
  };

  const scoreRows: { key: string; rows: ScoreRow[] }[] = [
    { key: 'reference', rows: [{ e: all }, { e: all, isComparison: true }] },
    ...ngoGroups.map((g) => ({
      key: g.key,
      rows: g.rows.map((row) => ({ e: entities.find((e) => e.key === row.key)! })),
    })),
  ];
  const figuresOf = (r: ScoreRow) => (r.isComparison ? r.e.comparison : r.e.figures);

  const columns: PartnerColumn<ScoreRow>[] = [
    {
      label: 'NGO and district',
      width: '22%',
      render: ({ e, isComparison }) => {
        if (isComparison) {
          return (
            <span className="block">
              <span className="font-semibold">Comparison group</span>
              <Sub>Not in the programme · mock</Sub>
            </span>
          );
        }
        const flags = e.row.flags.length;
        const cell = (
          <NameCell row={e.row} extra={flags ? `▲ ${flags} open flag${flags === 1 ? '' : 's'}` : undefined} />
        );
        return e.row.level === 'total' ? (
          <span className="flex items-start gap-1.5">
            <span className="mt-1">
              <Mark slot={e.slot} />
            </span>
            {cell}
          </span>
        ) : (
          cell
        );
      },
    },
    {
      label: isMicro ? 'Income at intake' : 'Reading at intake',
      align: 'right',
      width: '10%',
      render: (r) => formatResult(figuresOf(r).paths[first.primary.id].m0, first.primary.format),
    },
    ...verticals.map(
      (v): PartnerColumn<ScoreRow> => ({
        label: v.title,
        info: (
          <InfoButton
            label={v.title}
            lines={[
              `${v.primary.label} at 6 months.`,
              '“Beyond” is the change from intake minus the comparison group’s change. The comparison group is mock data.',
            ]}
          />
        ),
        align: 'right',
        width: '14%',
        render: (r) => {
          const t = figuresOf(r).paths[v.primary.id];
          const net = r.isComparison ? null : beyond(t, r.e.comparison.paths[v.primary.id]);
          return (
            <span className="block">
              <span className="font-medium">{formatResult(t.m6, v.primary.format)}</span>
              {net !== null && <Sub>{signed(net, v.primary.format)} beyond</Sub>}
            </span>
          );
        },
      })
    ),
    {
      label: 'Cost per success',
      align: 'right',
      width: '12%',
      render: ({ e, isComparison }) => {
        const cost = e.row.figures.cost;
        if (isComparison) return <span className={SECONDARY}>No cost</span>;
        if (cost.status !== 'ok') return unavailable(cost);
        return marked('cost', cost, all.row.figures.cost, formatInrExact(cost.value!));
      },
    },
    {
      label: 'Follow-up',
      align: 'right',
      width: '11%',
      render: ({ e, isComparison }) => {
        const coverage = getFollowUpCoverage(isComparison ? e.comparisonRows : e.row.figures.members);
        if (coverage.status !== 'ok') return unavailable(coverage);
        const text = formatPct(coverage.value!);
        return isComparison ? text : marked('coverage', coverage, undefined, text);
      },
    },
  ];

  const download = () => {
    const sheet = [
      ...shown.map((e) => ({ label: e.label, figures: e.figures })),
      { label: 'All NGOs', figures: all.figures },
      { label: 'Comparison group', figures: all.comparison },
    ];
    const url = URL.createObjectURL(new Blob([`﻿${verticalCsv(programme, sheet)}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `ngo-comparison-${programme}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 text-[var(--text-primary)]">
      <Section
        id="scorecard"
        startsOpen
        title="At a glance"
        legend={<span>6-month figures · {formatCount(all.figures.compared)} women followed up</span>}
      >
        <PartnerTable
          caption="Every NGO and district across the three verticals"
          testId="score-table"
          columns={columns}
          groups={scoreRows}
          rowKey={(r) => (r.isComparison ? 'comparison' : r.e.key)}
          isReference={(r) => r.e.row.level === 'reference'}
        />
      </Section>

      <div className="z-20 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--border-hairline)] bg-[var(--bg-page)] py-2 lg:sticky lg:top-14">
        <span className={`text-xs ${SECONDARY}`}>Chart up to four</span>
        {ngoGroups.map((group) => {
          const members = entities.filter((e) => group.rows.some((r) => r.key === e.key));
          const many = members.length > 1;
          return (
            <div key={group.key} role="group" aria-label={members[0].ngo} className="flex flex-wrap items-center gap-1">
              {many && <span className="mr-1 text-xs font-semibold">{members[0].ngo}</span>}
              {members.map((e) => {
                const on = shownKeys.includes(e.key);
                return (
                  <button
                    key={e.key}
                    type="button"
                    aria-pressed={on}
                    aria-label={e.label}
                    onClick={() => toggle(e.key)}
                    className={on ? `${BUTTON} bg-[var(--surface-card)]` : `${PLAIN} ${SECONDARY}`}
                    style={on ? { borderColor: colourOf(e.slot), color: colourOf(e.slot) } : undefined}
                  >
                    {on && <Mark slot={e.slot} />}
                    {many ? (e.grant ? e.row.name : 'All') : e.ngo}
                  </button>
                );
              })}
            </div>
          );
        })}
        <button type="button" className={PLAIN} onClick={download}>
          <Download size={13} aria-hidden="true" />
          CSV
        </button>
        <span role="status" className="text-xs text-[var(--gold)]">
          {full ? 'Four at most. Remove one first.' : ''}
        </span>
      </div>

      {verticals.map((vertical) => (
        <VerticalSection
          key={vertical.id}
          vertical={vertical}
          startsOpen={vertical.id === 'earnings'}
          shown={shown}
          all={all.figures}
          comparison={all.comparison}
        />
      ))}

      <Section
        id="price-result"
        title="Price against result"
        legend={
          <>
            <span>One point per district grant</span>
            <span>▲ open flags</span>
          </>
        }
      >
        <PriceResultChart
          grants={entities.filter((e) => e.grant)}
          all={all}
          isMicro={isMicro}
          isShown={(g) => shownKeys.includes(g.key) || shownKeys.includes(g.row.partnerId!)}
          onToggle={toggle}
        />
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {shown.map((e) => {
            const partnerId = e.row.partnerId!;
            const place = e.row.districtId ?? null;
            const flags = e.row.flags.length;
            return (
              <div key={e.key} className="space-y-2 rounded-lg border border-[var(--border-hairline)] p-3">
                <div className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: colourOf(e.slot) }}>
                  <Mark slot={e.slot} />
                  {e.label}
                </div>
                <div className={`text-xs tabular-nums ${SECONDARY}`}>
                  {numberOf(e.row.figures.success) !== null && `Success ${formatPct(e.row.figures.success.value!)} · `}
                  {flags} open flag{flags === 1 ? '' : 's'}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={PLAIN} onClick={() => openIn('geographic', { partnerId, place, view: 'table' })}>
                    Women <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                  <button type="button" className={PLAIN} onClick={() => openIn('operations', { partnerId, place })}>
                    Flags and money <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                  <button type="button" className={PLAIN} onClick={() => openNgo(partnerId)}>
                    Open NGO
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    </div>
  );
};
