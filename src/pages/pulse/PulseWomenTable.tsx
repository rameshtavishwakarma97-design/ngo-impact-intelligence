// Section 9.3: woman-level table for one batch. Seven columns, no export, no print.

import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { Woman } from '../../data/generate';
import {
  type AttentionFlag,
  type MetricResult,
  getMeasureStatus,
  getWomanFollowUpState,
} from '../../data/metrics';
import { BATCHES, FIELD_OFFICERS } from '../../data/reference';
import { useFilters } from '../../state/filters';
import { PulseWomanPanel } from './PulseWomanPanel';
import { getStatusBadgeClass } from './statusStyles';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatPct,
  formatShortDate,
} from './format';
import {
  type IndicatorKey,
  type WomenSortKey,
  type WomenSortState,
  ROUND_KEYS,
  ROUND_LABELS,
  buildWomenTableModel,
  buildWomenTotals,
  latestRound,
  moneyAccessList,
} from './womenRows';

interface PulseWomenTableProps {
  women: readonly Woman[];
  batchId: string;
  flags: readonly AttentionFlag[];
}

interface Column {
  label: string;
  sortKey?: WomenSortKey;
  align?: 'right';
  cell: (w: Woman) => React.ReactNode;
  total: React.ReactNode;
}

const LITERACY_COLUMNS: { label: string; field: IndicatorKey }[] = [
  { label: 'Reading and numbers', field: 'passesReadingNumbers' },
  { label: 'UPI unaided', field: 'upiUnaided' },
  { label: 'Passbook', field: 'readsPassbookUnaided' },
  { label: 'Household money', field: 'managesHouseholdMoney' },
];

const dash = (title?: string) => (
  <span className="text-[#646058]" title={title}>
    —
  </span>
);

function followUpCell(woman: Woman): React.ReactNode {
  const state = getWomanFollowUpState(woman);
  if (state === 'done' && woman.m6) {
    return <span className="whitespace-nowrap">Done · {formatShortDate(woman.m6.date)}</span>;
  }
  if (state === 'overdue') {
    return (
      <span className={getStatusBadgeClass('amber')}>
        <span aria-hidden="true">●</span>
        <span>Overdue</span>
      </span>
    );
  }
  return <span className="text-[#646058]">{state === 'due' ? 'Due' : 'Not due'}</span>;
}

function sequenceTotal(results: MetricResult[]): React.ReactNode {
  const title = results
    .map((r, i) => `${ROUND_LABELS[ROUND_KEYS[i]]}: ${formatCount(r.numerator)} of ${formatCount(r.denominator)}`)
    .join(' · ');
  return (
    <span className="whitespace-nowrap" title={title}>
      {results
        .map((r) => (r.status === 'ok' && r.value !== null ? formatPct(r.value, 0) : '—'))
        .join(' → ')}
    </span>
  );
}

export const PulseWomenTable: React.FC<PulseWomenTableProps> = ({ women, batchId, flags }) => {
  const { place, filters, resetFilters } = useFilters();
  const scopeKey = `${place ?? 'india'}::${JSON.stringify(filters)}`;

  const [sort, setSort] = useState<WomenSortState>({ key: 'id', dir: 'asc' });
  const [openState, setOpenState] = useState<{ key: string; id: string } | null>(null);

  const model = useMemo(() => buildWomenTableModel(women, sort), [women, sort]);
  const totals = useMemo(() => buildWomenTotals(women), [women]);

  const openWoman =
    openState && openState.key === scopeKey
      ? model.listed.find((w) => w.id === openState.id) ?? null
      : null;

  if (women.length === 0) {
    return (
      <div
        data-testid="pulse-empty-state"
        className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] py-12 px-6 text-center space-y-3"
      >
        <div className="text-base font-medium text-[#181D24]">{STATE_LABELS.noWomenMatch}</div>
        <button
          type="button"
          onClick={resetFilters}
          className="px-4 py-1.5 rounded-lg bg-[#0B4A7D] text-white text-xs font-semibold hover:bg-[#083A63] cursor-pointer"
        >
          Reset
        </button>
      </div>
    );
  }

  const batch = BATCHES.find((b) => b.id === batchId);
  const officer = FIELD_OFFICERS.find((o) => o.id === batch?.officerId)?.name ?? '—';
  const isMicro = women[0].programme === 'micro-skilling';
  const latestLabel = ROUND_LABELS[totals.latestKey];

  const completionStatus = getMeasureStatus('completion', totals.completion);
  const coverageStatus = getMeasureStatus('coverage', totals.coverage);

  const idColumn: Column = {
    label: 'ID',
    sortKey: 'id',
    cell: (w) => (
      <button
        type="button"
        data-testid={`woman-open-${w.id}`}
        onClick={(e) => {
          e.stopPropagation();
          setOpenState({ key: scopeKey, id: w.id });
        }}
        className="font-medium text-[#0B4A7D] hover:underline tabular-nums whitespace-nowrap rounded cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
      >
        {w.id}
      </button>
    ),
    total: <span className="whitespace-nowrap">Total · {formatCount(totals.count)}</span>,
  };

  const attendanceColumn: Column = {
    label: 'Attendance',
    sortKey: 'attendance',
    align: 'right',
    cell: (w) => `${w.attendancePct}%`,
    total: totals.attendancePct === null ? dash() : `${totals.attendancePct.toFixed(1)}%`,
  };

  const followUpColumn: Column = {
    label: 'Follow-up',
    sortKey: 'followup',
    cell: followUpCell,
    total:
      totals.coverage.status === 'not_due' ? (
        <span className="text-[#646058]">Not due</span>
      ) : (
        <span className={getStatusBadgeClass(coverageStatus.tone)}>
          {coverageStatus.symbol && <span aria-hidden="true">{coverageStatus.symbol}</span>}
          <span>
            {formatCount(totals.coverage.numerator)}/{formatCount(totals.coverage.denominator)}
          </span>
        </span>
      ),
  };

  const microColumns: Column[] = [
    { label: 'Trade', cell: (w) => w.trade ?? '—', total: dash() },
    {
      label: 'Income M0 → M3 → M6',
      sortKey: 'income',
      cell: (w) => (
        <span className="whitespace-nowrap tabular-nums">
          {ROUND_KEYS.map((key) => {
            const round = w[key];
            return round ? formatInrExact(round.monthlyIncome) : '—';
          }).join(' → ')}
        </span>
      ),
      total: (
        <span className="whitespace-nowrap" title="Median monthly income">
          {totals.income
            .map((r) => (r.status === 'ok' && r.value !== null ? formatInrExact(r.value) : '—'))
            .join(' → ')}
        </span>
      ),
    },
    {
      label: 'Business',
      cell: (w) => {
        const { key, round } = latestRound(w);
        return (
          <span className="whitespace-nowrap">
            {round.businessActive ? 'Active' : 'Not active'}
            <span className="text-[#646058]"> · {ROUND_LABELS[key]}</span>
          </span>
        );
      },
      total: (
        <span className="whitespace-nowrap">
          {totals.businessActive}/{totals.latestSurveyed} active · {latestLabel}
        </span>
      ),
    },
    {
      label: 'Money access',
      cell: (w) => {
        const { key, round } = latestRound(w);
        const held = moneyAccessList(round);
        return (
          <span>
            {held.length > 0 ? held.join(', ') : 'None'}
            <span className="text-[#646058]"> · {ROUND_LABELS[key]}</span>
          </span>
        );
      },
      total: (
        <span>
          UPI {totals.usesUpi}, Bank {totals.hasBank}, Credit {totals.hasCredit}
        </span>
      ),
    },
  ];

  const literacyColumns: Column[] = LITERACY_COLUMNS.map(({ label, field }) => ({
    label,
    cell: (w) => (
      <span
        className="whitespace-nowrap"
        aria-label={ROUND_KEYS.map((key) => {
          const round = w[key];
          return `${ROUND_LABELS[key]} ${round ? (round[field] ? 'yes' : 'no') : 'not collected'}`;
        }).join(', ')}
      >
        {ROUND_KEYS.map((key) => {
          const round = w[key];
          return round ? (round[field] ? 'Yes' : 'No') : '—';
        }).join(' → ')}
      </span>
    ),
    total: sequenceTotal(totals.indicators[field]),
  }));

  const columns: Column[] = [
    idColumn,
    ...(isMicro ? microColumns : literacyColumns),
    attendanceColumn,
    followUpColumn,
  ];

  const toggleSort = (key: WomenSortKey) =>
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'id' || key === 'followup' ? 'asc' : 'desc' }
    );

  const notListed = `${formatCount(model.notListedCount)} not listed (no consent)`;

  return (
    <div id="pulse-area-table" className="space-y-2 w-full print:hidden">
      <div
        data-testid="women-batch-summary"
        className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#646058]"
      >
        <span>
          Field officer <span className="font-semibold text-[#181D24]">{officer}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          Completion
          <span className={`${getStatusBadgeClass(completionStatus.tone)} tabular-nums`}>
            {completionStatus.symbol && <span aria-hidden="true">{completionStatus.symbol}</span>}
            <span className="font-semibold">
              {totals.completion.status === 'ok' && totals.completion.value !== null
                ? formatPct(totals.completion.value)
                : totals.completion.status === 'not_due'
                ? 'In training'
                : STATE_LABELS.tooFew}
            </span>
          </span>
        </span>
        {!isMicro && <span className="ml-auto text-[11px]">M0 → M3 → M6</span>}
      </div>

      <div className="hidden lg:block w-full max-h-[calc(100vh-320px)] overflow-y-auto overflow-x-hidden border border-[#E5DFD3] rounded-xl bg-[#FCFBF8]">
        <table data-testid="women-table" className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="h-[38px] border-b border-[#E5DFD3]">
              {columns.map((col) => (
                <th
                  key={col.label}
                  scope="col"
                  aria-sort={
                    col.sortKey && sort.key === col.sortKey
                      ? sort.dir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                  className={`sticky top-0 z-20 bg-[#F7F4ED] px-2.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[#646058] ${
                    col.align === 'right' ? 'text-right' : ''
                  }`}
                >
                  {col.sortKey ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.sortKey!)}
                      className={`inline-flex items-center gap-1 uppercase tracking-wider font-semibold rounded cursor-pointer hover:text-[#0B4A7D] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] ${
                        sort.key === col.sortKey ? 'text-[#0B4A7D]' : ''
                      }`}
                    >
                      <span>{col.label}</span>
                      {sort.key !== col.sortKey ? (
                        <ArrowUpDown size={11} aria-hidden="true" className="opacity-45" />
                      ) : sort.dir === 'asc' ? (
                        <ArrowUp size={11} aria-hidden="true" />
                      ) : (
                        <ArrowDown size={11} aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr data-testid="pinned-parent-row" className="h-11 font-semibold text-[#181D24]">
              {columns.map((col) => (
                <td
                  key={col.label}
                  className={`sticky top-[38px] z-10 bg-[#EFECE3] border-b-2 border-[#D5CEC0] px-2.5 tabular-nums ${
                    col.align === 'right' ? 'text-right' : ''
                  }`}
                >
                  {col.total}
                </td>
              ))}
            </tr>
            {model.listed.map((w) => (
              <tr
                key={w.id}
                data-testid={`woman-row-${w.id}`}
                onClick={() => setOpenState({ key: scopeKey, id: w.id })}
                className="h-11 border-b border-[#E5DFD3] last:border-b-0 hover:bg-[#F7F4ED] cursor-pointer"
              >
                {columns.map((col) => (
                  <td
                    key={col.label}
                    className={`px-2.5 tabular-nums ${col.align === 'right' ? 'text-right' : ''}`}
                  >
                    {col.cell(w)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile (< 1024px) cards */}
      <div className="lg:hidden space-y-2.5">
        {model.listed.map((w) => (
          <button
            key={w.id}
            type="button"
            data-testid={`woman-card-${w.id}`}
            onClick={() => setOpenState({ key: scopeKey, id: w.id })}
            className="w-full text-left rounded-xl border border-[#E5DFD3] bg-[#FCFBF8] p-3 text-xs space-y-2 cursor-pointer"
          >
            <div className="font-semibold text-[#0B4A7D] tabular-nums">{w.id}</div>
            <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
              {columns.slice(1).map((col) => (
                <React.Fragment key={col.label}>
                  <span className="text-[#646058]">{col.label}</span>
                  <span className="text-right tabular-nums text-[#181D24] min-w-0">
                    {col.cell(w)}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </button>
        ))}
      </div>

      <div data-testid="women-not-listed" className="px-1 text-xs text-[#646058] tabular-nums">
        {notListed}
      </div>

      {openWoman && (
        <PulseWomanPanel woman={openWoman} flags={flags} onClose={() => setOpenState(null)} />
      )}
    </div>
  );
};
