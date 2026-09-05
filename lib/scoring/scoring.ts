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
  if (answers.length < 3) return false;
  const mean = answers.reduce((sum, a) => sum + a.score, 0) / answers.length;
  const maxRateCount = answers.filter((a) => a.score === 5).length;
  const maxRate = maxRateCount / answers.length;
  // Overconfidence: average ≥ 4.5 AND ≥ 60% of answers are rated 5/5
  return mean >= 4.5 && maxRate >= 0.6;
}
