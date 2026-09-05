import "server-only";

import { notFound } from "next/navigation";
import { getOrganizationSettingsById } from "@/lib/data/organization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { fitVerdict, isDiscType, type DiscType } from "@/lib/scoring/disc";
import { scoreDisc, type TetradPick, type ValidityAnswer } from "@/lib/scoring/disc-score";
import type { AdminEvaluationResult, AnswerScaleOption, Profile, TeamReport } from "@/types/app";

export type EmployeeSetupOptions = {
  branches: Array<{ id: string; name: string }>;
  positions: Array<{ id: string; name: string }>;
  cycles: Array<{ id: string; title: string }>;
};

export type AdminEmployeeRow = {
  id: string;
  fullName: string;
  email: string | null;
  branchName: string;
  positionName: string;
  inviteStatus: string;
  active: boolean;
};

export type AssignmentOption = {
  cycles: Array<{ id: string; title: string }>;
  templates: Array<{ id: string; name: string }>;
  activeQuestionCount: number;
};

export type EmployeeEvaluationHistoryRow = {
  id: string;
  title: string;
  evaluatorType: string;
  status: string;
  assignedAt: string | null;
  dueAt: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  score: number | null;
};

export type AdminEmployeeProfile = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  active: boolean;
  branchName: string;
  positionName: string;
  latestScore: number | null;
  averageScore: number | null;
  history: EmployeeEvaluationHistoryRow[];
  assignmentOptions: AssignmentOption;
};

export type BranchAdminRow = {
  id: string;
  nameAr: string;
  nameEn: string | null;
  location: string | null;
  managerName: string | null;
  managerEmail: string | null;
  phone: string | null;
  status: string;
  active: boolean;
};

export type PositionAdminRow = {
  id: string;
  nameAr: string;
  nameEn: string | null;
  department: string | null;
  description: string | null;
  status: string;
  active: boolean;
};

export type ReferenceAdminRow = {
  id: string;
  titleAr: string;
  titleEn: string | null;
  description: string | null;
  category: string;
  defaultWeight: number;
  appliesToPositionId: string | null;
  appliesToPositionName: string | null;
  status: string;
  active: boolean;
};

export type QuestionAdminRow = {
  id: string;
  questionText: string;
  questionTextEn: string | null;
  positionId: string;
  positionName: string;
  categoryName: string;
  referenceId: string;
  referenceTitle: string;
  referenceType: string;
  answerType: string;
  weight: number;
  required: boolean;
  status: string;
  active: boolean;
  sortOrder: number;
  approvalStatus: string;
  version: number;
  // For DISC tetrads: the 4 statements shown to the employee (empty for rating items).
  options: string[];
};

export type QuestionFormOptions = {
  positions: Array<{ id: string; name: string }>;
  references: Array<{
    id: string;
    title: string;
    category: string;
    appliesToPositionId: string | null;
  }>;
};

export type CycleAdminRow = {
  id: string;
  name: string;
  startDate: string | null;
  endDate: string | null;
  status: string;
  branchId: string | null;
  branchName: string | null;
  positionId: string | null;
  positionName: string | null;
  notes: string | null;
};

export type OrganizationSettingsForAdmin = {
  organizationName: string;
  logoUrl: string | null;
  defaultLanguage: string;
  timezone: string;
  brandColor: string;
  allowEmployeeComments: boolean;
  requireAllQuestions: boolean;
  showScoreToEmployee: boolean;
  reportVisibility: string;
  evaluationScaleLabels: AnswerScaleOption[];
};

export type ReviewQueueItem = {
  evaluationId: string;
  employeeName: string;
  branchName: string;
  positionName: string;
  submittedAt: string | null;
  scorePercentage: number | null;
  riskLevel: string | null;
  reviewStatus: string;
  existingReview: {
    managerRating: number | null;
    comments: string | null;
    improvementPlan: string | null;
    finalRecommendation: string | null;
  } | null;
};

export type ReportsFoundation = {
  totals: {
    employees: number;
    submittedEvaluations: number;
    missingEvaluations: number;
    averageScore: number | null;
  };
  branchAverages: Array<{ id: string; name: string; average: number; count: number }>;
  positionAverages: Array<{ id: string; name: string; average: number; count: number }>;
  categoryScores: Array<{ name: string; average: number; count: number }>;
  strongestCriteria: Array<{ name: string; average: number; count: number }>;
  weakestCriteria: Array<{ name: string; average: number; count: number }>;
  topPerformers: Array<{ name: string; score: number; branch: string; position: string }>;
  employeesNeedingImprovement: Array<{
    name: string;
    score: number;
    branch: string;
    position: string;
  }>;
  missingEvaluations: Array<{ name: string; branch: string; position: string; status: string }>;
};

function orgId(profile: Profile) {
  if (!profile.organization_id) {
    throw new Error("This profile is not linked to an organization.");
  }

  return profile.organization_id;
}

function asRows<T extends Record<string, unknown>>(data: unknown): T[] {
  return (data ?? []) as T[];
}

function text(value: unknown, defaultValue = "") {
  if (value === null || value === undefined) return defaultValue;
  return String(value);
}

function nullableText(value: unknown) {
  return value === null || value === undefined || value === "" ? null : String(value);
}

function assignmentStatusLabel(value: unknown) {
  const status = text(value);
  const labels: Record<string, string> = {
    assigned: "مُعيّن",
    pending: "لسه ما بلّش",
    in_progress: "قيد الإجابة",
    submitted: "تم الإرسال",
    reviewed: "تمت المراجعة",
    closed: "مغلق",
    cancelled: "ملغي",
    reopened: "انفتح من جديد"
  };

  return labels[status] ?? status;
}

function average(values: number[]) {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function rounded(value: number) {
  return Math.round(value * 10) / 10;
}

const submittedAssignmentStatuses = new Set(["submitted", "reviewed", "closed"]);

function mapAverages<T extends { key: string; label: string; score: number }>(items: T[]) {
  const grouped = new Map<string, { label: string; scores: number[] }>();

  for (const item of items) {
    const current = grouped.get(item.key) ?? { label: item.label, scores: [] };
    current.scores.push(item.score);
    grouped.set(item.key, current);
  }

  return Array.from(grouped.entries())
    .map(([id, item]) => ({
      id,
      name: item.label,
      average: rounded(average(item.scores) ?? 0),
      count: item.scores.length
    }))
    .sort((a, b) => b.average - a.average);
}

// DISC team dashboard: type composition + role fit (development view, not a performance
// score). Reuses getDiscProfiles (recomputed by the tested engine from raw most/least picks).
export async function getAdminDashboard(profile: Profile) {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);

  const [{ count: branches }, { count: employees }, profiles] = await Promise.all([
    supabase
      .from("branches")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("active", true)
      .eq("status", "active"),
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("active", true)
      .eq("status", "active"),
    getDiscProfiles(profile)
  ]);

  const typeCounts: Record<DiscType, number> = { D: 0, I: 0, S: 0, C: 0 };
  const fitCounts = { high: 0, medium: 0, low: 0 };
  let needsConfirmation = 0;

  const withFit = profiles.map((row) => {
    if (row.primaryType) typeCounts[row.primaryType] += 1;
    if (!row.reliable) needsConfirmation += 1;
    const fit =
      row.primaryType && row.secondaryType
        ? fitVerdict(row.primaryType, row.secondaryType, row.idealPrimary, row.idealSecondary)
        : null;
    if (fit) fitCounts[fit.level] += 1;
    return { row, fit };
  });

  return {
    branches: branches ?? 0,
    employees: employees ?? 0,
    totalProfiles: profiles.length,
    typeCounts,
    fitCounts,
    needsConfirmation,
    latestProfiles: withFit.slice(0, 6).map(({ row, fit }) => ({
      assignmentId: row.assignmentId,
      employeeName: row.employeeName,
      positionName: row.positionName,
      branchName: row.branchName,
      primaryType: row.primaryType,
      secondaryType: row.secondaryType,
      reliable: row.reliable,
      fitLevel: fit ? fit.level : null,
      fitLabel: fit ? fit.labelAr : null
    }))
  };
}

export async function getBranchesForAdmin(profile: Profile): Promise<BranchAdminRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("branches")
    .select("id, name_ar, name_en, location, manager_name, manager_email, phone, status, active")
    .eq("organization_id", orgId(profile))
    .order("created_at", { ascending: false });

  return asRows(data).map((row) => ({
    id: text(row.id),
    nameAr: text(row.name_ar),
    nameEn: nullableText(row.name_en),
    location: nullableText(row.location),
    managerName: nullableText(row.manager_name),
    managerEmail: nullableText(row.manager_email),
    phone: nullableText(row.phone),
    status: text(row.status, Boolean(row.active) ? "active" : "inactive"),
    active: Boolean(row.active)
  }));
}

export async function getPositionsForAdmin(profile: Profile): Promise<PositionAdminRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("positions")
    .select("id, name_ar, name_en, department, description_ar, status, active")
    .eq("organization_id", orgId(profile))
    .order("created_at", { ascending: false });

  return asRows(data).map((row) => ({
    id: text(row.id),
    nameAr: text(row.name_ar),
    nameEn: nullableText(row.name_en),
    department: nullableText(row.department),
    description: nullableText(row.description_ar),
    status: text(row.status, Boolean(row.active) ? "active" : "inactive"),
    active: Boolean(row.active)
  }));
}

export async function getReferencesForAdmin(profile: Profile): Promise<ReferenceAdminRow[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const [{ data: references }, { data: positions }] = await Promise.all([
    supabase
      .from("reference_sources")
      .select(
        "id, title, title_ar, title_en, description, type, category, default_weight, applies_to_position_id, status, active"
      )
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false }),
    supabase
      .from("positions")
      .select("id, name_ar")
      .eq("organization_id", organizationId)
  ]);

  const positionNames = new Map(
    asRows(positions).map((position) => [text(position.id), text(position.name_ar)])
  );
  return asRows(references).map((row) => {
    const appliesToPositionId = nullableText(row.applies_to_position_id);
    return {
      id: text(row.id),
      titleAr: text(row.title_ar ?? row.title),
      titleEn: nullableText(row.title_en),
      description: nullableText(row.description),
      category: text(row.category ?? row.type, "عام"),
      defaultWeight: Number(row.default_weight ?? 1),
      appliesToPositionId,
      appliesToPositionName: appliesToPositionId
        ? positionNames.get(appliesToPositionId) ?? null
        : null,
      status: text(row.status, Boolean(row.active) ? "active" : "inactive"),
      active: Boolean(row.active)
    };
  });
}

export async function getQuestionFormOptions(
  profile: Profile
): Promise<QuestionFormOptions> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const [{ data: positions }, { data: references }] = await Promise.all([
    supabase
      .from("positions")
      .select("id, name_ar")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .eq("status", "active")
      .order("name_ar", { ascending: true }),
    supabase
      .from("reference_sources")
      .select("id, title, title_ar, category, type, applies_to_position_id")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .eq("status", "active")
      .order("title", { ascending: true })
  ]);

  return {
    positions: asRows(positions).map((row) => ({
      id: text(row.id),
      name: text(row.name_ar)
    })),
    references: asRows(references).map((row) => ({
      id: text(row.id),
      title: text(row.title_ar ?? row.title),
      category: text(row.category ?? row.type, "عام"),
      appliesToPositionId: nullableText(row.applies_to_position_id)
    }))
  };
}

export async function getQuestionsForAdmin(
  profile: Profile,
  positionId?: string
): Promise<QuestionAdminRow[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  let questionsQuery = supabase
    .from("questions")
    .select(
      "id, question_text_ar, question_text_en, position_id, category_id, reference_id, answer_type, weight, required, status, active, sort_order, approval_status, version"
    )
    .eq("organization_id", organizationId)
    .eq("active", true)
    .order("position_id", { ascending: true })
    .order("sort_order", { ascending: true });

  if (positionId) {
    questionsQuery = questionsQuery.eq("position_id", positionId);
  }

  const [{ data: questions }, { data: positions }, { data: categories }, { data: references }] =
    await Promise.all([
      questionsQuery,
      supabase.from("positions").select("id, name_ar").eq("organization_id", organizationId),
      supabase
        .from("evaluation_categories")
        .select("id, name_ar")
        .eq("organization_id", organizationId),
      supabase
        .from("reference_sources")
        .select("id, title, title_ar, type, category")
        .eq("organization_id", organizationId)
    ]);

  const positionNames = new Map(
    asRows(positions).map((position) => [text(position.id), text(position.name_ar)])
  );
  const categoryNames = new Map(
    asRows(categories).map((category) => [text(category.id), text(category.name_ar)])
  );
  const referenceData = new Map(
    asRows(references).map((reference) => [
      text(reference.id),
      {
        title: text(reference.title_ar ?? reference.title),
        type: text(reference.category ?? reference.type)
      }
    ])
  );

  // The 4 statements per DISC tetrad (so the admin sees real content, not just the prompt).
  const questionIds = asRows(questions).map((row) => text(row.id));
  const { data: optionRows } = questionIds.length
    ? await supabase
        .from("question_options")
        .select("question_id, option_text_ar, sort_order")
        .in("question_id", questionIds)
        .order("sort_order", { ascending: true })
    : { data: [] };
  const optionsByQuestion = new Map<string, string[]>();
  for (const option of asRows(optionRows)) {
    const questionId = text(option.question_id);
    const list = optionsByQuestion.get(questionId) ?? [];
    list.push(text(option.option_text_ar));
    optionsByQuestion.set(questionId, list);
  }

  return asRows(questions).map((row) => {
    const reference = referenceData.get(text(row.reference_id));
    return {
      id: text(row.id),
      questionText: text(row.question_text_ar),
      questionTextEn: nullableText(row.question_text_en),
      positionId: text(row.position_id),
      positionName: positionNames.get(text(row.position_id)) ?? "غير محدد",
      categoryName: categoryNames.get(text(row.category_id)) ?? "عام",
      referenceId: text(row.reference_id),
      referenceTitle: reference?.title ?? "غير محدد",
      referenceType: reference?.type ?? "غير محدد",
      answerType: text(row.answer_type, "rating_1_5"),
      weight: Number(row.weight ?? 1),
      required: Boolean(row.required ?? true),
      status: text(row.status, Boolean(row.active) ? "active" : "inactive"),
      active: Boolean(row.active),
      sortOrder: Number(row.sort_order ?? 100),
      approvalStatus: text(row.approval_status),
      version: Number(row.version ?? 1),
      options: optionsByQuestion.get(text(row.id)) ?? []
    };
  });
}

export async function getEmployeeSetupOptions(
  profile: Profile
): Promise<EmployeeSetupOptions> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);

  const [{ data: branches }, { data: positions }, { data: cycles }] =
    await Promise.all([
      supabase
        .from("branches")
        .select("id, name_ar")
        .eq("organization_id", organizationId)
        .eq("active", true)
        .eq("status", "active")
        .order("name_ar", { ascending: true }),
      supabase
        .from("positions")
        .select("id, name_ar")
        .eq("organization_id", organizationId)
        .eq("active", true)
        .eq("status", "active")
        .order("name_ar", { ascending: true }),
      supabase
        .from("evaluation_cycles")
        .select("id, title, name")
        .eq("organization_id", organizationId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
    ]);

  return {
    branches: asRows(branches).map((row) => ({
      id: text(row.id),
      name: text(row.name_ar)
    })),
    positions: asRows(positions).map((row) => ({
      id: text(row.id),
      name: text(row.name_ar)
    })),
    cycles: asRows(cycles).map((row) => ({
      id: text(row.id),
      title: text(row.name ?? row.title)
    }))
  };
}

export async function getEmployeesForAdmin(
  profile: Profile
): Promise<AdminEmployeeRow[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);

  const [{ data: employees }, { data: branches }, { data: positions }] =
    await Promise.all([
      supabase
        .from("employees")
        .select(
          "id, full_name, email, branch_id, position_id, invite_status, active, status, employment_status, created_at"
        )
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false }),
      supabase.from("branches").select("id, name_ar").eq("organization_id", organizationId),
      supabase.from("positions").select("id, name_ar").eq("organization_id", organizationId)
    ]);

  const branchNames = new Map(
    asRows(branches).map((branch) => [text(branch.id), text(branch.name_ar)])
  );
  const positionNames = new Map(
    asRows(positions).map((position) => [text(position.id), text(position.name_ar)])
  );

  return asRows(employees).map((employee) => ({
    id: text(employee.id),
    fullName: text(employee.full_name),
    email: nullableText(employee.email),
    branchName: branchNames.get(text(employee.branch_id)) ?? "غير محدد",
    positionName: positionNames.get(text(employee.position_id)) ?? "غير محدد",
    inviteStatus: text(employee.invite_status),
    active:
      Boolean(employee.active) &&
      text(employee.status ?? employee.employment_status, "active") === "active"
  }));
}

export async function getEmployeeProfileForAdmin(
  profile: Profile,
  employeeId: string
): Promise<AdminEmployeeProfile> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);

  const { data: employee } = await supabase
    .from("employees")
    .select("id, full_name, email, phone, branch_id, position_id, active, status, employment_status")
    .eq("id", employeeId)
    .eq("organization_id", organizationId)
    .single();

  if (!employee) notFound();
  const employeeRow = employee as Record<string, unknown>;
  const branchId = text(employeeRow.branch_id);
  const positionId = text(employeeRow.position_id);

  const [
    { data: branch },
    { data: position },
    { data: assignments },
    { data: scores },
    { data: cycles },
    { data: templates },
    { count: activeQuestionCount }
  ] = await Promise.all([
    supabase
      .from("branches")
      .select("id, name_ar")
      .eq("id", branchId)
      .eq("organization_id", organizationId)
      .maybeSingle(),
    supabase
      .from("positions")
      .select("id, name_ar")
      .eq("id", positionId)
      .eq("organization_id", organizationId)
      .maybeSingle(),
    supabase
      .from("evaluation_assignments")
      .select(
        "id, cycle_id, template_id, evaluator_type, status, assigned_at, due_at, submitted_at, reviewed_at, attempt_number"
      )
      .eq("organization_id", organizationId)
      .eq("employee_id", employeeId)
      .order("assigned_at", { ascending: false })
      .limit(100),
    supabase
      .from("evaluation_scores")
      .select("assignment_id, total_score")
      .eq("organization_id", organizationId)
      .eq("employee_id", employeeId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("evaluation_cycles")
      .select("id, title, name, status, branch_id, position_id")
      .eq("organization_id", organizationId)
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("evaluation_templates")
      .select("id, name, position_id")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .or(`position_id.is.null,position_id.eq.${positionId}`)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", organizationId)
      .eq("position_id", positionId)
      .eq("active", true)
      .eq("approval_status", "approved")
  ]);

  const branchName = text((branch as Record<string, unknown> | null)?.name_ar, "غير محدد");
  const positionName = text((position as Record<string, unknown> | null)?.name_ar, "غير محدد");
  const cycleNames = new Map(
    asRows(cycles).map((cycle) => [text(cycle.id), text(cycle.name ?? cycle.title)])
  );
  const templateNames = new Map(
    asRows(templates).map((template) => [text(template.id), text(template.name)])
  );
  const scoreByAssignment = new Map(
    asRows(scores).map((score) => [
      text(score.assignment_id),
      score.total_score === null || score.total_score === undefined
        ? null
        : Number(score.total_score)
    ])
  );

  const history = asRows(assignments).map((assignment) => {
    const cycleId = nullableText(assignment.cycle_id);
    const templateId = nullableText(assignment.template_id);
    const attempt = Number(assignment.attempt_number ?? 1);

    return {
      id: text(assignment.id),
      title:
        (templateId ? templateNames.get(templateId) : null) ??
        (cycleId ? cycleNames.get(cycleId) : null) ??
        `تقييم رقم ${attempt}`,
      evaluatorType: text(assignment.evaluator_type, "self"),
      status: text(assignment.status, "pending"),
      assignedAt: nullableText(assignment.assigned_at),
      dueAt: nullableText(assignment.due_at),
      submittedAt: nullableText(assignment.submitted_at),
      reviewedAt: nullableText(assignment.reviewed_at),
      score: scoreByAssignment.get(text(assignment.id)) ?? null
    };
  });

  const submittedScores = history
    .filter((item) => submittedAssignmentStatuses.has(item.status) && item.score !== null)
    .map((item) => item.score as number);

  return {
    id: text(employeeRow.id),
    fullName: text(employeeRow.full_name),
    email: nullableText(employeeRow.email),
    phone: nullableText(employeeRow.phone),
    active: Boolean(employeeRow.active) && text(employeeRow.status ?? employeeRow.employment_status, "active") === "active",
    branchName,
    positionName,
    latestScore: submittedScores[0] ?? null,
    averageScore: submittedScores.length > 0 ? rounded(average(submittedScores) ?? 0) : null,
    history,
    assignmentOptions: {
      cycles: asRows(cycles).map((cycle) => ({
        id: text(cycle.id),
        title: text(cycle.name ?? cycle.title)
      })),
      templates: asRows(templates).map((template) => ({
        id: text(template.id),
        name: text(template.name)
      })),
      activeQuestionCount: activeQuestionCount ?? 0
    }
  };
}

export async function getCyclesForAdmin(profile: Profile): Promise<CycleAdminRow[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const [{ data: cycles }, { data: branches }, { data: positions }] =
    await Promise.all([
      supabase
        .from("evaluation_cycles")
        .select("id, name, title, start_date, end_date, status, branch_id, position_id, notes")
        .eq("organization_id", organizationId)
        .order("created_at", { ascending: false }),
      supabase.from("branches").select("id, name_ar").eq("organization_id", organizationId),
      supabase.from("positions").select("id, name_ar").eq("organization_id", organizationId)
    ]);

  const branchNames = new Map(
    asRows(branches).map((branch) => [text(branch.id), text(branch.name_ar)])
  );
  const positionNames = new Map(
    asRows(positions).map((position) => [text(position.id), text(position.name_ar)])
  );

  return asRows(cycles).map((row) => {
    const branchId = nullableText(row.branch_id);
    const positionId = nullableText(row.position_id);
    return {
      id: text(row.id),
      name: text(row.name ?? row.title),
      startDate: nullableText(row.start_date),
      endDate: nullableText(row.end_date),
      status: text(row.status),
      branchId,
      branchName: branchId ? branchNames.get(branchId) ?? null : null,
      positionId,
      positionName: positionId ? positionNames.get(positionId) ?? null : null,
      notes: nullableText(row.notes)
    };
  });
}

export async function getSettingsForAdmin(
  profile: Profile
): Promise<OrganizationSettingsForAdmin> {
  const settings = await getOrganizationSettingsById(orgId(profile));

  return {
    organizationName: settings.organizationName,
    logoUrl: settings.logoUrl,
    defaultLanguage: settings.defaultLanguage,
    timezone: settings.timezone,
    brandColor: settings.brandColor,
    allowEmployeeComments: settings.allowEmployeeComments,
    requireAllQuestions: settings.requireAllQuestions,
    showScoreToEmployee: settings.showScoreToEmployee,
    reportVisibility: settings.reportVisibility,
    evaluationScaleLabels: settings.evaluationScaleLabels
  };
}

export async function getSubmittedEvaluationsForReview(
  profile: Profile
): Promise<ReviewQueueItem[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const [{ data: evaluations }, { data: reviews }] = await Promise.all([
    supabase
      .from("admin_evaluation_results")
      .select(
        "id, employee_name, branch_name, position_name, submitted_at, score_percentage, risk_level, review_status"
      )
      .eq("organization_id", organizationId)
      .order("submitted_at", { ascending: false }),
    supabase
      .from("manager_reviews")
      .select("assignment_id, evaluation_id, manager_ratings, comments, improvement_plan, final_recommendation")
      .eq("organization_id", organizationId)
  ]);

  const reviewByEvaluation = new Map(
    asRows(reviews).map((review) => {
      const ratings = (review.manager_ratings ?? {}) as Record<string, unknown>;
      return [
        text(review.assignment_id ?? review.evaluation_id),
        {
          managerRating:
            ratings.overall === null || ratings.overall === undefined
              ? null
              : Number(ratings.overall),
          comments: nullableText(review.comments),
          improvementPlan: nullableText(review.improvement_plan),
          finalRecommendation: nullableText(review.final_recommendation)
        }
      ];
    })
  );

  return asRows(evaluations).map((row) => ({
    evaluationId: text(row.id),
    employeeName: text(row.employee_name),
    branchName: text(row.branch_name),
    positionName: text(row.position_name),
    submittedAt: nullableText(row.submitted_at),
    scorePercentage:
      row.score_percentage === null || row.score_percentage === undefined
        ? null
        : Number(row.score_percentage),
    riskLevel: nullableText(row.risk_level),
    reviewStatus: text(row.review_status),
    existingReview: reviewByEvaluation.get(text(row.id)) ?? null
  }));
}

export async function getReportsFoundation(profile: Profile): Promise<ReportsFoundation> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);

  const [
    { data: assignments },
    { data: scores },
    { data: employees },
    { data: branches },
    { data: positions },
    { data: answers },
    { data: discQuestions }
  ] = await Promise.all([
    supabase
      .from("evaluation_assignments")
      .select("id, employee_id, branch_id, position_id, status, assigned_at")
      .eq("organization_id", organizationId)
      .neq("status", "cancelled")
      .order("assigned_at", { ascending: false })
      .limit(1000),
    supabase
      .from("evaluation_scores")
      .select("assignment_id, total_score")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("employees")
      .select("id, full_name")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .eq("status", "active"),
    supabase.from("branches").select("id, name_ar").eq("organization_id", organizationId),
    supabase.from("positions").select("id, name_ar").eq("organization_id", organizationId),
    supabase
      .from("admin_evaluation_answers")
      .select("assignment_id, evaluation_id, score, category_name, reference_title")
      .eq("organization_id", organizationId)
      .limit(3000),
    // Positions running the DISC personality assessment — excluded from the
    // rating-oriented performance report (DISC has no team-performance score).
    supabase
      .from("questions")
      .select("position_id")
      .eq("organization_id", organizationId)
      .eq("answer_type", "disc_tetrad")
      .eq("active", true)
  ]);

  const employeeNames = new Map(
    asRows(employees).map((employee) => [text(employee.id), text(employee.full_name)])
  );
  const branchNames = new Map(
    asRows(branches).map((branch) => [text(branch.id), text(branch.name_ar)])
  );
  const positionNames = new Map(
    asRows(positions).map((position) => [text(position.id), text(position.name_ar)])
  );
  const scoreByAssignmentForReports = new Map(
    asRows(scores).map((score) => [
      text(score.assignment_id),
      score.total_score === null || score.total_score === undefined
        ? null
        : Number(score.total_score)
    ])
  );

  const discPositions = new Set(
    asRows(discQuestions).map((question) => text(question.position_id))
  );

  const submitted = asRows(assignments)
    .filter(
      (assignment) =>
        submittedAssignmentStatuses.has(text(assignment.status)) &&
        !discPositions.has(text(assignment.position_id))
    )
    .map((assignment) => ({
      id: text(assignment.id),
      employeeName: employeeNames.get(text(assignment.employee_id)) ?? "غير محدد",
      branchId: text(assignment.branch_id),
      branchName: branchNames.get(text(assignment.branch_id)) ?? "غير محدد",
      positionId: text(assignment.position_id),
      positionName: positionNames.get(text(assignment.position_id)) ?? "غير محدد",
      score: scoreByAssignmentForReports.get(text(assignment.id)) ?? 0
    }));

  const scoreValues = submitted.map((item) => item.score);
  const answerRows = asRows(answers).map((answer) => ({
    evaluationId: text(answer.assignment_id ?? answer.evaluation_id),
    score: Number(answer.score ?? 0),
    categoryName: text(answer.category_name, "عام"),
    referenceTitle: text(answer.reference_title, "غير محدد")
  }));

  const categoryScores = mapAverages(
    answerRows.map((answer) => ({
      key: answer.categoryName,
      label: answer.categoryName,
      score: answer.score * 20
    }))
  ).map(({ name, average, count }) => ({ name, average, count }));

  const criteriaScores = mapAverages(
    answerRows.map((answer) => ({
      key: answer.referenceTitle,
      label: answer.referenceTitle,
      score: answer.score * 20
    }))
  ).map(({ name, average, count }) => ({ name, average, count }));

  const missing = asRows(assignments)
    .filter(
      (assignment) =>
        !submittedAssignmentStatuses.has(text(assignment.status)) &&
        !discPositions.has(text(assignment.position_id))
    )
    .map((assignment) => ({
      name: employeeNames.get(text(assignment.employee_id)) ?? "غير محدد",
      branch: branchNames.get(text(assignment.branch_id)) ?? "غير محدد",
      position: positionNames.get(text(assignment.position_id)) ?? "غير محدد",
      status: assignmentStatusLabel(assignment.status)
    }));

  return {
    totals: {
      employees: asRows(employees).length,
      submittedEvaluations: submitted.length,
      missingEvaluations: missing.length,
      averageScore: scoreValues.length > 0 ? rounded(average(scoreValues) ?? 0) : null
    },
    branchAverages: mapAverages(
      submitted.map((item) => ({
        key: item.branchId,
        label: item.branchName,
        score: item.score
      }))
    ),
    positionAverages: mapAverages(
      submitted.map((item) => ({
        key: item.positionId,
        label: item.positionName,
        score: item.score
      }))
    ),
    categoryScores,
    strongestCriteria: [...criteriaScores].sort((a, b) => b.average - a.average).slice(0, 5),
    weakestCriteria: [...criteriaScores].sort((a, b) => a.average - b.average).slice(0, 5),
    topPerformers: submitted
      .filter((item) => item.score >= 90)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((item) => ({
        name: item.employeeName,
        score: item.score,
        branch: item.branchName,
        position: item.positionName
      })),
    employeesNeedingImprovement: submitted
      .filter((item) => item.score < 60)
      .sort((a, b) => a.score - b.score)
      .slice(0, 5)
      .map((item) => ({
        name: item.employeeName,
        score: item.score,
        branch: item.branchName,
        position: item.positionName
      })),
    missingEvaluations: missing.slice(0, 10)
  };
}

export async function getAdminEvaluationResult(
  profile: Profile,
  evaluationId: string
): Promise<AdminEvaluationResult> {
  const supabase = await createSupabaseServerClient();
  const { data: result } = await supabase
    .from("admin_evaluation_results")
    .select("*")
    .eq("id", evaluationId)
    .eq("organization_id", orgId(profile))
    .single();

  if (!result) notFound();
  const row = result as Record<string, unknown>;

  const [, { data: answers }] = await Promise.all([
    supabase.from("audit_logs").insert({
      organization_id: orgId(profile),
      actor_profile_id: profile.id,
      action: "view_employee_result",
      entity_type: "evaluation",
      entity_id: evaluationId,
      metadata: { source: "admin_evaluation_result_page" }
    }),
    supabase
      .from("admin_evaluation_answers")
      .select("*")
      .eq("evaluation_id", evaluationId)
      .eq("organization_id", orgId(profile))
      .order("category_name", { ascending: true })
  ]);

  return {
    id: text(row.id),
    employeeName: text(row.employee_name),
    branchName: text(row.branch_name),
    positionName: text(row.position_name),
    submittedAt: nullableText(row.submitted_at),
    totalScore: row.total_score === null ? null : Number(row.total_score),
    scorePercentage:
      row.score_percentage === null ? null : Number(row.score_percentage),
    riskLevel: nullableText(row.risk_level),
    consistencyScore:
      row.consistency_score === null ? null : Number(row.consistency_score),
    overconfidenceFlag: Boolean(row.overconfidence_flag),
    reviewStatus: text(row.review_status),
    adminNotes: nullableText(row.admin_notes),
    answers: asRows(answers).map((answer) => ({
      id: text(answer.id),
      score: Number(answer.score),
      note: nullableText(answer.note),
      exampleText: nullableText(answer.example_text),
      questionText: text(answer.question_text_ar),
      categoryName: text(answer.category_name),
      referenceTitle: text(answer.reference_title),
      referenceType: text(answer.reference_type),
      riskSignalLow: text(answer.risk_signal_low),
      adminRecommendationLogic: text(answer.admin_recommendation_logic)
    }))
  };
}

export type DiscProfileRow = {
  assignmentId: string;
  employeeName: string;
  branchName: string;
  positionName: string;
  scores: { D: number; I: number; S: number; C: number };
  primaryType: DiscType | null;
  secondaryType: DiscType | null;
  reliable: boolean;
  idealPrimary: DiscType | null;
  idealSecondary: DiscType | null;
  watchType: DiscType | null;
  submittedAt: string | null;
  // Multi-rater: the manager's read on the same employee (empty if not yet rated).
  hasManager: boolean;
  managerScores: { D: number; I: number; S: number; C: number };
  managerPrimary: DiscType | null;
  managerSecondary: DiscType | null;
  agreement: "match" | "partial" | "diverge" | null;
};

// Profiles recomputed by the tested engine (lib/scoring/disc-score) from raw most/least
// picks. Self (respondent_type='self') and manager ('manager') are scored separately and
// compared. Embedded query pulls each response's option DISC types + validity role inline.
export async function getDiscProfiles(profile: Profile): Promise<DiscProfileRow[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const toType = (value: unknown): DiscType | null => (isDiscType(value) ? value : null);

  const { data: meta } = await supabase
    .from("admin_disc_profiles")
    .select(
      "assignment_id, employee_name, branch_name, position_name, ideal_primary, ideal_secondary, ideal_watch, submitted_at"
    )
    .eq("organization_id", organizationId)
    .order("submitted_at", { ascending: false });

  const metaRows = asRows(meta);
  const assignmentIds = metaRows.map((row) => text(row.assignment_id)).filter(Boolean);
  if (assignmentIds.length === 0) return [];

  const { data: responses } = await supabase
    .from("evaluation_responses")
    .select(
      "assignment_id, respondent_type, answer_value, most:most_option_id(disc_type), least:least_option_id(disc_type), question:question_id(validity_role)"
    )
    .eq("organization_id", organizationId)
    .in("assignment_id", assignmentIds);

  const selfPicks = new Map<string, TetradPick[]>();
  const managerPicks = new Map<string, TetradPick[]>();
  const validityByAssignment = new Map<string, ValidityAnswer[]>();
  for (const response of asRows(responses)) {
    const assignmentId = text(response.assignment_id);
    const respondent = text(response.respondent_type, "self");
    const role = (response.question as { validity_role?: unknown } | null)?.validity_role;
    if (role === "social_desirability" || role === "honesty") {
      if (respondent !== "self") continue; // validity scale is self-report only
      const score = Number(response.answer_value);
      if (Number.isFinite(score)) {
        const list = validityByAssignment.get(assignmentId) ?? [];
        list.push({ role, score });
        validityByAssignment.set(assignmentId, list);
      }
      continue;
    }
    const mostType = toType((response.most as { disc_type?: unknown } | null)?.disc_type);
    const leastType = toType((response.least as { disc_type?: unknown } | null)?.disc_type);
    if (mostType && leastType) {
      const target = respondent === "manager" ? managerPicks : selfPicks;
      const list = target.get(assignmentId) ?? [];
      list.push({ mostType, leastType });
      target.set(assignmentId, list);
    }
  }

  return metaRows.map((row) => {
    const assignmentId = text(row.assignment_id);
    const sPicks = selfPicks.get(assignmentId) ?? [];
    const self = scoreDisc(sPicks, validityByAssignment.get(assignmentId) ?? []);
    const mPicks = managerPicks.get(assignmentId) ?? [];
    const hasManager = mPicks.length > 0;
    const manager = hasManager ? scoreDisc(mPicks, []) : null;

    const selfPrimary = sPicks.length > 0 ? self.primary : null;
    const selfSecondary = sPicks.length > 0 ? self.secondary : null;
    const managerPrimary = manager ? manager.primary : null;
    const managerSecondary = manager ? manager.secondary : null;

    let agreement: "match" | "partial" | "diverge" | null = null;
    if (selfPrimary && managerPrimary) {
      if (selfPrimary === managerPrimary) {
        agreement = "match";
      } else {
        const selfSet = new Set([selfPrimary, selfSecondary].filter(Boolean));
        const managerSet = new Set([managerPrimary, managerSecondary].filter(Boolean));
        agreement = [...selfSet].some((type) => managerSet.has(type as DiscType))
          ? "partial"
          : "diverge";
      }
    }

    return {
      assignmentId,
      employeeName: text(row.employee_name),
      branchName: text(row.branch_name),
      positionName: text(row.position_name),
      scores: self.scores,
      primaryType: selfPrimary,
      secondaryType: selfSecondary,
      reliable: self.reliable,
      idealPrimary: toType(row.ideal_primary),
      idealSecondary: toType(row.ideal_secondary),
      watchType: toType(row.ideal_watch),
      submittedAt: nullableText(row.submitted_at),
      hasManager,
      managerScores: manager ? manager.scores : { D: 0, I: 0, S: 0, C: 0 },
      managerPrimary,
      managerSecondary,
      agreement
    };
  });
}

export type PositionFitTarget = {
  positionId: string;
  positionName: string;
  primary: DiscType | null;
  secondary: DiscType | null;
  watch: DiscType | null;
};

export async function getPositionFitTargets(profile: Profile): Promise<PositionFitTarget[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const toType = (value: unknown): DiscType | null => (isDiscType(value) ? value : null);

  const [{ data: positions }, { data: fits }] = await Promise.all([
    supabase
      .from("positions")
      .select("id, name_ar")
      .eq("organization_id", organizationId)
      .eq("active", true)
      .eq("status", "active")
      .order("name_ar", { ascending: true }),
    supabase
      .from("position_fit_profiles")
      .select("position_id, primary_type, secondary_type, watch_type")
      .eq("organization_id", organizationId)
  ]);

  const fitByPosition = new Map(
    asRows(fits).map((fit) => [text(fit.position_id), fit])
  );

  return asRows(positions).map((position) => {
    const fit = fitByPosition.get(text(position.id));
    return {
      positionId: text(position.id),
      positionName: text(position.name_ar),
      primary: toType(fit?.primary_type),
      secondary: toType(fit?.secondary_type),
      watch: toType(fit?.watch_type)
    };
  });
}

export type DiscHistoryEntry = {
  assignmentId: string;
  submittedAt: string | null;
  scores: { D: number; I: number; S: number; C: number };
  primaryType: DiscType | null;
  secondaryType: DiscType | null;
  reliable: boolean;
};

// Per-employee DISC history (oldest → newest) so the admin can see change over re-tests.
export async function getEmployeeDiscHistory(
  profile: Profile,
  employeeId: string
): Promise<DiscHistoryEntry[]> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);
  const toType = (value: unknown): DiscType | null => (isDiscType(value) ? value : null);

  const { data: scoreRows } = await supabase
    .from("evaluation_scores")
    .select("assignment_id")
    .eq("organization_id", organizationId)
    .eq("employee_id", employeeId)
    .eq("kind", "disc");

  const assignmentIds = asRows(scoreRows).map((row) => text(row.assignment_id)).filter(Boolean);
  if (assignmentIds.length === 0) return [];

  const [{ data: assignments }, { data: responses }] = await Promise.all([
    supabase.from("evaluation_assignments").select("id, submitted_at").in("id", assignmentIds),
    supabase
      .from("evaluation_responses")
      .select(
        "assignment_id, answer_value, most:most_option_id(disc_type), least:least_option_id(disc_type), question:question_id(validity_role)"
      )
      .eq("organization_id", organizationId)
      .in("assignment_id", assignmentIds)
  ]);

  const submittedAt = new Map(
    asRows(assignments).map((row) => [text(row.id), nullableText(row.submitted_at)])
  );
  const picksByAssignment = new Map<string, TetradPick[]>();
  const validityByAssignment = new Map<string, ValidityAnswer[]>();
  for (const response of asRows(responses)) {
    const assignmentId = text(response.assignment_id);
    const role = (response.question as { validity_role?: unknown } | null)?.validity_role;
    if (role === "social_desirability" || role === "honesty") {
      const score = Number(response.answer_value);
      if (Number.isFinite(score)) {
        const list = validityByAssignment.get(assignmentId) ?? [];
        list.push({ role, score });
        validityByAssignment.set(assignmentId, list);
      }
      continue;
    }
    const mostType = toType((response.most as { disc_type?: unknown } | null)?.disc_type);
    const leastType = toType((response.least as { disc_type?: unknown } | null)?.disc_type);
    if (mostType && leastType) {
      const list = picksByAssignment.get(assignmentId) ?? [];
      list.push({ mostType, leastType });
      picksByAssignment.set(assignmentId, list);
    }
  }

  return assignmentIds
    .map((assignmentId) => {
      const picks = picksByAssignment.get(assignmentId) ?? [];
      const result = scoreDisc(picks, validityByAssignment.get(assignmentId) ?? []);
      return {
        assignmentId,
        submittedAt: submittedAt.get(assignmentId) ?? null,
        scores: result.scores,
        primaryType: picks.length > 0 ? result.primary : null,
        secondaryType: picks.length > 0 ? result.secondary : null,
        reliable: result.reliable
      };
    })
    .sort((a, b) => (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
}

export type ManagerRatingForm = {
  assignmentId: string;
  employeeName: string;
  positionName: string;
  tetrads: Array<{ questionId: string; options: Array<{ id: string; text: string }> }>;
};

// Loads the DISC tetrads (+ 4 options each) for a manager to rate an employee on. The
// rating attaches to the employee's most recent assignment. Returns null if there's no
// assignment or the position isn't a DISC one.
export async function getManagerRatingForm(
  profile: Profile,
  employeeId: string
): Promise<ManagerRatingForm | null> {
  const supabase = await createSupabaseServerClient();
  const organizationId = orgId(profile);

  const { data: employee } = await supabase
    .from("employees")
    .select("full_name, position_id")
    .eq("id", employeeId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (!employee) return null;

  const { data: assignment } = await supabase
    .from("evaluation_assignments")
    .select("id, position_id")
    .eq("employee_id", employeeId)
    .eq("organization_id", organizationId)
    .neq("status", "cancelled")
    .order("assigned_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!assignment) return null;

  const assignmentRow = assignment as Record<string, unknown>;
  const positionId = text(assignmentRow.position_id);

  const [{ data: position }, { data: questions }] = await Promise.all([
    supabase.from("positions").select("name_ar").eq("id", positionId).maybeSingle(),
    supabase
      .from("questions")
      .select("id, sort_order")
      .eq("organization_id", organizationId)
      .eq("position_id", positionId)
      .eq("answer_type", "disc_tetrad")
      .eq("active", true)
      .eq("approval_status", "approved")
      .order("sort_order", { ascending: true })
  ]);

  const questionIds = asRows(questions).map((q) => text(q.id));
  if (questionIds.length === 0) return null;

  const { data: options } = await supabase
    .from("question_options")
    .select("question_id, id, option_text_ar, sort_order")
    .in("question_id", questionIds)
    .order("sort_order", { ascending: true });

  const optionsByQuestion = new Map<string, Array<{ id: string; text: string }>>();
  for (const option of asRows(options)) {
    const questionId = text(option.question_id);
    const list = optionsByQuestion.get(questionId) ?? [];
    list.push({ id: text(option.id), text: text(option.option_text_ar) });
    optionsByQuestion.set(questionId, list);
  }

  return {
    assignmentId: text(assignmentRow.id),
    employeeName: text((employee as Record<string, unknown>).full_name),
    positionName: text((position as Record<string, unknown> | null)?.name_ar, "غير محدد"),
    tetrads: asRows(questions).map((q) => ({
      questionId: text(q.id),
      options: optionsByQuestion.get(text(q.id)) ?? []
    }))
  };
}

export async function getTeamReport(
  profile: Profile,
  cycleId: string
): Promise<TeamReport> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("team_reports")
    .select(
      "id, cycle_id, status, completion_percentage, submitted_count, required_count, overall_score, team_status, recommended_training_plan, operational_improvement_plan"
    )
    .eq("cycle_id", cycleId)
    .eq("organization_id", orgId(profile))
    .single();

  if (!data) notFound();
  const row = data as Record<string, unknown>;

  return {
    id: text(row.id),
    cycleId: text(row.cycle_id),
    status: text(row.status) as TeamReport["status"],
    completionPercentage: Number(row.completion_percentage ?? 0),
    submittedCount: Number(row.submitted_count ?? 0),
    requiredCount: Number(row.required_count ?? 0),
    overallScore: row.overall_score === null ? null : Number(row.overall_score),
    teamStatus: nullableText(row.team_status),
    recommendedTrainingPlan: nullableText(row.recommended_training_plan),
    operationalImprovementPlan: nullableText(row.operational_improvement_plan)
  };
}

