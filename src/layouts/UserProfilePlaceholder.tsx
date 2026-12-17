import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, UserRound } from 'lucide-react';
import { MOCK_PROFILES } from '../config/app';
import type { MockUserProfile } from '../types/domain';
import { cn } from '../utils/cn';

export interface UserProfilePlaceholderProps {
  currentProfile: MockUserProfile;
  onSelectProfile: (profile: MockUserProfile) => void;
}

export function UserProfilePlaceholder({
  currentProfile,
  onSelectProfile,
}: UserProfilePlaceholderProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const initials = currentProfile.name
    .replace(/^(Dra\.|Drs\.|Dr\.)\s*/i, '')
    .split(' ')
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2.5 h-10 pl-2 pr-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
      >
        <span
          aria-hidden="true"
          className="w-7 h-7 rounded bg-[#1E3A8A] text-white text-xs font-semibold flex items-center justify-center shrink-0"
        >
          {initials}
        </span>
        <span className="hidden md:flex flex-col items-start text-left leading-tight max-w-[160px]">
          <span className="text-xs font-semibold text-slate-900 truncate w-full">
            {currentProfile.name}
          </span>
          <span className="text-[11px] text-slate-500 truncate w-full">
            {currentProfile.roleLabel}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'w-3.5 h-3.5 text-slate-500 transition-transform duration-150 shrink-0',
            open && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-72 rounded-lg border border-slate-200 bg-white shadow-lg z-40 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <UserRound className="w-3.5 h-3.5 text-[#1E3A8A]" aria-hidden="true" />
              <span>Profil Pengguna Placeholder</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              Mode simulasi tampilan peran (bukan autentikasi produksi). Pilih peran untuk meninjau konteks antarmuka:
            </p>
          </div>

          <div className="p-1.5 space-y-0.5">
            {MOCK_PROFILES.map((profile) => {
              const selected = profile.id === currentProfile.id;
              return (
                <button
                  key={profile.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => {
                    onSelectProfile(profile);
                    setOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-start justify-between gap-2 px-3 py-2 rounded-md text-left transition-colors cursor-pointer',
                    selected
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-700 hover:bg-slate-50'
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {profile.name}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {profile.roleLabel} · {profile.nipOrCode}
                    </p>
                  </div>
                  {selected && (
                    <Check
                      className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50/60 text-[11px] text-slate-500">
            Autentikasi produksi &amp; kontrol akses O-13 belum diaktifkan pada tahap fondasi.
          </div>
        </div>
      )}
    </div>
  );
}
