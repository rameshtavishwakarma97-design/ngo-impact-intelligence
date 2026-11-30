import { afterEach, describe, expect, it } from 'vitest';
import { SEED } from '../config';
import { generateWomen, type Woman } from '../generate';
import { filterWomen, getTrancheTotal } from '../metrics';
import { GRANTS, TRANCHES } from '../reference';
import { grantsFromTranches } from '../ledgerRules';
import { actOnTranche, getLedger, resetLedger, resolveIssue } from '../../state/ledger';
import { buildAreaModel } from '../../pages/pulse/pulseAreas';
import { resolvePlace } from '../../state/filters';

const WOMEN: Woman[] = generateWomen(SEED);
const pulse = (place: string | null = null) => {
  const resolved = resolvePlace(place);
  const filters = resolved.districtId ? { district: resolved.districtId } : {};
  return buildAreaModel(WOMEN, filterWomen(WOMEN, filters), resolved, filters, false);
};
const released = () => pulse().released.value!;
const held = () => pulse().held.value!;

describe('A change on the Audit tab shows on Pulse', () => {
  afterEach(resetLedger);

  it('starts from the same released money as the grant records', () => {
    expect(grantsFromTranches(GRANTS, TRANCHES).map((g) => g.releasedInr)).toEqual(
      GRANTS.map((g) => g.releasedInr)
    );
  });

  it('placing, lifting and releasing change the held and released figures', () => {
    const pending = getLedger().tranches.find((t) => t.status === 'pending' && t.districtId === 'mp/jabalpur')!;
    const startHeld = held();
    const startReleased = released();

    actOnTranche(pending.id, 'hold');
    expect(held()).toBe(startHeld + pending.amountInr);
    const jabalpur = pulse().baselines.flags.find((f) => f.districtId === 'mp/jabalpur')!;
    expect(jabalpur.heldInr).toBe(pending.amountInr);

    actOnTranche(pending.id, 'lift');
    expect(held()).toBe(startHeld);

    actOnTranche(pending.id, 'release');
    expect(released()).toBe(startReleased + pending.amountInr);
    expect(getTrancheTotal(getLedger().tranches, 'released').value).toBe(released());
  });

  it('does not release a held tranche without lifting the hold first', () => {
    const heldTranche = getLedger().tranches.find((t) => t.status === 'held')!;
    const before = released();
    actOnTranche(heldTranche.id, 'release');
    expect(released()).toBe(before);
  });

  it('removes the Issue waiting flag when the issue is resolved', () => {
    const count = pulse().baselines.flags.length;
    resolveIssue('issue-rtr-1');
    expect(pulse().baselines.flags.length).toBe(count - 1);
  });
});
