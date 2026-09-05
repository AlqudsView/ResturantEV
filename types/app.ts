export type UserRole =
  | "platform_owner"
  | "org_owner"
  | "admin"
  | "branch_manager"
  | "employee";

export type Profile = {
  id: string;
  organization_id: string | null;
  full_name: string | null;
  role: UserRole;
  active: boolean;
};

export type AnswerScaleOption = {
  value: number;
  label: string;
};

export type EvaluationAssignmentStatus =
  | "pending"
  | "in_progress"
  | "submitted"
  | "reviewed"
  | "closed"
  | "cancelled"
  | "assigned"
  | "reopened";

export type EvaluatorType = "self" | "manager" | "admin";

export type EmployeeHomeEvaluation = {
  id: string;
  title: string;
  status: EvaluationAssignmentStatus;
  evaluatorType: EvaluatorType;
  branchName: string;
  positionName: string;
  assignedAt: string | null;
  dueAt: string | null;
  submittedAt: string | null;
  scorePercentage: number | null;
  riskLevel: string | null;
  canViewScore: boolean;
};

export type EmployeeTetradOption = {
  id: string;
  text: string;
};

export type EmployeeQuestionForClient = {
  id: string;
  categoryId: string;
  categoryName: string;
  questionText: string;
  answerType: "rating_1_5" | "yes_no" | "text" | "disc_tetrad";
  required: boolean;
  answerScale: AnswerScaleOption[];
  // Populated only for disc_tetrad questions (the 4 statements to rank most/least).
  options: EmployeeTetradOption[];
};

export type EmployeeEvaluationForClient = {
  id: string;
  title: string;
  status: EvaluationAssignmentStatus;
  evaluatorType: EvaluatorType;
  positionName: string;
  dueAt: string | null;
  submittedAt: string | null;
  scorePercentage: number | null;
  riskLevel: string | null;
  canViewScore: boolean;
  allowEmployeeComments: boolean;
  requireAllQuestions: boolean;
  questions: EmployeeQuestionForClient[];
};

export type AdminEvaluationResult = {
  id: string;
  employeeName: string;
  branchName: string;
  positionName: string;
  submittedAt: string | null;
  totalScore: number | null;
  scorePercentage: number | null;
  riskLevel: string | null;
  consistencyScore: number | null;
  overconfidenceFlag: boolean;
  reviewStatus: string;
  adminNotes: string | null;
  answers: Array<{
    id: string;
    score: number;
    note: string | null;
    exampleText: string | null;
    questionText: string;
    categoryName: string;
    referenceTitle: string;
    referenceType: string;
    riskSignalLow: string;
    adminRecommendationLogic: string;
  }>;
};

export type TeamReport = {
  id: string;
  cycleId: string;
  status: "incomplete" | "final";
  completionPercentage: number;
  submittedCount: number;
  requiredCount: number;
  overallScore: number | null;
  teamStatus: string | null;
  recommendedTrainingPlan: string | null;
  operationalImprovementPlan: string | null;
};
