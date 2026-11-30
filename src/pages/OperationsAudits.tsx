// Audit & Payments: the flags, the money behind them, and the actions on that money.

import React, { useMemo, useState } from 'react';
import { AS_OF, PARTNERS, diffDaysUtc } from '../data/config';
import {
  type MetricResult,
  filterGrants,
  filterWomen,
  getCommittedMoney,
  getFlags,
  getReleasedMoney,
  getTrancheTotal,
  getUtilisedMoney,
  hasUntrackedMoneyFilter,
  rollupFlagsForScope,
  stripPlaceFromFilters,
} from '../data/metrics';
import type { TrancheAction } from '../data/ledgerRules';
import {
  CENTRES,
  DISTRICTS,
  type GrantRecord,
  type PartnerIssueRecord,
  type TrancheRecord,
} from '../data/reference';
import { MetricTable } from '../components/programmes/MetricTable';
import { SharedFilters } from '../components/programmes/SharedFilters';
import { FigureRow, Panel } from '../components/programmes/parts';
import { useFilters } from '../state/filters';
import { actOnTranche, resetLedger, resolveIssue, useLedger } from '../state/ledger';
import { PulseAttentionView } from './pulse/PulseAttentionView';
import {
  STATE_LABELS,
  formatCount,
  formatInrShort,
  formatMetricResult,
  formatPct,
  formatShortDate,
} from './pulse/format';
import { getStatusBadgeClass } from './pulse/statusStyles';

const moneyValue = (result: MetricResult) => {
  const text = formatMetricResult(result, formatInrShort, STATE_LABELS.noWomenMatch);
  return result.status === 'ok' ? text : <span className="text-sm text-[#646058]">{text}</span>;
};

const districtName = (id: string) => DISTRICTS.find((d) => d.id === id)?.name ?? id;

const button =
  'rounded-md border border-[#E5DFD3] px-2.5 py-1 text-[11px] font-semibold text-[#0B4A7D] hover:border-[#0B4A7D] cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]';

const STATUS_LABEL: Record<TrancheRecord['status'], string> = {
  held: 'Held',
  pending: 'Pending',
  released: 'Released',
};

const PartnerCell: React.FC<{ name: string; district: string }> = ({ name, district }) => (
  <span>
    <span className="font-medium">{name}</span>
    <span className="block text-[11px] text-[#646058]">{district}</span>
  </span>
);

/** A value with the red or amber mark of the flag rule that covers it, if it fired. */
const Marked: React.FC<{ tone: 'red' | 'amber' | null; children: React.ReactNode }> = ({ tone, children }) => (
  <span className={getStatusBadgeClass(tone ?? 'neutral')}>
    {tone && <span aria-hidden="true">{tone === 'red' ? '▼' : '●'}</span>}
    {tone && <span className="sr-only">{tone === 'red' ? 'Limit broken: ' : 'Worth a look: '}</span>}
    <span>{children}</span>
  </span>
);

export const OperationsAudits: React.FC = () => {
  const { women, filters, pulseFilters, resolvedPlace, setScreen, drillToPlace } = useFilters();
  const ledger = useLedger();
  const [view, setView] = useState<'open' | 'released'>('open');
  const [confirming, setConfirming] = useState<string | null>(null);

  // The same flag rules and roll-up as Pulse
  const flags = useMemo(() => {
    if (!women) return [];
    const all = getFlags(
      women,
      CENTRES,
      ledger.grants,
      ledger.issues,
      ledger.tranches,
      stripPlaceFromFilters(pulseFilters)
    );
    return rollupFlagsForScope(all, {
      stateId: resolvedPlace.stateId,
      districtId: resolvedPlace.districtId,
      blockId: resolvedPlace.blockId,
      centreId: resolvedPlace.centreId,
    }).flags;
  }, [women, ledger, pulseFilters, resolvedPlace]);

  const scoped = useMemo(() => (women ? filterWomen(women, pulseFilters) : []), [women, pulseFilters]);

  if (!women) {
    return <div aria-busy="true" aria-label="Loading" className="h-64 rounded-2xl bg-[#EFECE3] animate-pulse" />;
  }

  const untracked = hasUntrackedMoneyFilter(pulseFilters);
  const cohorts: readonly number[] = filters.cohorts.length > 0 ? filters.cohorts : [1, 2, 3];
  const grants = filterGrants(ledger.grants, pulseFilters);
  const grantIds = new Set(grants.map((g) => g.id));
  const inScope = ledger.tranches.filter((t) => grantIds.has(t.grantId) && cohorts.includes(t.cohort));
  const tranches = inScope
    .filter((t) => (view === 'released' ? t.status === 'released' : t.status !== 'released'))
    .sort((a, b) => a.status.localeCompare(b.status) || a.grantId.localeCompare(b.grantId) || a.cohort - b.cohort);
  const issues = ledger.issues.filter(
    (i) => i.status === 'open' && grants.some((g) => g.partnerId === i.partnerId && g.districtId === i.districtId)
  );

  const sumOf = (grant: GrantRecord, field: 'committedInr' | 'releasedInr' | 'utilisedInr') =>
    ([1, 2, 3] as const).filter((c) => cohorts.includes(c)).reduce((total, c) => total + grant.cohorts[c][field], 0);

  const act = (id: string, action: TrancheAction) => {
    setConfirming(null);
    actOnTranche(id, action);
  };

  const openFlag = (placeId: string) => {
    setScreen('geographic');
    drillToPlace(placeId, 'map');
  };

  const trancheActions = (t: TrancheRecord) => {
    if (t.status === 'released') return <span className="text-[#646058]">—</span>;
    if (t.status === 'held') {
      return (
        <button type="button" data-testid={`lift-${t.id}`} className={button} onClick={() => act(t.id, 'lift')}>
          Lift hold
        </button>
      );
    }
    return (
      <span className="inline-flex flex-wrap justify-end gap-1.5">
        <button type="button" data-testid={`hold-${t.id}`} className={button} onClick={() => act(t.id, 'hold')}>
          Place hold
        </button>
        <button
          type="button"
          data-testid={`release-${t.id}`}
          className={button}
          onClick={() => (confirming === t.id ? act(t.id, 'release') : setConfirming(t.id))}
        >
          {confirming === t.id ? 'Confirm release' : 'Release'}
        </button>
      </span>
    );
  };

  const notTracked = <div className="py-4 text-xs text-[#646058]">{STATE_LABELS.notTracked}</div>;

  return (
    <div className="space-y-5 pb-12 text-[#1C1917]">
      <section aria-label="Audit filters" className="bg-[#FCFBF8] border border-[#E5DFD3] rounded-2xl px-4 py-3 shadow-2xs">
        <SharedFilters />
      </section>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-narrative text-2xl font-normal">Flags and payments</h1>
        {ledger.version > 0 && (
          <button type="button" className={button} onClick={resetLedger}>
            Undo all changes
          </button>
        )}
      </div>

      <FigureRow
        figures={[
          { label: 'Women', value: formatCount(scoped.length) },
          { label: 'Committed', value: moneyValue(getCommittedMoney(ledger.grants, pulseFilters)) },
          { label: 'Released', value: moneyValue(getReleasedMoney(ledger.grants, pulseFilters)) },
          { label: 'Utilised', value: moneyValue(getUtilisedMoney(ledger.grants, pulseFilters)) },
          { label: 'Held', value: moneyValue(getTrancheTotal(ledger.tranches, 'held', pulseFilters)) },
          { label: 'Pending', value: moneyValue(getTrancheTotal(ledger.tranches, 'pending', pulseFilters)) },
          { label: 'Open flags', value: formatCount(flags.length) },
        ]}
      />

      <section className="space-y-2">
        <h2 className="font-narrative text-lg">Flags</h2>
        <PulseAttentionView flags={flags} filters={filters} onSelectFlagPlace={openFlag} />
      </section>

      <Panel title="Tranches">
        {untracked ? (
          notTracked
        ) : (
          <>
            <div role="group" aria-label="Tranche status" className="flex gap-1.5">
              {(
                [
                  ['open', 'Held and pending'],
                  ['released', 'Released'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    view === id ? 'bg-[#0B4A7D] text-white' : 'border border-[#E5DFD3] text-[#48443D]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <MetricTable<TrancheRecord>
              caption="Tranches"
              testId="tranche-table"
              rows={tranches}
              rowKey={(t) => t.id}
              columns={[
                {
                  label: 'Partner',
                  render: (t) => <PartnerCell name={PARTNERS[t.partnerId].displayName} district={districtName(t.districtId)} />,
                },
                { label: 'Cohort', align: 'right', render: (t) => t.cohort },
                { label: 'Amount', align: 'right', render: (t) => formatInrShort(t.amountInr) },
                {
                  label: 'Status',
                  render: (t) => <span className={t.status === 'held' ? 'font-semibold' : ''}>{STATUS_LABEL[t.status]}</span>,
                },
                { label: 'Dated', render: (t) => formatShortDate(t.date) },
                { label: 'Action', align: 'right', render: trancheActions },
              ]}
            />
          </>
        )}
      </Panel>

      <Panel title="Money by grant">
        {untracked ? (
          notTracked
        ) : (
          <MetricTable<GrantRecord>
            caption="Money by grant"
            testId="grant-table"
            rows={grants}
            rowKey={(g) => g.id}
            columns={[
              {
                label: 'Partner',
                render: (g) => <PartnerCell name={PARTNERS[g.partnerId].displayName} district={g.districtName} />,
              },
              {
                label: 'Women',
                align: 'right',
                render: (g) =>
                  formatCount(scoped.filter((w) => w.partnerId === g.partnerId && w.district === g.districtName).length),
              },
              { label: 'Committed', align: 'right', render: (g) => formatInrShort(sumOf(g, 'committedInr')) },
              { label: 'Released', align: 'right', render: (g) => formatInrShort(sumOf(g, 'releasedInr')) },
              { label: 'Utilised', align: 'right', render: (g) => formatInrShort(sumOf(g, 'utilisedInr')) },
              {
                label: 'Utilised of committed',
                align: 'right',
                render: (g) => (
                  <Marked tone={flags.some((f) => f.id === `flag-spend-${g.id}`) ? 'red' : null}>
                    {formatPct(g.utilisedInr / g.committedInr, 0)}
                  </Marked>
                ),
              },
              {
                label: 'Held',
                align: 'right',
                render: (g) => {
                  const held = inScope
                    .filter((t) => t.grantId === g.id && t.status === 'held')
                    .reduce((sum, t) => sum + t.amountInr, 0);
                  return held > 0 ? formatInrShort(held) : '—';
                },
              },
            ]}
          />
        )}
      </Panel>

      <Panel title="Partner issues">
        <MetricTable<PartnerIssueRecord>
          caption="Open partner issues"
          testId="issue-table"
          rows={issues}
          rowKey={(i) => i.id}
          columns={[
            { label: 'Partner', render: (i) => PARTNERS[i.partnerId].displayName },
            { label: 'District', render: (i) => districtName(i.districtId) },
            { label: 'Category', render: (i) => i.category },
            {
              label: 'Days open',
              align: 'right',
              render: (i) => (
                <Marked tone={flags.some((f) => f.id === `flag-issue-${i.id}`) ? 'amber' : null}>
                  {diffDaysUtc(i.openedDate, AS_OF)}
                </Marked>
              ),
            },
            {
              label: 'Action',
              align: 'right',
              render: (i) => (
                <button type="button" data-testid={`resolve-${i.id}`} className={button} onClick={() => resolveIssue(i.id)}>
                  Mark resolved
                </button>
              ),
            },
          ]}
        />
      </Panel>
    </div>
  );
};
