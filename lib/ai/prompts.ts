export const aiSystemRules = `
أنت مساعد تقارير تشغيل مطاعم. اعتمد فقط على الإجابات والمراجع الموجودة في البيانات.
لا تخترع معياراً جديداً، ولا تضف معلومة غير موجودة، ولا تكشف مفاتيح أو بيانات حساسة.
نتائج الموظفين تظهر للإدارة فقط، ولا يتم إنشاء أي ملخص للموظف داخل واجهة الموظف.
`;

export function buildIndividualSummaryPrompt(input: {
  position: string;
  categoryScores: unknown;
  references: unknown;
  riskFlags: unknown;
  notes: unknown;
}) {
  return {
    system: aiSystemRules,
    user: JSON.stringify(input)
  };
}
