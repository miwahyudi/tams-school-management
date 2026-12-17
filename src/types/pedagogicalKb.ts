export type BloomLevel = 'C1' | 'C2' | 'C3' | 'C4' | 'C5' | 'C6';

export type SoloLevel =
  | 'PRESTRUCTURAL'
  | 'UNISTRUCTURAL'
  | 'MULTISTRUCTURAL'
  | 'RELATIONAL'
  | 'EXTENDED_ABSTRACT';

export type CompetencyDomain = 'KOGNITIF' | 'KETERAMPILAN' | 'SIKAP';

export type ComplexityLevel = 'DASAR' | 'MENENGAH' | 'LANJUT';

export interface VerbEntry {
  id: string;
  verb: string;
  aliases: string[];
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  domain: CompetencyDomain;
  complexity: ComplexityLevel;
  prerequisiteHint: string;
}

export interface CompetencyPattern {
  id: string;
  name: string;
  complexity: ComplexityLevel;
  domain: CompetencyDomain;
  template: string;
  description: string;
}

export interface MaterialPattern {
  id: string;
  label: string;
  markerKeywords: string[];
  scopeHint: string;
}

export interface IndicatorPattern {
  id: string;
  bloomLevel: BloomLevel;
  domain: CompetencyDomain;
  template: string;
}

export interface ComplexityRule {
  level: ComplexityLevel;
  label: string;
  bloomLevels: BloomLevel[];
  soloLevels: SoloLevel[];
  sequencingWeight: number;
  guidance: string;
}

export interface LearningProgressionRule {
  id: string;
  fromComplexity: ComplexityLevel;
  toComplexity: ComplexityLevel;
  ruleLabel: string;
  prerequisiteTemplate: string;
}

export interface ValidatedTpExample {
  id: string;
  subjectCode: string;
  phase: string;
  element: string;
  complexity: ComplexityLevel;
  bloomLevel: BloomLevel;
  soloLevel: SoloLevel;
  formulation: string;
  indicator: string;
  validationNote: string;
}

export interface PedagogicalKnowledgeBaseState {
  version: string;
  updatedAt: string;
  pedagogicalDisclaimer: string;
  verbDictionary: VerbEntry[];
  competencyPatterns: CompetencyPattern[];
  materialPatterns: MaterialPattern[];
  indicatorPatterns: IndicatorPattern[];
  complexityRules: ComplexityRule[];
  learningProgressionRules: LearningProgressionRule[];
  validatedExamples: ValidatedTpExample[];
}
