import { useEffect, useState, type ReactNode } from 'react';
import { APP_CONFIG } from '../config/app';
import type { InstitutionProfile, MockUserProfile } from '../types/domain';
import type { BreadcrumbItem, ModuleId } from '../types/navigation';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export interface AppShellProps {
  activeModule: ModuleId;
  breadcrumbs: BreadcrumbItem[];
  onNavigate: (moduleId: ModuleId) => void;
  institution: InstitutionProfile;
  currentProfile: MockUserProfile;
  onSelectProfile: (profile: MockUserProfile) => void;
  children: ReactNode;
}

function getInitialCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth >= 768 && window.innerWidth < 1024;
}

export function AppShell({
  activeModule,
  breadcrumbs,
  onNavigate,
  institution,
  currentProfile,
  onSelectProfile,
  children,
}: AppShellProps) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    getInitialCollapsed
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const tabletQuery = window.matchMedia('(min-width: 768px) and (max-width: 1023px)');
    const desktopQuery = window.matchMedia('(min-width: 1024px)');

    const handleBreakpointChange = () => {
      if (desktopQuery.matches) {
        setMobileMenuOpen(false);
        setSidebarCollapsed(false);
      } else if (tabletQuery.matches) {
        setMobileMenuOpen(false);
        setSidebarCollapsed(true);
      }
    };

    tabletQuery.addEventListener('change', handleBreakpointChange);
    desktopQuery.addEventListener('change', handleBreakpointChange);
    return () => {
      tabletQuery.removeEventListener('change', handleBreakpointChange);
      desktopQuery.removeEventListener('change', handleBreakpointChange);
    };
  }, []);

  const academicPeriodLabel = `TA ${institution.activeAcademicYear} · Semester ${institution.activeSemester}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      <Sidebar
        activeModule={activeModule}
        onNavigate={onNavigate}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        institutionName={institution.name}
        academicPeriodLabel={academicPeriodLabel}
      />

      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <Header
          breadcrumbs={breadcrumbs}
          onNavigate={onNavigate}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          academicPeriodLabel={academicPeriodLabel}
          currentProfile={currentProfile}
          onSelectProfile={onSelectProfile}
        />

        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500">
          <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span>
              {APP_CONFIG.shortName} — {APP_CONFIG.fullName}
            </span>
            <span>
              {APP_CONFIG.frameworkBaseline} · {APP_CONFIG.modeLabel}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
