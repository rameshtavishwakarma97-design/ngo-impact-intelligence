// Shared table in the Pulse style: at most seven columns, never scrolls sideways,
// and becomes cards below 1024px.

import React from 'react';

export const MAX_COLUMNS = 7;

export interface MetricColumn<Row> {
  label: string;
  align?: 'right';
  render: (row: Row) => React.ReactNode;
}

interface MetricTableProps<Row> {
  caption: string;
  columns: MetricColumn<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  testId?: string;
}

export function MetricTable<Row>({ caption, columns, rows, rowKey, testId }: MetricTableProps<Row>) {
  if (columns.length > MAX_COLUMNS) {
    throw new Error(`MetricTable allows at most ${MAX_COLUMNS} columns, got ${columns.length}`);
  }

  if (rows.length === 0) {
    return <div className="py-3 text-xs text-[#646058]">None</div>;
  }

  return (
    <div data-testid={testId} className="w-full">
      <div className="hidden lg:block w-full">
        <table className="w-full text-left border-collapse text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="h-[34px] border-b border-[#E5DFD3] bg-[#F7F4ED]">
              {columns.map((col) => (
                <th
                  key={col.label}
                  scope="col"
                  className={`px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#646058] ${
                    col.align === 'right' ? 'text-right' : ''
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className="h-11 border-b border-[#E5DFD3] last:border-b-0">
                {columns.map((col) => (
                  <td
                    key={col.label}
                    className={`px-2.5 py-1 tabular-nums text-[#181D24] ${
                      col.align === 'right' ? 'text-right' : ''
                    }`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden space-y-2">
        {rows.map((row) => (
          <div key={rowKey(row)} className="rounded-xl border border-[#E5DFD3] p-3 text-xs space-y-1.5">
            <div className="font-semibold text-[#181D24]">{columns[0].render(row)}</div>
            <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
              {columns.slice(1).map((col) => (
                <React.Fragment key={col.label}>
                  <span className="text-[#646058]">{col.label}</span>
                  <span className="min-w-0 text-right tabular-nums text-[#181D24]">
                    {col.render(row)}
                  </span>
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
