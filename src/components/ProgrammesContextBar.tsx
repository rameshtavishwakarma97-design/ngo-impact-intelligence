import React from 'react';
import type { ScreenId } from '../App';
import { SharedFilters } from './programmes/SharedFilters';
import { useProgrammeData } from './programmes/useProgrammeData';

export interface ProgrammesContextBarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
}

export const ProgrammesContextBar: React.FC<ProgrammesContextBarProps> = ({
  activeScreen,
  onSelectScreen,
}) => {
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

  return (
    <section
      aria-label="Programme filters"
      className="bg-[#FCFBF8] border border-[#E5DFD3] rounded-2xl px-4 py-3 shadow-2xs mb-5 md:sticky md:top-14 z-20 space-y-2.5"
    >
      <SharedFilters programme={programme} />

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
