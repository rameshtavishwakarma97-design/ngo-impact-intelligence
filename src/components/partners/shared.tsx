// Pieces every NGO Partners block uses, so rows and marks read the same in each.

import React, { useContext, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { PartnerId } from '../../data/config';
import type { Woman } from '../../data/generate';
import { type AttentionFlag, type GrantFigures, type PulseFilters, filterWomen, rollupFlagsForScope } from '../../data/metrics';

export interface Row {
  key: string;
  name: string;
  detail?: string;
  level: 'reference' | 'total' | 'sub';
  partnerId: PartnerId | null;
  /** The filters that pick out this row's women. */
  filters: PulseFilters;
  figures: GrantFigures;
  flags: AttentionFlag[];
}

export const MARK = {
  red: { symbol: '▲', className: 'bg-[var(--red-subtle)] text-[var(--red)]' },
  amber: { symbol: '●', className: 'bg-[var(--gold-subtle)] text-[var(--gold)]' },
} as const;

// Keyed by the row's filter object, which is new on every change of filters.
const cache = new WeakMap<PulseFilters, Woman[]>();

export function womenOf(women: Woman[], row: Row): Woman[] {
  let own = cache.get(row.filters);
  if (!own) cache.set(row.filters, (own = filterWomen(women, row.filters)));
  return own;
}

export const SECONDARY = 'text-[var(--text-secondary)]';

/** Set on the overview, where an NGO's name opens its own view. */
export const OpenNgo = React.createContext<((partnerId: PartnerId) => void) | null>(null);

const NgoName: React.FC<{ row: Row }> = ({ row }) => {
  const open = useContext(OpenNgo);
  if (!open || row.level !== 'total' || !row.partnerId) return <span className="font-semibold">{row.name}</span>;
  return (
    <button
      type="button"
      onClick={() => open(row.partnerId!)}
      className="inline-flex items-center gap-0.5 min-h-6 pointer-coarse:min-h-11 rounded text-left font-semibold text-[var(--accent)] hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
    >
      {row.name}
      <ChevronRight size={14} aria-hidden="true" />
    </button>
  );
};

export const NameCell: React.FC<{ row: Row; extra?: React.ReactNode }> = ({ row, extra }) =>
  row.level === 'sub' ? (
    <span className="block pl-4">
      <span className="sr-only">{row.detail}, </span>
      {row.name}
      {extra && <Sub>{extra}</Sub>}
    </span>
  ) : (
    <span className="block">
      <NgoName row={row} />
      <Sub>{row.detail}</Sub>
      {extra && <Sub>{extra}</Sub>}
    </span>
  );

export const Sub: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className={`block text-xs leading-4 ${SECONDARY}`}>{children}</span>
);

export const Section: React.FC<{
  id: string;
  title: string;
  legend: React.ReactNode;
  /** Below the table breakpoint only one block starts open. */
  startsOpen?: boolean;
  children: React.ReactNode;
}> = ({ id, title, legend, startsOpen = false, children }) => {
  const [open, setOpen] = useState(startsOpen);
  const body = open ? '' : 'hidden lg:block';
  return (
    <section
      aria-labelledby={id}
      className="scroll-mt-16 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-card)] p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h2 id={id} className="scroll-mt-20 font-narrative text-xl font-normal">
          <span className="hidden lg:inline">{title}</span>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
            className="flex min-h-11 items-center gap-2 rounded text-left cursor-pointer lg:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            {title}
            <ChevronRight size={18} aria-hidden="true" className={open ? 'rotate-90' : ''} />
          </button>
        </h2>
        <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-xs ${SECONDARY} ${body}`}>{legend}</div>
      </div>
      <div className={body}>{children}</div>
    </section>
  );
};

export const Key: React.FC<{ mark: React.ReactNode; label: string }> = ({ mark, label }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true">{mark}</span>
    {label}
  </span>
);

export const FlagCell: React.FC<{ flags: AttentionFlag[] }> = ({ flags }) => {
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
