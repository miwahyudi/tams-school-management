import { Menu } from 'lucide-react';
import type { MockUserProfile } from '../types/domain';
import type { BreadcrumbItem, ModuleId } from '../types/navigation';
import { Breadcrumb } from './Breadcrumb';
import { UserProfilePlaceholder } from './UserProfilePlaceholder';

export interface HeaderProps {
  breadcrumbs: BreadcrumbItem[];
  onNavigate: (moduleId: ModuleId) => void;
  onOpenMobileMenu: () => void;
  academicPeriodLabel: string;
  currentProfile: MockUserProfile;
  onSelectProfile: (profile: MockUserProfile) => void;
}

export function Header({
  breadcrumbs,
  onNavigate,
  onOpenMobileMenu,
  academicPeriodLabel,
  currentProfile,
  onSelectProfile,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka menu navigasi"
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>

        <Breadcrumb items={breadcrumbs} onNavigate={onNavigate} />
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <span className="hidden xl:inline text-xs text-slate-500 whitespace-nowrap">
          {academicPeriodLabel} · Data Simulasi
        </span>
        <UserProfilePlaceholder
          currentProfile={currentProfile}
          onSelectProfile={onSelectProfile}
        />
      </div>
    </header>
  );
}
