// Pop-over controls for NGO Partners: a searchable NGO combobox that holds up at 50+
// partners, and the secondary slice filters.

import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { CARD, PRESS } from './ngoStyles';

export const FIELD =
  'min-h-9 pointer-coarse:min-h-11 max-w-full rounded-lg border border-[#DCE3E7] bg-[#FFFFFF] px-2 text-xs font-medium  focus-visible:ring-2 focus-visible:ring-[#0B4A7D]';
export const BUTTON = `${PRESS} inline-flex min-h-9 pointer-coarse:min-h-11 items-center gap-1.5 rounded-lg border border-[#C3CDD2] bg-transparent px-3 text-xs font-semibold`;
const LINK =
  'min-h-7 cursor-pointer rounded text-xs font-semibold text-[#0B4A7D] hover:underline  focus-visible:ring-2 focus-visible:ring-[#0B4A7D]';

/** A button that opens a panel; Escape or a click outside closes it. */
export const Popover: React.FC<{
  label: React.ReactNode;
  name: string;
  /** Open leftwards on a narrow screen, for a button near the right edge. */
  alignRight?: boolean;
  children: (close: () => void) => React.ReactNode;
}> = ({ label, name, alignRight, children }) => {
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const first = panel.current?.querySelector<HTMLElement>('input[type="search"]')
      ?? panel.current?.querySelector<HTMLElement>('input, select, button');
    first?.focus();
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    const focusAway = (e: FocusEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('focusin', focusAway);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('focusin', focusAway);
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)} className={BUTTON}>
        {label}
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="group"
          aria-label={name}
          className={`${CARD} absolute z-30 mt-2 w-72 max-w-[calc(100vw-3rem)] space-y-2 p-3 shadow-lg ${alignRight ? 'right-0 sm:left-0 sm:right-auto' : 'left-0'}`}
        >
          {children(close)}
        </div>
      )}
    </div>
  );
};

export interface NgoOption {
  id: string;
  name: string;
  area: string;
  flagged: boolean;
  /** Words the search matches, when the shown name is not enough. */
  search?: string;
  /** A district listed under its NGO. */
  indent?: boolean;
}

const ROW =
  'flex min-h-9 pointer-coarse:min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-xs hover:bg-[#F7F9FA] focus-visible:ring-2 focus-visible:ring-[#0B4A7D] ';

const about = (o: NgoOption) => (
  <>
    <span className="min-w-0 flex-1 truncate font-medium">{o.name}</span>
    <span className="shrink-0 text-xs text-[#46565E]">
      {o.flagged && (
        <span className="mr-1 text-[#B42318]">
          <span aria-hidden="true">▲ </span>Flagged
        </span>
      )}
      {o.area}
    </span>
  </>
);

const List: React.FC<{
  options: NgoOption[];
  selected: string[];
  single?: boolean;
  onPick: (id: string) => void;
}> = ({ options, selected, single, onPick }) => {
  const [query, setQuery] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const words = query.trim().toLowerCase();
  const found = options.filter((o) => `${o.search ?? o.name} ${o.area}`.toLowerCase().includes(words));

  return (
    <>
      <div className="relative">
        <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[#46565E]" />
        <input
          ref={input}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search NGOs"
          placeholder="Search NGOs..."
          className={`${FIELD} w-full pl-7 text-[16px] sm:text-xs`}
        />
      </div>
      <p role="status" className="sr-only">
        {found.length} NGOs found
      </p>
      <ul className="max-h-64 overflow-y-auto overscroll-contain">
        {found.map((o) => (
          <li key={o.id}>
            {single ? (
              // A button, not a radio: arrow keys must not choose and close by accident
              <button
                type="button"
                aria-current={selected.includes(o.id) ? 'true' : undefined}
                onClick={() => onPick(o.id)}
                className={`${ROW} w-full text-left ${o.indent ? 'pl-5' : ''} ${selected.includes(o.id) ? 'bg-[#F7F9FA]' : ''}`}
              >
                {about(o)}
              </button>
            ) : (
              <label className={ROW}>
                <input type="checkbox" checked={selected.includes(o.id)} onChange={() => onPick(o.id)} className="h-4 w-4 accent-[#1F3038]" />
                {about(o)}
              </label>
            )}
          </li>
        ))}
        {found.length === 0 && <li className="py-3 text-center text-xs text-[#46565E]">No NGO matches.</li>}
      </ul>
    </>
  );
};

export const NgoPicker: React.FC<{
  options: NgoOption[];
  /** null means every NGO. */
  value: string[] | null;
  onChange: (value: string[] | null) => void;
}> = ({ options, value, onChange }) => {
  const every = options.map((o) => o.id);
  const selected = value ?? every;
  const set = (ids: string[]) => onChange(ids.length === every.length ? null : ids);
  const quick: [string, string[]][] = [
    ['Select all', every],
    ['Hard Rural', options.filter((o) => o.area === 'Hard Rural').map((o) => o.id)],
    ['Flagged / Low Follow-up', options.filter((o) => o.flagged).map((o) => o.id)],
    ['Clear', []],
  ];
  return (
    <Popover name="Choose NGOs" label={<span>NGOs: {value === null ? `All (${every.length})` : `${selected.length} selected`}</span>}>
      {() => (
        <>
          <div className="flex flex-wrap gap-x-3">
            {quick.map(([label, ids]) => (
              <button key={label} type="button" onClick={() => set(ids)} className={LINK}>
                {label}
              </button>
            ))}
          </div>
          <List
            options={options}
            selected={selected}
            onPick={(id) => set(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])}
          />
        </>
      )}
    </Popover>
  );
};

/** The same searchable list, for choosing one NGO or district. */
export const OnePicker: React.FC<{
  options: NgoOption[];
  value: string;
  /** The chosen name as shown on the button. */
  label: string;
  onChange: (id: string) => void;
}> = ({ options, value, label, onChange }) => (
  <Popover name="Choose one NGO or district" label={<span>Reviewing: {label}</span>}>
    {(close) => (
      <List
        single
        options={options}
        selected={[value]}
        onPick={(id) => {
          onChange(id);
          close();
        }}
      />
    )}
  </Popover>
);
