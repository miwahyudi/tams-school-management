import { useCallback, useEffect, useMemo, useState } from 'react';
import { getModuleIdByPath, getNavItemById } from '../config/navigation';
import type { BreadcrumbItem, ModuleId, NavItem } from '../types/navigation';

function resolveInitialModule(): ModuleId {
  if (typeof window === 'undefined') return 'dashboard';
  const hashPath = window.location.hash.replace(/^#/, '');
  if (hashPath && hashPath.startsWith('/')) {
    return getModuleIdByPath(hashPath);
  }
  return getModuleIdByPath(window.location.pathname);
}

export function useNavigation() {
  const [activeModule, setActiveModule] = useState<ModuleId>(resolveInitialModule);

  useEffect(() => {
    const handleSync = () => {
      setActiveModule(resolveInitialModule());
    };
    window.addEventListener('popstate', handleSync);
    window.addEventListener('hashchange', handleSync);
    return () => {
      window.removeEventListener('popstate', handleSync);
      window.removeEventListener('hashchange', handleSync);
    };
  }, []);

  const navigate = useCallback((moduleId: ModuleId) => {
    const target = getNavItemById(moduleId);
    setActiveModule(moduleId);
    if (typeof window !== 'undefined') {
      const nextHash = `#${target.path}`;
      if (window.location.hash !== nextHash) {
        window.history.pushState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const currentNavItem: NavItem = useMemo(
    () => getNavItemById(activeModule),
    [activeModule]
  );

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    if (activeModule === 'dashboard') {
      return [{ label: 'TAMS', moduleId: 'dashboard' }, { label: 'Dashboard' }];
    }
    return [
      { label: 'TAMS', moduleId: 'dashboard' },
      { label: currentNavItem.groupLabel },
      { label: currentNavItem.label },
    ];
  }, [activeModule, currentNavItem]);

  return {
    activeModule,
    currentNavItem,
    breadcrumbs,
    navigate,
  };
}
