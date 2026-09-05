"use server";

import { revalidatePath } from "next/cache";
import { requireAdminProfile } from "@/lib/auth/session";
import { withServerActionTiming } from "@/lib/observability/server-timing";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createQuestionSchema } from "@/lib/validation/question";

async function createQuestionActionImpl(formData: FormData) {
  const profile = await requireAdminProfile();
  const parsed = createQuestionSchema.parse({
    position_id: formData.get("position_id"),
    category_id: formData.get("category_id"),
    question_text_ar: formData.get("question_text_ar"),
    question_text_en: formData.get("question_text_en") || null,
    answer_scale_id: formData.get("answer_scale_id"),
    weight: formData.get("weight"),
    reference_id: formData.get("reference_id"),
    reference_note: formData.get("reference_note"),
    question_type: formData.get("question_type") || "scale",
    is_reverse_question: formData.get("is_reverse_question") === "on",
    requires_example_on_high_score: false,
    requires_note_on_low_score: false,
    risk_flag_threshold: formData.get("risk_flag_threshold") || null,
    evaluation_purpose: formData.get("evaluation_purpose"),
    risk_signal_low: formData.get("risk_signal_low"),
    admin_recommendation_logic: formData.get("admin_recommendation_logic"),
    active: formData.get("active") !== "off",
    approval_status: formData.get("approval_status") || "approved"
  });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("questions").insert({
    ...parsed,
    organization_id: profile.organization_id,
    created_by: profile.id
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/questions");
}

export async function createQuestionAction(formData: FormData) {
  return withServerActionTiming("createQuestionAction", () =>
    createQuestionActionImpl(formData)
  );
}
