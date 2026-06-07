import { redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { requireEmployeeProfile } from "@/lib/auth/session";
import { getEmployeeEvaluationForClient } from "@/lib/data/employee";
import { EvaluationForm } from "./EvaluationForm";

export default async function EmployeeEvaluationPage({
  params
}: {
  params: Promise<{ evaluationId: string }>;
}) {
  const { evaluationId } = await params;
  const profile = await requireEmployeeProfile();
  const evaluation = await getEmployeeEvaluationForClient(profile, evaluationId);

  if (
    evaluation.submittedAt ||
    evaluation.status === "submitted" ||
    evaluation.status === "reviewed" ||
    evaluation.status === "closed"
  ) {
    redirect(`/employee/evaluations/${evaluationId}/submitted`);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-[2rem] bg-[var(--coffee)] px-6 py-7 text-white shadow-[var(--shadow-card)] sm:px-8">
        <Badge className="border-white/10 bg-white/8 text-white">تقييم ذاتي</Badge>
        <h1 className="mt-4 text-3xl font-black sm:text-4xl">{evaluation.title}</h1>
        <p className="mt-3 text-white/60">المنصب: {evaluation.positionName}</p>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-white/60">
          اختر الإجابة الأقرب لواقع عملك. لا توجد إجابة مثالية؛ الهدف هو فهم نقاط القوة وفرص التطوير.
        </p>
      </section>

      <EvaluationForm evaluation={evaluation} />
    </div>
  );
}
