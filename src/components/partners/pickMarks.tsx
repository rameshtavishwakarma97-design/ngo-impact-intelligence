// Each NGO keeps one colour and one shape across every chart, so identity never rests
// on colour alone. A district grant wears its NGO's mark.

import React from 'react';

export const NGO_COLOUR = ['var(--pick-1)', 'var(--pick-2)', 'var(--pick-3)', 'var(--pick-4)'] as const;
export const colourOf = (slot: number) => NGO_COLOUR[slot % NGO_COLOUR.length];

/** SVG path for the NGO's shape, centred on x, y. */
export function shapePath(slot: number, x: number, y: number, r: number): string {
  switch (slot % 4) {
    case 1:
      return `M${x - r * 0.85} ${y - r * 0.85}h${r * 1.7}v${r * 1.7}h${-r * 1.7}Z`;
    case 2:
      return `M${x} ${y - r * 1.15}L${x + r * 1.15} ${y}L${x} ${y + r * 1.15}L${x - r * 1.15} ${y}Z`;
    case 3:
      return `M${x} ${y - r * 1.1}L${x + r * 1.1} ${y + r * 0.85}L${x - r * 1.1} ${y + r * 0.85}Z`;
    default:
      return `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
  }
}

export const Mark: React.FC<{ slot: number; size?: number }> = ({ slot, size = 12 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 12 12" className="shrink-0">
    <path d={shapePath(slot, 6, 6, 5)} fill={colourOf(slot)} />
  </svg>
);
