import React, { useId, useState } from 'react';
import { useCompactLayout } from './useCompactLayout';
import { useFilters } from '../state/filters';
import type { ScreenId } from '../App';
import { SharedFilters } from './programmes/SharedFilters';
import { useProgrammeData } from './programmes/useProgrammeData';

export const programmeTabs = (isMicro: boolean): { id: ScreenId; label: string }[] => isMicro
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

export interface ProgrammesContextBarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
}

export const ProgrammesContextBar: React.FC<ProgrammesContextBarProps> = ({
  activeScreen,
  onSelectScreen,
}) => {
  const { programme, isMicro } = useProgrammeData();

  const tabs = programmeTabs(isMicro);
  const { filters, resolvedPlace, hasActiveFilters } = useFilters();
  const compact = useCompactLayout();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterId = useId();

  return (
    <section
      aria-label="Programme filters"
      className="bg-[#FFFFFF] border border-[#DCE3E7] rounded-2xl px-4 py-3 shadow-2xs mb-5 md:sticky md:top-14 z-20 space-y-2.5"
    >
      {compact && <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">{isMicro ? 'Micro-skilling' : 'Women’s Literacy'}</span>
        <button type="button" aria-expanded={filtersOpen} aria-controls={filterId} onClick={() => setFiltersOpen((v) => !v)} className="rounded-lg border border-[#C3CDD2] px-3 text-[#0B4A7D]">Programme & filters{hasActiveFilters || resolvedPlace.raw ? ' · active' : ''}</button>
      </div>}
      {compact && !filtersOpen && <p role="status" className="text-xs text-[#5D6B72]">{resolvedPlace.label} · {filters.partnerIds.length ? `${filters.partnerIds.length} partner${filters.partnerIds.length > 1 ? 's' : ''}` : 'All partners'} · {filters.cohorts.length ? `Cohort ${filters.cohorts.join(', ')}` : 'All cohorts'}</p>}
      <div id={filterId} hidden={compact && !filtersOpen}><SharedFilters programme={programme} /></div>

      <div className="flex items-center gap-1.5 border-t border-[#DCE3E7]/80 pt-2 flex-nowrap overflow-x-auto sm:flex-wrap">
        {tabs.map((tab) => {
          const isActive = activeScreen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onSelectScreen(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25  ${
                isActive ? 'bg-[#0B4A7D] text-white' : 'text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#F7F9FA]'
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
