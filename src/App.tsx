import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  FolderKanban,
  Building2,
  ShieldCheck,
  Search,
  Moon,
  Sun,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Printer,
  CheckCircle2,
  Check,
  CalendarCheck,
  Users,
  ClipboardList,
  Smartphone,
} from 'lucide-react';

import { ImpactStoreProvider } from './data/impactStore';
import { FunderPageBoundary } from './components/FunderPageBoundary';
import { useFocusScope } from './components/useFocusScope';
import { AS_OF } from './data/config';
import { useProgrammeData } from './components/programmes/useProgrammeData';
import { FiltersProvider, useFilters } from './state/filters';
import { ProgrammesContextBar, programmeTabs } from './components/ProgrammesContextBar';

function formatAsOfDisplay(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[(m - 1) % 12]} ${y}`;
}

const OperationsAudits = lazy(() => import('./pages/OperationsAudits').then(m => ({ default: m.OperationsAudits })));
const BaselineProfile = lazy(() => import('./pages/BaselineProfile').then(m => ({ default: m.BaselineProfile })));
const TrainingEarlySignals = lazy(() => import('./pages/TrainingEarlySignals').then(m => ({ default: m.TrainingEarlySignals })));
const IncomeChange = lazy(() => import('./pages/IncomeChange').then(m => ({ default: m.IncomeChange })));
const Entrepreneurship = lazy(() => import('./pages/Entrepreneurship').then(m => ({ default: m.Entrepreneurship })));
const DigitalAdoption = lazy(() => import('./pages/DigitalAdoption').then(m => ({ default: m.DigitalAdoption })));
const PrePostSummary = lazy(() => import('./pages/PrePostSummary').then(m => ({ default: m.PrePostSummary })));
const PulsePage = lazy(() => import('./pages/pulse/PulsePage').then(m => ({ default: m.PulsePage })));
const NGOPerformance = lazy(() => import('./pages/NGOPerformance').then(m => ({ default: m.NGOPerformance })));
const NgoErpConsole = lazy(() => import('./pages/NgoErpConsole').then(m => ({ default: m.NgoErpConsole })));
const FieldOfficerApp = lazy(() => import('./pages/FieldOfficerApp').then(m => ({ default: m.FieldOfficerApp })));

export type PerspectiveId = 'funder' | 'ngo_erp' | 'field_app';

export type ScreenId =
  | 'income' | 'entrepreneurship' | 'sustainability'
  | 'digital' | 'financial' | 'prepost'
  | 'ngo'
  | 'geographic'
  | 'operations' | 'baseline' | 'training' | 'training-outcome';

export type PillarId = 'pulse' | 'programmes' | 'ngo' | 'operations';

interface PillarNav {
  id: PillarId;
  label: string;
  icon: React.ElementType;
  defaultScreen: ScreenId;
}

const PILLARS: PillarNav[] = [
  { id: 'pulse',       label: 'Pulse',               icon: LayoutDashboard, defaultScreen: 'geographic' },
  { id: 'programmes',  label: 'Programmes',          icon: FolderKanban,    defaultScreen: 'income' },
  { id: 'ngo',         label: 'NGO Partners',        icon: Building2,       defaultScreen: 'ngo' },
  { id: 'operations',  label: 'NGO Health & Trust',  icon: ShieldCheck,     defaultScreen: 'operations' },
];

const OPERATIONS_TABS: { id: ScreenId; label: string }[] = [
  { id: 'operations', label: 'Flags and payments' },
  { id: 'training',   label: 'Training' },
  { id: 'baseline',   label: 'Intake baseline' },
];

const SEARCHABLE_ITEMS: { id: ScreenId; label: string; pillar: string }[] = [
  { id: 'geographic', label: 'Pulse', pillar: 'Pulse' },
  { id: 'income', label: 'Earnings and income', pillar: 'Programmes' },
  { id: 'entrepreneurship', label: 'Enterprise', pillar: 'Programmes' },
  { id: 'digital', label: 'Financial and digital', pillar: 'Programmes' },
  { id: 'prepost', label: 'Before and after', pillar: 'Programmes' },
  { id: 'ngo', label: 'NGO partners', pillar: 'NGO Partners' },
  { id: 'operations', label: 'Flags and payments', pillar: 'NGO Health & Trust' },
  { id: 'training', label: 'Training', pillar: 'NGO Health & Trust' },
  { id: 'baseline', label: 'Intake baseline', pillar: 'NGO Health & Trust' },
];

function getActivePillar(screenId: ScreenId): PillarId {
  if (screenId === 'geographic') return 'pulse';
  if (['income', 'entrepreneurship', 'sustainability', 'digital', 'financial', 'prepost'].includes(screenId)) {
    return 'programmes';
  }
  if (screenId === 'ngo') return 'ngo';
  if (['operations', 'baseline', 'training', 'training-outcome'].includes(screenId)) {
    return 'operations';
  }
  return 'pulse';
}

function useIsMobile(breakpoint = 1024) {
  const [isMobile, setIsMobile] = useState(() => window.innerWidth < breakpoint);
  useEffect(() => {
    const handler = () => setIsMobile(window.innerWidth < breakpoint);
    window.addEventListener('resize', handler);
    return () => window.removeEventListener('resize', handler);
  }, [breakpoint]);
  return isMobile;
}

const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[400px] bg-[#F7F9FA] w-full rounded-2xl border border-[#DCE3E7] p-12">
    <div className="flex flex-col items-center gap-3">
      <div className="w-8 h-8 border-2 border-[#0B4A7D] border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-sans text-[#5D6B72] ">Loading analytical models...</span>
    </div>
  </div>
);

function AppShell() {
  const isMobile = useIsMobile();
  const { screen, setScreen } = useFilters();
  const activeId = (screen as ScreenId) || 'geographic';
  const setActiveId = (id: ScreenId) => setScreen(id);
  const [sidebarOpen, setSidebarOpen] = useState(!isMobile);
  // Desktop only: the sidebar can narrow to a rail showing the logo and the open tab.
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('impactos-nav-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const rail = !isMobile && collapsed;
  const toggleRail = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem('impactos-nav-collapsed', value ? '0' : '1');
      } catch {
        // storage can be blocked; the choice then lasts for this visit only
      }
      return !value;
    });
  };
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [perspective, setPerspective] = useState<PerspectiveId>('funder');
  const [erpTab, setErpTab] = useState<'batches' | 'beneficiaries' | 'qa_queue'>('batches');

  const activePillar = getActivePillar(activeId);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigationRef = useRef<HTMLElement>(null);
  useFocusScope(searchRef, searchOpen, () => setSearchOpen(false));
  useFocusScope(navigationRef, isMobile && sidebarOpen && perspective === 'funder', () => setSidebarOpen(false));

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(true);
      } else {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', perspective === 'funder' ? 'light' : theme);
  }, [theme, perspective]);

  // Global ⌘K / Ctrl+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handlePillarClick = (pillarId: PillarId) => {
    const p = PILLARS.find(item => item.id === pillarId);
    if (p) {
      setActiveId(p.defaultScreen);
      if (isMobile) setSidebarOpen(false);
    }
  };

  const handleExport = () => {
    window.print();
  };

  const renderPage = () => {
    if (perspective === 'ngo_erp') {
      return <NgoErpConsole activeTab={erpTab} onSelectTab={setErpTab} />;
    }
    if (perspective === 'field_app') {
      return <FieldOfficerApp />;
    }
    switch (activeId) {
      case 'operations':       return <OperationsAudits />;
      case 'baseline':         return <BaselineProfile />;
      case 'training':         return <TrainingEarlySignals />;
      case 'income':           return <IncomeChange />;
      case 'entrepreneurship': return <Entrepreneurship />;
      case 'sustainability':   return <Entrepreneurship />;
      case 'digital':          return <DigitalAdoption />;
      case 'financial':        return <DigitalAdoption />;
      case 'prepost':          return <PrePostSummary />;
      case 'geographic':       return <PulsePage />;
      case 'ngo':              return <NGOPerformance />;
      case 'training-outcome': return <TrainingEarlySignals />;
      default:                 return <PulsePage />;
    }
  };

  const filteredSearchItems = SEARCHABLE_ITEMS.filter(item =>
    item.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    item.pillar.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const activePillarObj = PILLARS.find(p => p.id === activePillar);
  const { isMicro: isMicroProgramme } = useProgrammeData();
  const activeProgrammeTab = programmeTabs(isMicroProgramme).find(t => t.id === activeId);
  const activeOperationsTab = OPERATIONS_TABS.find(t => t.id === activeId);

  const subLabel = activeProgrammeTab?.label || activeOperationsTab?.label;

  const asOfLabel = `Data as of ${formatAsOfDisplay(AS_OF)}`;

  return (
      <div data-funder={perspective === 'funder' ? 'true' : undefined} className="flex min-h-screen bg-[#F7F9FA] text-[#1F3038] relative overflow-x-clip">
        <a href="#main" className="skip-link">Skip to content</a>
        {/* Mobile backdrop */}
        {isMobile && sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs z-30 transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* ── 240px FIXED NAVIGATION SIDEBAR / 280px MOBILE DRAWER (ZERO SCROLLBAR) ── */}
        <aside
          ref={navigationRef}
          inert={!sidebarOpen || searchOpen}
          role={isMobile && sidebarOpen && perspective === 'funder' ? 'dialog' : undefined}
          aria-modal={isMobile && sidebarOpen && perspective === 'funder' ? true : undefined}
          aria-label="Navigation"
          tabIndex={-1}
          className={`h-screen flex flex-col justify-between flex-shrink-0 bg-[#ECF0F2] border-r border-[#DCE3E7] transition-all duration-200 select-none pb-4 ${
            isMobile
              ? 'fixed inset-y-0 left-0 shadow-2xl z-40'
              : `lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 ${rail ? 'lg:w-[64px]' : 'lg:w-[240px]'}`
          }`}
          id="app-sidebar"
          style={{
            width: sidebarOpen ? (isMobile ? 280 : rail ? 64 : 240) : 0,
            minWidth: sidebarOpen ? (isMobile ? 280 : rail ? 64 : 240) : 0,
            maxWidth: isMobile ? 280 : 240,
            overflow: 'hidden',
          }}
        >
          {rail ? (
            <div className="flex flex-col items-center">
              <div className="flex h-14 w-full items-center justify-center border-b border-[#DCE3E7]">
                <button
                  type="button"
                  onClick={toggleRail}
                  aria-label="Expand navigation"
                  title="Expand navigation"
                  className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-xs font-bold text-white shadow-2xs  focus-visible:ring-2 focus-visible:ring-[#0B4A7D] focus-visible:ring-offset-2 ${
                    perspective === 'funder' ? 'bg-[#0B4A7D]' : 'bg-[#2E6B4E]'
                  }`}
                >
                  {perspective === 'funder' ? 'B' : perspective === 'ngo_erp' ? 'P' : 'F'}
                </button>
              </div>
              {(() => {
                const Icon = perspective === 'funder' ? activePillarObj?.icon ?? LayoutDashboard : perspective === 'ngo_erp' ? ClipboardList : Smartphone;
                const label = perspective === 'funder' ? activePillarObj?.label : perspective === 'ngo_erp' ? 'NGO ERP' : 'Field App';
                return (
                  <div
                    aria-current="page"
                    data-testid="rail-active"
                    className="mx-1.5 mt-3 flex w-[52px] flex-col items-center gap-1 rounded-lg bg-[#E7F0F7] px-0.5 py-2 text-center text-[#0B4A7D]"
                  >
                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    <span className="text-xs font-semibold leading-tight">{label}</span>
                  </div>
                );
              })()}
              <p data-testid="sim-notice" className="mt-3 text-center text-xs font-semibold leading-tight text-[#3A4A52]">
                Simulated
                <br />
                data
              </p>
            </div>
          ) : (
            <>
          {/* Top Section: Brand + Navigation */}
          <div className="flex flex-col">
            {/* Brand Header */}
            <div className="h-14 px-5 border-b border-[#DCE3E7] flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2.5">
                {perspective === 'funder' && (
                  <>
                    <div className="w-7 h-7 rounded-lg bg-[#0B4A7D] flex items-center justify-center text-white font-bold text-xs tracking-tight shadow-2xs">
                      B
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold tracking-tight text-[#1F3038] leading-none">
                        Bajaj Finserv
                      </div>
                      <div className="text-xs font-sans font-medium text-[#5D6B72] mt-0.5">
                        ImpactOS
                      </div>
                    </div>
                  </>
                )}
                {perspective === 'ngo_erp' && (
                  <>
                    <div className="w-7 h-7 rounded-lg bg-[#2E6B4E] flex items-center justify-center text-white font-bold text-xs tracking-tight shadow-2xs">
                      P
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold tracking-tight text-[#1F3038] leading-none">
                        Pratham Foundation
                      </div>
                      <div className="text-xs font-sans font-medium text-[#2E6B4E] mt-0.5">
                        NGO Operations ERP
                      </div>
                    </div>
                  </>
                )}
                {perspective === 'field_app' && (
                  <>
                    <div className="w-7 h-7 rounded-lg bg-[#2E6B4E] flex items-center justify-center text-white font-bold text-xs tracking-tight shadow-2xs">
                      <Smartphone size={14} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold tracking-tight text-[#1F3038] leading-none">
                        Frontline Mobile
                      </div>
                      <div className="text-xs font-sans font-medium text-[#5D6B72] mt-0.5">
                        Pune Urban & Peri-Urban Cluster
                      </div>
                    </div>
                  </>
                )}
              </div>

              {isMobile && (
                <button
                  onClick={() => setSidebarOpen(false)}
                  className="p-1 rounded-md text-[#5D6B72] hover:text-[#1F3038]"
                  aria-label="Close navigation"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Navigation Links based on active perspective */}
            {perspective === 'funder' && (
              <nav className="p-3 space-y-1.5" aria-label="Main navigation">
                {PILLARS.map(p => {
                  const Icon = p.icon;
                  const isActive = activePillar === p.id;

                  return (
                    <button
                      key={p.id}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => handlePillarClick(p.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs transition-all text-left relative cursor-pointer ${
                        isActive
                          ? 'bg-[#E7F0F7] text-[#0B4A7D] font-semibold'
                          : 'text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#ECF0F2]'
                      }`}
                    >
                      {isActive && (
                        <div className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#0B4A7D] rounded-r-full" />
                      )}
                      <Icon
                        size={16}
                        strokeWidth={1.75}
                        className={isActive ? 'text-[#0B4A7D]' : 'text-[#5D6B72]'}
                      />
                      <span className="truncate">{p.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}

            {perspective === 'ngo_erp' && (
              <nav className="p-3 space-y-1.5" aria-label="NGO workspace navigation">
                <button
                  type="button"
                  onClick={() => setErpTab('batches')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition-all text-left relative cursor-pointer ${
                    erpTab === 'batches'
                      ? 'bg-[#E8F3EC] text-[#2E6B4E] font-semibold'
                      : 'text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#ECF0F2]'
                  }`}
                >
                  {erpTab === 'batches' && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#2E6B4E] rounded-r-full" />
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <CalendarCheck size={16} strokeWidth={1.75} className={erpTab === 'batches' ? 'text-[#2E6B4E]' : 'text-[#5D6B72]'} />
                    <span className="truncate">Batches & Attendance</span>
                  </div>
                  <span className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums font-medium ${
                    erpTab === 'batches' ? 'bg-[#2E6B4E]/15 text-[#2E6B4E]' : 'bg-[#DCE3E7] text-[#3A4A52]'
                  }`}>
                    6
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setErpTab('beneficiaries')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition-all text-left relative cursor-pointer ${
                    erpTab === 'beneficiaries'
                      ? 'bg-[#E8F3EC] text-[#2E6B4E] font-semibold'
                      : 'text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#ECF0F2]'
                  }`}
                >
                  {erpTab === 'beneficiaries' && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#2E6B4E] rounded-r-full" />
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <Users size={16} strokeWidth={1.75} className={erpTab === 'beneficiaries' ? 'text-[#2E6B4E]' : 'text-[#5D6B72]'} />
                    <span className="truncate">Beneficiary 360° Ledger</span>
                  </div>
                  <span className={`text-xs px-1.5 py-0.2 rounded-full tabular-nums font-medium ${
                    erpTab === 'beneficiaries' ? 'bg-[#2E6B4E]/15 text-[#2E6B4E]' : 'bg-[#DCE3E7] text-[#3A4A52]'
                  }`}>
                    12
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setErpTab('qa_queue')}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition-all text-left relative cursor-pointer ${
                    erpTab === 'qa_queue'
                      ? 'bg-[#E8F3EC] text-[#2E6B4E] font-semibold'
                      : 'text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#ECF0F2]'
                  }`}
                >
                  {erpTab === 'qa_queue' && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#2E6B4E] rounded-r-full" />
                  )}
                  <div className="flex items-center gap-3 min-w-0">
                    <ClipboardList size={16} strokeWidth={1.75} className={erpTab === 'qa_queue' ? 'text-[#2E6B4E]' : 'text-[#5D6B72]'} />
                    <span className="truncate">Survey QA & Sync Queue</span>
                  </div>
                  <span className="text-xs px-1.5 py-0.2 rounded-full tabular-nums font-bold bg-[#FDF4E3] text-[#A86414] border border-[#A86414]/20">
                    2
                  </span>
                </button>
              </nav>
            )}

            {perspective === 'field_app' && (
              <div className="p-4 space-y-3 text-xs">
                <div className="p-3 rounded-xl bg-[#F7F9FA] border border-[#DCE3E7] space-y-1.5">
                  <span className="text-xs font-bold text-[#2E6B4E] block">
                    Mobile Officer Node
                  </span>
                  <div className="font-semibold text-[#1F3038]">Mithun K.</div>
                  <p className="text-xs text-[#5D6B72]">Pune Urban & Peri-Urban Cluster Frontline Officer</p>
                  <p className="text-xs text-[#5D6B72]">Offline-First Device Cache Active</p>
                </div>
                <p className="text-xs text-[#5D6B72] leading-relaxed">
                  Interactive mobile simulator running on the right. Tap phone bottom tabs to switch between Today, Attendance, and M6 Survey.
                </p>
              </div>
            )}
          </div>

          {/* ── PERSPECTIVE SWITCHER (FUNDER / NGO ERP / FIELD APP) ── */}
          <div className="p-3 border-t border-[#DCE3E7] bg-[#F7F9FA] flex-shrink-0">
            <div className="text-xs font-bold text-[#5D6B72] mb-1.5 flex items-center justify-between">
              <span>Perspective Switcher</span>
              <span className={`w-1.5 h-1.5 rounded-full ${perspective === 'funder' ? 'bg-[#0B4A7D]' : 'bg-[#2E6B4E]'}`} />
            </div>
            <div className="grid grid-cols-1 gap-1 relative">
              <button
                type="button"
                onClick={() => {
                  setPerspective('funder');
                  if (isMobile) setSidebarOpen(false);
                }}
                className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-transform duration-100 active:scale-[0.98] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25  ${
                  perspective === 'funder'
                    ? 'text-white'
                    : 'text-[#3A4A52] hover:bg-[#ECF0F2] hover:text-[#1F3038]'
                }`}
              >
                {perspective === 'funder' && (
                  <motion.div
                    layoutId="perspective-active-pill"
                    className="absolute inset-0 bg-[#0B4A7D] rounded-lg shadow-2xs z-0"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative z-10">Funder · Bajaj CSR</span>
                {perspective === 'funder' && <Check size={12} strokeWidth={2.5} className="relative z-10" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPerspective('ngo_erp');
                  if (isMobile) setSidebarOpen(false);
                }}
                className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-transform duration-100 active:scale-[0.98] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#2E6B4E]/25  ${
                  perspective === 'ngo_erp'
                    ? 'text-white'
                    : 'text-[#3A4A52] hover:bg-[#ECF0F2] hover:text-[#1F3038]'
                }`}
              >
                {perspective === 'ngo_erp' && (
                  <motion.div
                    layoutId="perspective-active-pill"
                    className="absolute inset-0 bg-[#0B4A7D] rounded-lg shadow-2xs z-0"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative z-10">NGO ERP · Pratham Pune</span>
                {perspective === 'ngo_erp' && <Check size={12} strokeWidth={2.5} className="relative z-10" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPerspective('field_app');
                  if (isMobile) setSidebarOpen(false);
                }}
                className={`relative w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-transform duration-100 active:scale-[0.98] cursor-pointer focus-visible:ring-2 focus-visible:ring-[#2E6B4E]/25  ${
                  perspective === 'field_app'
                    ? 'text-white'
                    : 'text-[#3A4A52] hover:bg-[#ECF0F2] hover:text-[#1F3038]'
                }`}
              >
                {perspective === 'field_app' && (
                  <motion.div
                    layoutId="perspective-active-pill"
                    className="absolute inset-0 bg-[#0B4A7D] rounded-lg shadow-2xs z-0"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="relative z-10">Field App · Mobile View</span>
                {perspective === 'field_app' && <Check size={12} strokeWidth={2.5} className="relative z-10" />}
              </button>
            </div>
          </div>

          {/* Every figure in this app is simulated; say so wherever the sidebar is open */}
          <div className="flex-shrink-0">
          <p data-testid="sim-notice" className="border-t border-[#DCE3E7] px-3.5 py-1.5 text-xs font-semibold text-[#3A4A52]">
            Simulated data
          </p>
          {/* Footer: User Profile with Theme Toggle Button */}
          <div className="p-3.5 pb-4 border-t border-[#DCE3E7] flex items-center justify-between bg-[#ECF0F2] flex-shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-7 h-7 rounded-full font-bold text-xs flex items-center justify-center flex-shrink-0 ${
                perspective === 'funder' ? 'bg-[#0B4A7D]/15 text-[#0B4A7D]' : 'bg-[#2E6B4E]/15 text-[#2E6B4E]'
              }`}>
                {perspective === 'funder' ? 'SB' : perspective === 'ngo_erp' ? 'RG' : 'MK'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold truncate text-[#1F3038]">
                  {perspective === 'funder' ? 'Suman Bajaj' : perspective === 'ngo_erp' ? 'Rajesh Gaikwad' : 'Mithun K.'}
                </div>
                <div className="text-xs text-[#5D6B72] truncate">
                  {perspective === 'funder' ? 'Head of CSR (Bajaj)' : perspective === 'ngo_erp' ? 'Pratham Team Lead' : 'Field Officer (Pune)'}
                </div>
              </div>
            </div>

            <button
              onClick={toggleTheme}
              hidden={perspective === 'funder'}
              aria-label="Toggle dark/light theme"
              className="p-1.5 rounded-lg text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#DCE3E7] transition-colors flex-shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun size={14} strokeWidth={1.5} /> : <Moon size={14} strokeWidth={1.5} />}
            </button>
          </div>
          </div>
            </>
          )}
        </aside>

        {/* ── MAIN CONTENT AREA ──────────────────────────────────────────────── */}
        <div inert={searchOpen || (isMobile && sidebarOpen && perspective === 'funder')} className={`flex-1 flex flex-col min-w-0 transition-[padding] duration-200 motion-reduce:transition-none ${sidebarOpen ? (rail ? 'lg:pl-[64px]' : 'lg:pl-[240px]') : 'lg:pl-0'}`}>
          {/* Unified Persistent Top Bar across all 5 Pillars */}
          <header className="wrap h-14 border-b border-[#DCE3E7] bg-[#F7F9FA]/95 backdrop-blur-md flex items-center justify-between sticky top-0 z-20 flex-shrink-0 gap-2">
            {/* Left: Mobile Toggle + Breadcrumb */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
              {isMobile && (
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="p-1.5 rounded-lg border border-[#DCE3E7] text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#ECF0F2] flex-shrink-0 cursor-pointer"
                  aria-expanded={sidebarOpen}
                  aria-controls="app-sidebar"
                  aria-label="Toggle navigation"
                >
                  <Menu size={16} strokeWidth={1.5} />
                </button>
              )}
              {!isMobile && (
                <button
                  type="button"
                  onClick={toggleRail}
                  aria-expanded={!rail}
                  aria-controls="app-sidebar"
                  aria-label={rail ? 'Expand navigation' : 'Collapse navigation'}
                  title={rail ? 'Expand navigation' : 'Collapse navigation'}
                  className="flex-shrink-0 cursor-pointer rounded-lg border border-[#DCE3E7] p-1.5 text-[#5D6B72] hover:bg-[#ECF0F2] hover:text-[#1F3038] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]"
                >
                  {rail ? <PanelLeftOpen size={16} strokeWidth={1.5} /> : <PanelLeftClose size={16} strokeWidth={1.5} />}
                </button>
              )}
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs truncate">
                <span className="text-[#5D6B72] font-medium hidden sm:inline">ImpactOS</span>
                <span aria-hidden="true" className="text-[#5D6B72] hidden sm:inline">/</span>
                {perspective === 'funder' && (
                  <>
                    <span className="font-semibold text-[#1F3038] truncate">
                      {activePillarObj?.label}
                    </span>
                    {subLabel && (
                      <>
                        <span aria-hidden="true" className="text-[#5D6B72] hidden md:inline">/</span>
                        <span className="text-[#5D6B72] font-medium hidden md:inline truncate">{subLabel}</span>
                      </>
                    )}
                  </>
                )}
                {perspective === 'ngo_erp' && (
                  <>
                    <span className="font-semibold text-[#1F3038] truncate">Pratham</span>
                    <span aria-hidden="true" className="text-[#5D6B72] hidden sm:inline">/</span>
                    <span className="text-[#2E6B4E] font-medium hidden sm:inline truncate">NGO ERP</span>
                  </>
                )}
                {perspective === 'field_app' && (
                  <>
                    <span className="font-semibold text-[#1F3038] truncate">Field App</span>
                    <span aria-hidden="true" className="text-[#5D6B72] hidden sm:inline">/</span>
                    <span className="text-[#2E6B4E] font-medium hidden sm:inline truncate">Frontline Node</span>
                  </>
                )}
              </div>
            </div>

            {/* Center: 1-Tap Perspective Switcher on Mobile (< lg) */}
            <div className="lg:hidden flex items-center bg-[#FFFFFF] border border-[#DCE3E7] rounded-lg p-0.5 text-xs font-semibold flex-shrink-0">
              <button
                type="button"
                onClick={() => setPerspective('funder')}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                  perspective === 'funder' ? 'bg-[#0B4A7D] text-white shadow-2xs' : 'text-[#5D6B72] hover:text-[#1F3038]'
                }`}
              >
                Funder
              </button>
              <button
                type="button"
                onClick={() => setPerspective('ngo_erp')}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                  perspective === 'ngo_erp' ? 'bg-[#0B4A7D] text-white shadow-2xs' : 'text-[#5D6B72] hover:text-[#1F3038]'
                }`}
              >
                ERP
              </button>
              <button
                type="button"
                onClick={() => setPerspective('field_app')}
                className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                  perspective === 'field_app' ? 'bg-[#0B4A7D] text-white shadow-2xs' : 'text-[#5D6B72] hover:text-[#1F3038]'
                }`}
              >
                Field
              </button>
            </div>

            {/* Right: Persona-Aware Action Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-shrink-0">
              {perspective === 'funder' && (
                <>
                  {/* Data date (replaces FY dropdown) */}
                  <div className="hidden sm:flex items-center gap-2 text-xs">
                    <span className="text-[#3A4A52] font-medium tabular-nums whitespace-nowrap">
                      {asOfLabel}
                    </span>
                  </div>

                  {/* Search ⌘K Pill on desktop / Icon on mobile */}
                  <button
                    onClick={() => setSearchOpen(true)}
                    className="p-1.5 sm:px-3 sm:py-1 rounded-lg border border-[#C3CDD2] bg-transparent text-xs text-[#3A4A52] hover:border-[#0B4A7D] hover:text-[#1F3038] transition-all shadow-2xs cursor-pointer flex items-center gap-2"
                    aria-label="Search indicators"
                  >
                    <Search size={13} strokeWidth={1.5} />
                    <span className="text-xs hidden sm:inline">Search indicators...</span>
                    <kbd className="text-xs font-sans px-1 py-0.2 rounded border border-[#DCE3E7] bg-[#F7F9FA] text-[#5D6B72] hidden sm:inline">⌘K</kbd>
                  </button>

                  {/* Printing the current view is the behavior available today. */}
                  <button
                    onClick={handleExport}
                    aria-label="Print current page"
                    className="text-xs font-semibold px-2.5 sm:px-3 py-1 rounded-lg border border-[#C3CDD2] bg-transparent text-[#1F3038] hover:border-[#0B4A7D] hover:text-[#0B4A7D] transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Printer size={13} strokeWidth={1.5} />
                    <span className="hidden md:inline">Print current page</span>
                  </button>
                </>
              )}

              {perspective === 'ngo_erp' && (
                <div className="flex items-center gap-2">
                  <div className="hidden sm:flex items-center gap-2 text-xs">
                    <span className="text-[#3A4A52] font-medium tabular-nums">{asOfLabel}</span>
                  </div>
                  <span className="text-xs sm:text-xs font-semibold text-[#2E6B4E] bg-[#E8F3EC] border border-[#2E6B4E]/20 px-2 sm:px-2.5 py-1 rounded-lg flex items-center gap-1">
                    <CheckCircle2 size={12} /> <span className="hidden sm:inline">Synced to </span>Bajaj
                  </span>
                </div>
              )}

              {perspective === 'field_app' && (
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-xs font-semibold text-[#2E6B4E] bg-[#E8F3EC] border border-[#2E6B4E]/20 px-2 sm:px-2.5 py-1 rounded-lg flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2E6B4E] animate-pulse" />
                    <span className="hidden sm:inline">Offline Cache Ready · </span>Synced
                  </span>
                </div>
              )}
            </div>
          </header>

          {/* Mobile Data Metadata Bar (keeps Data as of visible at 390px without crowding the top bar) */}
          {perspective === 'funder' && (
            <div className="sm:hidden border-b border-[#DCE3E7] bg-[#F7F9FA] px-3 py-1.5 flex items-center justify-between text-xs">
              <span className="text-[#3A4A52] font-medium tabular-nums">{asOfLabel}</span>
            </div>
          )}

          {/* Page Content Body */}
          <main id="main" tabIndex={-1} className={activePillar === 'pulse' && perspective === 'funder' ? 'wrap w-full flex-1 pt-3 pb-6' : 'wrap w-full flex-1 pt-6 pb-10'}>
            {/* ── PERSISTENT PROGRAMME CONTEXT BAR ACROSS ALL 4 OUTCOME TABS ── */}
            {activePillar === 'programmes' && perspective === 'funder' && (
              <ProgrammesContextBar
                activeScreen={activeId}
                onSelectScreen={setActiveId}
              />
            )}

            {/* Internal Sub-Tabs for Operations & Audits Hub with Gliding Indicator */}
            {activePillar === 'operations' && perspective === 'funder' && (
              <div className="flex items-center gap-1.5 border-b border-[#DCE3E7] pb-3 mb-6 overflow-x-auto relative">
                {OPERATIONS_TABS.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveId(tab.id)}
                    className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-transform duration-100 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-[#0B4A7D]/25  ${
                      activeId === tab.id
                        ? 'text-white'
                        : 'text-[#5D6B72] hover:text-[#1F3038] hover:bg-[#ECF0F2]'
                    }`}
                  >
                    {activeId === tab.id && (
                      <motion.div
                        layoutId="operations-active-pill"
                        className="absolute inset-0 bg-[#0B4A7D] rounded-lg shadow-2xs z-0"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                ))}
              </div>
            )}

            {perspective === 'funder' ? <FunderPageBoundary key={activeId} onPulse={() => setActiveId('geographic')}>
              <Suspense fallback={<LoadingFallback />}>{renderPage()}</Suspense>
            </FunderPageBoundary> : <Suspense fallback={<LoadingFallback />}>{renderPage()}</Suspense>}
            {/* The same notice under the page when the sidebar is closed or a drawer */}
            {(isMobile || !sidebarOpen) && (
              <p data-testid="sim-notice" className="mt-6 text-center text-xs font-semibold text-[#3A4A52]">
                Simulated data
              </p>
            )}
          </main>
        </div>

        {/* ── ⌘K COMMAND PALETTE MODAL ────────────────────────────────────── */}
        {searchOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-24 px-4"
            onClick={() => setSearchOpen(false)}
          >
            <div
              ref={searchRef}
              role="dialog"
              aria-modal="true"
              aria-label="Find a funder page"
              tabIndex={-1}
              className="w-full max-w-lg bg-[#FFFFFF] border border-[#C3CDD2] rounded-2xl shadow-2xl overflow-hidden"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#DCE3E7] bg-[#ECF0F2]">
                <Search size={16} className="text-[#0B4A7D]" />
                <input
                  type="text"
                  placeholder="Type indicator name, programme, or view..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  aria-label="Search funder pages"
                  className="w-full bg-transparent border-none text-xs text-[#1F3038] placeholder-[#5D6B72]"
                />
                <button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)} className="rounded p-2 text-[#5D6B72]"><X size={18} aria-hidden="true" /></button>
              </div>

              <div className="max-h-80 overflow-y-auto p-2 space-y-1">
                {filteredSearchItems.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#5D6B72]">
                    No matching views or indicators found.
                  </div>
                ) : (
                  filteredSearchItems.map(item => (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveId(item.id);
                        setSearchOpen(false);
                        setSearchQuery('');
                      }}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs hover:bg-[#F7F9FA] transition-colors text-left group cursor-pointer"
                    >
                      <div>
                        <div className="font-semibold text-[#1F3038] group-hover:text-[#0B4A7D]">{item.label}</div>
                        <div className="text-xs text-[#5D6B72]">{item.pillar}</div>
                      </div>
                      <span className="text-xs text-[#5D6B72] group-hover:text-[#0B4A7D]">Jump →</span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
  );
}

function App() {
  return (
    <ImpactStoreProvider>
      <FiltersProvider>
        <AppShell />
      </FiltersProvider>
    </ImpactStoreProvider>
  );
}

export default App;
