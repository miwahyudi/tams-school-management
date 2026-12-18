import { useState } from 'react';
import { ToastProvider } from './components/ui';
import { MOCK_PROFILES } from './config/app';
import { useInstitutionState } from './hooks/useInstitutionState';
import { useNavigation } from './hooks/useNavigation';
import { useToast } from './hooks/useToast';
import { AppShell } from './layouts/AppShell';
import { ModuleRouter } from './pages/ModuleRouter';
import { institutionService } from './services/institution/institutionService';
import type { MockUserProfile } from './types/domain';

import type { PipelineNavigationOptions } from './components/shared/CurriculumPipelineBar';
import type { ModuleId } from './types/navigation';

function TamsWorkspace() {
  const { activeModule, breadcrumbs, navigate } = useNavigation();
  const { addToast } = useToast();
  useInstitutionState();
  const [currentProfile, setCurrentProfile] = useState<MockUserProfile>(
    MOCK_PROFILES[0]
  );
  const [navIntent, setNavIntent] = useState<{
    moduleId: ModuleId;
    tab?: string;
    documentId?: string;
    cpId?: string;
    nonce: number;
  } | null>(null);

  const institution = institutionService.getShellSummary();

  const handleNavigate = (
    moduleId: ModuleId,
    options?: PipelineNavigationOptions
  ) => {
    if (options && (options.tab || options.documentId || options.cpId)) {
      setNavIntent({
        moduleId,
        tab: options.tab,
        documentId: options.documentId,
        cpId: options.cpId,
        nonce: Date.now(),
      });
    } else {
      setNavIntent(null);
    }
    navigate(moduleId);
  };

  const handleSelectProfile = (nextProfile: MockUserProfile) => {
    setCurrentProfile(nextProfile);
    addToast({
      variant: 'info',
      title: `Peran simulasi: ${nextProfile.roleLabel}`,
      description: `Konteks tampilan dialihkan ke ${nextProfile.name} (simulasi UI).`,
    });
  };

  return (
    <AppShell
      activeModule={activeModule}
      breadcrumbs={breadcrumbs}
      onNavigate={handleNavigate}
      institution={institution}
      currentProfile={currentProfile}
      onSelectProfile={handleSelectProfile}
    >
      <ModuleRouter
        activeModule={activeModule}
        currentProfile={currentProfile}
        onNavigate={handleNavigate}
        navIntent={navIntent}
      />
    </AppShell>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <TamsWorkspace />
    </ToastProvider>
  );
}
