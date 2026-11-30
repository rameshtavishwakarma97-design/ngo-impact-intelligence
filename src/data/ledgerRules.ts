// What may happen to a tranche, and how released money follows from it.

import type { CohortNumber } from './config';
import type { GrantRecord, TrancheRecord } from './reference';

export type TrancheAction = 'hold' | 'lift' | 'release';

const MOVES: Record<TrancheAction, { from: TrancheRecord['status']; to: TrancheRecord['status'] }> = {
  hold: { from: 'pending', to: 'held' },
  lift: { from: 'held', to: 'pending' },
  release: { from: 'pending', to: 'released' },
};

/** Returns the same array when the move is not allowed. */
export function applyTrancheAction(
  tranches: TrancheRecord[],
  trancheId: string,
  action: TrancheAction
): TrancheRecord[] {
  const { from, to } = MOVES[action];
  const target = tranches.find((t) => t.id === trancheId);
  if (!target || target.status !== from) return tranches;
  return tranches.map((t) => (t.id === trancheId ? { ...t, status: to } : t));
}

/** Released money is the sum of released tranches, per grant and cohort. */
export function grantsFromTranches(
  grants: readonly GrantRecord[],
  tranches: readonly TrancheRecord[]
): GrantRecord[] {
  return grants.map((grant) => {
    const released = (cohort: CohortNumber) =>
      tranches
        .filter((t) => t.grantId === grant.id && t.cohort === cohort && t.status === 'released')
        .reduce((sum, t) => sum + t.amountInr, 0);
    const cohorts = {
      1: { ...grant.cohorts[1], releasedInr: released(1) },
      2: { ...grant.cohorts[2], releasedInr: released(2) },
      3: { ...grant.cohorts[3], releasedInr: released(3) },
    };
    return {
      ...grant,
      cohorts,
      releasedInr: cohorts[1].releasedInr + cohorts[2].releasedInr + cohorts[3].releasedInr,
    };
  });
}
