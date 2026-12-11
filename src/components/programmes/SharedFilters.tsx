// Pulse's filter bar plus a State select. Pass `programme` on tabs that show one at a time.

import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { ProgrammeId } from '../../data/config';
import { STATES } from '../../data/reference';
import { PulseBreadcrumb } from '../../pages/pulse/PulseBreadcrumb';
import { PulseFilterBar } from '../../pages/pulse/PulseFilterBar';
import { useFilters } from '../../state/filters';

export const SharedFilters: React.FC<{ programme?: ProgrammeId }> = ({ programme }) => {
  const { resolvedPlace, drillToPlace } = useFilters();
  const isDeeperThanState = !['india', 'state'].includes(resolvedPlace.level);

  return (
    <div className="space-y-2.5">
      <PulseFilterBar shownProgramme={programme} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex items-center gap-1.5">
          <label htmlFor="state-select" className="text-xs font-medium text-[#5D6B72]">State</label>
          <select
            id="state-select"
            value={resolvedPlace.stateId ?? ''}
            onChange={(e) => drillToPlace(e.target.value || null)}
            className="appearance-none min-h-[32px] pl-2.5 pr-7 py-1 rounded-lg border border-[#DCE3E7] bg-[#FFFFFF] text-xs font-medium text-[#1F3038] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
          >
            <option value="">All</option>
            {STATES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5D6B72]"
          />
        </div>
        {isDeeperThanState && <PulseBreadcrumb />}
      </div>
    </div>
  );
};
