import { useState } from 'react';
import { ToastProvider } from './components/ui';
import { MOCK_PROFILES } from './config/app';
import { useNavigation } from './hooks/useNavigation';
import { useToast } from './hooks/useToast';
import { AppShell } from './layouts/AppShell';
import { ModuleRouter } from './pages/ModuleRouter';
import { foundationService } from './services/foundationService';
import type { MockUserProfile } from './types/domain';

function TamsWorkspace() {
  const { activeModule, breadcrumbs, navigate } = useNavigation();
  const { addToast } = useToast();
  const [currentProfile, setCurrentProfile] = useState<MockUserProfile>(
    MOCK_PROFILES[0]
  );

  const institution = foundationService.getInstitution();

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
      onNavigate={navigate}
      institution={institution}
      currentProfile={currentProfile}
      onSelectProfile={handleSelectProfile}
    >
      <ModuleRouter
        activeModule={activeModule}
        currentProfile={currentProfile}
        onNavigate={navigate}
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
