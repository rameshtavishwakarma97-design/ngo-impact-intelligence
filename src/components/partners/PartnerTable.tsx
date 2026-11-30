// The NGO Partners table: rows stay grouped by NGO, at most seven columns, never
// scrolls sideways, and becomes cards below 1024px. Colours come from theme tokens.

import React from 'react';
import { MAX_COLUMNS } from '../programmes/MetricTable';

export interface PartnerColumn<Row> {
  label: string;
  info?: React.ReactNode;
  align?: 'right';
  width?: string;
  render: (row: Row) => React.ReactNode;
}

interface PartnerTableProps<Row> {
  caption: string;
  columns: PartnerColumn<Row>[];
  groups: { key: string; rows: readonly Row[] }[];
  rowKey: (row: Row) => string;
  /** The row every other row is read against. */
  isReference?: (row: Row) => boolean;
  testId?: string;
}

export function PartnerTable<Row>({ caption, columns, groups, rowKey, isReference, testId }: PartnerTableProps<Row>) {
  if (columns.length > MAX_COLUMNS) {
    throw new Error(`PartnerTable allows at most ${MAX_COLUMNS} columns, got ${columns.length}`);
  }
  const [first, ...rest] = columns;
  const tone = (row: Row) => (isReference?.(row) ? 'bg-[var(--surface-raised)]' : '');
  const align = (col: PartnerColumn<Row>) => (col.align === 'right' ? 'text-right' : 'text-left');

  return (
    <div data-testid={testId} className="w-full text-[13px] text-[var(--text-primary)]">
      <table className="hidden lg:table w-full table-fixed border-collapse">
        <caption className="sr-only">{caption}</caption>
        <colgroup>
          {columns.map((col) => (
            <col key={col.label} style={{ width: col.width }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.label}
                scope="col"
                className={`sticky top-14 z-10 bg-[var(--surface-card)] px-3 py-2 align-bottom text-xs font-medium text-[var(--text-secondary)] shadow-[0_1px_0_var(--border-visible)] ${align(col)}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  {col.label}
                  {col.info}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.key} className="border-b border-[var(--border-visible)] last:border-b-0">
            {group.rows.map((row) => (
              <tr key={rowKey(row)} className={`border-t border-[var(--border-hairline)] first:border-t-0 ${tone(row)}`}>
                <th scope="row" className="px-3 py-1.5 align-top text-left font-normal">
                  {first.render(row)}
                </th>
                {rest.map((col) => (
                  <td key={col.label} className={`px-3 py-1.5 align-top tabular-nums ${align(col)}`}>
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      <div className="lg:hidden space-y-3">
        {groups.map((group) => (
          <div
            key={group.key}
            className="overflow-hidden rounded-xl border border-[var(--border-visible)] divide-y divide-[var(--border-hairline)]"
          >
            {group.rows.map((row) => (
              <div key={rowKey(row)} className={`p-3 space-y-2 ${tone(row)}`}>
                <div>{first.render(row)}</div>
                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2">
                  {rest.map((col) => (
                    <div key={col.label} className="min-w-0">
                      <dt className="text-xs text-[var(--text-secondary)]">{col.label}</dt>
                      <dd className="tabular-nums">{col.render(row)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
