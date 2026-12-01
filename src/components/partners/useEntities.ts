// Each row of NGO Partners with its three-vertical figures and those of the
// comparison group matched to the same filters.

import { useMemo } from 'react';
import { PARTNERS, type PartnerId, type ProgrammeId } from '../../data/config';
import { comparisonWomen } from '../../data/comparison';
import type { Woman } from '../../data/generate';
import { filterWomen } from '../../data/metrics';
import type { Row } from './shared';
import { type Figures, figuresFor } from './verticals';

export interface Entity {
  key: string;
  row: Row;
  ngo: string;
  label: string;
  /** The NGO's fixed place in the programme: its colour and shape. */
  slot: number;
  /** One district grant: a point on the price chart. */
  grant: boolean;
  figures: Figures;
  comparison: Figures;
  comparisonRows: Woman[];
}

export const slotOfPartner = (partnerId: PartnerId, programme: ProgrammeId) =>
  (Object.keys(PARTNERS) as PartnerId[]).filter((id) => PARTNERS[id].programme === programme).indexOf(partnerId);

export function useEntities(
  women: Woman[],
  programme: ProgrammeId,
  groups: { key: string; rows: Row[] }[]
): { all: Entity | null; entities: Entity[] } {
  return useMemo(() => {
    if (women.length === 0) return { all: null, entities: [] };
    const comparison = comparisonWomen(women);

    const entity = (row: Row, rows: Row[]): Entity => {
      const single = rows.length === 1;
      const ngo = row.level === 'sub' ? row.detail! : row.name;
      const comparisonRows = filterWomen(comparison, row.filters);
      return {
        key: row.key,
        row,
        ngo,
        label:
          row.level === 'reference' ? row.name : row.level === 'sub' ? `${ngo} · ${row.name}` : single ? ngo : `${ngo} · all`,
        slot: row.partnerId ? slotOfPartner(row.partnerId, programme) : 0,
        grant: row.level === 'sub' || (row.level === 'total' && single),
        figures: figuresFor(row.figures.members, programme),
        comparison: figuresFor(comparisonRows, programme),
        comparisonRows,
      };
    };

    const all: Entity[] = [];
    const entities: Entity[] = [];
    for (const group of groups) {
      for (const row of group.rows) {
        (row.level === 'reference' ? all : entities).push(entity(row, group.rows));
      }
    }
    return { all: all[0] ?? null, entities };
  }, [women, programme, groups]);
}
