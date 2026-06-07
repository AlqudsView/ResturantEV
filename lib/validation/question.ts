import { z } from "zod";

export const createQuestionSchema = z.object({
  position_id: z.uuid(),
  category_id: z.uuid(),
  question_text_ar: z.string().trim().min(12, "اكتب سؤالاً واضحاً."),
  question_text_en: z.string().trim().optional().nullable(),
  answer_scale_id: z.uuid(),
  weight: z.coerce.number().positive().max(10),
  reference_id: z.uuid("كل سؤال يجب أن يكون مرتبطاً بمرجع واضح."),
  reference_note: z.string().trim().min(3, "أضف ملاحظة مرجعية قصيرة."),
  question_type: z.enum(["scale", "yes_no", "text"]).default("scale"),
  is_reverse_question: z.coerce.boolean().default(false),
  requires_example_on_high_score: z.coerce.boolean().default(false),
  requires_note_on_low_score: z.coerce.boolean().default(false),
  risk_flag_threshold: z.coerce.number().int().min(1).max(5).nullable().optional(),
  evaluation_purpose: z.string().trim().min(8),
  risk_signal_low: z.string().trim().min(8),
  admin_recommendation_logic: z.string().trim().min(8),
  active: z.coerce.boolean().default(true),
  approval_status: z.enum(["draft", "approved", "archived"]).default("approved")
});

export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
