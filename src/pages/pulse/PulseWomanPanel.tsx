// Section 9.5: slide-over for one woman (level 7). No names, phones, addresses or locations.

import React, { useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { PARTNERS } from '../../data/config';
import type { Round, Woman } from '../../data/generate';
import { type AttentionFlag, type RoundKey, getRulesIncludingWoman } from '../../data/metrics';
import { BATCHES, CENTRES, COHORTS, FIELD_OFFICERS } from '../../data/reference';
import { AS_OF } from '../../data/config';
import { formatInrExact, formatShortDate } from './format';
import { ROUND_KEYS, ROUND_LABELS } from './womenRows';

interface PulseWomanPanelProps {
  woman: Woman;
  flags: readonly AttentionFlag[];
  onClose: () => void;
}

const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

function missingRoundLabel(woman: Woman, key: RoundKey): string {
  const cohort = COHORTS[woman.cohort];
  const dueDate = key === 'm3' ? cohort.m3Date : cohort.m6DueDate;
  return dueDate > AS_OF ? 'Not due' : 'Not collected';
}

export const PulseWomanPanel: React.FC<PulseWomanPanelProps> = ({ woman, flags, onClose }) => {
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusable = dialogRef.current.querySelectorAll<HTMLElement>('button, [href], [tabindex="0"]');
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const rules = useMemo(() => getRulesIncludingWoman(woman, flags), [woman, flags]);

  const officerName = (id: string) => FIELD_OFFICERS.find((o) => o.id === id)?.name ?? id;
  const centre = CENTRES.find((c) => c.id === woman.centreId);
  const batch = BATCHES.find((b) => b.id === woman.batchId);

  const common: { label: string; value: (r: Round) => string }[] = [
    { label: 'Date', value: (r) => formatShortDate(r.date) },
    { label: 'Method', value: (r) => (r.method === 'phone' ? 'Phone' : 'Field visit') },
    { label: 'Field officer', value: (r) => officerName(r.officerId) },
    { label: 'At training centre', value: (r) => yesNo(r.atCentre) },
  ];

  const programmeRows: { label: string; value: (r: Round) => string }[] =
    woman.programme === 'micro-skilling'
      ? [
          { label: 'Monthly income', value: (r) => formatInrExact(r.monthlyIncome) },
          { label: 'Business active', value: (r) => yesNo(r.businessActive) },
          { label: 'Uses UPI', value: (r) => yesNo(r.usesUpi) },
          { label: 'Bank account', value: (r) => yesNo(r.hasBankAccount) },
          { label: 'Formal credit', value: (r) => yesNo(r.hasFormalCredit) },
        ]
      : [
          { label: 'Reading and numbers', value: (r) => (r.passesReadingNumbers ? 'Passed' : 'Not passed') },
          { label: 'UPI unaided', value: (r) => yesNo(r.upiUnaided) },
          { label: 'Reads passbook unaided', value: (r) => yesNo(r.readsPassbookUnaided) },
          { label: 'Manages household money', value: (r) => yesNo(r.managesHouseholdMoney) },
          { label: 'Bank account', value: (r) => yesNo(r.hasBankAccount) },
        ];

  const facts: [string, string][] = [
    ['Programme', woman.programme === 'micro-skilling' ? 'Micro-skilling' : 'Literacy'],
    ...(woman.trade ? ([['Trade', woman.trade]] as [string, string][]) : []),
    ['Partner', PARTNERS[woman.partnerId].displayName],
    ['Centre', centre?.name ?? woman.centreId],
    ['Batch', batch?.name ?? woman.batchId],
    ['Cohort', String(woman.cohort)],
    ['Age band', woman.ageBand],
    ['Smartphone', yesNo(woman.hasSmartphone)],
    ['Attendance', `${woman.attendancePct}%`],
    ['Completed', woman.completed === null ? 'In training' : yesNo(woman.completed)],
  ];

  return createPortal(
    <div className="fixed inset-0 z-[100] print:hidden">
      <div className="absolute inset-0 bg-[#181D24]/25" onClick={onClose} aria-hidden="true" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="woman-panel-title"
        data-testid="woman-panel"
        className="absolute right-0 top-0 h-full w-full sm:w-[460px] overflow-y-auto overflow-x-hidden border-l border-[#E5DFD3] bg-[#FCFBF8] text-[#181D24] shadow-xl"
      >
        <div className="sticky top-0 flex items-center justify-between gap-2 border-b border-[#E5DFD3] bg-[#F7F4ED] px-4 py-3">
          <h2 id="woman-panel-title" className="text-sm font-semibold tabular-nums">
            {woman.id}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#0B4A7D] hover:bg-[#EFECE3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D] cursor-pointer"
          >
            <X size={14} aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        <div className="space-y-4 px-4 py-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
            {facts.map(([label, value]) => (
              <React.Fragment key={label}>
                <dt className="text-[#646058]">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </React.Fragment>
            ))}
          </dl>

          <table className="w-full table-fixed border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-y border-[#E5DFD3] bg-[#F7F4ED]">
                <th scope="col" className="w-[31%] px-2 py-1.5 font-semibold text-[#646058]">
                  Survey
                </th>
                {ROUND_KEYS.map((key) => (
                  <th key={key} scope="col" className="px-2 py-1.5 font-semibold">
                    {ROUND_LABELS[key]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...common, ...programmeRows].map((row, rowIndex) => (
                <tr key={row.label} className="border-b border-[#E5DFD3]">
                  <th scope="row" className="px-2 py-1.5 font-normal text-[#646058]">
                    {row.label}
                  </th>
                  {ROUND_KEYS.map((key) => {
                    const round = woman[key];
                    return (
                      <td key={key} className="px-2 py-1.5 tabular-nums break-words">
                        {round ? (
                          row.value(round)
                        ) : (
                          <span className="text-[#646058]">
                            {rowIndex === 0 ? missingRoundLabel(woman, key) : '—'}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold">Rules that include her</h3>
            {rules.length === 0 ? (
              <p className="text-xs text-[#646058]">None</p>
            ) : (
              <ul className="space-y-1.5" data-testid="woman-panel-rules">
                {rules.map(({ flag, rounds }) => (
                  <li
                    key={flag.id}
                    className={`rounded-md px-2.5 py-1.5 text-xs ${
                      flag.severity === 'red'
                        ? 'bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)]'
                        : 'bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)]'
                    }`}
                  >
                    <div className="font-semibold">
                      <span aria-hidden="true">{flag.severity === 'red' ? '▲' : '●'} </span>
                      {flag.rule}
                    </div>
                    <div className="tabular-nums text-[11px] text-[#48443D]">
                      {flag.where} · {flag.valueLabel} · Limit {flag.limitLabel}
                      {rounds.length > 0 &&
                        ` · Her survey: ${rounds.map((r) => ROUND_LABELS[r]).join(', ')}`}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
