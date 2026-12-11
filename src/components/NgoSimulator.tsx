// FY26 budget reallocation. It holds each NGO's cost per successful woman constant
// and shows what changes against the current plan. The draft is saved in impactStore.

import React, { useState } from 'react';
import { type Programme, type Source, formatValue, simulatorRows } from '../data/ngoComparisonData';
import { useImpactStore } from '../data/impactStore';
import { BUTTON } from './NgoFilterBar';

const CRORE = 10_000_000;
const MUTE = 'text-[#46565E]';
const signed = (v: number, text: (n: number) => string) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${text(Math.abs(v))}`;

export const Simulator: React.FC<{ source: Source; programme: Programme }> = ({ source, programme }) => {
  const { draftAllocation, saveDraftAllocation } = useImpactStore();
  const rows = simulatorRows(source, programme);
  const envelope = Math.round(rows.reduce((sum, r) => sum + r.crore, 0) * 10) / 10;
  const [alloc, setAlloc] = useState<Record<string, number>>(() =>
    Object.fromEntries(rows.map((r) => [r.unit.ngoId, draftAllocation?.[r.unit.ngoId] ?? r.crore]))
  );
  const [saved, setSaved] = useState('');

  const of = (id: string, fallback: number) => alloc[id] ?? fallback;
  const total = Math.round(rows.reduce((sum, r) => sum + of(r.unit.ngoId, r.crore), 0) * 10) / 10;
  const balanced = Math.abs(total - envelope) < 0.05;
  const successes = (crore: number, cost: number) => Math.round((crore * CRORE) / cost);
  const change = rows.map((r) => successes(of(r.unit.ngoId, r.crore), r.cost) - successes(r.crore, r.cost));

  const blended = (pick: (r: (typeof rows)[number]) => number) => {
    const won = rows.reduce((sum, r) => sum + successes(pick(r), r.cost), 0);
    return won ? (rows.reduce((sum, r) => sum + pick(r), 0) * CRORE) / won : null;
  };
  const costNow = blended((r) => r.crore);
  const costNew = blended((r) => of(r.unit.ngoId, r.crore));

  const balance = () => {
    if (!total) return;
    const scaled = rows.map((r) => Math.round(((of(r.unit.ngoId, r.crore) * envelope) / total) * 10) / 10);
    // The last partner takes the rounding difference
    scaled[scaled.length - 1] = Math.round((envelope - scaled.slice(0, -1).reduce((a, b) => a + b, 0)) * 10) / 10;
    setAlloc(Object.fromEntries(rows.map((r, i) => [r.unit.ngoId, scaled[i]])));
  };

  return (
    <div className="space-y-3 text-[13px]" data-testid="simulator">
      <p className="rounded-lg border border-[#DCE3E7] bg-[#F7F9FA] p-3 text-sm">Scenario assumptions: current cost per success is held constant at every budget. Capacity, future costs and participant mix are not modelled. Saving a draft does not change grants or release money.</p>
      <ul>
        {rows.map((r, i) => {
          const value = of(r.unit.ngoId, r.crore);
          return (
            <li key={r.unit.ngoId} className="grid grid-cols-2 items-center gap-x-4 border-t border-[#DCE3E7] py-2 first:border-t-0 md:grid-cols-[12rem_minmax(0,1fr)_6rem_11rem]">
              <span className="font-semibold" style={{ color: r.unit.color }}>
                {r.unit.name}
              </span>
              <input
                type="range"
                min={0}
                max={envelope}
                step={0.1}
                value={value}
                aria-label={`FY26 budget for ${r.unit.name}`}
                aria-valuetext={`₹${value.toFixed(1)} crore`}
                onChange={(e) => {
                  setSaved('');
                  setAlloc((a) => ({ ...a, [r.unit.ngoId]: Number(e.target.value) }));
                }}
                className="order-last col-span-2 min-h-9 w-full accent-[#1F3038] md:order-none md:col-span-1"
              />
              <span className="text-right font-semibold tabular-nums">₹{value.toFixed(1)} Cr</span>
              <span className={`col-span-2 text-right text-xs tabular-nums md:col-span-1 ${MUTE}`}>
                {formatValue(r.cost, 'inr')} per success ·{' '}
                <span className="font-semibold text-[#1F3038]">{signed(change[i], (n) => n.toLocaleString('en-IN'))}</span>
              </span>
            </li>
          );
        })}
      </ul>

      <dl className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {[
          ['Allocated', `₹${total.toFixed(1)} of ₹${envelope.toFixed(1)} Cr`],
          ['Modelled successful women vs. current plan', signed(change.reduce((a, b) => a + b, 0), (n) => n.toLocaleString('en-IN'))],
          ['Blended cost per successful woman', `${formatValue(costNow, 'inr')} → ${formatValue(costNew, 'inr')}`],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-[#F7F9FA] px-3 py-2">
            <dt className={`text-xs ${MUTE}`}>{label}</dt>
            <dd className="font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={balance} disabled={balanced} className={`${BUTTON} disabled:cursor-default disabled:opacity-50`}>
          Balance to ₹{envelope.toFixed(1)} Cr
        </button>
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            setSaved('');
            setAlloc(Object.fromEntries(rows.map((r) => [r.unit.ngoId, r.crore])));
          }}
        >
          Reset
        </button>
        <button
          type="button"
          disabled={!balanced}
          className={`${BUTTON} !bg-[#0B4A7D] text-white disabled:cursor-default disabled:opacity-50`}
          onClick={() => {
            saveDraftAllocation({ ...draftAllocation, ...alloc });
            setSaved(`Demo draft saved at ₹${total.toFixed(1)} Cr. No grants changed.`);
          }}
        >
          Save draft
        </button>
        <span role="status" className="text-xs font-medium text-[#2E6B4E]">
          {saved}
        </span>
        {!balanced && <span className="text-xs text-[#92540B]">● The draft must add to ₹{envelope.toFixed(1)} Cr to be saved.</span>}
      </div>
      <p className={`text-xs ${MUTE}`}>
        An assumption, not a forecast: cost per successful woman stays as it is at any budget, and partners work in different places.
      </p>
    </div>
  );
};
