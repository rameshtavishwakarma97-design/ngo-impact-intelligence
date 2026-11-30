import React from 'react';
import { ChevronDown } from 'lucide-react';
import type { ScreenId } from '../App';
import { STATES } from '../data/reference';
import { PulseBreadcrumb } from '../pages/pulse/PulseBreadcrumb';
import { PulseFilterBar } from '../pages/pulse/PulseFilterBar';
import { useFilters } from '../state/filters';
import { useProgrammeData } from './programmes/useProgrammeData';

export interface ProgrammesContextBarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
}

export const ProgrammesContextBar: React.FC<ProgrammesContextBarProps> = ({
  activeScreen,
  onSelectScreen,
}) => {
  const { resolvedPlace, drillToPlace } = useFilters();
  const { programme, isMicro } = useProgrammeData();

  const tabs: { id: ScreenId; label: string }[] = isMicro
    ? [
        { id: 'income', label: 'Earnings & Income' },
        { id: 'entrepreneurship', label: 'Enterprise & Survival' },
        { id: 'digital', label: 'Financial & Digital' },
        { id: 'prepost', label: 'Before vs. After' },
      ]
    : [
        { id: 'income', label: 'Reading & Numeracy' },
        { id: 'digital', label: 'Banking & UPI' },
        { id: 'entrepreneurship', label: 'Household money & bank' },
        { id: 'prepost', label: 'Before vs. After' },
      ];

  const isDeeperThanState = !['india', 'state'].includes(resolvedPlace.level);

  return (
    <section
      aria-label="Programme filters"
      className="bg-[#FCFBF8] border border-[#E5DFD3] rounded-2xl px-4 py-3 shadow-2xs mb-5 md:sticky md:top-14 z-20 space-y-2.5"
    >
      <PulseFilterBar shownProgramme={programme} />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <select
            aria-label="State"
            value={resolvedPlace.stateId ?? ''}
            onChange={(e) => drillToPlace(e.target.value || null)}
            className="appearance-none min-h-[32px] pl-2.5 pr-7 py-1 rounded-lg border border-[#E5DFD3] bg-[#FCFBF8] text-xs font-medium text-[#1C1917] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
          >
            <option value="">State: All</option>
            {STATES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#646058]"
          />
        </div>
        {isDeeperThanState && <PulseBreadcrumb />}
      </div>

      <div className="flex items-center gap-1.5 border-t border-[#E5DFD3]/80 pt-2 flex-wrap">
        {tabs.map((tab) => {
          const isActive = activeScreen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectScreen(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 focus-visible:outline-none ${
                isActive ? 'bg-[#0B4A7D] text-white' : 'text-[#6B655C] hover:text-[#1C1917] hover:bg-[#F7F4ED]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
    </section>
  );
};
