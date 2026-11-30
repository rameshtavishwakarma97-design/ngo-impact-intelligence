import React from 'react';
import type { AttentionFlag } from '../../data/metrics';
import type { FilterState } from '../../state/filters';
import { formatInrShort } from './format';

interface PulseAttentionViewProps {
  flags: readonly AttentionFlag[];
  filters: FilterState;
  onSelectFlagPlace: (placeId: string) => void;
}

export const PulseAttentionView: React.FC<PulseAttentionViewProps> = ({
  flags,
  filters,
  onSelectFlagPlace,
}) => {
  const hasPersonalFilters = Boolean(
    filters.trade ||
      filters.incomeBand ||
      filters.ageBand ||
      filters.hasSmartphone !== null
  );

  const resolveFlagTargetPlace = (flag: AttentionFlag): string => {
    return flag.centreId ?? flag.blockId ?? flag.districtId;
  };

  if (flags.length === 0) {
    return (
      <div
        data-testid="pulse-attention-empty"
        className="border border-[#E5DFD3] rounded-xl bg-[#FCFBF8] py-10 px-6 text-center text-sm text-[#646058]"
      >
        ✓ None
      </div>
    );
  }

  return (
    <div id="pulse-attention-view" data-testid="pulse-attention-view" className="space-y-2.5">
      {hasPersonalFilters && (
        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#E5DFD3] bg-[#F7F4ED] text-[11px] font-medium text-[#48443D]">
          <span>Scope:</span>
          <span className="font-semibold text-[#181D24]">All women</span>
        </div>
      )}

      {/* Desktop Table */}
      <div className="hidden lg:block w-full overflow-x-hidden border border-[#E5DFD3] rounded-xl bg-[#FCFBF8]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="h-[38px] border-b border-[#E5DFD3] bg-[#F7F4ED] text-[11px] font-semibold uppercase tracking-wider text-[#646058]">
              <th scope="col" className="px-3 py-2">
                Rule
              </th>
              <th scope="col" className="px-3 py-2">
                Where
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Value
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Limit
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Held ₹
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Days open
              </th>
            </tr>
          </thead>
          <tbody>
            {flags.map((flag) => {
              const target = resolveFlagTargetPlace(flag);
              const badgeClass =
                flag.severity === 'red'
                  ? 'bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)]'
                  : 'bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)]';
              return (
                <tr
                  key={flag.id}
                  data-testid={`attention-row-${flag.id}`}
                  onClick={() => onSelectFlagPlace(target)}
                  className="h-11 border-b border-[#E5DFD3] last:border-b-0 hover:bg-[#F7F4ED] cursor-pointer transition-colors"
                >
                  <td className="px-3 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold ${badgeClass}`}
                    >
                      <span aria-hidden="true">
                        {flag.severity === 'red' ? '▲' : '●'}
                      </span>
                      <span>{flag.rule}</span>
                    </span>
                  </td>
                  <td className="px-3 text-[#181D24] font-medium">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectFlagPlace(target);
                      }}
                      className="text-[#0B4A7D] hover:underline text-left cursor-pointer"
                    >
                      {flag.where}
                    </button>
                  </td>
                  <td className="px-3 text-right tabular-nums font-semibold text-[#181D24]">
                    {flag.valueLabel}
                  </td>
                  <td className="px-3 text-right tabular-nums text-[#646058]">
                    {flag.limitLabel}
                  </td>
                  <td className="px-3 text-right tabular-nums font-medium text-[#181D24]">
                    {flag.heldInr > 0 ? formatInrShort(flag.heldInr) : '—'}
                  </td>
                  <td className="px-3 text-right tabular-nums text-[#48443D]">
                    {flag.daysOpen}
                    {flag.daysOpenIsMinimum ? '+' : ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile (< 1024px) Stacked Flag Cards */}
      <div className="lg:hidden space-y-2.5">
        {flags.map((flag) => {
          const target = resolveFlagTargetPlace(flag);
          const badgeClass =
            flag.severity === 'red'
              ? 'bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)]'
              : 'bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)]';
          return (
            <button
              key={flag.id}
              type="button"
              data-testid={`mobile-attention-card-${flag.id}`}
              onClick={() => onSelectFlagPlace(target)}
              className="w-full text-left rounded-xl border border-[#E5DFD3] bg-[#FCFBF8] p-3 text-xs space-y-2 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-semibold ${badgeClass}`}
                >
                  <span aria-hidden="true">{flag.severity === 'red' ? '▲' : '●'}</span>
                  <span>{flag.rule}</span>
                </span>
                <span className="tabular-nums text-[11px] text-[#48443D]">
                  {flag.daysOpen}
                  {flag.daysOpenIsMinimum ? '+' : ''}d open
                </span>
              </div>
              <div className="font-medium text-[#0B4A7D]">{flag.where}</div>
              <div className="grid grid-cols-2 gap-1.5 tabular-nums text-[11px]">
                <span className="text-[#646058]">Value</span>
                <span className="text-right font-semibold text-[#181D24]">
                  {flag.valueLabel}
                </span>
                <span className="text-[#646058]">Limit</span>
                <span className="text-right text-[#646058]">{flag.limitLabel}</span>
                <span className="text-[#646058]">Held</span>
                <span className="text-right font-medium text-[#181D24]">
                  {flag.heldInr > 0 ? formatInrShort(flag.heldInr) : '—'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
