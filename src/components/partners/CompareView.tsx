// How each NGO stands against itself and its peers: pick up to three, then read
// price against result, one measure across all, and every measure for the picks.

import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Download } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import { useFilters } from '../../state/filters';
import {
  type CompareMeasure,
  type Entity,
  compareMeasures,
  compareValues,
  comparisonCsv,
  formatNumber,
  formatResult,
  numberOf,
  scaleMax,
} from './compareData';
import { Mark, Track, colourOf } from './pickMarks';
import { PriceResultChart } from './PriceResultChart';
import type { Row } from './rows';
import { Key, SECONDARY, Section } from './shared';
import { formatChange } from '../programmes/values';

const BUTTON =
  'inline-flex min-h-8 pointer-coarse:min-h-11 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]';
const PLAIN = `${BUTTON} border-[var(--border-visible)] bg-[var(--surface-card)]`;

const changeText = (from: number | null, to: number | null, m: CompareMeasure) =>
  from === null || to === null ? null : formatChange(to - from, m.format === 'inr' ? 'inr' : 'pct');

const endsKey = (m: CompareMeasure) => (m.kind === 'change' ? ['Intake', '6 months'] : ['Cohort 1', 'Cohort 2']);

const OpenRing = <span className="block h-2.5 w-2.5 rounded-full border-2 border-[var(--text-secondary)]" />;
const AllLine = <span className="block h-3.5 w-0.5 bg-[var(--text-primary)]" />;

export const CompareView: React.FC<{
  women: Woman[];
  programme: ProgrammeId;
  groups: { key: string; rows: Row[] }[];
  reference: Row;
}> = ({ women, programme, groups, reference }) => {
  const { compare, setCompare, measure: chosen, setMeasure, openIn, openNgo } = useFilters();
  const [full, setFull] = useState(false);
  const isMicro = programme === 'micro-skilling';

  const { all, entities } = useMemo(() => {
    const entity = (row: Row, rows: Row[]): Entity => {
      const single = rows.length === 1;
      const ngo = row.level === 'sub' ? row.detail! : row.name;
      return {
        key: row.key,
        row,
        ngo,
        label:
          row.level === 'reference'
            ? row.name
            : row.level === 'sub'
              ? `${ngo} · ${row.name}`
              : `${ngo} · ${single ? row.detail : 'all'}`,
        grant: row.level === 'sub' || (row.level === 'total' && single),
        values: compareValues(women, row, programme),
      };
    };
    return {
      all: entity(reference, [reference]),
      entities: groups
        .filter((g) => g.key !== 'all')
        .flatMap((g) => g.rows.map((row) => entity(row, g.rows))),
    };
  }, [women, programme, groups, reference]);

  // Three slots: a pick keeps its slot, so its colour does not change when others leave.
  const slots = [0, 1, 2].map((i) => entities.find((e) => e.key === compare[i]) ?? null);
  const picks = slots.flatMap((e, slot) => (e ? [{ e, slot }] : []));
  const slotOf = (key: string) => picks.find((p) => p.e.key === key)?.slot ?? null;
  const toggle = (key: string) => {
    const next = slots.map((e) => (e ? e.key : null));
    const at = next.indexOf(key);
    if (at >= 0) next[at] = null;
    else {
      const free = next.indexOf(null);
      if (free < 0) return setFull(true);
      next[free] = key;
    }
    setFull(false);
    setCompare(next);
  };

  const measures = compareMeasures(programme);
  const measure = measures.find((m) => m.id === chosen) ?? measures.find((m) => m.id === 'success')!;
  const groupNames = [...new Set(measures.map((m) => m.group))];
  const grants = entities.filter((e) => e.grant);

  const download = () => {
    const columns = [all, ...(picks.length ? picks.map((p) => p.e) : entities)];
    const url = URL.createObjectURL(new Blob([`﻿${comparisonCsv(programme, columns)}`], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `ngo-comparison-${programme}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns = [{ e: all, slot: null as number | null }, ...picks];
  const template = {
    '--cols': `minmax(0,18fr) minmax(0,34fr) repeat(${columns.length}, minmax(0,12fr))`,
  } as React.CSSProperties;

  return (
    <div className="space-y-4 text-[var(--text-primary)]">
      <div className="z-20 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[var(--border-hairline)] bg-[var(--bg-page)] py-2 lg:sticky lg:top-14">
        <span className={`text-xs ${SECONDARY}`}>Compare up to three</span>
        {groups
          .filter((g) => g.key !== 'all')
          .map((group) => {
            const members = entities.filter((e) => group.rows.some((r) => r.key === e.key));
            const many = members.length > 1;
            return (
              <div key={group.key} role="group" aria-label={members[0].ngo} className="flex flex-wrap items-center gap-1">
                {many && <span className="mr-1 text-xs font-semibold">{members[0].ngo}</span>}
                {members.map((e) => {
                  const slot = slotOf(e.key);
                  return (
                    <button
                      key={e.key}
                      type="button"
                      aria-pressed={slot !== null}
                      aria-label={e.label}
                      onClick={() => toggle(e.key)}
                      className={slot === null ? PLAIN : `${BUTTON} bg-[var(--surface-card)]`}
                      style={slot === null ? undefined : { borderColor: colourOf(slot), color: colourOf(slot) }}
                    >
                      {slot !== null && <Mark slot={slot} />}
                      {many ? (e.grant ? e.row.name : 'All') : e.ngo}
                    </button>
                  );
                })}
              </div>
            );
          })}
        <span role="status" className="text-xs text-[var(--gold)]">
          {full ? 'Three at most. Remove one first.' : ''}
        </span>
      </div>

      <Section
        id="price-result"
        startsOpen
        title="Price against result"
        legend={
          <>
            <span>One point per district grant. Select to compare.</span>
            <span>▲ open flags</span>
          </>
        }
      >
        <PriceResultChart
          grants={grants}
          all={all}
          isMicro={isMicro}
          slotFor={(g) => slotOf(g.key) ?? slotOf(g.row.partnerId!)}
          onToggle={toggle}
        />
        {picks.length > 0 && (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map(({ e, slot }) => {
              const partnerId = e.row.partnerId!;
              const place = e.row.districtId ?? null;
              return (
                <div key={e.key} className="space-y-2 rounded-xl border border-[var(--border-hairline)] p-3">
                  <div className="flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: colourOf(slot) }}>
                    <Mark slot={slot} />
                    {e.label}
                  </div>
                  <div className={`text-xs tabular-nums ${SECONDARY}`}>
                    Cost per success {formatResult(e.values.cost.to, 'inr')} · All NGOs{' '}
                    {formatResult(all.values.cost.to, 'inr')} · {e.row.flags.length} open flag
                    {e.row.flags.length === 1 ? '' : 's'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" className={PLAIN} onClick={() => openIn('geographic', { partnerId, place, view: 'table' })}>
                      Women in Pulse <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                    <button type="button" className={PLAIN} onClick={() => openIn('operations', { partnerId, place })}>
                      Hold or release <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                    <button type="button" className={PLAIN} onClick={() => openNgo(partnerId)}>
                      Open NGO
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <button type="button" className={`${PLAIN} mt-3`} onClick={download}>
          <Download size={13} aria-hidden="true" />
          Download comparison (CSV)
        </button>
      </Section>

      <Section
        id="one-measure"
        startsOpen
        title="One measure, all NGOs"
        legend={
          <>
            {measure.kind !== 'one' && (
              <>
                <Key mark={OpenRing} label={endsKey(measure)[0]} />
                <Key mark={<Mark slot={null} />} label={endsKey(measure)[1]} />
              </>
            )}
            {measure.id !== 'flags' && <Key mark={AllLine} label="All NGOs" />}
            {measure.hint && <span>{measure.hint}</span>}
          </>
        }
      >
        <label className="mb-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
          Measure
          <select
            value={measure.id}
            onChange={(event) => setMeasure(event.target.value)}
            className="min-h-8 pointer-coarse:min-h-11 rounded-lg border border-[var(--border-visible)] bg-[var(--surface-card)] px-2 font-medium"
          >
            {groupNames.map((group) => (
              <optgroup key={group} label={group}>
                {measures
                  .filter((m) => m.group === group)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <ul data-testid="one-measure-rows" className="text-[13px]">
          {[all, ...entities].map((e) => {
            const value = e.values[measure.id];
            const from = measure.kind === 'one' ? null : numberOf(value.from);
            const to = numberOf(value.to);
            const slot = slotOf(e.key);
            const isAll = e === all;
            const sub = e.row.level === 'sub';
            const max = scaleMax(measure, [all, ...entities]);
            return (
              <li
                key={e.key}
                className={`grid grid-cols-2 items-center gap-x-3 border-t border-[var(--border-hairline)] py-1.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,5fr)_minmax(0,2.6fr)] ${
                  isAll ? 'bg-[var(--surface-raised)]' : ''
                }`}
              >
                <span
                  className={`px-2 ${sub ? 'pl-6' : 'font-semibold'}`}
                  style={slot === null ? undefined : { color: colourOf(slot) }}
                >
                  {sub ? e.row.name : e.row.level === 'total' && e.grant ? e.label : e.ngo}
                  {sub && <span className="sr-only">, {e.ngo}</span>}
                </span>
                <span className="order-last col-span-2 sm:order-none sm:col-span-1">
                  <Track
                    max={max}
                    all={measure.id === 'flags' ? null : numberOf(all.values[measure.id].to)}
                    items={[{ slot, from, to, colour: isAll ? 'var(--text-primary)' : slot === null ? 'var(--text-secondary)' : undefined }]}
                  />
                </span>
                <span className="px-2 text-right tabular-nums sm:text-left">
                  {measure.kind !== 'one' && from !== null && (
                    <span className={SECONDARY}>
                      <span className="sr-only">{endsKey(measure)[0]} </span>
                      {formatNumber(from, measure.format)} →{' '}
                    </span>
                  )}
                  {formatResult(value.to, measure.format)}
                  {changeText(from, to, measure) && (
                    <span className={`ml-2 text-xs ${SECONDARY}`}>{changeText(from, to, measure)}</span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section
        id="every-measure"
        title="Every measure"
        legend={
          <>
            <Key mark={<Mark slot={null} size={8} />} label="Each district grant" />
            <Key mark={AllLine} label="All NGOs" />
            <Key mark={OpenRing} label="Intake or cohort 1" />
          </>
        }
      >
        {picks.length === 0 && <p className={`mb-2 text-xs ${SECONDARY}`}>Select up to three above to add them here.</p>}
        <div role="table" aria-label="Every measure for the selected NGOs" data-testid="every-measure-table" style={template} className="text-[13px]">
          <div role="row" className={`hidden gap-x-2 pb-1 text-xs font-medium lg:grid lg:[grid-template-columns:var(--cols)] ${SECONDARY}`}>
            <span role="columnheader">Measure</span>
            <span role="columnheader">
              <span className="sr-only">Chart</span>
            </span>
            {columns.map(({ e, slot }) => (
              <span
                key={e.key}
                role="columnheader"
                className="self-end text-right"
                style={slot === null ? undefined : { color: colourOf(slot) }}
              >
                {slot !== null && (
                  <span className="mr-1 inline-flex align-middle">
                    <Mark slot={slot} />
                  </span>
                )}
                {e.label}
              </span>
            ))}
          </div>
          {groupNames.map((group) => (
            <div key={group} role="rowgroup">
              <div role="row">
                <div role="cell" className="pb-1 pt-3 font-narrative text-base">
                  {group}
                </div>
              </div>
              {measures
                .filter((m) => m.group === group)
                .map((m) => {
                  const value = (e: Entity) => e.values[m.id];
                  const from = (e: Entity) => (m.kind === 'one' ? null : numberOf(value(e).from));
                  return (
                    <div
                      key={m.id}
                      role="row"
                      className="grid grid-cols-1 items-center gap-x-2 gap-y-1 border-t border-[var(--border-hairline)] py-1.5 lg:[grid-template-columns:var(--cols)]"
                    >
                      <div role="rowheader">
                        {m.label}
                        <span className={`block text-xs ${SECONDARY}`}>
                          {m.kind === 'change' ? 'intake → 6 months' : m.kind === 'cohort' ? 'cohort 1 → 2' : m.hint}
                        </span>
                      </div>
                      <div role="cell">
                        <Track
                          max={scaleMax(m, [all, ...entities])}
                          all={m.id === 'flags' ? null : numberOf(value(all).to)}
                          grey={grants.flatMap((g) => numberOf(value(g).to) ?? [])}
                          items={picks.map(({ e, slot }) => ({ slot, from: from(e), to: numberOf(value(e).to) }))}
                        />
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 lg:contents">
                        {columns.map(({ e, slot }) => (
                          <div key={e.key} role="cell" className="tabular-nums lg:text-right">
                            <span className={`mr-1 text-xs lg:sr-only ${SECONDARY}`} style={slot === null ? undefined : { color: colourOf(slot) }}>
                              {e.label}
                            </span>
                            {formatResult(value(e).to, m.format)}
                            {from(e) !== null && (
                              <span className={`ml-1 text-xs lg:ml-0 lg:block ${SECONDARY}`}>
                                from {formatNumber(from(e)!, m.format)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
};
