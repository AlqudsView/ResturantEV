"use server";

import { redirect } from "next/navigation";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { withServerActionTiming } from "@/lib/observability/server-timing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  answerSubmissionSchema,
  discAnswerSchema,
  validityAnswerSchema
} from "@/lib/validation/evaluation";

export type SubmitEvaluationState = {
  error?: string;
};

async function submitEvaluationFormActionImpl(
  evaluationId: string,
  _previousState: SubmitEvaluationState,
  formData: FormData
): Promise<SubmitEvaluationState> {
  const profile = await requireEmployeeProfile();
  const supabase = await createSupabaseServerClient();
  const settingsQuery = profile.organization_id
    ? supabase
        .from("organization_settings")
        .select("require_all_questions, allow_employee_comments")
        .eq("organization_id", profile.organization_id)
        .maybeSingle()
    : Promise.resolve({ data: null });
  const employeeQuery = supabase
    .from("employees")
    .select("id")
    .eq("profile_id", profile.id)
    .eq("active", true)
    .eq("status", "active")
    .single();

  const [{ data: settings }, { data: employee }] = await Promise.all([
    settingsQuery,
    employeeQuery
  ]);

  const settingsRow = (settings ?? {}) as Record<string, unknown>;
  const requireAllQuestions = Boolean(settingsRow.require_all_questions ?? true);
  const allowEmployeeComments = Boolean(settingsRow.allow_employee_comments ?? true);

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
    .select("id, answer_type, required")
    .eq("assignment_id", evaluationId);

  const questionRows = (questions ?? []) as Array<Record<string, unknown>>;
  if (questionRows.length === 0) {
    return { error: "لا يوجد أسئلة معتمدة ومرتبطة بمراجع لهذا المنصب." };
  }

  // DISC personality assessment path (tetrads + agree-scale validity items).
  const isDiscAssessment = questionRows.some(
    (question) => String(question.answer_type) === "disc_tetrad"
  );

  if (isDiscAssessment) {
    const discAnswers: Array<{
      question_id: string;
      most_option_id: string;
      least_option_id: string;
    }> = [];
    const validityAnswers: Array<{ question_id: string; score: number }> = [];

    for (const question of questionRows) {
      const questionId = String(question.id);

      if (String(question.answer_type) === "disc_tetrad") {
        const parsed = discAnswerSchema.safeParse({
          questionId,
          mostOptionId: formData.get(`most_${questionId}`),
          leastOptionId: formData.get(`least_${questionId}`)
        });
        if (!parsed.success) {
          return {
            error: "اختر الأقرب والأبعد (وبشرط يكونوا مختلفين) لكل سؤال."
          };
        }
        discAnswers.push({
          question_id: parsed.data.questionId,
          most_option_id: parsed.data.mostOptionId,
          least_option_id: parsed.data.leastOptionId
        });
      } else {
        const parsed = validityAnswerSchema.safeParse({
          questionId,
          score: formData.get(`score_${questionId}`)
        });
        if (!parsed.success) {
          return { error: "أجب على كل أسئلة التحقق قبل الإرسال." };
        }
        validityAnswers.push({
          question_id: parsed.data.questionId,
          score: parsed.data.score
        });
      }
    }

    if (discAnswers.length === 0) {
      return { error: "لا يوجد أسئلة سمات لهذا المنصب." };
    }

    const { error } = await supabase.rpc("submit_disc_assessment", {
      p_evaluation_id: evaluationId,
      p_answers: discAnswers,
      p_validity: validityAnswers
    });

    if (error) {
      return { error: error.message };
    }

    redirect(`/employee/evaluations/${evaluationId}/submitted`);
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

export async function submitEvaluationFormAction(
  evaluationId: string,
  previousState: SubmitEvaluationState,
  formData: FormData
): Promise<SubmitEvaluationState> {
  return withServerActionTiming("submitEvaluationFormAction", () =>
    submitEvaluationFormActionImpl(evaluationId, previousState, formData)
  );
}
