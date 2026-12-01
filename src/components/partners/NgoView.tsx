// One NGO against itself: its districts and centres, stages, batches, flags and
// tranches. Money actions stay on Audit & Payments and women stay on Pulse.

import React, { useMemo } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PARTNERS, type PartnerId, type ProgrammeId } from '../../data/config';
import type { Woman } from '../../data/generate';
import {
  type AttentionFlag,
  type MetricResult,
  BATCH_COMPLETION_BANDS,
  filterWomen,
  getBatchCompletionBands,
  getCompletion,
  getFollowUpCoverage,
  getMeasureStatus,
  getStagesOfDue,
  getSuccess,
} from '../../data/metrics';
import { CENTRES, type TrancheRecord } from '../../data/reference';
import { useFilters } from '../../state/filters';
import { STATE_LABELS, formatCount, formatInrShort, formatMetricResult, formatPct } from '../../pages/pulse/format';
import { DEFINITIONS, InfoButton } from '../programmes/parts';
import { useEntities } from './useEntities';
import { VerticalSection } from './VerticalSection';
import { verticalsFor } from './verticals';
import { type PartnerColumn, PartnerTable } from './PartnerTable';
import { FlagCell, MARK, type Row, SECONDARY, Section, Sub } from './shared';

const LINK =
  'inline-flex items-center gap-1 min-h-6 pointer-coarse:min-h-11 rounded font-medium text-[var(--accent)] hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]';

const OpenIn: React.FC<{ label: string; onClick: () => void; children: React.ReactNode }> = ({
  label,
  onClick,
  children,
}) => (
  <button type="button" aria-label={label} onClick={onClick} className={LINK}>
    {children}
    <ArrowUpRight size={14} aria-hidden="true" />
  </button>
);

const Share: React.FC<{ result: MetricResult; rule: 'completion' | 'coverage' | 'success'; all?: MetricResult }> = ({
  result,
  rule,
  all,
}) => {
  if (result.status !== 'ok') {
    return <span className={SECONDARY}>{formatMetricResult(result, formatPct, STATE_LABELS.noWomenMatch)}</span>;
  }
  const tone = getMeasureStatus(rule, result, all).tone;
  const mark = tone === 'red' || tone === 'amber' ? MARK[tone] : null;
  return (
    <span className={`whitespace-nowrap ${mark ? `rounded px-1.5 py-0.5 font-medium ${mark.className}` : ''}`}>
      {mark && (
        <>
          <span aria-hidden="true">{mark.symbol} </span>
          <span className="sr-only">{tone === 'red' ? 'Limit broken: ' : 'Worth a look: '}</span>
        </>
      )}
      {formatPct(result.value!)}
    </span>
  );
};

interface PlaceRow {
  key: string;
  name: string;
  level: 'ngo' | 'district' | 'centre';
  women: Woman[];
  flags: AttentionFlag[];
  centreId?: string;
}

const STATUS: Record<TrancheRecord['status'], string> = { released: 'Released', held: 'Held', pending: 'Pending' };

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

export const NgoView: React.FC<{
  partnerId: PartnerId;
  programme: ProgrammeId;
  women: Woman[];
  /** This NGO's total row, then its district rows when it has more than one. */
  rows: Row[];
  /** All NGOs, the reference every chart is read against. */
  reference: Row;
  successAll: MetricResult;
  flags: AttentionFlag[];
  tranches: TrancheRecord[];
}> = ({ partnerId, programme, women, rows, successAll, flags, tranches, reference }) => {
  const { openIn } = useFilters();
  const name = PARTNERS[partnerId].displayName;
  const groups = useMemo(() => [{ key: 'all', rows: [reference] }, { key: partnerId, rows }], [reference, partnerId, rows]);
  const { all, entities } = useEntities(women, programme, groups);

  const { places, scopes } = useMemo(() => {
    const own = filterWomen(women, rows[0].filters);
    const districtIds = [...new Set(CENTRES.filter((c) => c.partnerId === partnerId).map((c) => c.districtId))];

    const districts = districtIds
      .map((districtId) => {
        const centres = CENTRES.filter((c) => c.partnerId === partnerId && c.districtId === districtId)
          .map((c) => ({
            key: c.id,
            name: c.name,
            level: 'centre' as const,
            centreId: c.id,
            women: own.filter((w) => w.centreId === c.id),
            flags: flags.filter((f) => f.centreId === c.id),
          }))
          .filter((c) => c.women.length > 0);
        const district: PlaceRow = {
          key: districtId,
          name: CENTRES.find((c) => c.districtId === districtId)!.districtName,
          level: 'district',
          women: own.filter((w) => centres.some((c) => c.centreId === w.centreId)),
          flags: flags.filter((f) => f.districtId === districtId),
        };
        return { key: districtId, district, centres };
      })
      .filter((d) => d.centres.length > 0);

    const total: PlaceRow = { key: 'ngo', name: 'All its centres', level: 'ngo', women: own, flags };

    return {
      places: [
        { key: 'ngo', rows: [total] },
        ...districts.map((d) => ({ key: d.key, rows: [d.district, ...d.centres] })),
      ],
      // Columns for stages and batches: the NGO, then each district if there are several
      scopes: [
        { key: 'ngo', label: name, women: own },
        ...(districts.length > 1
          ? districts.map((d) => ({ key: d.key, label: d.district.name, women: d.district.women }))
          : []),
      ],
    };
  }, [women, rows, partnerId, flags, name]);

  const centreColumns: PartnerColumn<PlaceRow>[] = [
    {
      label: 'District and centre',
      width: '26%',
      render: (r) => <span className={r.level === 'centre' ? 'block pl-4' : 'font-semibold'}>{r.name}</span>,
    },
    { label: 'Women', align: 'right', width: '10%', render: (r) => formatCount(r.women.length) },
    {
      label: 'Completion',
      align: 'right',
      width: '13%',
      render: (r) => <Share result={getCompletion(r.women)} rule="completion" />,
    },
    {
      label: 'Follow-up',
      align: 'right',
      width: '13%',
      info: <InfoButton label="Follow-up" lines={[DEFINITIONS.coverage]} />,
      render: (r) => <Share result={getFollowUpCoverage(r.women)} rule="coverage" />,
    },
    {
      label: 'Success',
      align: 'right',
      width: '13%',
      render: (r) => <Share result={getSuccess(r.women, programme)} rule="success" all={successAll} />,
    },
    { label: 'Flags', align: 'right', width: '9%', render: (r) => <FlagCell flags={r.flags} /> },
    {
      label: 'In Pulse',
      align: 'right',
      width: '16%',
      render: (r) =>
        r.centreId ? (
          <OpenIn
            label={`Women at ${r.name} in Pulse`}
            onClick={() => openIn('geographic', { partnerId, place: r.centreId!, view: 'table' })}
          >
            Women
          </OpenIn>
        ) : null,
    },
  ];

  const scopeColumns = <T,>(first: string, label: (row: T) => string, cell: (row: T, women: Woman[]) => React.ReactNode): PartnerColumn<T>[] => [
    { label: first, width: '34%', render: label },
    ...scopes.map(
      (scope): PartnerColumn<T> => ({
        label: scope.label,
        align: 'right',
        width: `${66 / scopes.length}%`,
        render: (row) => cell(row, scope.women),
      })
    ),
  ];

  const stages = getStagesOfDue([], programme).map((stage, index) => ({ ...stage, index }));
  const trancheRows = [...tranches].sort(
    (a, b) => a.districtId.localeCompare(b.districtId) || a.cohort - b.cohort
  );
  const districtName = (id: string) => CENTRES.find((c) => c.districtId === id)?.districtName ?? id;
  const oneDistrict = rows.length === 1 ? CENTRES.find((c) => c.partnerId === partnerId)!.districtId : null;

  return (
    <>
      {all &&
        verticalsFor(programme).map((vertical) => (
          <VerticalSection
            key={vertical.id}
            vertical={vertical}
            startsOpen={vertical.id === 'earnings'}
            shown={entities.slice(0, 4)}
            all={all.figures}
            comparison={all.comparison}
          />
        ))}

      <Section id="centres" title="Districts and centres" legend={<span>Success against all NGOs</span>}>
        <PartnerTable
          caption={`${name} by district and centre`}
          testId="centre-table"
          columns={centreColumns}
          groups={places}
          rowKey={(r) => r.key}
          isReference={(r) => r.level === 'ngo'}
        />
      </Section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
        <Section id="stages" title="Stages" legend={<span>Share of women due at 6 months</span>}>
          <PartnerTable
            caption="Stages as a share of women due"
            testId="stages-table"
            columns={scopeColumns<(typeof stages)[number]>(
              'Stage',
              (s) => s.label,
              (s, scopeWomen) => {
                const { result } = getStagesOfDue(scopeWomen, programme)[s.index];
                return result.status === 'ok' ? (
                  <span className="block">
                    {formatPct(result.value!)}
                    <Sub>{formatCount(result.numerator)}</Sub>
                  </span>
                ) : (
                  <span className={SECONDARY}>{formatMetricResult(result, formatPct, STATE_LABELS.noWomenMatch)}</span>
                );
              }
            )}
            groups={[{ key: 'stages', rows: stages }]}
            rowKey={(s) => s.key}
          />
        </Section>

        <Section id="batches" title="Batches by completion" legend={<span>Number of batches</span>}>
          <PartnerTable
            caption="Number of batches in each completion range"
            testId="batch-table"
            columns={scopeColumns<(typeof BATCH_COMPLETION_BANDS)[number]>(
              'Completion',
              (band) => band.label,
              (band, scopeWomen) => formatCount(getBatchCompletionBands(scopeWomen).counts[band.key])
            )}
            groups={[{ key: 'bands', rows: BATCH_COMPLETION_BANDS }]}
            rowKey={(band) => band.key}
          />
        </Section>
      </div>


      <Section
        id="tranches"
        title="Tranches"
        legend={
          <OpenIn
            label={`Hold or release ${name} tranches in Audit & Payments`}
            onClick={() => openIn('operations', { partnerId, place: oneDistrict })}
          >
            Hold or release in Audit &amp; Payments
          </OpenIn>
        }
      >
        <PartnerTable
          caption={`${name} tranches`}
          testId="tranche-table"
          columns={[
            { label: 'District', width: '18%', render: (t: TrancheRecord) => districtName(t.districtId) },
            { label: 'Cohort', align: 'right', width: '9%', render: (t) => t.cohort },
            { label: 'Amount', align: 'right', width: '13%', render: (t) => formatInrShort(t.amountInr) },
            {
              label: 'Status',
              width: '13%',
              render: (t) =>
                t.status === 'held' ? (
                  <span className={`rounded px-1.5 py-0.5 font-medium ${MARK.amber.className}`}>
                    <span aria-hidden="true">{MARK.amber.symbol} </span>
                    {STATUS[t.status]}
                  </span>
                ) : (
                  STATUS[t.status]
                ),
            },
            { label: 'Date', width: '15%', render: (t) => day(t.date) },
            { label: 'Note', width: '32%', render: (t) => <span className={SECONDARY}>{t.note}</span> },
          ]}
          groups={[{ key: 'tranches', rows: trancheRows }]}
          rowKey={(t) => t.id}
        />
      </Section>
    </>
  );
};
