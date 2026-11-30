import React from 'react';
import { ChevronRight } from 'lucide-react';
import { useFilters } from '../../state/filters';

export const PulseBreadcrumb: React.FC = () => {
  const { breadcrumbs, drillToPlace } = useFilters();

  return (
    <nav aria-label="Place breadcrumb" className="flex flex-wrap items-center gap-1 text-xs">
      {breadcrumbs.map((crumb, idx) => {
        const isLast = idx === breadcrumbs.length - 1;
        return (
          <React.Fragment key={crumb.place ?? 'india'}>
            {idx > 0 && (
              <ChevronRight size={13} aria-hidden="true" className="text-[#8C8479] flex-shrink-0" />
            )}
            {isLast ? (
              <span
                aria-current="location"
                className="font-semibold text-[#181D24] px-1.5 py-0.5"
              >
                {crumb.label}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => drillToPlace(crumb.place)}
                className="text-[#0B4A7D] hover:underline font-medium px-1.5 py-0.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] cursor-pointer"
              >
                {crumb.label}
              </button>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
};
