// Section 9.5: CSV for aggregate tables only. There is deliberately no builder for woman rows.

import { AS_OF, PARTNERS, type ProgrammeId } from '../../data/config';
import type { MetricResult } from '../../data/metrics';
import type { FilterState } from '../../state/filters';
import { STATE_LABELS, formatMetricResult, formatShortDate } from './format';
import type { AreaSummaryRow, BatchSummaryRow } from './pulseAreas';

type Cell = string | number | null;

export interface CsvMeta {
  placePath: string;
  filters: FilterState;
}

function escapeCell(cell: Cell): string {
  if (cell === null) return '';
  const text = String(cell);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function toCsv(rows: Cell[][]): string {
  return rows.map((r) => r.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}

export function describeFilters(filters: FilterState): string {
  const parts: string[] = [];
  if (filters.programme !== 'all') parts.push(`Programme: ${filters.programme}`);
  if (filters.partnerIds.length > 0) {
    parts.push(`Partner: ${filters.partnerIds.map((id) => PARTNERS[id].displayName).join(' + ')}`);
  }
  if (filters.cohorts.length > 0) parts.push(`Cohort: ${filters.cohorts.join(' + ')}`);
  if (filters.trade) parts.push(`Trade: ${filters.trade}`);
  if (filters.incomeBand) parts.push(`Starting income: ${filters.incomeBand}`);
  if (filters.ageBand) parts.push(`Age band: ${filters.ageBand}`);
  if (filters.hasSmartphone !== null) parts.push(`Smartphone: ${filters.hasSmartphone ? 'yes' : 'no'}`);
  return parts.length > 0 ? parts.join('; ') : 'None';
}

function header(meta: CsvMeta): Cell[][] {
  return [
    [STATE_LABELS.simulatedData],
    ['Data as of', formatShortDate(AS_OF)],
    ['Place', meta.placePath],
    ['Filters', describeFilters(meta.filters)],
    [],
  ];
}

const pct = (res: MetricResult): Cell =>
  formatMetricResult(res, (v) => (v * 100).toFixed(1));

const money = (res: MetricResult): Cell =>
  formatMetricResult(res, (v) => String(Math.round(v)));

export interface AreaCsvRow {
  row: AreaSummaryRow;
  inside: string; // name of the row it was expanded from, or ''
}

export function buildAreaCsv(params: {
  meta: CsvMeta;
  parentRow: AreaSummaryRow;
  rows: AreaCsvRow[];
  programme: ProgrammeId;
  showCost: boolean;
  moneyUntracked: boolean;
}): string {
  const { meta, parentRow, rows, programme, showCost, moneyUntracked } = params;
  const programmeLabel = programme === 'micro-skilling' ? 'Micro-skilling' : 'Literacy';

  const columns: Cell[] = [
    'Area',
    'Inside',
    'Flags',
    'Women',
    'Estimated unreached women',
    'Completion %',
    'Completed',
    'Completion base',
    'Follow-up %',
    'Followed up',
    'Follow-up due',
    `Success % (${programmeLabel})`,
    'Met success mark',
    'Success base (due)',
  ];
  if (showCost) {
    columns.push(
      `Cost per success ₹ (${programmeLabel}, cohort 1)`,
      'Released ₹ (cohort 1)',
      'Successful women (cohort 1)'
    );
  }

  const line = ({ row, inside }: AreaCsvRow): Cell[] => {
    const none = STATE_LABELS.noProgramme;
    if (row.isUnreached) {
      const blank: Cell[] = [row.label, inside, '', 0, row.unreachedEstimate, none, '', '', none, '', '', none, '', ''];
      if (showCost) blank.push(none, '', '');
      return blank;
    }
    const success = programme === 'micro-skilling' ? row.successMs : row.successLit;
    const cost = programme === 'micro-skilling' ? row.costMs : row.costLit;
    const cells: Cell[] = [
      row.label,
      inside,
      row.flagsRollup.count,
      row.enrolled.value,
      row.unreachedEstimate,
      pct(row.completion),
      row.completion.numerator,
      row.completion.denominator,
      pct(row.coverage),
      row.coverage.numerator,
      row.coverage.denominator,
      pct(success),
      success.numerator,
      success.denominator,
    ];
    if (showCost) {
      if (moneyUntracked || row.rowLevel === 'block' || row.rowLevel === 'centre') {
        cells.push(STATE_LABELS.notTracked, '', '');
      } else {
        cells.push(money(cost), cost.numerator, cost.denominator);
      }
    }
    return cells;
  };

  return toCsv([
    ...header(meta),
    columns,
    line({ row: parentRow, inside: '' }),
    ...rows.map(line),
  ]);
}

export function buildBatchCsv(params: {
  meta: CsvMeta;
  parentRow: BatchSummaryRow;
  rows: BatchSummaryRow[];
}): string {
  const { meta, parentRow, rows } = params;
  const line = (row: BatchSummaryRow): Cell[] => [
    row.label,
    row.officerLabel,
    row.enrolled.value,
    pct(row.attendance),
    pct(row.completion),
    row.completion.numerator,
    row.completion.denominator,
    pct(row.coverage),
    row.coverage.numerator,
    row.coverage.denominator,
  ];
  return toCsv([
    ...header(meta),
    [
      'Batch',
      'Field officer',
      'Women',
      'Attendance %',
      'Completion %',
      'Completed',
      'Completion base',
      'Surveys done %',
      'Surveys done',
      'Surveys due',
    ],
    line(parentRow),
    ...rows.map(line),
  ]);
}

export function downloadCsv(filename: string, csv: string): void {
  // BOM so Excel reads ₹ and · correctly
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Any aggregate table on another tab. Never pass rows of individual women. */
export function buildTableCsv(params: {
  meta: CsvMeta;
  columns: string[];
  rows: (string | number | null)[][];
}): string {
  return toCsv([...header(params.meta), params.columns, ...params.rows]);
}
