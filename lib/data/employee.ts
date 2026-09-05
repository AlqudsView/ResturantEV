import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import { getOrganizationSettingsById, parseScaleLabels } from "@/lib/data/organization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  EmployeeEvaluationForClient,
  EmployeeHomeEvaluation,
  EmployeeTetradOption,
  EvaluationAssignmentStatus,
  EvaluatorType,
  Profile
} from "@/types/app";

async function getEmployeeId(profile: Profile, supabase: SupabaseClient) {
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

function canShowInEmployeeHistory(rowStatus: EvaluationAssignmentStatus) {
  // Always show every non-cancelled assignment — completed ones must remain visible
  // so the dashboard counters survive after submission. Score visibility is
  // controlled separately by canViewScore (set by the view) and the UI render.
  return rowStatus !== "cancelled";
}

export async function getEmployeeHomeData(
  profile: Profile
): Promise<EmployeeHomeEvaluation[]> {
  const supabase = await createSupabaseServerClient();
  const employeeId = await getEmployeeId(profile, supabase);
  if (!employeeId) return [];

  const { data } = await supabase
    .from("employee_evaluation_assignments_safe")
    .select(
      "id, title, evaluator_type, status, branch_name, position_name, assigned_at, due_at, submitted_at, score_percentage, risk_level, can_view_score"
    )
    .eq("employee_id", employeeId)
    .order("assigned_at", { ascending: false });

  return ((data ?? []) as Array<Record<string, unknown>>)
    .filter((row) => canShowInEmployeeHistory(status(row.status)))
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
  const supabase = await createSupabaseServerClient();
  const [employeeId, settings] = await Promise.all([
    getEmployeeId(profile, supabase),
    profile.organization_id
      ? getOrganizationSettingsById(profile.organization_id)
      : Promise.resolve(null)
  ]);
  if (!employeeId) notFound();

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

  const [{ data: questions }, { data: tetradOptions }] = await Promise.all([
    supabase
      .from("employee_questions_safe")
      .select("id, category_id, category_name, question_text_ar, answer_type, required, labels, sort_order")
      .eq("assignment_id", evaluationId)
      .order("category_name", { ascending: true })
      .order("sort_order", { ascending: true }),
    supabase
      .from("employee_question_options_safe")
      .select("id, question_id, option_text_ar, sort_order")
      .eq("assignment_id", evaluationId)
      .order("sort_order", { ascending: true })
  ]);

  const optionsByQuestion = new Map<string, EmployeeTetradOption[]>();
  for (const row of (tetradOptions ?? []) as Array<Record<string, unknown>>) {
    const questionId = String(row.question_id);
    const list = optionsByQuestion.get(questionId) ?? [];
    list.push({ id: String(row.id), text: String(row.option_text_ar) });
    optionsByQuestion.set(questionId, list);
  }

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
    questions: ((questions ?? []) as Array<Record<string, unknown>>).map((question) => {
      const rawType = String(question.answer_type ?? "rating_1_5");
      const answerType =
        rawType === "disc_tetrad" ? "disc_tetrad" : rawType === "text" ? "text" : "rating_1_5";
      return {
        id: String(question.id),
        categoryId: String(question.category_id),
        categoryName: String(question.category_name),
        questionText: String(question.question_text_ar),
        answerType,
        required: Boolean(question.required ?? true),
        answerScale: parseScaleLabels(question.labels),
        options: optionsByQuestion.get(String(question.id)) ?? []
      };
    })
  };
}

export type EmployeeCoachingProfile = {
  primaryType: string;
  secondaryType: string;
  reliable: boolean;
  idealPrimary: string | null;
  idealSecondary: string | null;
};

// Option-3 hybrid: the employee sees their blend + reliability (no numbers). RLS on
// coaching_profile_safe restricts the row to the signed-in employee's own assignment.
export async function getEmployeeCoachingProfile(
  assignmentId: string
): Promise<EmployeeCoachingProfile | null> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("coaching_profile_safe")
    .select("primary_type, secondary_type, reliable, ideal_primary, ideal_secondary")
    .eq("assignment_id", assignmentId)
    .maybeSingle();

  if (!data) return null;
  const row = data as Record<string, unknown>;
  return {
    primaryType: String(row.primary_type ?? ""),
    secondaryType: String(row.secondary_type ?? ""),
    reliable: Boolean(row.reliable),
    idealPrimary: (row.ideal_primary as string | null) ?? null,
    idealSecondary: (row.ideal_secondary as string | null) ?? null
  };
}
