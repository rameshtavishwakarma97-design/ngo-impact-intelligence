// Pieces every NGO Partners block uses, so rows and marks read the same in each.

import React from 'react';
import type { PartnerId } from '../../data/config';
import type { AttentionFlag, GrantFigures, PulseFilters } from '../../data/metrics';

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

export const SECONDARY = 'text-[var(--text-secondary)]';

export const NameCell: React.FC<{ row: Row; extra?: React.ReactNode }> = ({ row, extra }) =>
  row.level === 'sub' ? (
    <span className="block pl-4">
      <span className="sr-only">{row.detail}, </span>
      {row.name}
      {extra && <Sub>{extra}</Sub>}
    </span>
  ) : (
    <span className="block">
      <span className="font-semibold">{row.name}</span>
      <Sub>{row.detail}</Sub>
      {extra && <Sub>{extra}</Sub>}
    </span>
  );

export const Sub: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className={`block text-xs ${SECONDARY}`}>{children}</span>
);

export const Section: React.FC<{ id: string; title: string; legend: React.ReactNode; children: React.ReactNode }> = ({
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

export const Key: React.FC<{ mark: React.ReactNode; label: string }> = ({ mark, label }) => (
  <span className="inline-flex items-center gap-1.5">
    <span aria-hidden="true">{mark}</span>
    {label}
  </span>
);
