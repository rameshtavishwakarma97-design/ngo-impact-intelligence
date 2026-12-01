// The rows every NGO Partners block and chart is built from.

import type { PartnerId } from '../../data/config';
import type { Woman } from '../../data/generate';
import { type AttentionFlag, type GrantFigures, type PulseFilters, filterWomen } from '../../data/metrics';

export interface Row {
  key: string;
  name: string;
  detail?: string;
  level: 'reference' | 'total' | 'sub';
  partnerId: PartnerId | null;
  /** Set when the row is a single district grant. */
  districtId?: string;
  /** The filters that pick out this row's women. */
  filters: PulseFilters;
  figures: GrantFigures;
  flags: AttentionFlag[];
}

// Keyed by the row's filter object, which is new on every change of filters.
const cache = new WeakMap<PulseFilters, Woman[]>();

export function womenOf(women: Woman[], row: Row): Woman[] {
  let own = cache.get(row.filters);
  if (!own) cache.set(row.filters, (own = filterWomen(women, row.filters)));
  return own;
}
