export type ScoringQuestion = {
  id: string;
  categoryId: string;
  weight: number;
  maxScore: number;
  isReverseQuestion?: boolean;
};

export type ScoringAnswer = {
  questionId: string;
  score: number;
  exampleText?: string | null;
};

export function scorePercentage(
  questions: ScoringQuestion[],
  answers: ScoringAnswer[]
) {
  const answerByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const totals = questions.reduce(
    (acc, question) => {
      const answer = answerByQuestion.get(question.id);
      if (!answer) return acc;
      const rawScore = question.isReverseQuestion
        ? question.maxScore + 1 - answer.score
        : answer.score;
      acc.earned += (rawScore / question.maxScore) * question.weight;
      acc.possible += question.weight;
      return acc;
    },
    { earned: 0, possible: 0 }
  );

  return totals.possible === 0 ? 0 : (totals.earned / totals.possible) * 100;
}

export function riskLevelFromPercentage(percentage: number) {
  if (percentage >= 85) return "أداء قوي";
  if (percentage >= 70) return "أداء منيح";
  if (percentage >= 55) return "بحاجة تحسين";
  return "بحاجة متابعة عاجلة";
}

export function hasOverconfidence(answers: ScoringAnswer[]) {
  if (answers.length === 0) return false;
  const perfect = answers.filter((answer) => answer.score === 5);
  const missingExamples = perfect.filter((answer) => !answer.exampleText);
  return perfect.length / answers.length > 0.85 && missingExamples.length > 0;
}
