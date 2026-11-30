import React, { useMemo } from 'react';
import { PARTNERS, type PartnerId } from '../data/config';
import {
  type AttentionFlag,
  type GrantFigures,
  type MetricResult,
  comparisonFilters,
  getFlags,
  getGrantFigures,
  getMeasureStatus,
  getPartnerGrantGroups,
  rollupFlagsForScope,
  stripPlaceFromFilters,
} from '../data/metrics';
import { CENTRES } from '../data/reference';
import { type PartnerColumn, PartnerTable } from '../components/partners/PartnerTable';
import { SharedFilters } from '../components/programmes/SharedFilters';
import { DEFINITIONS, InfoButton, OutcomeScreen } from '../components/programmes/parts';
import { useProgrammeData } from '../components/programmes/useProgrammeData';
import { useFilters } from '../state/filters';
import { useLedger } from '../state/ledger';
import {
  STATE_LABELS,
  formatCount,
  formatInrExact,
  formatInrShort,
  formatMetricResult,
  formatPct,
} from './pulse/format';

interface Row {
  key: string;
  name: string;
  detail?: string;
  level: 'reference' | 'total' | 'sub';
  partnerId: PartnerId | null;
  figures: GrantFigures;
  flags: AttentionFlag[];
}

const SECONDARY = 'text-[var(--text-secondary)]';

const MARK = {
  red: { symbol: '▲', className: 'bg-[var(--red-subtle)] text-[var(--red)]' },
  amber: { symbol: '●', className: 'bg-[var(--gold-subtle)] text-[var(--gold)]' },
} as const;

const Sub: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className={`block text-xs ${SECONDARY}`}>{children}</span>
);

const Unavailable: React.FC<{ result: MetricResult }> = ({ result }) => (
  <span className={SECONDARY}>
    {formatMetricResult(result, String, STATE_LABELS.noWomenMatch)}
  </span>
);

/** A dot for this row on a scale from zero, with a line where all NGOs stand. */
const ScaleMark: React.FC<{ value: number; all: number | null; max: number }> = ({ value, all, max }) => {
  const at = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  return (
    <span aria-hidden="true" className="relative my-1 block h-3 w-full">
      <span className="absolute inset-x-0 top-1/2 h-px bg-[var(--border-visible)]" />
      {all !== null && (
        <span className="absolute top-0 h-3 w-0.5 -translate-x-1/2 bg-[var(--text-secondary)]" style={{ left: at(all) }} />
      )}
      <span
        className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--surface-card)]"
        style={{ left: at(value) }}
      />
    </span>
  );
};

/** A figure with its amber mark, its place against all NGOs, and one line of context. */
const Measure: React.FC<{
  result: MetricResult;
  all: MetricResult;
  max: number;
  format: (v: number) => string;
  status?: 'success' | 'cost';
  context?: string;
}> = ({ result, all, max, format, status, context }) => {
  if (result.status !== 'ok' || result.value === null) return <Unavailable result={result} />;
  const tone = status ? getMeasureStatus(status, result, all).tone : 'neutral';
  const mark = tone === 'amber' || tone === 'red' ? MARK[tone] : null;
  return (
    <span className="block">
      <span className={`whitespace-nowrap font-medium ${mark ? `rounded px-1.5 py-0.5 ${mark.className}` : ''}`}>
        {mark && (
          <>
            <span aria-hidden="true">{mark.symbol} </span>
            <span className="sr-only">Worth a look: </span>
          </>
        )}
        {format(result.value)}
      </span>
      <ScaleMark value={result.value} all={all.value} max={max} />
      {context && <Sub>{context}</Sub>}
    </span>
  );
};

const FlagCell: React.FC<{ flags: AttentionFlag[] }> = ({ flags }) => {
  const rollup = rollupFlagsForScope(flags);
  if (rollup.status === 'none') {
    return (
      <span className={`whitespace-nowrap ${SECONDARY}`}>
        <span aria-hidden="true">✓ </span>None
      </span>
    );
  }
  const mark = MARK[rollup.status];
  return (
    <span className={`whitespace-nowrap rounded px-1.5 py-0.5 font-semibold ${mark.className}`}>
      <span aria-hidden="true">{mark.symbol} </span>
      {rollup.count}
      <span className="sr-only"> open flags</span>
    </span>
  );
};

const Section: React.FC<{ id: string; title: string; legend: React.ReactNode; children: React.ReactNode }> = ({
  id,
  title,
  legend,
  children,
}) => (
  <section
    aria-labelledby={id}
    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-card)] p-4 sm:p-5 space-y-4"
  >
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
      <h2 id={id} className="font-narrative text-xl font-normal">
        {title}
      </h2>
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${SECONDARY}`}>{legend}</div>
    </div>
    {children}
  </section>
);

const Key: React.FC<{ mark: React.ReactNode; label: string }> = ({ mark, label }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true">{mark}</span>
    {label}
  </span>
);

const info = (label: string, line: string) => <InfoButton label={label} lines={[line]} />;

export const NGOPerformance: React.FC = () => {
  const data = useProgrammeData();
  const { women, pulseFilters, resolvedPlace } = useFilters();
  const ledger = useLedger();
  const { programme, isMicro } = data;
  const filters = useMemo(() => ({ ...pulseFilters, programme }), [pulseFilters, programme]);

  const { groups, all } = useMemo(
    () => ({
      groups: getPartnerGrantGroups(women ?? [], ledger.grants, filters, programme),
      // Same comparison base as Pulse: every place and partner, other filters kept
      all: getGrantFigures(women ?? [], ledger.grants, comparisonFilters(filters), programme),
    }),
    [women, ledger, filters, programme]
  );

  const openFlags = useMemo(() => {
    if (!women) return [];
    const flags = getFlags(
      women,
      CENTRES,
      ledger.grants,
      ledger.issues,
      ledger.tranches,
      stripPlaceFromFilters(filters)
    ).filter((f) => f.programme === programme);
    return rollupFlagsForScope(flags, resolvedPlace).flags;
  }, [women, ledger, filters, programme, resolvedPlace]);

  const rowGroups = groups.map(({ partnerId, total, districts }) => {
    const name = PARTNERS[partnerId].displayName;
    const own = openFlags.filter((f) => f.partnerId === partnerId);
    const single = districts.length === 1;
    const rows: Row[] = [
      {
        key: partnerId,
        name,
        detail: single ? districts[0].districtName : `${districts.length} districts`,
        level: 'total',
        partnerId,
        figures: total,
        flags: own,
      },
      ...(single
        ? []
        : districts.map(
            (d): Row => ({
              key: `${partnerId} ${d.districtId}`,
              name: d.districtName,
              detail: name,
              level: 'sub',
              partnerId,
              figures: d.figures,
              flags: own.filter((f) => f.districtId === d.districtId),
            })
          )),
    ];
    return { key: partnerId, rows };
  });

  const rows = rowGroups.flatMap((g) => g.rows);
  const maxOf = (pick: (f: GrantFigures) => MetricResult) =>
    Math.max(1, ...[all, ...rows.map((r) => r.figures)].map((f) => pick(f).value ?? 0));
  const priceMax = maxOf((f) => f.pricePerWoman);
  const costMax = maxOf((f) => f.cost);

  const reference: Row = {
    key: 'all',
    name: 'All NGOs',
    detail: isMicro ? 'Micro-skilling, every place' : 'Literacy, every place',
    level: 'reference',
    partnerId: null,
    figures: all,
    flags: [],
  };

  const columns: PartnerColumn<Row>[] = [
    {
      label: 'NGO and district',
      width: '19%',
      render: (r) =>
        r.level === 'sub' ? (
          <span className="block pl-4">
            <span className="sr-only">{r.detail}, </span>
            {r.name}
          </span>
        ) : (
          <span className="block">
            <span className="font-semibold">{r.name}</span>
            <Sub>{r.detail}</Sub>
          </span>
        ),
    },
    { label: 'Women', align: 'right', width: '9%', render: (r) => formatCount(r.figures.women.value) },
    {
      label: 'Price per woman',
      width: '17%',
      info: info('Price per woman', 'Money committed divided by women enrolled.'),
      render: (r) => (
        <Measure
          result={r.figures.pricePerWoman}
          all={all.pricePerWoman}
          max={priceMax}
          format={formatInrExact}
          context={`${formatInrShort(r.figures.committed.value ?? 0)} committed`}
        />
      ),
    },
    {
      label: 'Utilised',
      align: 'right',
      width: '11%',
      info: info('Utilised', 'Share of committed money verified by a utilisation certificate.'),
      render: ({ figures: f }) =>
        f.utilisedShare.status === 'ok' ? (
          <span className="block">
            {formatPct(f.utilisedShare.value!)}
            <Sub>{formatInrShort(f.utilised.value!)}</Sub>
          </span>
        ) : (
          <Unavailable result={f.utilisedShare} />
        ),
    },
    {
      label: 'Success',
      width: '17%',
      info: info('Success', isMicro ? DEFINITIONS.successMicro : DEFINITIONS.successLiteracy),
      render: ({ figures: f }) => (
        <Measure
          result={f.success}
          all={all.success}
          max={1}
          format={formatPct}
          status="success"
          context={
            f.successSurveyed.status === 'ok' ? `${formatPct(f.successSurveyed.value!)} of surveyed` : undefined
          }
        />
      ),
    },
    {
      label: 'Cost per success',
      width: '17%',
      info: info(
        'Cost per success',
        'Money released to cohort 1 divided by the women in cohort 1 who met the success mark.'
      ),
      render: (r) => (
        <Measure result={r.figures.cost} all={all.cost} max={costMax} format={formatInrExact} status="cost" />
      ),
    },
    {
      label: 'Flags',
      align: 'right',
      width: '10%',
      // Flags are not a peer figure, so the reference row has none.
      render: (r) => (r.level === 'reference' ? null : <FlagCell flags={r.flags} />),
    },
  ];

  const flagGroups = groups
    .map(({ partnerId }) => ({
      key: partnerId,
      rows: openFlags
        .filter((f) => f.partnerId === partnerId)
        .sort((a, b) => Number(b.severity === 'red') - Number(a.severity === 'red')),
    }))
    .filter((g) => g.rows.length > 0);

  const flagColumns: PartnerColumn<AttentionFlag>[] = [
    { label: 'NGO', width: '20%', render: (f) => <span className="font-semibold">{PARTNERS[f.partnerId].displayName}</span> },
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
    {
      label: 'Days open',
      align: 'right',
      width: '9%',
      render: (f) => `${f.daysOpen}${f.daysOpenIsMinimum ? '+' : ''}`,
    },
  ];

  return (
    // Dark theme: the app shell stays light, so the page carries its own background.
    <div className="space-y-4 text-[var(--text-primary)] [[data-theme=dark]_&]:rounded-2xl [[data-theme=dark]_&]:bg-[var(--bg-page)] [[data-theme=dark]_&]:p-4 [&_[data-testid=programme-scope]]:text-[var(--text-secondary)]">
      <section aria-label="Partner filters" className="rounded-2xl border border-[#E5DFD3] bg-[#FCFBF8] px-4 py-3">
        <SharedFilters programme={programme} />
      </section>

      <OutcomeScreen title="NGO partners" data={data}>
        <Section
          id="grant-result"
          title="Grant and result"
          legend={
            <>
              <Key mark={<span className="block h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />} label="This row" />
              <Key mark={<span className="block h-3 w-0.5 bg-[var(--text-secondary)]" />} label="All NGOs" />
              <Key mark={<span className="text-[var(--red)]">▲</span>} label="Limit broken" />
              <Key mark={<span className="text-[var(--gold)]">●</span>} label="Worth a look" />
              <InfoButton label="Worth a look" lines={[DEFINITIONS.compared, 'Success more than 5 points below all NGOs, or cost per success more than 15% above it, is marked worth a look. Neither is a target.']} />
            </>
          }
        >
          <PartnerTable
            caption="Grant and result by NGO and district"
            testId="grant-table"
            columns={columns}
            groups={[{ key: 'all', rows: [reference] }, ...rowGroups]}
            rowKey={(r) => r.key}
            isReference={(r) => r.level === 'reference'}
          />
        </Section>

        <Section
          id="open-flags"
          title="Open flags"
          legend={<span>{formatCount(openFlags.length)} across all NGOs shown</span>}
        >
          {flagGroups.length === 0 ? (
            <div className={`text-[13px] ${SECONDARY}`}>None</div>
          ) : (
            <PartnerTable
              caption="Open flags by NGO"
              testId="partner-flags"
              columns={flagColumns}
              groups={flagGroups}
              rowKey={(f) => f.id}
            />
          )}
        </Section>
      </OutcomeScreen>
    </div>
  );
};
