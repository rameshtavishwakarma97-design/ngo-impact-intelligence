// Price per woman against success, one point per district grant. For micro-skilling
// the dashed line is the all-NGO cost per successful woman (success = price ÷ cost),
// so a grant above it paid less for each successful woman than all NGOs did.

import React, { useEffect, useRef, useState } from 'react';
import { formatInrExact, formatPct } from '../../pages/pulse/format';
import { type Entity, formatResult, numberOf } from './compareData';
import { colourOf } from './pickMarks';

const HEIGHT = 380;
const PAD = { left: 46, right: 16, top: 16, bottom: 40 };

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

const Shape: React.FC<{ slot: number | null; x: number; y: number }> = ({ slot, x, y }) => {
  const paint = { fill: colourOf(slot), stroke: 'var(--surface-card)', strokeWidth: 2 };
  if (slot === 1) return <rect x={x - 7} y={y - 7} width={14} height={14} {...paint} />;
  if (slot === 2) return <path d={`M${x} ${y - 9}L${x + 9} ${y}L${x} ${y + 9}L${x - 9} ${y}Z`} {...paint} />;
  return <circle cx={x} cy={y} r={8} {...paint} />;
};

type Box = [number, number, number, number];
const overlaps = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

export const PriceResultChart: React.FC<{
  grants: Entity[];
  all: Entity;
  isMicro: boolean;
  slotFor: (grant: Entity) => number | null;
  onToggle: (key: string) => void;
}> = ({ grants, all, isMicro, slotFor, onToggle }) => {
  const { ref, width } = useWidth();

  const points = grants.flatMap((e) => {
    const price = numberOf(e.values.price.to);
    const success = numberOf(e.values.success.to);
    return price !== null && success !== null ? [{ e, price, success }] : [];
  });
  const missing = grants.filter((e) => !points.some((p) => p.e === e));
  const allPrice = numberOf(all.values.price.to);
  const allSuccess = numberOf(all.values.success.to);
  const allCost = numberOf(all.values.cost.to);

  const reason = (e: Entity) => {
    const failed = e.values.price.to.status !== 'ok' ? e.values.price.to : e.values.success.to;
    return formatResult(failed, 'pct');
  };

  let chart: React.ReactNode = null;
  if (points.length > 0 && width > 0) {
    const prices = [...points.map((p) => p.price), ...(allPrice !== null ? [allPrice] : [])];
    const successes = [...points.map((p) => p.success), ...(allSuccess !== null ? [allSuccess] : [])];
    const x0 = Math.floor((Math.min(...prices) - 300) / 500) * 500;
    const x1 = Math.ceil((Math.max(...prices) + 500) / 500) * 500;
    const y0 = Math.max(0, Math.floor((Math.min(...successes) - 0.05) * 10) / 10);
    const y1 = Math.min(1, Math.ceil((Math.max(...successes) + 0.06) * 10) / 10);
    const innerW = width - PAD.left - PAD.right;
    const innerH = HEIGHT - PAD.top - PAD.bottom;
    const X = (v: number) => PAD.left + ((v - x0) / (x1 - x0)) * innerW;
    const Y = (v: number) => PAD.top + ((y1 - v) / (y1 - y0)) * innerH;
    const narrow = width < 560;
    const yTicks = Array.from({ length: Math.round((y1 - y0) * 10) + 1 }, (_, i) => y0 + i / 10);
    const xStep = Math.max(500, Math.ceil((x1 - x0) / (narrow ? 3 : 6) / 500) * 500);
    const xTicks = Array.from({ length: Math.floor((x1 - x0) / xStep) + 1 }, (_, i) => x0 + i * xStep);

    // Put each name beside its point, in the first spot that covers nothing else
    const taken: Box[] = points.map((p) => [X(p.price) - 9, Y(p.success) - 9, X(p.price) + 9, Y(p.success) + 9]);
    // the all-NGO cross and its name are spoken for
    if (allPrice !== null && allSuccess !== null) {
      const [ax, ay] = [X(allPrice), Y(allSuccess)];
      taken.push([ax - 8, ay - 8, ax + 8, ay + 8], [ax + 8, ay + 3, ax + 66, ay + 20]);
    }
    const place = (x: number, y: number, text: string) => {
      const w = text.length * 6.8;
      const spots = [
        { x: x + 12, y: y + 4, anchor: 'start', box: [x + 12, y - 8, x + 12 + w, y + 6] },
        { x, y: y - 13, anchor: 'middle', box: [x - w / 2, y - 24, x + w / 2, y - 10] },
        { x: x - 12, y: y + 4, anchor: 'end', box: [x - 12 - w, y - 8, x - 12, y + 6] },
        { x, y: y + 23, anchor: 'middle', box: [x - w / 2, y + 12, x + w / 2, y + 26] },
        { x: x + 8, y: y - 12, anchor: 'start', box: [x + 8, y - 23, x + 8 + w, y - 9] },
        { x: x + 8, y: y + 22, anchor: 'start', box: [x + 8, y + 11, x + 8 + w, y + 25] },
        // further out, for points in a tight cluster
        { x: x - 8, y: y + 38, anchor: 'start', box: [x - 8, y + 27, x - 8 + w, y + 41] },
        { x: x - 8, y: y - 28, anchor: 'start', box: [x - 8, y - 39, x - 8 + w, y - 25] },
      ];
      const spot =
        spots.find(
          (s) => s.box[0] >= PAD.left && s.box[2] <= width && !taken.some((t) => overlaps(t, s.box as Box))
        ) ?? spots[0];
      taken.push(spot.box as Box);
      return spot;
    };

    const line =
      isMicro && allCost !== null
        ? { from: Math.max(x0, y0 * allCost), to: Math.min(x1, y1 * allCost), cost: allCost }
        : null;

    chart = (
      <svg width={width} height={HEIGHT} role="group" aria-label="Price per woman against success, one point per district grant">
        <g className="text-xs" fill="var(--text-secondary)">
          {yTicks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={Y(v)} y2={Y(v)} stroke="var(--border-hairline)" />
              <text x={PAD.left - 6} y={Y(v) + 4} textAnchor="end">
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <text key={v} x={X(v)} y={HEIGHT - PAD.bottom + 18} textAnchor="middle">
              {formatInrExact(v)}
            </text>
          ))}
          <text x={PAD.left + innerW / 2} y={HEIGHT - 4} textAnchor="middle">
            Price per woman →
          </text>
          <text transform={`translate(10 ${PAD.top + innerH / 2}) rotate(-90)`} textAnchor="middle">
            Success, of all women due →
          </text>
          {line && line.to > line.from && (
            <>
              <path
                d={`M${X(line.from)} ${Y(line.from / line.cost)}L${X(line.to)} ${Y(line.to / line.cost)}`}
                stroke="var(--text-primary)"
                strokeWidth={1.5}
                strokeDasharray="6 5"
              />
              <text x={PAD.left + 8} y={PAD.top + 12}>
                {narrow ? 'Above: less per success' : 'Above the line: less money per successful woman'}
              </text>
              <text x={width - PAD.right - 4} y={HEIGHT - PAD.bottom - 8} textAnchor="end">
                {narrow ? 'Below: more per success' : 'Below the line: more money per successful woman'}
              </text>
            </>
          )}
          {allPrice !== null && allSuccess !== null && (
            <>
              <path
                d={`M${X(allPrice) - 7} ${Y(allSuccess)}h14M${X(allPrice)} ${Y(allSuccess) - 7}v14`}
                stroke="var(--text-primary)"
                strokeWidth={2}
              />
              <text x={X(allPrice) + 9} y={Y(allSuccess) + 15}>
                All NGOs
              </text>
            </>
          )}
        </g>
        {/* picked points are drawn last, on top */}
        {[...points]
          .sort((a, b) => Number(slotFor(a.e) !== null) - Number(slotFor(b.e) !== null))
          .map(({ e, price, success }) => {
            const slot = slotFor(e);
            const x = X(price);
            const y = Y(success);
            const flags = e.row.flags.length;
            const text = `${e.label}${flags ? ` ▲${flags}` : ''}`;
            const spot = !narrow || slot !== null ? place(x, y, text) : null;
            const summary = `${e.label}: price ${formatInrExact(price)}, success ${formatPct(success)}, cost per success ${formatResult(e.values.cost.to, 'inr')}, ${flags} open flags`;
            return (
              <g
                key={e.key}
                role="button"
                tabIndex={0}
                aria-pressed={slot !== null}
                aria-label={summary}
                className="cursor-pointer focus:outline-none [&:focus-visible>circle:first-of-type]:stroke-[var(--accent)]"
                onClick={() => onToggle(e.key)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  onToggle(e.key);
                }}
              >
                <title>{summary}</title>
                <circle cx={x} cy={y} r={16} fill="transparent" strokeWidth={2} />
                <Shape slot={slot} x={x} y={y} />
                {spot && (
                  <text
                    x={spot.x}
                    y={spot.y}
                    textAnchor={spot.anchor as 'start' | 'middle' | 'end'}
                    className={`text-xs ${slot !== null ? 'font-semibold' : ''}`}
                    fill={slot !== null ? colourOf(slot) : 'var(--text-secondary)'}
                  >
                    {text}
                  </text>
                )}
              </g>
            );
          })}
      </svg>
    );
  }

  return (
    <div className="space-y-2 text-xs text-[var(--text-secondary)]">
      <div ref={ref} className="w-full" data-testid="price-result-chart">
        {chart}
      </div>
      {missing.length > 0 && (
        <p>
          Not shown: {missing.map((e) => `${e.label} (${reason(e)})`).join('; ')}
        </p>
      )}
      {!isMicro && points.length > 0 && (
        <p>No cost line for literacy: women who passed at intake are left out of success.</p>
      )}
    </div>
  );
};
