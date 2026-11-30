// Money and issues that the Audit tab can change. Every tab reads from here, so a hold
// placed there shows on Pulse. Held in memory only: a page reload starts again.

import { useSyncExternalStore } from 'react';
import {
  GRANTS,
  PARTNER_ISSUES,
  TRANCHES,
  type GrantRecord,
  type PartnerIssueRecord,
  type TrancheRecord,
} from '../data/reference';
import { type TrancheAction, applyTrancheAction, grantsFromTranches } from '../data/ledgerRules';

export interface Ledger {
  version: number;
  grants: GrantRecord[];
  tranches: TrancheRecord[];
  issues: PartnerIssueRecord[];
}

const initial: Ledger = { version: 0, grants: GRANTS, tranches: TRANCHES, issues: PARTNER_ISSUES };

let ledger: Ledger = initial;
const listeners = new Set<() => void>();

function publish(next: Omit<Ledger, 'version'>) {
  ledger = { ...next, version: ledger.version + 1 };
  listeners.forEach((listener) => listener());
}

export const getLedger = (): Ledger => ledger;

export function actOnTranche(trancheId: string, action: TrancheAction): void {
  const tranches = applyTrancheAction(ledger.tranches, trancheId, action);
  if (tranches === ledger.tranches) return;
  publish({ ...ledger, tranches, grants: grantsFromTranches(ledger.grants, tranches) });
}

export function resolveIssue(issueId: string): void {
  publish({
    ...ledger,
    issues: ledger.issues.map((i) => (i.id === issueId ? { ...i, status: 'resolved' } : i)),
  });
}

export function resetLedger(): void {
  publish(initial);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export function useLedger(): Ledger {
  return useSyncExternalStore(subscribe, getLedger, getLedger);
}
