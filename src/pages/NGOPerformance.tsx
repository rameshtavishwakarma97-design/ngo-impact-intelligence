import React, { useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { PARTNERS } from '../data/config';
import {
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
import { CompareView } from '../components/partners/CompareView';
import { BeforeAfterBlock } from '../components/partners/BeforeAfterBlock';
import { type PartnerColumn, PartnerTable } from '../components/partners/PartnerTable';
import { DeliveryBlock } from '../components/partners/DeliveryBlock';
import { FlagTable } from '../components/partners/FlagTable';
import { NgoView } from '../components/partners/NgoView';
import { FlagCell, Key, MARK, NameCell, OpenNgo, type Row, SECONDARY, Section, Sub } from '../components/partners/shared';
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

const Unavailable: React.FC<{ result: MetricResult }> = ({ result }) => (
  <span className={SECONDARY}>
    {formatMetricResult(result, String, STATE_LABELS.noWomenMatch)}
  </span>
);

/** A dot for this row on a scale from zero, with a line where all NGOs stand. */
const ScaleMark: React.FC<{ value: number; all: number | null; max: number }> = ({ value, all, max }) => {
  const at = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  return (
    <span aria-hidden="true" className="relative mx-1.5 my-0.5 block h-3">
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

const info = (label: string, line: string) => <InfoButton label={label} lines={[line]} />;

export const NGOPerformance: React.FC = () => {
  const data = useProgrammeData();
  const { women, pulseFilters, resolvedPlace, ngo, openNgo } = useFilters();
  const ledger = useLedger();
  const { programme, isMicro } = data;
  const filters = useMemo(() => ({ ...pulseFilters, programme }), [pulseFilters, programme]);

  const [showTables, setShowTables] = useState(false);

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

  const rowGroups = useMemo(() => groups.map(({ partnerId, total, districts }) => {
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
        districtId: single ? districts[0].districtId : undefined,
        filters: { ...filters, partnerIds: [partnerId] },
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
              districtId: d.districtId,
              filters: { ...filters, partnerIds: [partnerId], district: d.districtId },
              figures: d.figures,
              flags: own.filter((f) => f.districtId === d.districtId),
            })
          )),
    ];
    return { key: partnerId, rows };
  }), [groups, openFlags, filters]);

  const rows = rowGroups.flatMap((g) => g.rows);
  const maxOf = (pick: (f: GrantFigures) => MetricResult) =>
    Math.max(1, ...[all, ...rows.map((r) => r.figures)].map((f) => pick(f).value ?? 0));
  const priceMax = maxOf((f) => f.pricePerWoman);
  const costMax = maxOf((f) => f.cost);

  const reference = useMemo<Row>(() => ({
    key: 'all',
    name: 'All NGOs',
    detail: isMicro ? 'Micro-skilling, every place' : 'Literacy, every place',
    level: 'reference',
    partnerId: null,
    filters: comparisonFilters(filters),
    figures: all,
    flags: [],
  }), [all, filters, isMicro]);

  const allGroups = useMemo(() => [{ key: 'all', rows: [reference] }, ...rowGroups], [reference, rowGroups]);

  const columns: PartnerColumn<Row>[] = [
    {
      label: 'NGO and district',
      width: '19%',
      render: (r) => <NameCell row={r} />,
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

  // The URL may name an NGO the programme or filters leave out; then show all.
  const openId = groups.some((g) => g.partnerId === ngo) ? ngo : null;
  const opened = rowGroups.find((g) => g.key === openId);

  return (
    // Dark theme: the app shell stays light, so the page carries its own background.
    <div className="space-y-4 text-[var(--text-primary)] [[data-theme=dark]_&]:rounded-2xl [[data-theme=dark]_&]:bg-[var(--bg-page)] [[data-theme=dark]_&]:p-4 [&_[data-testid=programme-scope]]:text-[var(--text-secondary)]">
      <section aria-label="Partner filters" className="rounded-2xl border border-[#E5DFD3] bg-[#FCFBF8] px-4 py-3 pointer-coarse:[&_button]:min-h-11 pointer-coarse:[&_input]:min-h-11 pointer-coarse:[&_select]:min-h-11">
        <SharedFilters programme={programme} />
      </section>

      <OutcomeScreen title="NGO partners" data={data}>
        <OpenNgo.Provider value={openId ? null : openNgo}>
          {opened && openId ? (
            <>
              <nav aria-label="NGO shown" className="flex flex-wrap gap-1.5">
          {[null, ...groups.map((g) => g.partnerId)].map((id) => (
            <button
              key={id ?? 'all'}
              type="button"
              aria-current={id === openId ? 'page' : undefined}
              onClick={() => id !== openId && openNgo(id)}
              className={`rounded-lg border px-3 py-1.5 pointer-coarse:min-h-11 text-xs font-semibold cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                id === openId
                  ? 'border-transparent bg-[var(--accent)] text-white [[data-theme=dark]_&]:bg-[#1D4ED8]'
                  : 'border-[var(--border-visible)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
              }`}
            >
              {id ? PARTNERS[id].displayName : 'All NGOs'}
            </button>
          ))}
        </nav>
        <Section
          id="grant-result"
          startsOpen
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
            groups={allGroups.filter((g) => g.key === 'all' || g.key === openId)}
            rowKey={(r) => r.key}
            isReference={(r) => r.level === 'reference'}
          />
        </Section>
          <NgoView
            partnerId={openId}
            programme={programme}
            women={women ?? []}
            rows={opened.rows}
            successAll={all.success}
            flags={openFlags.filter((f) => f.partnerId === openId)}
            tranches={ledger.tranches.filter(
              (t) =>
                t.partnerId === openId &&
                t.programme === programme &&
                (!resolvedPlace.districtId || t.districtId === resolvedPlace.districtId)
            )}
          />
            </>
          ) : (
            <>
              <nav aria-label="Jump to" className="hidden lg:flex flex-wrap items-center gap-x-4 text-xs">
                <span className={SECONDARY}>Jump to</span>
                {[
                  ['price-result', 'Price against result'],
                  ['one-measure', 'One measure'],
                  ['every-measure', 'Every measure'],
                  ['open-flags', 'Flags'],
                  ['exact', 'Exact figures'],
                ].map(([id, label]) => (
                  // Buttons, not #links: the URL hash is read as the screen name
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (id === 'exact') setShowTables(true);
                      document.getElementById(id)?.scrollIntoView({ block: 'start' });
                    }}
                    className="min-h-8 rounded font-semibold text-[var(--accent)] hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    {label}
                  </button>
                ))}
              </nav>
              <CompareView women={women ?? []} programme={programme} groups={allGroups} reference={reference} />
              <Section
                id="open-flags"
                startsOpen
                title="Open flags"
                legend={<span>{formatCount(openFlags.length)} across all NGOs shown</span>}
              >
                <FlagTable flags={openFlags} withNgo />
              </Section>
              <button
                id="exact"
                type="button"
                aria-expanded={showTables}
                onClick={() => setShowTables((v) => !v)}
                className="scroll-mt-20 flex min-h-11 w-full items-center gap-2 rounded-2xl border border-dashed border-[var(--border-visible)] text-[var(--text-primary)] px-5 text-left font-narrative text-lg cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <ChevronRight size={18} aria-hidden="true" className={showTables ? 'rotate-90' : ''} />
                Exact figures: the tables
              </button>
              {showTables && (
                <>
        <Section
          id="grant-result"
          startsOpen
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
            groups={allGroups}
            rowKey={(r) => r.key}
            isReference={(r) => r.level === 'reference'}
          />
        </Section>
                  <BeforeAfterBlock women={women ?? []} groups={allGroups} isMicro={isMicro} />
                  <DeliveryBlock women={women ?? []} groups={allGroups} isMicro={isMicro} />
                </>
              )}
            </>
          )}
        </OpenNgo.Provider>
      </OutcomeScreen>
    </div>
  );
};
