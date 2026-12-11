// Shared surface and press styles. Kept apart so components need not import each other.

export const CARD = 'rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-card)]';
export const PRESS =
  'cursor-pointer transition-transform duration-150 ease-out active:scale-[0.96] motion-reduce:transition-none motion-reduce:active:scale-100  focus-visible:ring-2 focus-visible:ring-[#0B4A7D] focus-visible:ring-offset-1';
