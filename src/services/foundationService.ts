import {
  MOCK_ACADEMIC_PERIODS,
  MOCK_ADMIN_DOCS,
  MOCK_ASSESSMENTS,
  MOCK_ATPS,
  MOCK_CPS,
  MOCK_CURRICULUMS,
  MOCK_GRADE_SHEET,
  MOCK_INSTITUTION,
  MOCK_LEARNING_GROUPS,
  MOCK_RECENT_ACTIVITIES,
  MOCK_REPORT_CARDS,
  MOCK_STUDENTS,
  MOCK_TEACHERS,
  MOCK_TPS,
} from '../mocks/tamsMockData';

/**
 * Foundation mock service layer.
 * Uses purely local synthetic datasets so UI development & state testing
 * run deterministically without production database writes or AI API calls.
 */
export const foundationService = {
  getInstitution: () => MOCK_INSTITUTION,
  getAcademicPeriods: () => MOCK_ACADEMIC_PERIODS,
  getTeachers: () => MOCK_TEACHERS,
  getStudents: () => MOCK_STUDENTS,
  getLearningGroups: () => MOCK_LEARNING_GROUPS,
  getCurriculums: () => MOCK_CURRICULUMS,
  getCps: () => MOCK_CPS,
  getTps: () => MOCK_TPS,
  getAtps: () => MOCK_ATPS,
  getAssessments: () => MOCK_ASSESSMENTS,
  getGradeSheet: () => MOCK_GRADE_SHEET,
  getReportCards: () => MOCK_REPORT_CARDS,
  getAdminDocs: () => MOCK_ADMIN_DOCS,
  getRecentActivities: () => MOCK_RECENT_ACTIVITIES,
};
