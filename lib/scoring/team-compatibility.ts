export type TeamEvaluationScore = {
  employeeId: string;
  employeeName: string;
  branchId: string;
  branchName: string;
  positionId: string;
  positionName: string;
  totalScore: number;
  categoryScores: Record<string, number>;
};

export type CompatibilityProblemSeverity = "critical" | "warning" | "info";

export type CompatibilityProblem = {
  code:
    | "insufficient_data"
    | "missing_evaluations"
    | "wide_score_gap"
    | "low_team_performance"
    | "weak_category"
    | "category_misalignment"
    | "branch_gap"
    | "employee_needs_support";
  severity: CompatibilityProblemSeverity;
  title: string;
  detail: string;
  fix: string;
};

export type TeamCompatibilityResult = {
  score: number | null;
  level: "insufficient" | "low" | "moderate" | "good" | "excellent";
  levelLabel: string;
  cycleLabel: string | null;
  submittedCount: number;
  requiredCount: number;
  completionPercentage: number;
  averageScore: number | null;
  consistencyScore: number | null;
  categoryAlignmentScore: number | null;
  scoreGap: number | null;
  confidenceLabel: string;
  problems: CompatibilityProblem[];
};

type CalculateTeamCompatibilityInput = {
  evaluations: TeamEvaluationScore[];
  requiredCount: number;
  cycleLabel?: string | null;
};

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}

function average(values: number[]) {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function populationStandardDeviation(values: number[]) {
  if (values.length < 2) return 0;
  const mean = average(values);
  const variance =
    values.reduce((total, value) => total + (value - mean) ** 2, 0) /
    values.length;
  return Math.sqrt(variance);
}

function consistencyFromScores(values: number[]) {
  if (values.length < 2) return 0;

  // Every standard-deviation point costs three compatibility points.
  // A 10-point standard deviation therefore produces 70% consistency,
  // while a 20-point deviation produces 40%.
  return clamp(100 - populationStandardDeviation(values) * 3);
}

function capByCompletion(score: number, completionPercentage: number) {
  if (completionPercentage < 60) return Math.min(score, 69);
  if (completionPercentage < 80) return Math.min(score, 84);
  return score;
}

function groupAverages(
  evaluations: TeamEvaluationScore[],
  key: "branchId" | "positionId"
) {
  const groups = new Map<string, number[]>();

  for (const evaluation of evaluations) {
    const values = groups.get(evaluation[key]) ?? [];
    values.push(evaluation.totalScore);
    groups.set(evaluation[key], values);
  }

  return Array.from(groups.values()).map((values) => average(values));
}

function categoryAnalysis(evaluations: TeamEvaluationScore[]) {
  const categories = new Map<string, number[]>();

  for (const evaluation of evaluations) {
    for (const [category, rawScore] of Object.entries(evaluation.categoryScores)) {
      const score = Number(rawScore);
      if (!Number.isFinite(score)) continue;

      const values = categories.get(category) ?? [];
      values.push(clamp(score));
      categories.set(category, values);
    }
  }

  const comparable = Array.from(categories.entries())
    .filter(([, values]) => values.length >= 2)
    .map(([name, values]) => ({
      name,
      average: average(values),
      consistency: consistencyFromScores(values),
      standardDeviation: populationStandardDeviation(values),
      count: values.length
    }));

  return {
    categories: comparable,
    alignment:
      comparable.length > 0
        ? average(comparable.map((category) => category.consistency))
        : null
  };
}

function problemPriority(problem: CompatibilityProblem) {
  if (problem.severity === "critical") return 3;
  if (problem.severity === "warning") return 2;
  return 1;
}

export function calculateTeamCompatibility({
  evaluations,
  requiredCount,
  cycleLabel = null
}: CalculateTeamCompatibilityInput): TeamCompatibilityResult {
  const submittedCount = evaluations.length;
  const safeRequiredCount = Math.max(requiredCount, submittedCount);
  const completionPercentage =
    safeRequiredCount === 0
      ? 0
      : clamp((submittedCount / safeRequiredCount) * 100);

  if (submittedCount < 2) {
    return {
      score: null,
      level: "insufficient",
      levelLabel: "بيانات غير كافية",
      cycleLabel,
      submittedCount,
      requiredCount: safeRequiredCount,
      completionPercentage: round(completionPercentage),
      averageScore:
        submittedCount === 1 ? round(clamp(evaluations[0].totalScore)) : null,
      consistencyScore: null,
      categoryAlignmentScore: null,
      scoreGap: null,
      confidenceLabel: "منخفضة",
      problems: [
        {
          code: "insufficient_data",
          severity: "warning",
          title: "لا يمكن قياس توافق فريق من نتيجة واحدة",
          detail: `تم استلام ${submittedCount} من ${safeRequiredCount} تقييمات مطلوبة.`,
          fix: "أكمل تقييم موظفين اثنين على الأقل، ويفضل اكتمال الدورة كلها قبل اتخاذ قرار إداري."
        }
      ]
    };
  }

  const totalScores = evaluations.map((evaluation) =>
    clamp(evaluation.totalScore)
  );
  const teamAverage = average(totalScores);
  const consistencyScore = consistencyFromScores(totalScores);
  const { categories, alignment } = categoryAnalysis(evaluations);
  const categoryAlignmentScore = alignment ?? consistencyScore;
  const scoreGap = Math.max(...totalScores) - Math.min(...totalScores);

  // Compatibility is intentionally not the average score alone:
  // 30% performance level + 35% employee-score consistency
  // + 25% category alignment + 10% evaluation completion.
  // Low completion then applies a confidence cap so partial data cannot
  // create an excellent-looking team score.
  const rawCompatibilityScore = clamp(
    teamAverage * 0.3 +
      consistencyScore * 0.35 +
      categoryAlignmentScore * 0.25 +
      completionPercentage * 0.1
  );
  const compatibilityScore = capByCompletion(
    rawCompatibilityScore,
    completionPercentage
  );

  const problems: CompatibilityProblem[] = [];

  if (completionPercentage < 100) {
    problems.push({
      code: "missing_evaluations",
      severity: completionPercentage < 60 ? "critical" : "warning",
      title: "نسبة التقييمات المكتملة لا تمثل الفريق بالكامل",
      detail: `اكتمل ${submittedCount} من ${safeRequiredCount} تقييمات (${round(completionPercentage)}%).`,
      fix: "حدد موعدا نهائيا واضحا، أرسل تذكيرا للموظفين غير المكتملين، ولا تعتمد قرارا جماعيا قبل رفع نسبة الاكتمال."
    });
  }

  if (scoreGap >= 20) {
    problems.push({
      code: "wide_score_gap",
      severity: scoreGap >= 35 ? "critical" : "warning",
      title: "فجوة كبيرة بين مستويات أفراد الفريق",
      detail: `الفرق بين أعلى وأقل نتيجة هو ${round(scoreGap)} نقطة، وهذا يشير إلى تفاوت في تطبيق معايير التشغيل.`,
      fix: "راجع أقل النتائج مع المدير المباشر، اربط الموظفين الأقوى بزملائهم للتدريب العملي، ثم أعد القياس بعد أسبوعين."
    });
  }

  if (teamAverage < 70) {
    problems.push({
      code: "low_team_performance",
      severity: teamAverage < 55 ? "critical" : "warning",
      title: "متوسط أداء الفريق منخفض",
      detail: `متوسط النتائج الحالي هو ${round(teamAverage)}%.`,
      fix: "اختر أضعف معيارين فقط لخطة تحسين قصيرة، حدد سلوكا قابلا للملاحظة لكل معيار، وتابع التنفيذ في كل شفت."
    });
  }

  const weakestCategory = [...categories].sort(
    (a, b) => a.average - b.average
  )[0];
  if (weakestCategory && weakestCategory.average < 65) {
    problems.push({
      code: "weak_category",
      severity: weakestCategory.average < 50 ? "critical" : "warning",
      title: `ضعف جماعي في معيار: ${weakestCategory.name}`,
      detail: `متوسط الفريق في هذا المعيار ${round(weakestCategory.average)}%.`,
      fix: `نفذ تدريب شفت قصير على "${weakestCategory.name}" مع قائمة تحقق واضحة، ثم راقب الالتزام لثلاثة شفتات متتالية.`
    });
  }

  const mostMisalignedCategory = [...categories].sort(
    (a, b) => b.standardDeviation - a.standardDeviation
  )[0];
  if (
    mostMisalignedCategory &&
    mostMisalignedCategory.standardDeviation >= 15
  ) {
    problems.push({
      code: "category_misalignment",
      severity:
        mostMisalignedCategory.standardDeviation >= 25
          ? "critical"
          : "warning",
      title: `عدم اتساق الفريق في معيار: ${mostMisalignedCategory.name}`,
      detail: `النتائج في هذا المعيار متباعدة؛ درجة الاتساق ${round(mostMisalignedCategory.consistency)}%.`,
      fix: "وحّد طريقة تنفيذ المعيار بين الفروع والشفتات، استخدم مثال أداء صحيح واحد، ثم اطلب من المدير معايرة التقييم مع الفريق."
    });
  }

  const branchAverages = groupAverages(evaluations, "branchId");
  if (branchAverages.length >= 2) {
    const branchGap = Math.max(...branchAverages) - Math.min(...branchAverages);
    if (branchGap >= 15) {
      problems.push({
        code: "branch_gap",
        severity: branchGap >= 25 ? "critical" : "warning",
        title: "فجوة تشغيلية بين الفروع",
        detail: `الفرق بين متوسط أفضل وأضعف فرع هو ${round(branchGap)} نقطة.`,
        fix: "قارن روتين بداية الشفت والإشراف والتدريب بين الفرعين، وانقل الممارسة الأقوى بخطة مسؤول وموعد تنفيذ."
      });
    }
  }

  const lowestEvaluation = [...evaluations].sort(
    (a, b) => a.totalScore - b.totalScore
  )[0];
  if (lowestEvaluation.totalScore < 60 && teamAverage >= 70) {
    problems.push({
      code: "employee_needs_support",
      severity: lowestEvaluation.totalScore < 45 ? "critical" : "warning",
      title: "موظف يحتاج دعما فرديا داخل فريق مستواه أعلى",
      detail: `${lowestEvaluation.employeeName} نتيجته ${round(lowestEvaluation.totalScore)}% مقابل متوسط فريق ${round(teamAverage)}%.`,
      fix: `ضع خطة تدريب فردية لـ ${lowestEvaluation.employeeName} مع مسؤول متابعة، هدف أسبوعي، وإعادة تقييم محددة التاريخ.`
    });
  }

  problems.sort((a, b) => problemPriority(b) - problemPriority(a));

  const level =
    compatibilityScore >= 85
      ? "excellent"
      : compatibilityScore >= 70
        ? "good"
        : compatibilityScore >= 55
          ? "moderate"
          : "low";

  const levelLabel = {
    excellent: "توافق ممتاز",
    good: "توافق جيد",
    moderate: "توافق متوسط",
    low: "توافق منخفض"
  }[level];

  const confidenceLabel =
    completionPercentage >= 90 && submittedCount >= 5
      ? "عالية"
      : completionPercentage >= 70 && submittedCount >= 3
        ? "متوسطة"
        : "منخفضة";

  return {
    score: round(compatibilityScore),
    level,
    levelLabel,
    cycleLabel,
    submittedCount,
    requiredCount: safeRequiredCount,
    completionPercentage: round(completionPercentage),
    averageScore: round(teamAverage),
    consistencyScore: round(consistencyScore),
    categoryAlignmentScore: round(categoryAlignmentScore),
    scoreGap: round(scoreGap),
    confidenceLabel,
    problems: problems.slice(0, 5)
  };
}
