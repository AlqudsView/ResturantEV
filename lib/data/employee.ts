import "server-only";

import { notFound } from "next/navigation";
import { getOrganizationSettingsById, parseScaleLabels } from "@/lib/data/organization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  EmployeeEvaluationForClient,
  EmployeeHomeEvaluation,
  EvaluationAssignmentStatus,
  EvaluatorType,
  Profile
} from "@/types/app";

async function getEmployeeId(profile: Profile) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("employees")
    .select("id")
    .eq("profile_id", profile.id)
    .eq("active", true)
    .eq("status", "active")
    .single();

  return (data as { id: string } | null)?.id ?? null;
}

function status(value: unknown): EvaluationAssignmentStatus {
  return String(value ?? "pending") as EvaluationAssignmentStatus;
}

function evaluatorType(value: unknown): EvaluatorType {
  const type = String(value ?? "self");
  return type === "manager" || type === "admin" ? type : "self";
}

function canShowInEmployeeHistory(
  rowStatus: EvaluationAssignmentStatus,
  showScoreToEmployee: boolean
) {
  if (rowStatus === "pending" || rowStatus === "in_progress" || rowStatus === "assigned") {
    return true;
  }

  return showScoreToEmployee;
}

export async function getEmployeeHomeData(
  profile: Profile
): Promise<EmployeeHomeEvaluation[]> {
  const employeeId = await getEmployeeId(profile);
  if (!employeeId) return [];

  const supabase = await createSupabaseServerClient();
  const settings = profile.organization_id
    ? await getOrganizationSettingsById(profile.organization_id)
    : null;

  const { data } = await supabase
    .from("employee_evaluation_assignments_safe")
    .select(
      "id, title, evaluator_type, status, branch_name, position_name, assigned_at, due_at, submitted_at, score_percentage, risk_level, can_view_score"
    )
    .eq("employee_id", employeeId)
    .order("assigned_at", { ascending: false });

  return ((data ?? []) as Array<Record<string, unknown>>)
    .filter((row) => canShowInEmployeeHistory(status(row.status), settings?.showScoreToEmployee ?? false))
    .map((row) => ({
      id: String(row.id),
      title: String(row.title ?? "تقييم"),
      status: status(row.status),
      evaluatorType: evaluatorType(row.evaluator_type),
      branchName: String(row.branch_name ?? "غير محدد"),
      positionName: String(row.position_name ?? "غير محدد"),
      assignedAt: (row.assigned_at as string | null) ?? null,
      dueAt: (row.due_at as string | null) ?? null,
      submittedAt: (row.submitted_at as string | null) ?? null,
      scorePercentage:
        row.score_percentage === null || row.score_percentage === undefined
          ? null
          : Number(row.score_percentage),
      riskLevel: (row.risk_level as string | null) ?? null,
      canViewScore: Boolean(row.can_view_score)
    }));
}

export async function getEmployeeEvaluationForClient(
  profile: Profile,
  evaluationId: string
): Promise<EmployeeEvaluationForClient> {
  const employeeId = await getEmployeeId(profile);
  if (!employeeId) notFound();

  const supabase = await createSupabaseServerClient();
  const settings = profile.organization_id
    ? await getOrganizationSettingsById(profile.organization_id)
    : null;

  const { data: evaluation } = await supabase
    .from("employee_evaluation_assignments_safe")
    .select(
      "id, title, evaluator_type, status, position_id, position_name, due_at, submitted_at, score_percentage, risk_level, can_view_score"
    )
    .eq("id", evaluationId)
    .eq("employee_id", employeeId)
    .single();

  if (!evaluation) notFound();

  const safeEvaluation = evaluation as Record<string, unknown>;
  let evaluationStatus = status(safeEvaluation.status);

  if (evaluationStatus === "pending" || evaluationStatus === "assigned") {
    await supabase.rpc("start_employee_evaluation", {
      p_assignment_id: evaluationId
    });
    evaluationStatus = "in_progress";
  }

  const { data: questions } = await supabase
    .from("employee_questions_safe")
    .select("id, category_id, category_name, question_text_ar, answer_type, required, labels, sort_order")
    .eq("assignment_id", evaluationId)
    .order("category_name", { ascending: true })
    .order("sort_order", { ascending: true });

  return {
    id: String(safeEvaluation.id),
    title: String(safeEvaluation.title ?? "تقييم"),
    status: evaluationStatus,
    evaluatorType: evaluatorType(safeEvaluation.evaluator_type),
    positionName: String(safeEvaluation.position_name ?? "غير محدد"),
    dueAt: (safeEvaluation.due_at as string | null) ?? null,
    submittedAt: (safeEvaluation.submitted_at as string | null) ?? null,
    scorePercentage:
      safeEvaluation.score_percentage === null || safeEvaluation.score_percentage === undefined
        ? null
        : Number(safeEvaluation.score_percentage),
    riskLevel: (safeEvaluation.risk_level as string | null) ?? null,
    canViewScore: Boolean(safeEvaluation.can_view_score),
    allowEmployeeComments: settings?.allowEmployeeComments ?? true,
    requireAllQuestions: settings?.requireAllQuestions ?? true,
    questions: ((questions ?? []) as Array<Record<string, unknown>>).map((question) => ({
      id: String(question.id),
      categoryId: String(question.category_id),
      categoryName: String(question.category_name),
      questionText: String(question.question_text_ar),
      answerType:
        String(question.answer_type ?? "rating_1_5") === "text" ? "text" : "rating_1_5",
      required: Boolean(question.required ?? true),
      answerScale: parseScaleLabels(question.labels)
    }))
  };
}
