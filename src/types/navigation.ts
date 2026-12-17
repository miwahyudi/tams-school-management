export type ModuleId =
  | 'dashboard'
  | 'institution'
  | 'teachers'
  | 'students'
  | 'learning-groups'
  | 'curriculum'
  | 'cp'
  | 'tp'
  | 'atp'
  | 'assessment'
  | 'grade-processing'
  | 'report-cards'
  | 'administration'
  | 'settings'
  | 'phase0-reference';

export type NavGroupId =
  | 'utama'
  | 'kelembagaan'
  | 'kurikulum'
  | 'asesmen'
  | 'sistem';

export interface NavItem {
  id: ModuleId;
  path: string;
  label: string;
  shortLabel?: string;
  group: NavGroupId;
  groupLabel: string;
  description: string;
  iconName:
    | 'LayoutDashboard'
    | 'Building2'
    | 'Users'
    | 'GraduationCap'
    | 'Layers'
    | 'BookOpen'
    | 'Target'
    | 'ListChecks'
    | 'GitBranch'
    | 'ClipboardCheck'
    | 'Calculator'
    | 'FileSpreadsheet'
    | 'FolderKanban'
    | 'Settings'
    | 'FlaskConical';
}

export interface NavGroup {
  id: NavGroupId;
  label: string;
  items: NavItem[];
}

export interface BreadcrumbItem {
  label: string;
  moduleId?: ModuleId;
}
