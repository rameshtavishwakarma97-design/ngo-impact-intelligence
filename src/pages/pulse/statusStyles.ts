import type { CellStatusResult, FlagRollupResult } from '../../data/metrics';

export const STATUS_COLORS = {
  redInk: '#B42318',
  redTint: '#FCECEB',
  amberInk: '#92540B',
  amberTint: '#FDF4E3',
  neutralFill: '#EDE9DF',
  neutralStroke: '#78716C',
  mutedFill: '#F5F2EB',
  mutedStroke: '#9A9387',
  inkPrimary: '#181D24',
  inkMuted: '#646058',
} as const;

export function getStatusBadgeClass(tone: CellStatusResult['tone']): string {
  switch (tone) {
    case 'red':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)] font-semibold';
    case 'amber':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)] font-semibold';
    case 'muted':
      return 'text-[#646058]';
    default:
      return 'text-[#181D24]';
  }
}

export function getFlagBadgeClass(status: FlagRollupResult['status']): string {
  switch (status) {
    case 'red':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)] font-semibold whitespace-nowrap';
    case 'amber':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)] font-semibold whitespace-nowrap';
    default:
      return 'inline-flex items-center gap-1 text-[#646058] whitespace-nowrap';
  }
}
