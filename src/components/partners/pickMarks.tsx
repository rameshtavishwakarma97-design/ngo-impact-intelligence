// Picked NGOs keep one colour and one shape across every chart, so identity never
// rests on colour alone.

import React from 'react';

export const SLOT_COLOUR = ['var(--pick-1)', 'var(--pick-2)', 'var(--pick-3)'] as const;
const GREY = 'var(--text-muted)';
export const colourOf = (slot: number | null) => (slot === null ? GREY : SLOT_COLOUR[slot]);

const SHAPE = ['rounded-full', 'rounded-[1px]', 'rotate-45 rounded-[1px]'] as const;

export const Mark: React.FC<{ slot: number | null; size?: number; colour?: string }> = ({
  slot,
  size = 11,
  colour,
}) => {
  const side = slot === 2 ? size - 2 : size - (slot === 1 ? 1 : 0);
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 ${slot === null ? 'rounded-full' : SHAPE[slot]}`}
      style={{ width: side, height: side, background: colour ?? colourOf(slot) }}
    />
  );
};

export interface TrackItem {
  slot: number | null;
  from: number | null;
  to: number | null;
  colour?: string;
}

/**
 * One scale from zero to `max`. Each item is a filled mark, with an open ring and a
 * bar where it moved from somewhere. Grey dots are context; the line is all NGOs.
 */
export const Track: React.FC<{
  max: number;
  all: number | null;
  items: TrackItem[];
  grey?: number[];
}> = ({ max, all, items, grey = [] }) => {
  const at = (v: number) => `${Math.max(0, Math.min(100, (v / max) * 100))}%`;
  const height = 16 + Math.max(0, items.length - 1) * 11;
  const middle = height / 2;
  const centred = 'absolute -translate-x-1/2 -translate-y-1/2';

  return (
    <div aria-hidden="true" className="mx-2">
      <div className="relative w-full" style={{ height }}>
        <span className="absolute inset-x-0 h-px bg-[var(--border-visible)]" style={{ top: middle }} />
        {grey.map((value, i) => (
          <span
            key={i}
            className={`${centred} h-2 w-2 rounded-full bg-[var(--text-muted)] opacity-40`}
            style={{ left: at(value), top: middle }}
          />
        ))}
        {all !== null && (
          <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--text-primary)]" style={{ left: at(all) }} />
        )}
        {items.map((item, i) => {
          if (item.to === null) return null;
          const top = middle + (i - (items.length - 1) / 2) * 11;
          const colour = item.colour ?? colourOf(item.slot);
          return (
            <React.Fragment key={i}>
              {item.from !== null && (
                <>
                  <span
                    className="absolute h-[3px] -translate-y-1/2 opacity-40"
                    style={{
                      top,
                      background: colour,
                      left: at(Math.min(item.from, item.to)),
                      width: at(Math.abs(item.to - item.from)),
                    }}
                  />
                  <span
                    className={`${centred} h-2.5 w-2.5 rounded-full border-2 bg-[var(--surface-card)]`}
                    style={{ left: at(item.from), top, borderColor: colour }}
                  />
                </>
              )}
              <span className={`${centred} flex`} style={{ left: at(item.to), top }}>
                <Mark slot={item.slot} colour={colour} />
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
