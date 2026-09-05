import { z } from "zod";

export const answerSubmissionSchema = z.object({
  questionId: z.uuid(),
  score: z.coerce.number().int().min(1).max(5),
  note: z.string().trim().max(1000).optional(),
  exampleText: z.string().trim().max(1000).optional()
});

export type AnswerSubmission = z.infer<typeof answerSubmissionSchema>;

// A DISC tetrad answer: pick the most-like-me and least-like-me option (must differ).
export const discAnswerSchema = z
  .object({
    questionId: z.uuid(),
    mostOptionId: z.uuid(),
    leastOptionId: z.uuid()
  })
  .refine((value) => value.mostOptionId !== value.leastOptionId, {
    message: "اختر عبارة مختلفة للأقرب والأبعد."
  });

export type DiscAnswer = z.infer<typeof discAnswerSchema>;

// A validity item answer (agree scale 1..5).
export const validityAnswerSchema = z.object({
  questionId: z.uuid(),
  score: z.coerce.number().int().min(1).max(5)
});
