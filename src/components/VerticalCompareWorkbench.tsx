import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence, MotionConfig } from 'framer-motion';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  ArrowDownRight,
  ArrowUpDown,
  Download,
  RotateCcw,
  SlidersHorizontal,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  X,
} from 'lucide-react';
import { getNgoColor, type ProgramType } from '../data/impactStore';
import {
  PROGRAM_VERTICALS,
  DISTRICT_BRANCH_RECORDS,
  CENTRE_DRILL_RECORDS,
  TRADE_INCOME_SLICES,
  SAMPLED_WOMEN_LEDGER,
  type VerticalId,
  type VerticalDefinition,
  type VerticalNgoPerformance,
} from '../data/verticalMetrics';

export type MathLens = 'm0_m6' | 'net_lift' | 'cost_per_success';
export type SortMode = 'biggest_delta' | 'highest_m6';
export type DrillLevel = 1 | 2 | 3 | 4;

export interface VerticalCompareWorkbenchProps {
  program: ProgramType;
  onOpenSimulator: () => void;
}

function resolveNgoColor(ngoId: string, branchOrDistrict?: string): string {
  if (ngoId === 'magic-bus') {
    const loc = (branchOrDistrict || '').toLowerCase();
    if (loc.includes('pune') || loc.includes('chakan') || loc.includes('bhosari')) {
      return getNgoColor('magic-bus', 'pune'); // #A86414 Raw Ochre
    }
    return getNgoColor('magic-bus', 'thane'); // #B42318 Brick Crimson (Org-level flagged & Thane)
  }
  return getNgoColor(ngoId, branchOrDistrict);
}

function formatMetricValue(val: number, unit: '₹/mo' | '%' | 'pts', signed = false): string {
  const prefix = signed && val > 0 ? '+' : '';
  if (unit === '₹/mo') {
    const abs = Math.abs(val).toLocaleString('en-IN');
    if (val < 0) return `-₹${abs}`;
    return `${prefix}₹${abs}`;
  }
  if (unit === 'pts') {
    return `${prefix}${val} pts`;
  }
  return `${prefix}${val}%`;
}

export const VerticalCompareWorkbench: React.FC<VerticalCompareWorkbenchProps> = ({
  program,
  onOpenSimulator,
}) => {
  const verticals = useMemo(() => PROGRAM_VERTICALS[program], [program]);

  // All NGOs available for this programme
  const availableNgos = useMemo(() => {
    const firstVert = verticals[0];
    return firstVert ? firstVert.ngoMetrics : [];
  }, [verticals]);

  // ── Layer 1 State ──
  const [selectedNgoIds, setSelectedNgoIds] = useState<string[]>(() =>
    availableNgos.map((n) => n.ngoId)
  );
  const [selectedVerticalIds, setSelectedVerticalIds] = useState<VerticalId[]>([
    'vertical_1',
    'vertical_2',
    'vertical_3',
  ]);
  const [mathLens, setMathLens] = useState<MathLens>('m0_m6');
  const [sortMode, setSortMode] = useState<SortMode>('biggest_delta');

  // Target Gate Thresholds per Vertical
  const [targetGates, setTargetGates] = useState<Record<VerticalId, number>>(() => ({
    vertical_1: verticals[0]?.defaultTargetGate ?? 6000,
    vertical_2: verticals[1]?.defaultTargetGate ?? 75,
    vertical_3: verticals[2]?.defaultTargetGate ?? 65,
  }));

  // Sub-metric Drawer Open State per Vertical
  const [expandedSubMetrics, setExpandedSubMetrics] = useState<Record<VerticalId, boolean>>({
    vertical_1: false,
    vertical_2: false,
    vertical_3: false,
  });

  // Row 2 Cascading Filters
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [centreFilter, setCentreFilter] = useState<string>('all');
  const [m0BandFilter, setM0BandFilter] = useState<string>('all');
  const [tradeFilter, setTradeFilter] = useState<string>('all');

  // Drill-down Explorer State
  const [drillLevel, setDrillLevel] = useState<DrillLevel>(1);
  const [drillNgoFocus, setDrillNgoFocus] = useState<string | null>(null);
  const [sortCol, setSortCol] = useState<string>('womenCount');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [exportToast, setExportToast] = useState<string | null>(null);

  const explorerRef = useRef<HTMLDivElement>(null);

  // Sync NGO selection & default target gates cleanly whenever Programme switches
  useEffect(() => {
    setSelectedNgoIds(PROGRAM_VERTICALS[program][0]?.ngoMetrics.map((n) => n.ngoId) ?? []);
    setSelectedVerticalIds(['vertical_1', 'vertical_2', 'vertical_3']);
    setTargetGates({
      vertical_1: PROGRAM_VERTICALS[program][0]?.defaultTargetGate ?? 6000,
      vertical_2: PROGRAM_VERTICALS[program][1]?.defaultTargetGate ?? 75,
      vertical_3: PROGRAM_VERTICALS[program][2]?.defaultTargetGate ?? 65,
    });
    setBranchFilter('all');
    setCentreFilter('all');
    setM0BandFilter('all');
    setTradeFilter('all');
    setDrillNgoFocus(null);
    setDrillLevel(1);
  }, [program]);

  // Toggle NGO chip (minimum 1 active enforced)
  const toggleNgo = (ngoId: string) => {
    setSelectedNgoIds((prev) => {
      if (prev.includes(ngoId)) {
        if (prev.length <= 1) return prev; // Enforce minimum 1 active
        return prev.filter((id) => id !== ngoId);
      }
      return [...prev, ngoId];
    });
    if (drillNgoFocus && drillNgoFocus !== ngoId) {
      setDrillNgoFocus(null);
    }
  };

  // Toggle Vertical chip (minimum 1 active enforced)
  const toggleVertical = (vId: VerticalId) => {
    setSelectedVerticalIds((prev) => {
      if (prev.includes(vId)) {
        if (prev.length <= 1) return prev; // Enforce minimum 1 active
        return prev.filter((id) => id !== vId);
      }
      return [...prev, vId];
    });
  };

  // Cascading Filter Options
  const branchOptions = useMemo(() => {
    return DISTRICT_BRANCH_RECORDS.filter(
      (b) => b.program === program && selectedNgoIds.includes(b.ngoId)
    );
  }, [program, selectedNgoIds]);

  const centreOptions = useMemo(() => {
    return CENTRE_DRILL_RECORDS.filter((c) => {
      if (c.program !== program) return false;
      if (!selectedNgoIds.includes(c.ngoId)) return false;
      if (branchFilter !== 'all' && c.branchId !== branchFilter) return false;
      return true;
    });
  }, [program, selectedNgoIds, branchFilter]);

  const tradeOptions = useMemo(() => {
    const trades = TRADE_INCOME_SLICES.filter((s) => s.program === program).map((s) => s.trade);
    return Array.from(new Set(trades));
  }, [program]);

  const m0BandOptions = ['< ₹4,000/mo', '₹4,000–₹6,000/mo', '> ₹6,000/mo'];

  const hasActiveCascadingFilters =
    branchFilter !== 'all' ||
    centreFilter !== 'all' ||
    m0BandFilter !== 'all' ||
    tradeFilter !== 'all' ||
    drillNgoFocus !== null;

  const resetAllFilters = () => {
    setBranchFilter('all');
    setCentreFilter('all');
    setM0BandFilter('all');
    setTradeFilter('all');
    setDrillNgoFocus(null);
  };

  // Reset centre filter if current selection no longer belongs to branchOptions
  useEffect(() => {
    if (centreFilter !== 'all' && !centreOptions.some((c) => c.id === centreFilter)) {
      setCentreFilter('all');
    }
  }, [centreFilter, centreOptions]);

  // Reset branch filter if current selection no longer belongs to active NGOs
  useEffect(() => {
    if (branchFilter !== 'all' && !branchOptions.some((b) => b.id === branchFilter)) {
      setBranchFilter('all');
    }
  }, [branchFilter, branchOptions]);

  const isSingleNgoMode = selectedNgoIds.length === 1;
  const activeSingleNgoId = isSingleNgoMode ? selectedNgoIds[0] : null;
  const activeSingleNgoMeta = useMemo(
    () => availableNgos.find((n) => n.ngoId === activeSingleNgoId) || null,
    [availableNgos, activeSingleNgoId]
  );

  const visibleVerticals = useMemo(
    () => verticals.filter((v) => selectedVerticalIds.includes(v.id)),
    [verticals, selectedVerticalIds]
  );

  // Helper to sort NGOs inside each vertical dynamically based on mathLens + sortMode
  const getSortedNgoRows = (vertical: VerticalDefinition): VerticalNgoPerformance[] => {
    const rows = vertical.ngoMetrics.filter((n) => selectedNgoIds.includes(n.ngoId));
    return [...rows].sort((a, b) => {
      if (mathLens === 'cost_per_success') {
        if (sortMode === 'highest_m6') {
          return b.m6 - a.m6;
        }
        return a.costPerSuccess - b.costPerSuccess; // Lowest cost/success first
      }
      if (mathLens === 'net_lift') {
        if (sortMode === 'highest_m6') {
          return b.m6 - a.m6;
        }
        return b.netLiftVsControl - a.netLiftVsControl; // Biggest net lift vs control first
      }
      // Default: m0_m6
      if (sortMode === 'highest_m6') {
        return b.m6 - a.m6;
      }
      const deltaA = a.m6 - a.m0;
      const deltaB = b.m6 - b.m0;
      return deltaB - deltaA;
    });
  };

  // Drill into specific NGO from Layer 2 card row
  const handleDrillIntoNgo = (ngoId: string) => {
    setDrillNgoFocus(ngoId);
    setDrillLevel(1);
    explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // ── Layer 3 Filtered Data for Each of the 4 Levels ──
  const activeExplorerNgos = useMemo(() => {
    if (drillNgoFocus && selectedNgoIds.includes(drillNgoFocus)) {
      return [drillNgoFocus];
    }
    return selectedNgoIds;
  }, [drillNgoFocus, selectedNgoIds]);

  const filteredLevel1Branches = useMemo(() => {
    const list = DISTRICT_BRANCH_RECORDS.filter((r) => {
      if (r.program !== program) return false;
      if (!activeExplorerNgos.includes(r.ngoId)) return false;
      if (branchFilter !== 'all' && r.id !== branchFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const valA = (a as any)[sortCol] ?? a.womenCount;
      const valB = (b as any)[sortCol] ?? b.womenCount;
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortDir === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [program, activeExplorerNgos, branchFilter, sortCol, sortDir]);

  const filteredLevel2Centres = useMemo(() => {
    const list = CENTRE_DRILL_RECORDS.filter((c) => {
      if (c.program !== program) return false;
      if (!activeExplorerNgos.includes(c.ngoId)) return false;
      if (branchFilter !== 'all' && c.branchId !== branchFilter) return false;
      if (centreFilter !== 'all' && c.id !== centreFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const valA = (a as any)[sortCol] ?? a.womenCount;
      const valB = (b as any)[sortCol] ?? b.womenCount;
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortDir === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [program, activeExplorerNgos, branchFilter, centreFilter, sortCol, sortDir]);

  const filteredLevel3Slices = useMemo(() => {
    const activeDistricts =
      branchFilter !== 'all'
        ? DISTRICT_BRANCH_RECORDS.filter((b) => b.id === branchFilter).map((b) => b.districtName)
        : null;

    const list = TRADE_INCOME_SLICES.filter((s) => {
      if (s.program !== program) return false;
      if (!activeExplorerNgos.includes(s.ngoId)) return false;
      if (activeDistricts && !activeDistricts.includes(s.district)) return false;
      if (m0BandFilter !== 'all' && s.m0Band !== m0BandFilter) return false;
      if (tradeFilter !== 'all' && s.trade !== tradeFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const valA = (a as any)[sortCol] ?? a.womenCount;
      const valB = (b as any)[sortCol] ?? b.womenCount;
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortDir === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [program, activeExplorerNgos, branchFilter, m0BandFilter, tradeFilter, sortCol, sortDir]);

  const filteredLevel4Women = useMemo(() => {
    const list = SAMPLED_WOMEN_LEDGER.filter((w) => {
      if (w.program !== program) return false;
      if (!activeExplorerNgos.includes(w.ngoId)) return false;
      if (branchFilter !== 'all' && w.branchId !== branchFilter) return false;
      if (centreFilter !== 'all' && w.centreId !== centreFilter) return false;
      if (m0BandFilter !== 'all' && w.m0Band !== m0BandFilter) return false;
      if (tradeFilter !== 'all' && w.trade !== tradeFilter) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      const valA = (a as any)[sortCol] ?? a.netDelta;
      const valB = (b as any)[sortCol] ?? b.netDelta;
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortDir === 'asc' ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
  }, [program, activeExplorerNgos, branchFilter, centreFilter, m0BandFilter, tradeFilter, sortCol, sortDir]);

  const handleSortCol = (colKey: string) => {
    if (sortCol === colKey) {
      setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortCol(colKey);
      setSortDir('desc');
    }
  };

  // CSV Export Helper
  const handleExportCsv = () => {
    const escapeCell = (val: unknown) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const v1Label = verticals[0]?.name || 'Vertical 1';
    const v2Label = verticals[1]?.name || 'Vertical 2';
    const v3Label = verticals[2]?.name || 'Vertical 3';

    let headers: string[] = [];
    let rows: string[][] = [];
    let levelSlug = 'districts';

    if (drillLevel === 1) {
      levelSlug = 'districts-branches';
      headers = [
        'NGO',
        'Branch',
        'District',
        'Area Type',
        'Women Count',
        `${v1Label} M0`,
        `${v1Label} M6`,
        `${v2Label} M0`,
        `${v2Label} M6`,
        `${v3Label} M0`,
        `${v3Label} M6`,
        'Cost Per Success (INR)',
        'Status',
      ];
      rows = filteredLevel1Branches.map((r) => [
        r.ngoName,
        r.branchName,
        r.districtName,
        r.areaType,
        String(r.womenCount),
        String(r.v1M0),
        String(r.v1M6),
        String(r.v2M0),
        String(r.v2M6),
        String(r.v3M0),
        String(r.v3M6),
        String(r.costPerSuccess),
        r.statusFlag === 'flagged' ? 'Audit Hold' : 'Verified',
      ]);
    } else if (drillLevel === 2) {
      levelSlug = 'operational-centres';
      headers = [
        'NGO',
        'Branch',
        'Centre',
        'Field Officer',
        'Women Count',
        `${v1Label} M0`,
        `${v1Label} M6`,
        `${v2Label} M0`,
        `${v2Label} M6`,
        `${v3Label} M0`,
        `${v3Label} M6`,
        'Completion %',
        'Status',
      ];
      rows = filteredLevel2Centres.map((c) => [
        c.ngoName,
        c.branchName,
        c.centreName,
        c.fieldOfficer,
        String(c.womenCount),
        String(c.v1M0),
        String(c.v1M6),
        String(c.v2M0),
        String(c.v2M6),
        String(c.v3M0),
        String(c.v3M6),
        String(c.completionPct),
        c.status === 'flagged' ? 'Flagged' : 'Active',
      ]);
    } else if (drillLevel === 3) {
      levelSlug = 'trade-income-tiers';
      headers = [
        'NGO',
        'District',
        'Trade / Cohort',
        'M0 Starting Band',
        'Women Count',
        `${v1Label} M0`,
        `${v1Label} M6`,
        `${v2Label} M0`,
        `${v2Label} M6`,
        `${v3Label} M0`,
        `${v3Label} M6`,
      ];
      rows = filteredLevel3Slices.map((s) => [
        s.ngoName,
        s.district,
        s.trade,
        s.m0Band,
        String(s.womenCount),
        String(s.v1M0),
        String(s.v1M6),
        String(s.v2M0),
        String(s.v2M6),
        String(s.v3M0),
        String(s.v3M6),
      ]);
    } else {
      levelSlug = 'sampled-women-dpdp';
      headers = [
        'Token ID (DPDP)',
        'NGO',
        'District',
        'Centre',
        'Trade / Cohort',
        'M0 Starting Band',
        'M0 Value',
        'M6 Value',
        'Net Delta',
        'Unit',
        'Shop / Habit Status',
        'UPI Active',
        'Bank Loan',
        '3k Emergency Ready',
      ];
      rows = filteredLevel4Women.map((w) => [
        w.tokenId,
        w.ngoName,
        w.district,
        w.centreName,
        w.trade,
        w.m0Band,
        String(w.m0Value),
        String(w.m6Value),
        String(w.netDelta),
        w.valueUnit,
        w.shopOrHabitStatus,
        w.upiActive ? 'Yes' : 'No',
        w.bankLoan ? 'Yes' : 'No',
        w.emergencyReady ? 'Yes' : 'No',
      ]);
    }

    const csvContent = [
      headers.map(escapeCell).join(','),
      ...rows.map((r) => r.map(escapeCell).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `impactos-${program}-${levelSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportToast(`Exported ${rows.length} rows (${levelSlug}.csv)`);
    setTimeout(() => setExportToast(null), 3200);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-6 pb-20 text-[#181D24]">
        {/* Subtle Export Toast */}
        <AnimatePresence>
          {exportToast && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
              role="status"
              className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 bg-[#FCFBF8] border border-[#2E6B4E]/40 px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold text-[#181D24]"
            >
              <Check size={15} className="text-[#2E6B4E]" />
              <span>{exportToast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* LAYER 1: CUSTOMIZABLE TOP SLICER BAR                                   */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <section
          aria-label="Comparison Slicer Controls"
          className="bg-[#FCFBF8] border border-[#E3DDD0] rounded-2xl p-3.5 sm:p-4 shadow-xs space-y-3.5 max-w-full overflow-hidden"
        >
          {/* Row 1: NGO Multi-Select Chips + Vertical Multi-Select Chips + Math Lens + Sort */}
          <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3 min-w-0">
            {/* Left Group: NGO Chips & Vertical Chips */}
            <div className="flex flex-col gap-2.5 min-w-0">
              {/* NGO Multi-Select Chips */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select NGO Partners">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#646058] mr-1">
                  NGOs:
                </span>
                {availableNgos.map((ngo) => {
                  const isActive = selectedNgoIds.includes(ngo.ngoId);
                  const isLastOne = isActive && selectedNgoIds.length === 1;
                  const ngoColor = resolveNgoColor(ngo.ngoId);
                  return (
                    <button
                      key={ngo.ngoId}
                      type="button"
                      aria-pressed={isActive}
                      disabled={isLastOne}
                      title={
                        isLastOne
                          ? 'At least 1 NGO must remain selected'
                          : `Toggle ${ngo.ngoName}`
                      }
                      onClick={() => toggleNgo(ngo.ngoId)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-[background-color,border-color,color,transform] duration-150 focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 focus-visible:outline-none ${
                        isLastOne ? 'cursor-default' : 'cursor-pointer active:scale-[0.96]'
                      } ${
                        isActive
                          ? 'bg-[#FCFBF8] text-[#181D24] border-[#181D24]/30 shadow-2xs'
                          : 'bg-[#EEEAE0]/70 text-[#646058] border-[#E3DDD0] hover:text-[#181D24] hover:bg-[#EEEAE0]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: isActive ? ngoColor : '#A8A29E' }}
                      />
                      <span>{ngo.ngoName.replace(' Foundation', '')}</span>
                      {isActive && <Check size={12} strokeWidth={2.5} className="text-[#181D24]" />}
                    </button>
                  );
                })}
              </div>

              {/* Vertical Multi-Select Chips */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Select Verticals">
                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#646058] mr-1">
                  Verticals:
                </span>
                {verticals.map((v) => {
                  const isActive = selectedVerticalIds.includes(v.id);
                  const isLastOne = isActive && selectedVerticalIds.length === 1;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={isActive}
                      disabled={isLastOne}
                      title={isLastOne ? 'At least 1 vertical must remain selected' : `Toggle ${v.name}`}
                      onClick={() => toggleVertical(v.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-[background-color,border-color,color,transform] duration-150 focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 focus-visible:outline-none ${
                        isLastOne ? 'cursor-default' : 'cursor-pointer active:scale-[0.96]'
                      } ${
                        isActive
                          ? 'bg-[#FCFBF8] text-[#181D24] border-[#181D24]/30 shadow-2xs'
                          : 'bg-[#EEEAE0]/70 text-[#646058] border-[#E3DDD0] hover:text-[#181D24] hover:bg-[#EEEAE0]'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full flex-shrink-0"
                        style={{ backgroundColor: isActive ? v.accentHex : '#A8A29E' }}
                      />
                      <span>{v.name}</span>
                      {isActive && <Check size={12} strokeWidth={2.5} className="text-[#181D24]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Group: 3-Way Math Lens + Sort Toggle */}
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {/* 3-Way Math Lens */}
              <div
                role="group"
                aria-label="Math Lens"
                className="inline-flex items-center bg-[#EEEAE0] p-0.5 rounded-xl border border-[#E3DDD0] max-w-full overflow-x-auto no-scrollbar"
              >
                {(
                  [
                    { id: 'm0_m6', label: 'M0 → M6 Change' },
                    { id: 'net_lift', label: 'Net Lift vs. Control' },
                    { id: 'cost_per_success', label: '₹ per Success' },
                  ] as const
                ).map((lens) => {
                  const active = mathLens === lens.id;
                  return (
                    <button
                      key={lens.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMathLens(lens.id)}
                      className={`relative px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap cursor-pointer transition-[color,transform] duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 focus-visible:outline-none ${
                        active ? 'text-white' : 'text-[#646058] hover:text-[#181D24]'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="vertical-math-lens-pill"
                          className="absolute inset-0 bg-[#0B4A7D] rounded-lg shadow-2xs z-0"
                          transition={{ type: 'spring', duration: 0.35, bounce: 0 }}
                        />
                      )}
                      <span className="relative z-10">{lens.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Sort Toggle */}
              {!isSingleNgoMode && (
                <div
                  role="group"
                  aria-label="Sort NGOs By"
                  className="inline-flex items-center bg-[#EEEAE0] p-0.5 rounded-xl border border-[#E3DDD0]"
                >
                  <button
                    type="button"
                    aria-pressed={sortMode === 'biggest_delta'}
                    onClick={() => setSortMode('biggest_delta')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-[0.96] ${
                      sortMode === 'biggest_delta'
                        ? 'bg-[#FCFBF8] text-[#181D24] shadow-2xs'
                        : 'text-[#646058] hover:text-[#181D24]'
                    }`}
                  >
                    {mathLens === 'cost_per_success' ? 'Lowest ₹/Grad' : 'Biggest Δ'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={sortMode === 'highest_m6'}
                    onClick={() => setSortMode('highest_m6')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-[0.96] ${
                      sortMode === 'highest_m6'
                        ? 'bg-[#FCFBF8] text-[#181D24] shadow-2xs'
                        : 'text-[#646058] hover:text-[#181D24]'
                    }`}
                  >
                    Highest M6
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Row 2: 4 Cascading "Data-Behind" Filters + Utility Actions */}
          <div className="pt-3 border-t border-[#E3DDD0] flex flex-col xl:flex-row xl:items-center justify-between gap-2 min-w-0">
            {/* Cascading Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-1.5 min-w-0">
              <span className="hidden lg:inline-flex items-center gap-1 text-[11px] font-semibold text-[#646058] mr-0.5">
                <SlidersHorizontal size={12} />
                <span>Slice:</span>
              </span>

              {/* Filter 1: District / Branch */}
              <div className="relative min-w-0">
                <select
                  aria-label="Filter by District or Branch"
                  value={branchFilter}
                  onChange={(e) => setBranchFilter(e.target.value)}
                  className="w-full lg:w-auto lg:max-w-[148px] truncate appearance-none pl-2.5 pr-6 py-1.5 bg-[#F6F3EC] hover:bg-[#EEEAE0] border border-[#E3DDD0] rounded-lg text-xs font-medium text-[#181D24] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 cursor-pointer"
                >
                  <option value="all">All Branches</option>
                  {branchOptions.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.branchName} ({b.womenCount.toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[#646058]"
                />
              </div>

              {/* Filter 2: Centre (cascades from branchFilter) */}
              <div className="relative min-w-0">
                <select
                  aria-label="Filter by Operational Centre"
                  value={centreFilter}
                  onChange={(e) => setCentreFilter(e.target.value)}
                  className="w-full lg:w-auto lg:max-w-[146px] truncate appearance-none pl-2.5 pr-6 py-1.5 bg-[#F6F3EC] hover:bg-[#EEEAE0] border border-[#E3DDD0] rounded-lg text-xs font-medium text-[#181D24] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 cursor-pointer"
                >
                  <option value="all">All Centres ({centreOptions.length})</option>
                  {centreOptions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.centreName} · {c.district}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[#646058]"
                />
              </div>

              {/* Filter 3: Starting Income (M0) */}
              <div className="relative min-w-0">
                <select
                  aria-label="Filter by Starting Income Band (M0)"
                  value={m0BandFilter}
                  onChange={(e) => setM0BandFilter(e.target.value)}
                  className="w-full lg:w-auto lg:max-w-[140px] truncate appearance-none pl-2.5 pr-6 py-1.5 bg-[#F6F3EC] hover:bg-[#EEEAE0] border border-[#E3DDD0] rounded-lg text-xs font-medium text-[#181D24] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 cursor-pointer"
                >
                  <option value="all">M0 Income: All</option>
                  {m0BandOptions.map((band) => (
                    <option key={band} value={band}>
                      {band}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[#646058]"
                />
              </div>

              {/* Filter 4: Trade / Cohort */}
              <div className="relative min-w-0">
                <select
                  aria-label="Filter by Trade or Cohort"
                  value={tradeFilter}
                  onChange={(e) => setTradeFilter(e.target.value)}
                  className="w-full lg:w-auto lg:max-w-[154px] truncate appearance-none pl-2.5 pr-6 py-1.5 bg-[#F6F3EC] hover:bg-[#EEEAE0] border border-[#E3DDD0] rounded-lg text-xs font-medium text-[#181D24] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 cursor-pointer"
                >
                  <option value="all">Trades / Cohorts: All</option>
                  {tradeOptions.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={12}
                  className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none text-[#646058]"
                />
              </div>

              {/* Reset Link (Visible only when filters are active) */}
              {hasActiveCascadingFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#B42318] hover:underline cursor-pointer active:scale-[0.96]"
                >
                  <RotateCcw size={12} />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Right Utility Actions */}
            <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
              <button
                type="button"
                onClick={onOpenSimulator}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E3DDD0] bg-[#F6F3EC] hover:bg-[#EEEAE0] hover:border-[#0B4A7D] text-xs font-semibold text-[#181D24] transition-[background-color,border-color,transform] duration-150 cursor-pointer active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25"
              >
                <span>Open in FY26 Simulator</span>
                <ArrowRight size={13} className="text-[#0B4A7D]" />
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0B4A7D] bg-[#0B4A7D] hover:bg-[#083A63] text-xs font-semibold text-white transition-[background-color,transform] duration-150 cursor-pointer active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25"
              >
                <Download size={13} />
                <span>Export Slice (.csv)</span>
              </button>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* LAYER 2: ADAPTIVE VISUAL COMPARISON STAGE (ZERO AI PROSE)              */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {isSingleNgoMode && activeSingleNgoMeta ? (
          /* ── SINGLE-NGO BEFORE → AFTER 3-COLUMN SCORECARD ── */
          <section
            aria-label={`${activeSingleNgoMeta.ngoName} Single NGO Scorecard`}
            className="space-y-4"
          >
            {/* Active Single NGO Strip Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: resolveNgoColor(activeSingleNgoMeta.ngoId) }}
                />
                <h2 className="font-narrative text-xl font-medium text-[#181D24]">
                  {activeSingleNgoMeta.ngoName} — Before (M0) → After (M6) Scorecard
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#EEEAE0] border border-[#E3DDD0] text-[11px] font-semibold text-[#646058]">
                  {activeSingleNgoMeta.districtLabel} · {activeSingleNgoMeta.womenCount.toLocaleString('en-IN')} women
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedNgoIds(availableNgos.map((n) => n.ngoId))}
                className="text-xs font-semibold text-[#0B4A7D] hover:underline cursor-pointer"
              >
                + Select All {availableNgos.length} NGOs to Compare Head-to-Head
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {visibleVerticals.map((vertical) => {
                const ngoData = vertical.ngoMetrics.find(
                  (n) => n.ngoId === activeSingleNgoMeta.ngoId
                );
                if (!ngoData) return null;

                const color = resolveNgoColor(ngoData.ngoId);
                const netDelta = ngoData.m6 - ngoData.m0;
                const pctDelta =
                  vertical.unit === '₹/mo'
                    ? Math.round((netDelta / ngoData.m0) * 100)
                    : netDelta;
                const vsAvgDiff = ngoData.m6 - ngoData.portfolioAvgM6;
                const vsAvgPositive = vsAvgDiff >= 0;

                const span = vertical.domainMax - vertical.domainMin || 1;
                const m0WidthPct = Math.max(
                  0,
                  Math.min(100, ((ngoData.m0 - vertical.domainMin) / span) * 100)
                );
                const gainWidthPct = Math.max(
                  0,
                  Math.min(100 - m0WidthPct, (netDelta / span) * 100)
                );
                const avgPosPct = Math.max(
                  0,
                  Math.min(100, ((ngoData.portfolioAvgM6 - vertical.domainMin) / span) * 100)
                );

                return (
                  <article
                    key={vertical.id}
                    className="bg-[#FCFBF8] border border-[#E3DDD0] rounded-2xl p-5 flex flex-col justify-between space-y-5 shadow-xs"
                  >
                    {/* Top: Header + M0 -> M6 Big Numbers */}
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2 border-b border-[#E3DDD0] pb-2.5">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: vertical.accentHex }}
                            />
                            <h3 className="font-narrative text-lg font-medium text-[#181D24]">
                              {vertical.name}
                            </h3>
                          </div>
                          <span className="text-[11px] text-[#646058] block mt-0.5">
                            {vertical.metricTitle}
                          </span>
                        </div>

                        {/* Portfolio Avg Diff Numeric Badge */}
                        <span
                          className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums border ${
                            vsAvgPositive
                              ? 'bg-[#E8F3EC] text-[#2E6B4E] border-[#2E6B4E]/30'
                              : 'bg-[#FCECEB] text-[#B42318] border-[#B42318]/30'
                          }`}
                        >
                          {vsAvgPositive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                          <span>
                            {formatMetricValue(vsAvgDiff, vertical.unit === '₹/mo' ? '₹/mo' : 'pts', true)} vs Avg
                          </span>
                        </span>
                      </div>

                      {/* M0 -> M6 Large Typography Row */}
                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <div className="flex items-baseline gap-2">
                          <div>
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#646058] block">
                              Before (M0)
                            </span>
                            <span className="text-xl font-semibold text-[#646058] tabular-nums">
                              {formatMetricValue(ngoData.m0, vertical.unit)}
                            </span>
                          </div>
                          <span className="text-[#8C8479] font-medium">→</span>
                          <div>
                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#646058] block">
                              After (M6)
                            </span>
                            <span className="text-2xl font-bold text-[#181D24] tabular-nums">
                              {formatMetricValue(ngoData.m6, vertical.unit)}
                            </span>
                          </div>
                        </div>

                        <span
                          className="px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums"
                          style={{
                            backgroundColor: `${color}15`,
                            color: color,
                          }}
                        >
                          {vertical.unit === '₹/mo'
                            ? `+₹${netDelta.toLocaleString('en-IN')} (+${pctDelta}%)`
                            : `+${netDelta} pts`}
                        </span>
                      </div>

                      {/* Middle: Stacked Growth Bar (Warm Sand M0 + NGO Color Gain + Avg Tick) */}
                      <div className="pt-2 space-y-1.5">
                        <div className="relative h-5 bg-[#F6F3EC] rounded-lg border border-[#E3DDD0] overflow-visible">
                          {/* M0 Warm Sand Base */}
                          <div
                            className="absolute inset-y-0 left-0 bg-[#E3DDD0] rounded-l-lg transition-[width] duration-300 ease-out"
                            style={{ width: `${m0WidthPct}%` }}
                          />
                          {/* M6 Net Gain Fill */}
                          <div
                            className="absolute inset-y-0 rounded-r-md transition-[left,width] duration-300 ease-out"
                            style={{
                              left: `${m0WidthPct}%`,
                              width: `${gainWidthPct}%`,
                              backgroundColor: color,
                            }}
                          />
                          {/* Portfolio Avg Tick */}
                          <div
                            className="absolute -top-1.5 -bottom-1.5 w-0.5 bg-[#181D24]/70 z-10"
                            style={{ left: `${avgPosPct}%` }}
                            title={`Portfolio Avg: ${formatMetricValue(ngoData.portfolioAvgM6, vertical.unit)}`}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-[#646058] tabular-nums">
                          <span>M0 Base ({formatMetricValue(ngoData.m0, vertical.unit)})</span>
                          <span className="font-semibold text-[#181D24]">
                            Portfolio Avg: {formatMetricValue(ngoData.portfolioAvgM6, vertical.unit)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom: All Granular Sub-Metrics */}
                    <div className="pt-3 border-t border-[#E3DDD0] space-y-2">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#646058] block">
                        Granular Sub-Metrics (M0 → M6)
                      </span>
                      <div className="divide-y divide-[#E3DDD0]/70 text-xs">
                        {ngoData.subMetrics.map((sm) => {
                          const smDelta = sm.m6 - sm.m0;
                          const isGood = sm.lowerIsBetter ? smDelta <= 0 || sm.m6 <= 8 : smDelta >= 0;
                          return (
                            <div
                              key={sm.id}
                              className="py-1.5 flex items-center justify-between gap-2"
                            >
                              <span className="text-[#48443D] truncate">{sm.label}</span>
                              <div className="flex items-center gap-2 flex-shrink-0 tabular-nums">
                                <span className="text-[#646058] text-[11px]">
                                  {sm.m0 === 0 && sm.unit === '₹/mo'
                                    ? 'Control base'
                                    : formatMetricValue(sm.m0, sm.unit)}{' '}
                                  → <strong className="text-[#181D24]">{formatMetricValue(sm.m6, sm.unit)}</strong>
                                </span>
                                <span
                                  className={`text-[11px] font-bold px-1.5 py-0.2 rounded ${
                                    isGood
                                      ? 'bg-[#E8F3EC] text-[#2E6B4E]'
                                      : 'bg-[#FCECEB] text-[#B42318]'
                                  }`}
                                >
                                  {sm.lowerIsBetter
                                    ? `${sm.m6}%`
                                    : formatMetricValue(smDelta, sm.unit === '%' ? 'pts' : sm.unit, true)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ) : (
          /* ── HEAD-TO-HEAD CONNECTED DUMBBELL MODE (2–4 NGOs SELECTED) ── */
          <section aria-label="Head-to-Head Vertical Comparison" className="space-y-4">
            {visibleVerticals.map((vertical) => {
              const sortedRows = getSortedNgoRows(vertical);
              const targetVal = targetGates[vertical.id] ?? vertical.defaultTargetGate;
              const isExpanded = !!expandedSubMetrics[vertical.id];

              // Axis Domain depending on active Math Lens
              let axisMin = vertical.domainMin;
              let axisMax = vertical.domainMax;
              if (mathLens === 'net_lift') {
                axisMin = 0;
                axisMax = vertical.unit === '₹/mo' ? 1600 : 50;
              } else if (mathLens === 'cost_per_success') {
                axisMin = 0;
                axisMax = 11000;
              }

              const span = axisMax - axisMin || 1;
              const controlLeftPct = Math.max(
                0,
                Math.min(100, ((vertical.controlAvgM6 - axisMin) / span) * 100)
              );
              const activeGateValue =
                mathLens === 'cost_per_success' ? vertical.defaultCostCap : targetVal;
              const targetLeftPct = Math.max(
                0,
                Math.min(100, ((activeGateValue - axisMin) / span) * 100)
              );

              return (
                <article
                  key={vertical.id}
                  className="bg-[#FCFBF8] border border-[#E3DDD0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
                >
                  {/* Vertical Card Header: Title + Interactive Target Gate Slider + Sub-Metrics Toggle */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E3DDD0] pb-3.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full flex-shrink-0"
                          style={{ backgroundColor: vertical.accentHex }}
                        />
                        <h2 className="font-narrative text-xl font-medium text-[#181D24]">
                          {vertical.name}
                        </h2>
                        <span className="px-2 py-0.5 rounded-md bg-[#EEEAE0] border border-[#E3DDD0] text-[11px] font-semibold text-[#646058]">
                          {mathLens === 'm0_m6'
                            ? vertical.metricTitle
                            : mathLens === 'net_lift'
                            ? `Extra Lift Above Control Group (${vertical.unit})`
                            : 'Grant Cost per Successful Graduate (₹)'}
                        </span>
                      </div>
                    </div>

                    {/* Right: Interactive Target Gate Slider + Sub-Metrics Button */}
                    <div className="flex flex-wrap items-center gap-3">
                      {mathLens === 'm0_m6' && (
                        <div className="flex items-center gap-2.5 bg-[#F6F3EC] border border-[#E3DDD0] rounded-xl px-3 py-1.5">
                          <label
                            htmlFor={`target-slider-${vertical.id}`}
                            className="text-xs font-semibold text-[#181D24] whitespace-nowrap tabular-nums"
                          >
                            Target Gate:{' '}
                            <span style={{ color: vertical.accentHex }}>
                              {formatMetricValue(targetVal, vertical.unit)}
                            </span>
                          </label>
                          <input
                            id={`target-slider-${vertical.id}`}
                            type="range"
                            min={vertical.targetMin}
                            max={vertical.targetMax}
                            step={vertical.targetStep}
                            value={targetVal}
                            onChange={(e) =>
                              setTargetGates((prev) => ({
                                ...prev,
                                [vertical.id]: Number(e.target.value),
                              }))
                            }
                            aria-label={`Target gate threshold for ${vertical.name}`}
                            className="w-24 sm:w-28 accent-[#181D24] cursor-pointer"
                          />
                        </div>
                      )}

                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() =>
                          setExpandedSubMetrics((prev) => ({
                            ...prev,
                            [vertical.id]: !prev[vertical.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E3DDD0] bg-[#FCFBF8] hover:bg-[#EEEAE0] text-xs font-semibold text-[#181D24] transition-[background-color,transform] duration-150 cursor-pointer active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25"
                      >
                        <span>Unpack Sub-Metrics</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Top Reference Legend Strip (Collision-free at any Target Slider value) */}
                  {mathLens === 'm0_m6' && (
                    <div className="hidden md:grid md:grid-cols-12 items-center text-[11px] text-[#646058] px-1">
                      <div className="col-span-3 font-medium">Partner &amp; Context</div>
                      <div className="col-span-6 flex items-center justify-between gap-2 px-1">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#646058] tabular-nums">
                          <span className="inline-block w-3 border-t-2 border-dashed border-[#8C8479]" />
                          <span>{vertical.controlLabel}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#181D24] tabular-nums">
                          <span className="inline-block w-3 border-t-2 border-dashed border-[#181D24]" />
                          <span>Target: {formatMetricValue(targetVal, vertical.unit)}</span>
                        </span>
                      </div>
                      <div className="col-span-3 text-right font-medium">M0 → M6 (Net Δ)</div>
                    </div>
                  )}

                  {/* Connected Dumbbell / Horizontal Comparison Rows */}
                  <div className="space-y-3">
                    {sortedRows.map((row) => {
                      const color = resolveNgoColor(row.ngoId);
                      const netDelta = row.m6 - row.m0;
                      const pctJump = Math.round((netDelta / (row.m0 || 1)) * 100);
                      const belowTarget = mathLens === 'm0_m6' && row.m6 < targetVal;
                      const gateDiff = row.m6 - targetVal;
                      const aboveCostCap =
                        mathLens === 'cost_per_success' &&
                        row.costPerSuccess > vertical.defaultCostCap;

                      // Positions on track (%)
                      const m0Pct = Math.max(0, Math.min(100, ((row.m0 - axisMin) / span) * 100));
                      const m6Pct = Math.max(0, Math.min(100, ((row.m6 - axisMin) / span) * 100));
                      const barLeft = Math.min(m0Pct, m6Pct);
                      const barWidth = Math.max(1.5, Math.abs(m6Pct - m0Pct));

                      const lensBarWidthPct =
                        mathLens === 'net_lift'
                          ? Math.max(2, Math.min(100, (row.netLiftVsControl / span) * 100))
                          : mathLens === 'cost_per_success'
                          ? Math.max(2, Math.min(100, (row.costPerSuccess / span) * 100))
                          : 0;

                      return (
                        <div
                          key={row.ngoId}
                          className="p-3 rounded-xl bg-[#F6F3EC]/70 border border-[#E3DDD0]/80 hover:border-[#D5CEC0] transition-colors grid grid-cols-1 md:grid-cols-12 items-center gap-3"
                        >
                          {/* Column 1: NGO Name & Area Tag (Desktop 3 cols, Mobile header + delta) */}
                          <div className="md:col-span-3 flex items-center justify-between gap-2 min-w-0">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                  style={{ backgroundColor: color }}
                                />
                                <span className="font-semibold text-xs text-[#181D24] truncate">
                                  {row.ngoName}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 pl-4.5">
                                <span className="px-1.5 py-0.2 rounded bg-[#EEEAE0] border border-[#E3DDD0] text-[10px] font-medium text-[#646058]">
                                  {row.areaType}
                                </span>
                                <span className="text-[10px] text-[#646058] truncate">
                                  {row.womenCount.toLocaleString('en-IN')} women
                                </span>
                              </div>
                            </div>

                            {/* Mobile-Only Quick Delta */}
                            <div className="md:hidden text-right tabular-nums flex-shrink-0">
                              <span
                                className="px-2 py-0.5 rounded-md text-xs font-bold block"
                                style={{ backgroundColor: `${color}15`, color }}
                              >
                                {mathLens === 'm0_m6'
                                  ? vertical.unit === '₹/mo'
                                    ? `+₹${netDelta.toLocaleString('en-IN')} (+${pctJump}%)`
                                    : `+${netDelta} pts`
                                  : mathLens === 'net_lift'
                                  ? `+${formatMetricValue(row.netLiftVsControl, vertical.unit === '₹/mo' ? '₹/mo' : 'pts')}`
                                  : `₹${row.costPerSuccess.toLocaleString('en-IN')}`}
                              </span>
                            </div>
                          </div>

                          {/* Column 2: Full Responsive Track (Connected Dumbbell or Metric Bar) */}
                          <div className="md:col-span-6 relative h-8 flex items-center px-1">
                            {/* Track Baseline Rail */}
                            <div className="w-full h-1.5 bg-[#E3DDD0]/70 rounded-full relative">
                              {mathLens === 'm0_m6' ? (
                                <>
                                  {/* Control Group Dashed Vertical Line */}
                                  <div
                                    className="absolute -top-3.5 -bottom-3.5 w-0 border-l-2 border-dashed border-[#8C8479]/70 z-0 pointer-events-none"
                                    style={{ left: `${controlLeftPct}%` }}
                                    title={vertical.controlLabel}
                                  />

                                  {/* Target Gate Solid/Dashed Vertical Line */}
                                  <div
                                    className="absolute -top-3.5 -bottom-3.5 w-0 border-l-2 border-dashed border-[#181D24] z-10 pointer-events-none"
                                    style={{ left: `${targetLeftPct}%` }}
                                    title={`Target Gate: ${formatMetricValue(targetVal, vertical.unit)}`}
                                  />

                                  {/* Connecting Bar (M0 -> M6) */}
                                  <div
                                    className="absolute top-1/2 -translate-y-1/2 h-2 rounded-full z-10 transition-[left,width] duration-300 ease-out"
                                    style={{
                                      left: `${barLeft}%`,
                                      width: `${barWidth}%`,
                                      backgroundColor: color,
                                    }}
                                  />

                                  {/* Hollow M0 Circle */}
                                  <div
                                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#FCFBF8] border-2 z-20 transition-[left] duration-300 ease-out"
                                    style={{ left: `${m0Pct}%`, borderColor: color }}
                                    title={`M0 Starting: ${formatMetricValue(row.m0, vertical.unit)}`}
                                  />

                                  {/* Solid M6 Circle */}
                                  <div
                                    className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-[#FCFBF8] shadow-xs z-20 transition-[left] duration-300 ease-out"
                                    style={{ left: `${m6Pct}%`, backgroundColor: color }}
                                    title={`M6 Outcome: ${formatMetricValue(row.m6, vertical.unit)}`}
                                  />
                                </>
                              ) : (
                                <>
                                  {mathLens === 'cost_per_success' && (
                                    <div
                                      className="absolute -top-3.5 -bottom-3.5 w-0 border-l-2 border-dashed border-[#181D24] z-10 pointer-events-none"
                                      style={{ left: `${targetLeftPct}%` }}
                                      title={`Cap: ₹${vertical.defaultCostCap.toLocaleString('en-IN')}`}
                                    />
                                  )}
                                  <div
                                    className="absolute top-1/2 -translate-y-1/2 left-0 h-3 rounded-full z-10 transition-[width] duration-300 ease-out"
                                    style={{
                                      width: `${lensBarWidthPct}%`,
                                      backgroundColor: color,
                                    }}
                                  />
                                </>
                              )}
                            </div>
                          </div>

                          {/* Column 3: Before → After + Numeric Delta + Target Gap Pill + Drill */}
                          <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-2 tabular-nums">
                            <div className="text-left md:text-right">
                              {mathLens === 'm0_m6' ? (
                                <div className="flex items-center md:justify-end gap-1.5 text-xs">
                                  <span className="text-[#646058]">
                                    {formatMetricValue(row.m0, vertical.unit)}
                                  </span>
                                  <span className="text-[#8C8479]">→</span>
                                  <strong className="text-[#181D24]">
                                    {formatMetricValue(row.m6, vertical.unit)}
                                  </strong>
                                </div>
                              ) : mathLens === 'net_lift' ? (
                                <div className="text-xs font-bold text-[#181D24]">
                                  Net Lift:{' '}
                                  <span style={{ color }}>
                                    +{formatMetricValue(
                                      row.netLiftVsControl,
                                      vertical.unit === '₹/mo' ? '₹/mo' : 'pts'
                                    )}
                                  </span>
                                </div>
                              ) : (
                                <div className="text-xs font-bold text-[#181D24]">
                                  Cost/Success:{' '}
                                  <span style={{ color }}>
                                    ₹{row.costPerSuccess.toLocaleString('en-IN')}
                                  </span>
                                </div>
                              )}

                              <div className="flex items-center md:justify-end gap-1.5 mt-0.5">
                                {mathLens === 'm0_m6' && (
                                  <span
                                    className="hidden md:inline-block px-1.5 py-0.2 rounded text-[11px] font-bold"
                                    style={{ backgroundColor: `${color}15`, color }}
                                  >
                                    {vertical.unit === '₹/mo'
                                      ? `+₹${netDelta.toLocaleString('en-IN')} (+${pctJump}%)`
                                      : `+${netDelta} pts`}
                                  </span>
                                )}

                                {belowTarget && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#FCECEB] border border-[#B42318]/30 text-[#B42318] text-[10px] font-bold">
                                    {formatMetricValue(
                                      gateDiff,
                                      vertical.unit === '₹/mo' ? '₹/mo' : 'pts'
                                    )}{' '}
                                    gate
                                  </span>
                                )}

                                {aboveCostCap && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-[#FCECEB] border border-[#B42318]/30 text-[#B42318] text-[10px] font-bold">
                                    +₹{(row.costPerSuccess - vertical.defaultCostCap).toLocaleString('en-IN')} over
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Drill Button */}
                            <button
                              type="button"
                              onClick={() => handleDrillIntoNgo(row.ngoId)}
                              aria-label={`Drill into ${row.ngoName} data`}
                              className="px-2 py-1 rounded-lg border border-[#E3DDD0] bg-[#FCFBF8] hover:border-[#0B4A7D] hover:text-[#0B4A7D] text-[11px] font-semibold text-[#646058] transition-[border-color,color,transform] duration-150 cursor-pointer active:scale-[0.96] whitespace-nowrap"
                            >
                              Drill →
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Expandable Sub-Metrics Matrix Drawer (Per Vertical) */}
                  <AnimatePresence initial={false}>
                    {isExpanded && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                        className="pt-3 border-t border-[#E3DDD0] overflow-x-auto"
                      >
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-[#EEEAE0]/70 text-[#646058] text-[10px] uppercase tracking-wider font-bold border-b border-[#E3DDD0]">
                              <th className="py-2 px-3">Sub-Metric</th>
                              {sortedRows.map((ngo) => (
                                <th key={ngo.ngoId} className="py-2 px-3 text-right">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      className="w-2 h-2 rounded-full"
                                      style={{ backgroundColor: resolveNgoColor(ngo.ngoId) }}
                                    />
                                    <span>{ngo.ngoName.replace(' Foundation', '')}</span>
                                  </span>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E3DDD0]/70">
                            {(sortedRows[0]?.subMetrics || []).map((smTemplate, idx) => (
                              <tr key={smTemplate.id} className="hover:bg-[#F6F3EC]/50">
                                <td className="py-2 px-3 font-medium text-[#181D24]">
                                  {smTemplate.label}
                                </td>
                                {sortedRows.map((ngo) => {
                                  const sm = ngo.subMetrics[idx];
                                  if (!sm) return <td key={ngo.ngoId} className="py-2 px-3 text-right">—</td>;
                                  const delta = sm.m6 - sm.m0;
                                  return (
                                    <td key={ngo.ngoId} className="py-2 px-3 text-right tabular-nums">
                                      <span className="text-[#646058] text-[11px]">
                                        {sm.m0 === 0 && sm.unit === '₹/mo'
                                          ? 'Ctrl'
                                          : formatMetricValue(sm.m0, sm.unit)}{' '}
                                        →{' '}
                                        <strong className="text-[#181D24]">
                                          {formatMetricValue(sm.m6, sm.unit)}
                                        </strong>
                                      </span>
                                      <span
                                        className={`ml-1.5 text-[10px] font-bold ${
                                          sm.lowerIsBetter
                                            ? sm.m6 <= 8
                                              ? 'text-[#2E6B4E]'
                                              : 'text-[#B42318]'
                                            : delta >= 0
                                            ? 'text-[#2E6B4E]'
                                            : 'text-[#B42318]'
                                        }`}
                                      >
                                        ({sm.lowerIsBetter
                                          ? `${sm.m6}%`
                                          : formatMetricValue(delta, sm.unit === '%' ? 'pts' : sm.unit, true)})
                                      </span>
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </article>
              );
            })}
          </section>
        )}

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* LAYER 3: INTERACTIVE 4-LEVEL UNDERLYING DATA EXPLORER                  */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <section
          ref={explorerRef}
          aria-label="Underlying Data Explorer"
          className="bg-[#FCFBF8] border border-[#E3DDD0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs"
        >
          {/* Header & Level Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#E3DDD0] pb-3.5">
            <div>
              <h2 className="font-narrative text-xl font-medium text-[#181D24]">
                Underlying Cohort &amp; Branch Ledger
              </h2>
              <p className="text-xs text-[#646058] mt-0.5 tabular-nums">
                Reconciled {program === 'micro-skilling' ? '28,400 Micro-Skilling' : '14,450 Women Literacy'} cohorts across district branches, centres, trades, and DPDP-tokenized beneficiaries.
              </p>
            </div>

            {/* Active Drill Focus Pill */}
            {drillNgoFocus && (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E7F0F7] border border-[#0B4A7D]/25 text-xs font-semibold text-[#0B4A7D]">
                <span>
                  Focused Partner:{' '}
                  {availableNgos.find((n) => n.ngoId === drillNgoFocus)?.ngoName}
                </span>
                <button
                  type="button"
                  onClick={() => setDrillNgoFocus(null)}
                  aria-label="Clear focused partner filter"
                  className="p-0.5 rounded-full hover:bg-[#0B4A7D]/10 cursor-pointer"
                >
                  <X size={12} />
                </button>
              </div>
            )}
          </div>

          {/* 4-Level Breadcrumb Tab Strip */}
          <div
            role="tablist"
            aria-label="Data Explorer Hierarchy Levels"
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
          >
            {(
              [
                {
                  lvl: 1 as DrillLevel,
                  label: `1. Districts & Branches (${filteredLevel1Branches.length})`,
                },
                {
                  lvl: 2 as DrillLevel,
                  label: `2. Operational Centres (${filteredLevel2Centres.length})`,
                },
                {
                  lvl: 3 as DrillLevel,
                  label: `3. Trade & M0 Tiers (${filteredLevel3Slices.length})`,
                },
                {
                  lvl: 4 as DrillLevel,
                  label: `4. Sampled Women (DPDP) (${filteredLevel4Women.length})`,
                },
              ] as const
            ).map((tab, idx) => {
              const isActive = drillLevel === tab.lvl;
              return (
                <React.Fragment key={tab.lvl}>
                  {idx > 0 && <span className="text-[#A8A29E] text-xs select-none">›</span>}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setDrillLevel(tab.lvl);
                      setSortCol('womenCount');
                    }}
                    className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-[color,transform] duration-150 active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25 focus-visible:outline-none ${
                      isActive ? 'text-white' : 'text-[#646058] hover:text-[#181D24] hover:bg-[#EEEAE0]'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="drilldown-level-tab"
                        className="absolute inset-0 bg-[#181D24] rounded-lg shadow-2xs z-0"
                        transition={{ type: 'spring', duration: 0.35, bounce: 0 }}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          {/* ── TABLE CONTAINER (Horizontal scroll on narrow screens) ── */}
          <div className="overflow-x-auto rounded-xl border border-[#E3DDD0]">
            {drillLevel === 1 && (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F3EC] border-b border-[#E3DDD0] text-[#646058] text-[10px] uppercase tracking-wider font-bold">
                    <th className="py-2.5 px-3">District / Branch</th>
                    <th className="py-2.5 px-3">Area</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('womenCount')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>Women</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('v1M6')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>{verticals[0]?.name} (M0→M6)</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('v2M6')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>{verticals[1]?.name} (M0→M6)</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('v3M6')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>{verticals[2]?.name} (M0→M6)</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('costPerSuccess')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>₹ / Grad</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-center">Audit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD0]">
                  {filteredLevel1Branches.map((row) => {
                    const color = resolveNgoColor(row.ngoId, row.districtName);
                    const v1Unit = verticals[0]?.unit ?? '₹/mo';
                    return (
                      <tr
                        key={row.id}
                        onClick={() => {
                          setBranchFilter(row.id);
                          setDrillLevel(2);
                        }}
                        className="hover:bg-[#F6F3EC] transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <div>
                              <span className="font-semibold text-[#181D24] group-hover:text-[#0B4A7D] block">
                                {row.branchName}
                              </span>
                              <span className="text-[10px] text-[#646058]">
                                {row.statusNote || 'Click row to inspect centres →'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#646058]">{row.areaType}</td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {row.womenCount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{formatMetricValue(row.v1M0, v1Unit)}</span>{' '}
                          →{' '}
                          <strong className="text-[#181D24]">{formatMetricValue(row.v1M6, v1Unit)}</strong>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{row.v2M0}%</span> →{' '}
                          <strong className={row.v2M6 < 60 ? 'text-[#B42318]' : 'text-[#181D24]'}>
                            {row.v2M6}%
                          </strong>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{row.v3M0}%</span> →{' '}
                          <strong className="text-[#181D24]">{row.v3M6}%</strong>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          ₹{row.costPerSuccess.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {row.statusFlag === 'flagged' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FCECEB] text-[#B42318] border border-[#B42318]/30 whitespace-nowrap">
                              <AlertTriangle size={10} /> Hold
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F3EC] text-[#2E6B4E] border border-[#2E6B4E]/30 whitespace-nowrap">
                              <ShieldCheck size={10} /> Clean
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {drillLevel === 2 && (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F3EC] border-b border-[#E3DDD0] text-[#646058] text-[10px] uppercase tracking-wider font-bold">
                    <th className="py-2.5 px-3">Operational Centre</th>
                    <th className="py-2.5 px-3">Field Officer</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('womenCount')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>Women</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">{verticals[0]?.name}</th>
                    <th className="py-2.5 px-3 text-right">{verticals[1]?.name}</th>
                    <th className="py-2.5 px-3 text-right">{verticals[2]?.name}</th>
                    <th className="py-2.5 px-3 text-right">Completion</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD0]">
                  {filteredLevel2Centres.map((c) => {
                    const color = resolveNgoColor(c.ngoId, c.district);
                    const v1Unit = verticals[0]?.unit ?? '₹/mo';
                    return (
                      <tr
                        key={c.id}
                        onClick={() => {
                          setCentreFilter(c.id);
                          setDrillLevel(4);
                        }}
                        className="hover:bg-[#F6F3EC] transition-colors cursor-pointer group"
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <div>
                              <span className="font-semibold text-[#181D24] group-hover:text-[#0B4A7D] block">
                                {c.centreName}
                              </span>
                              <span className="text-[10px] text-[#646058]">
                                {c.branchName} · Click for DPDP ledger →
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#48443D]">{c.fieldOfficer}</td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {c.womenCount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{formatMetricValue(c.v1M0, v1Unit)}</span>{' '}
                          →{' '}
                          <strong className="text-[#181D24]">{formatMetricValue(c.v1M6, v1Unit)}</strong>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{c.v2M0}%</span> →{' '}
                          <strong className={c.v2M6 < 60 ? 'text-[#B42318]' : 'text-[#181D24]'}>
                            {c.v2M6}%
                          </strong>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{c.v3M0}%</span> →{' '}
                          <strong className="text-[#181D24]">{c.v3M6}%</strong>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {c.completionPct}%
                        </td>
                        <td className="py-3 px-3 text-center">
                          {c.status === 'flagged' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FCECEB] text-[#B42318] border border-[#B42318]/30 whitespace-nowrap">
                              Flagged
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8F3EC] text-[#2E6B4E] border border-[#2E6B4E]/30 whitespace-nowrap">
                              Active
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {drillLevel === 3 && (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F3EC] border-b border-[#E3DDD0] text-[#646058] text-[10px] uppercase tracking-wider font-bold">
                    <th className="py-2.5 px-3">Partner &amp; District</th>
                    <th className="py-2.5 px-3">Trade / Cohort</th>
                    <th className="py-2.5 px-3">M0 Starting Band</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('womenCount')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>Women</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3 text-right">{verticals[0]?.name}</th>
                    <th className="py-2.5 px-3 text-right">{verticals[1]?.name}</th>
                    <th className="py-2.5 px-3 text-right">{verticals[2]?.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD0]">
                  {filteredLevel3Slices.map((s) => {
                    const color = resolveNgoColor(s.ngoId, s.district);
                    const v1Unit = verticals[0]?.unit ?? '₹/mo';
                    return (
                      <tr
                        key={s.id}
                        onClick={() => {
                          setTradeFilter(s.trade);
                          setM0BandFilter(s.m0Band);
                          setDrillLevel(4);
                        }}
                        className="hover:bg-[#F6F3EC] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <span className="font-semibold text-[#181D24]">
                              {s.ngoName} · {s.district}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-medium text-[#181D24]">{s.trade}</td>
                        <td className="py-3 px-3 text-[#646058] tabular-nums">{s.m0Band}</td>
                        <td className="py-3 px-3 text-right font-semibold tabular-nums">
                          {s.womenCount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{formatMetricValue(s.v1M0, v1Unit)}</span>{' '}
                          →{' '}
                          <strong className="text-[#181D24]">{formatMetricValue(s.v1M6, v1Unit)}</strong>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{s.v2M0}%</span> →{' '}
                          <strong className="text-[#181D24]">{s.v2M6}%</strong>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">{s.v3M0}%</span> →{' '}
                          <strong className="text-[#181D24]">{s.v3M6}%</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            {drillLevel === 4 && (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#F6F3EC] border-b border-[#E3DDD0] text-[#646058] text-[10px] uppercase tracking-wider font-bold">
                    <th className="py-2.5 px-3">Token ID (DPDP)</th>
                    <th className="py-2.5 px-3">NGO &amp; Centre</th>
                    <th className="py-2.5 px-3">Trade / Band</th>
                    <th className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleSortCol('netDelta')}
                        className="inline-flex items-center gap-1 hover:text-[#181D24] cursor-pointer"
                      >
                        <span>M0 → M6 (Net Δ)</span>
                        <ArrowUpDown size={11} />
                      </button>
                    </th>
                    <th className="py-2.5 px-3">Shop / Habit Status</th>
                    <th className="py-2.5 px-3 text-center">UPI</th>
                    <th className="py-2.5 px-3 text-center">Loan</th>
                    <th className="py-2.5 px-3 text-center">₹3k Buffer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD0]">
                  {filteredLevel4Women.map((w) => {
                    const color = resolveNgoColor(w.ngoId, w.district);
                    return (
                      <tr key={w.tokenId} className="hover:bg-[#F6F3EC]/70 transition-colors">
                        <td className="py-3 px-3 font-mono font-bold text-[#0B4A7D] tabular-nums">
                          {w.tokenId}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: color }}
                            />
                            <div>
                              <span className="font-semibold text-[#181D24] block">
                                {w.ngoName.replace(' Foundation', '')} · {w.district}
                              </span>
                              <span className="text-[10px] text-[#646058]">{w.centreName}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-medium text-[#181D24] block">{w.trade}</span>
                          <span className="text-[10px] text-[#646058] tabular-nums">{w.m0Band}</span>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <span className="text-[#646058]">
                            {formatMetricValue(w.m0Value, w.valueUnit)}
                          </span>{' '}
                          →{' '}
                          <strong className="text-[#181D24]">
                            {formatMetricValue(w.m6Value, w.valueUnit)}
                          </strong>
                          <span className="ml-1.5 text-[11px] font-bold text-[#2E6B4E]">
                            ({formatMetricValue(
                              w.netDelta,
                              w.valueUnit === '₹/mo' ? '₹/mo' : 'pts',
                              true
                            )})
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                              w.shopOrHabitStatus.includes('Paused') ||
                              w.shopOrHabitStatus.includes('Closed')
                                ? 'bg-[#FCECEB] text-[#B42318]'
                                : 'bg-[#E8F3EC] text-[#2E6B4E]'
                            }`}
                          >
                            {w.shopOrHabitStatus}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          {w.upiActive ? (
                            <span className="text-[#2E6B4E] font-bold">✓</span>
                          ) : (
                            <span className="text-[#8C8479]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {w.bankLoan ? (
                            <span className="text-[#2E6B4E] font-bold">✓</span>
                          ) : (
                            <span className="text-[#8C8479]">—</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          {w.emergencyReady ? (
                            <span className="text-[#2E6B4E] font-bold">✓</span>
                          ) : (
                            <span className="text-[#8C8479]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </MotionConfig>
  );
};
