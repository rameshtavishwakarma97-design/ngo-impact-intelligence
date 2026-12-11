import type { CellStatusResult, FlagRollupResult } from '../../data/metrics';

export const STATUS_COLORS = {
  redInk: '#B42318',
  redTint: '#FCECEB',
  amberInk: '#92540B',
  amberTint: '#FDF4E3',
  neutralFill: '#F1F4F5',
  neutralStroke: '#5D6B72',
  mutedFill: '#F1F4F5',
  mutedStroke: '#5D6B72',
  inkPrimary: '#1F3038',
  inkMuted: '#5D6B72',
} as const;

export function getStatusBadgeClass(tone: CellStatusResult['tone']): string {
  switch (tone) {
    case 'red':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)] font-semibold';
    case 'amber':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)] font-semibold';
    case 'muted':
      return 'text-[#5D6B72]';
    default:
      return 'text-[#1F3038]';
  }
}

export function getFlagBadgeClass(status: FlagRollupResult['status']): string {
  switch (status) {
    case 'red':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--risk-crimson-tint)] text-[var(--risk-crimson)] font-semibold whitespace-nowrap';
    case 'amber':
      return 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--caution-ochre-tint)] text-[var(--caution-ochre)] font-semibold whitespace-nowrap';
    default:
      return 'inline-flex items-center gap-1 text-[#5D6B72] whitespace-nowrap';
  }
}
