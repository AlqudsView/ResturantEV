import { z } from "zod";

export const answerSubmissionSchema = z.object({
  questionId: z.uuid(),
  score: z.coerce.number().int().min(1).max(5),
  note: z.string().trim().max(1000).optional(),
  exampleText: z.string().trim().max(1000).optional()
});

export type AnswerSubmission = z.infer<typeof answerSubmissionSchema>;
