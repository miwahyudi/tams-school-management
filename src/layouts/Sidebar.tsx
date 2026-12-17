import { useEffect } from 'react';
import {
  BookOpen,
  Building2,
  Calculator,
  ClipboardCheck,
  FileSpreadsheet,
  FlaskConical,
  FolderKanban,
  GitBranch,
  GraduationCap,
  Layers,
  LayoutDashboard,
  ListChecks,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Target,
  Users,
  X,
} from 'lucide-react';
import { NAV_GROUPS, PHASE0_REFERENCE_ITEM } from '../config/navigation';
import type { ModuleId, NavItem } from '../types/navigation';
import { cn } from '../utils/cn';

const ICON_MAP: Record<NavItem['iconName'], typeof LayoutDashboard> = {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  Layers,
  BookOpen,
  Target,
  ListChecks,
  GitBranch,
  ClipboardCheck,
  Calculator,
  FileSpreadsheet,
  FolderKanban,
  Settings,
  FlaskConical,
};

export interface SidebarProps {
  activeModule: ModuleId;
  onNavigate: (moduleId: ModuleId) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  institutionName: string;
  academicPeriodLabel: string;
}

export function Sidebar({
  activeModule,
  onNavigate,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  institutionName,
  academicPeriodLabel,
}: SidebarProps) {
  const handleSelect = (id: ModuleId) => {
    onNavigate(id);
    onCloseMobile();
  };

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCloseMobile();
    };
    document.addEventListener('keydown', handleKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, onCloseMobile]);

  const renderNavButton = (item: NavItem, isCollapsedDesktop: boolean) => {
    const Icon = ICON_MAP[item.iconName];
    const isActive = activeModule === item.id;
    const displayLabel = item.shortLabel ?? item.label;

    return (
      <button
        key={item.id}
        type="button"
        title={isCollapsedDesktop ? item.label : undefined}
        onClick={() => handleSelect(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'w-full flex items-center gap-2.5 rounded-md text-sm font-medium transition-colors duration-150 cursor-pointer',
          'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A]',
          isCollapsedDesktop ? 'justify-center px-2 h-10' : 'px-3 h-9',
          isActive
            ? 'bg-[#1E3A8A] text-white'
            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
        )}
      >
        <Icon
          className={cn(
            'w-4 h-4 shrink-0',
            isActive ? 'text-white' : 'text-slate-500'
          )}
          aria-hidden="true"
        />
        {!isCollapsedDesktop && (
          <span className="truncate whitespace-nowrap">{displayLabel}</span>
        )}
      </button>
    );
  };

  const sidebarContent = (isCollapsedDesktop: boolean) => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Row */}
      <div
        className={cn(
          'h-16 flex items-center border-b border-slate-200 shrink-0',
          isCollapsedDesktop ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#1E3A8A] rounded"
        >
          <span className="w-8 h-8 rounded-md bg-[#1E3A8A] text-white text-sm font-bold flex items-center justify-center shrink-0">
            T
          </span>
          {!isCollapsedDesktop && (
            <div className="text-left min-w-0">
              <span className="block text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
                TAMS
              </span>
              <span className="block text-[11px] text-slate-500 truncate">
                Administrasi Pendidik
              </span>
            </div>
          )}
        </button>

        {!isCollapsedDesktop && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Ciutkan sidebar"
            className="hidden md:inline-flex p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu navigasi"
          className="md:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Institution Context Strip */}
      {!isCollapsedDesktop && (
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 shrink-0">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {institutionName}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            {academicPeriodLabel}
          </p>
        </div>
      )}

      {/* Operational Navigation Groups */}
      <nav
        aria-label="Navigasi modul TAMS"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.id} className="space-y-1">
            {!isCollapsedDesktop && (
              <p className="px-3 pb-1 text-[11px] font-semibold text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => renderNavButton(item, isCollapsedDesktop))}
            </div>
          </div>
        ))}
      </nav>

      {/* Secondary Reference Footer */}
      <div className="p-2.5 border-t border-slate-200 space-y-1 shrink-0 bg-slate-50/40">
        {renderNavButton(PHASE0_REFERENCE_ITEM, isCollapsedDesktop)}
        {isCollapsedDesktop && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Perluas sidebar"
            className="hidden md:flex w-full items-center justify-center h-9 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Tablet & Desktop Adaptive Sidebar (no overlay) */}
      <aside
        className={cn(
          'hidden md:block shrink-0 sticky top-0 h-screen transition-[width] duration-150',
          collapsed ? 'w-[68px]' : 'w-[232px] lg:w-[264px]'
        )}
      >
        {sidebarContent(collapsed)}
      </aside>

      {/* Mobile Drawer with Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu navigasi"
        >
          <div
            className="fixed inset-0 bg-slate-900/45"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {sidebarContent(false)}
          </aside>
        </div>
      )}
    </>
  );
}
