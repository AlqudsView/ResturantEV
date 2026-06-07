import type { TeamReport } from "@/types/app";

export function isTeamReportFinal(report: TeamReport) {
  return report.status === "final" && report.completionPercentage >= 100;
}

export function completionCopy(report: TeamReport) {
  if (isTeamReportFinal(report)) {
    return "تقرير الفريق النهائي جاهز.";
  }

  return `تقرير الفريق غير مكتمل بعد. تم إرسال ${report.submittedCount} من ${report.requiredCount} تقييم.`;
}
