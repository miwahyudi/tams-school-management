import { Suspense, lazy } from 'react';
import { LoadingState } from '../components/ui';
import { AdministrationModule } from '../modules/administration/AdministrationModule';
import { AssessmentModule } from '../modules/assessment/AssessmentModule';
import { AtpModule } from '../modules/atp/AtpModule';
import { CpModule } from '../modules/cp/CpModule';
import { CurriculumModule } from '../modules/curriculum/CurriculumModule';
import { DashboardModule } from '../modules/dashboard/DashboardModule';
import { GradeProcessingModule } from '../modules/grade-processing/GradeProcessingModule';
import { InstitutionModule } from '../modules/institution/InstitutionModule';
import { LearningGroupsModule } from '../modules/learning-groups/LearningGroupsModule';
import { ReportCardsModule } from '../modules/report-cards/ReportCardsModule';
import { SettingsModule } from '../modules/settings/SettingsModule';
import { StudentsModule } from '../modules/students/StudentsModule';
import { TeachersModule } from '../modules/teachers/TeachersModule';
import { TpModule } from '../modules/tp/TpModule';
import type { MockUserProfile } from '../types/domain';
import type { ModuleId } from '../types/navigation';

const Phase0ReferencePage = lazy(() =>
  import('./Phase0ReferencePage').then((mod) => ({
    default: mod.Phase0ReferencePage,
  }))
);

export interface ModuleRouterProps {
  activeModule: ModuleId;
  currentProfile: MockUserProfile;
  onNavigate: (moduleId: ModuleId) => void;
}

export function ModuleRouter({
  activeModule,
  currentProfile,
  onNavigate,
}: ModuleRouterProps) {
  switch (activeModule) {
    case 'dashboard':
      return (
        <DashboardModule
          currentProfile={currentProfile}
          onNavigate={onNavigate}
        />
      );
    case 'institution':
      return <InstitutionModule currentProfile={currentProfile} />;
    case 'teachers':
      return <TeachersModule currentProfile={currentProfile} />;
    case 'students':
      return <StudentsModule currentProfile={currentProfile} />;
    case 'learning-groups':
      return <LearningGroupsModule currentProfile={currentProfile} />;
    case 'curriculum':
      return <CurriculumModule currentProfile={currentProfile} />;
    case 'cp':
      return <CpModule currentProfile={currentProfile} />;
    case 'tp':
      return <TpModule currentProfile={currentProfile} />;
    case 'atp':
      return <AtpModule />;
    case 'assessment':
      return <AssessmentModule />;
    case 'grade-processing':
      return <GradeProcessingModule />;
    case 'report-cards':
      return <ReportCardsModule />;
    case 'administration':
      return <AdministrationModule />;
    case 'settings':
      return <SettingsModule onNavigate={onNavigate} />;
    case 'phase0-reference':
      return (
        <Suspense
          fallback={
            <LoadingState label="Memuat referensi Phase 0 dan dokumen governance..." />
          }
        >
          <Phase0ReferencePage />
        </Suspense>
      );
  }
}
