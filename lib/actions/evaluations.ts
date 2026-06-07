"use server";

import { redirect } from "next/navigation";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { answerSubmissionSchema } from "@/lib/validation/evaluation";

export type SubmitEvaluationState = {
  error?: string;
};

export async function submitEvaluationFormAction(
  evaluationId: string,
  _previousState: SubmitEvaluationState,
  formData: FormData
): Promise<SubmitEvaluationState> {
  const profile = await requireEmployeeProfile();
  const supabase = await createSupabaseServerClient();
  const { data: settings } = profile.organization_id
    ? await supabase
        .from("organization_settings")
        .select("require_all_questions, allow_employee_comments")
        .eq("organization_id", profile.organization_id)
        .maybeSingle()
    : { data: null };

  const settingsRow = (settings ?? {}) as Record<string, unknown>;
  const requireAllQuestions = Boolean(settingsRow.require_all_questions ?? true);
  const allowEmployeeComments = Boolean(settingsRow.allow_employee_comments ?? true);

  const { data: employee } = await supabase
    .from("employees")
    .select("id")
    .eq("profile_id", profile.id)
    .eq("active", true)
    .eq("status", "active")
    .single();

  if (!employee) return { error: "لم يتم العثور على ملف الموظف." };

  const { data: evaluation } = await supabase
    .from("employee_evaluation_assignments_safe")
    .select("id, employee_id, position_id, status")
    .eq("id", evaluationId)
    .eq("employee_id", (employee as { id: string }).id)
    .single();

  if (!evaluation) return { error: "لا يمكنك الوصول لهذا التقييم." };

  const evaluationRow = evaluation as Record<string, unknown>;
  if (evaluationRow.status === "submitted") {
    redirect(`/employee/evaluations/${evaluationId}/submitted`);
  }

  if (!["pending", "assigned", "in_progress", "reopened"].includes(String(evaluationRow.status))) {
    return { error: "هذه الدورة لا تستقبل إجابات جديدة." };
  }

  const { data: questions } = await supabase
    .from("employee_questions_safe")
    .select("id")
    .eq("assignment_id", evaluationId);

  const questionRows = (questions ?? []) as Array<Record<string, unknown>>;
  if (questionRows.length === 0) {
    return { error: "لا يوجد أسئلة معتمدة ومرتبطة بمراجع لهذا المنصب." };
  }

  const answers = [];

  for (const question of questionRows) {
    const questionId = String(question.id);
    const mustAnswer = requireAllQuestions || Boolean(question.required ?? true);
    const score = formData.get(`score_${questionId}`);

    if (!score && !mustAnswer) continue;

    const parsed = answerSubmissionSchema.safeParse({
      questionId,
      score,
      note: allowEmployeeComments ? formData.get(`note_${questionId}`) || undefined : undefined,
      exampleText: allowEmployeeComments
        ? formData.get(`example_${questionId}`) || undefined
        : undefined
    });

    if (!parsed.success) {
      return {
        error: mustAnswer
          ? "أجب على كل الأسئلة المطلوبة قبل إرسال التقييم."
          : "تحقق من الإجابات قبل إرسال التقييم."
      };
    }

    answers.push({
      question_id: parsed.data.questionId,
      score: parsed.data.score,
      note: parsed.data.note ?? null,
      example_text: parsed.data.exampleText ?? null
    });
  }

  if (answers.length === 0) {
    return { error: "أجب على سؤال واحد على الأقل قبل إرسال التقييم." };
  }

  const { error } = await supabase.rpc("submit_employee_evaluation", {
    p_evaluation_id: evaluationId,
    p_answers: answers
  });

  if (error) {
    return { error: error.message };
  }

  redirect(`/employee/evaluations/${evaluationId}/submitted`);
}
