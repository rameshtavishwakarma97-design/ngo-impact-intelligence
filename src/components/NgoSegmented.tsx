// A small set of exclusive choices. On a narrow screen it keeps one row (a grid, or
// a sideways strip for long labels) instead of wrapping into uneven pills.

import { PRESS } from './ngoStyles';

const SHAPE = {
  two: 'grid w-full grid-cols-2 sm:inline-flex sm:w-auto',
  three: 'grid w-full grid-cols-3 sm:inline-flex sm:w-auto',
  scroll: 'flex max-w-full flex-nowrap overflow-x-auto',
} as const;

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  shape = 'scroll',
}: {
  label: string;
  value: T;
  /** `short` replaces the label on a phone, so the row never wraps. */
  options: { id: T; label: string; short?: string }[];
  onChange: (id: T) => void;
  shape?: keyof typeof SHAPE;
}) {
  return (
    <div role="group" aria-label={label} className={`${SHAPE[shape]} rounded-xl border border-[#E3DDD0] bg-[#F6F3EC] p-0.5`}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`${PRESS} min-h-8 shrink-0 rounded-[10px] px-2 text-xs font-semibold leading-tight pointer-coarse:min-h-11 sm:px-3 sm:whitespace-nowrap ${
            shape === 'scroll' ? 'whitespace-nowrap' : ''
          } ${value === o.id ? 'bg-[#181D24] text-[#FCFBF8]' : 'text-[#5C574E]'}`}
        >
          {o.short ? (
            <>
              <span className="sm:hidden">{o.short}</span>
              <span className="hidden sm:inline">{o.label}</span>
            </>
          ) : (
            o.label
          )}
        </button>
      ))}
    </div>
  );
}
