"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { PermanentDeleteState } from "@/components/admin/PermanentDeleteButton";
import { sendPasswordSetupEmail } from "@/lib/auth/password-setup";
import { requireAdminProfile } from "@/lib/auth/session";
import {
  createSupabaseAdminClient,
  hasSupabaseServiceRole
} from "@/lib/supabase/admin";
import { withServerActionTiming } from "@/lib/observability/server-timing";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CreateEmployeeState = {
  error?: string;
  success?: string;
  warning?: string;
  employeeId?: string;
};

export type AssignEvaluationState = {
  error?: string;
  success?: string;
};

const optionalUuid = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.uuid().optional()
);

const createEmployeeSchema = z.object({
  fullName: z.string().trim().min(2, "اكتب اسم الموظف."),
  email: z.email("أدخل بريد إلكتروني صحيح."),
  phone: z.string().trim().optional(),
  branchId: z.uuid("اختر الفرع."),
  positionId: z.uuid("اختر المنصب.")
});

const assignEvaluationSchema = z.object({
  employeeId: z.uuid("اختر الموظف."),
  cycleId: optionalUuid,
  templateId: optionalUuid,
  evaluatorType: z.enum(["self", "manager", "admin"]),
  dueAt: z.string().trim().optional(),
  notes: z.string().trim().max(1000).optional(),
  allowPastDue: z.preprocess((value) => value === "on", z.boolean())
});

const assignmentStatusSchema = z.object({
  assignmentId: z.uuid(),
  employeeId: z.uuid(),
  status: z.enum(["closed", "cancelled"])
});

async function createEmployeeActionImpl(
  _previousState: CreateEmployeeState,
  formData: FormData
): Promise<CreateEmployeeState> {
  const profile = await requireAdminProfile();

  if (!profile.organization_id) {
    return { error: "حساب الإدارة غير مرتبط بمؤسسة." };
  }

  if (!hasSupabaseServiceRole()) {
    return {
      error:
        "إضافة حساب موظف تحتاج SUPABASE_SERVICE_ROLE_KEY في .env.local لأنها تنشئ مستخدم دخول من الخادم."
    };
  }

  const parsed = createEmployeeSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone") || undefined,
    branchId: formData.get("branchId"),
    positionId: formData.get("positionId")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تحقق من البيانات." };
  }

  const supabase = await createSupabaseServerClient();
  const authAdmin = createSupabaseAdminClient();

  const [{ data: branch, error: branchError }, { data: position, error: positionError }] =
    await Promise.all([
      supabase
        .from("branches")
        .select("id")
        .eq("id", parsed.data.branchId)
        .eq("organization_id", profile.organization_id)
        .eq("active", true)
        .eq("status", "active")
        .single(),
      supabase
        .from("positions")
        .select("id")
        .eq("id", parsed.data.positionId)
        .eq("organization_id", profile.organization_id)
        .eq("active", true)
        .eq("status", "active")
        .single()
    ]);

  if (branchError || positionError) {
    return {
      error:
        branchError?.message ??
        positionError?.message ??
        "تعذر التحقق من الفرع أو المنصب."
    };
  }

  if (!branch || !position) {
    return { error: "اختر فرعا ومنصبا نشطين من نفس المؤسسة." };
  }

  const { data: userData, error: userError } =
    await authAdmin.auth.admin.createUser({
      email: parsed.data.email,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.fullName,
        role: "employee"
      }
    });

  if (userError || !userData.user) {
    return {
      error:
        userError?.message ??
        "تعذر إنشاء حساب الدخول للموظف. تأكد أن البريد غير مستخدم."
    };
  }

  const userId = userData.user.id;
  const cleanupAuthUser = async () => {
    await authAdmin.auth.admin.deleteUser(userId).catch(() => undefined);
  };

  const { error: profileError } = await supabase.from("profiles").insert({
    id: userId,
    organization_id: profile.organization_id,
    full_name: parsed.data.fullName,
    role: "employee",
    phone: parsed.data.phone ?? null,
    active: true
  });

  if (profileError) {
    await cleanupAuthUser();
    return { error: profileError.message };
  }

  const { data: employee, error: employeeError } = await supabase
    .from("employees")
    .insert({
      organization_id: profile.organization_id,
      profile_id: userId,
      branch_id: parsed.data.branchId,
      position_id: parsed.data.positionId,
      full_name: parsed.data.fullName,
      phone: parsed.data.phone ?? null,
      email: parsed.data.email,
      invite_status: "setup_pending",
      status: "active",
      active: true
    })
    .select("id")
    .single();

  if (employeeError || !employee) {
    await cleanupAuthUser();
    return { error: employeeError?.message ?? "تعذر إنشاء ملف الموظف." };
  }

  const employeeId = (employee as { id: string }).id;
  const { error: inviteError } = await sendPasswordSetupEmail(parsed.data.email);

  await supabase
    .from("employees")
    .update({
      invite_status: inviteError ? "invite_failed" : "invite_sent"
    })
    .eq("id", employeeId)
    .eq("organization_id", profile.organization_id);

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_profile_id: profile.id,
    action: "create_employee",
    entity_type: "employee",
    entity_id: employeeId,
    metadata: {
      branch_id: parsed.data.branchId,
      position_id: parsed.data.positionId,
      password_setup_email_sent: !inviteError
    }
  });

  revalidatePath("/admin/employees");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/reports");

  return {
    employeeId,
    warning: inviteError
      ? "تم إنشاء الموظف دون تخزين كلمة مرور، لكن تعذر إرسال رابط الإعداد. يمكن للموظف طلب رابط جديد من صفحة نسيت كلمة المرور."
      : undefined,
    success:
      "تم إنشاء الموظف بأمان وإرسال رابط تعيين كلمة المرور إلى بريده. هل تريد تعيين تقييم له الآن؟"
  };
}

async function assignEvaluationToEmployeeActionImpl(
  _previousState: AssignEvaluationState,
  formData: FormData
): Promise<AssignEvaluationState> {
  const profile = await requireAdminProfile();

  if (!profile.organization_id) {
    return { error: "حساب الإدارة غير مرتبط بمؤسسة." };
  }

  const parsed = assignEvaluationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تحقق من بيانات تعيين التقييم." };
  }

  const dueDate = parsed.data.dueAt ? new Date(`${parsed.data.dueAt}T23:59:59`) : null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (dueDate && dueDate < today && !parsed.data.allowPastDue) {
    return {
      error:
        "تاريخ الاستحقاق سابق. حدد تأكيد استخدام تاريخ سابق إذا كنت تريد ذلك."
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: employee } = await supabase
    .from("employees")
    .select("id, profile_id, branch_id, position_id, active, status, employment_status")
    .eq("id", parsed.data.employeeId)
    .eq("organization_id", profile.organization_id)
    .single();

  const employeeRow = employee as Record<string, unknown> | null;
  if (!employeeRow) {
    return { error: "لم يتم العثور على الموظف." };
  }

  const employeeStatus = String(employeeRow.status ?? employeeRow.employment_status ?? "active");
  if (!employeeRow.active || employeeStatus !== "active") {
    return { error: "لا يمكن تعيين تقييم لموظف غير نشط." };
  }

  if (parsed.data.evaluatorType === "self" && !employeeRow.profile_id) {
    return { error: "هذا الموظف لا يملك حساب دخول، لذلك لا يمكن تعيين تقييم ذاتي له." };
  }

  const branchId = String(employeeRow.branch_id);
  const positionId = String(employeeRow.position_id);
  const cycleQuery = parsed.data.cycleId
    ? supabase
        .from("evaluation_cycles")
        .select("id, branch_id, position_id")
        .eq("id", parsed.data.cycleId)
        .eq("organization_id", profile.organization_id)
        .single()
    : Promise.resolve({ data: null });
  const templateQuery = parsed.data.templateId
    ? supabase
        .from("evaluation_templates")
        .select("id, position_id")
        .eq("id", parsed.data.templateId)
        .eq("organization_id", profile.organization_id)
        .eq("active", true)
        .single()
    : Promise.resolve({ data: null });

  const [
    { data: branch },
    { data: position },
    { count: questionCount },
    { data: cycle },
    { data: template },
    { data: latestAssignment }
  ] = await Promise.all([
    supabase
      .from("branches")
      .select("id")
      .eq("id", branchId)
      .eq("organization_id", profile.organization_id)
      .eq("active", true)
      .eq("status", "active")
      .single(),
    supabase
      .from("positions")
      .select("id")
      .eq("id", positionId)
      .eq("organization_id", profile.organization_id)
      .eq("active", true)
      .eq("status", "active")
      .single(),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("position_id", positionId)
      .eq("active", true)
      .eq("approval_status", "approved"),
    cycleQuery,
    templateQuery,
    supabase
      .from("evaluation_assignments")
      .select("attempt_number")
      .eq("organization_id", profile.organization_id)
      .eq("employee_id", parsed.data.employeeId)
      .order("attempt_number", { ascending: false })
      .limit(1)
      .maybeSingle()
  ]);

  if (!branch || !position) {
    return { error: "فرع أو منصب الموظف غير نشط." };
  }

  if ((questionCount ?? 0) < 1) {
    return { error: "لا يوجد أي سؤال نشط ومعتمد لهذا المنصب." };
  }

  if (parsed.data.cycleId) {
    const cycleRow = cycle as Record<string, unknown> | null;
    if (!cycleRow) {
      return { error: "دورة التقييم غير موجودة." };
    }

    if (
      (cycleRow.branch_id && String(cycleRow.branch_id) !== branchId) ||
      (cycleRow.position_id && String(cycleRow.position_id) !== positionId)
    ) {
      return { error: "نطاق دورة التقييم لا يطابق فرع أو منصب الموظف." };
    }
  }

  if (parsed.data.templateId) {
    const templateRow = template as Record<string, unknown> | null;
    if (!templateRow) {
      return { error: "قالب التقييم غير موجود." };
    }

    if (templateRow.position_id && String(templateRow.position_id) !== positionId) {
      return { error: "قالب التقييم لا يطابق منصب الموظف." };
    }
  }

  const nextAttemptNumber =
    Number((latestAssignment as Record<string, unknown> | null)?.attempt_number ?? 0) + 1;

  const evaluatorId =
    parsed.data.evaluatorType === "self"
      ? String(employeeRow.profile_id)
      : parsed.data.evaluatorType === "admin"
        ? profile.id
        : null;

  const { data: assignment, error } = await supabase
    .from("evaluation_assignments")
    .insert({
      organization_id: profile.organization_id,
      employee_id: parsed.data.employeeId,
      cycle_id: parsed.data.cycleId ?? null,
      template_id: parsed.data.templateId ?? null,
      branch_id: branchId,
      position_id: positionId,
      assigned_by: profile.id,
      evaluator_id: evaluatorId,
      evaluator_type: parsed.data.evaluatorType,
      status: "pending",
      due_at: dueDate ? dueDate.toISOString() : null,
      notes: parsed.data.notes?.trim() || null,
      attempt_number: nextAttemptNumber
    })
    .select("id")
    .single();

  if (error || !assignment) {
    return { error: error?.message ?? "تعذر تعيين التقييم." };
  }

  if (parsed.data.cycleId) {
    await supabase.rpc("refresh_team_report", {
      p_cycle_id: parsed.data.cycleId,
      p_branch_id: branchId
    });
  }

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_profile_id: profile.id,
    action: "assign_evaluation",
    entity_type: "evaluation_assignment",
    entity_id: (assignment as { id: string }).id,
    metadata: {
      employee_id: parsed.data.employeeId,
      cycle_id: parsed.data.cycleId ?? null,
      evaluator_type: parsed.data.evaluatorType
    }
  });

  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${parsed.data.employeeId}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/reports");
  revalidatePath("/employee");

  return { success: "تم تعيين التقييم للموظف." };
}

async function updateEvaluationAssignmentStatusActionImpl(formData: FormData) {
  const profile = await requireAdminProfile();
  const parsed = assignmentStatusSchema.parse(Object.fromEntries(formData));

  if (!profile.organization_id) {
    throw new Error("Admin profile is not linked to an organization.");
  }

  const supabase = await createSupabaseServerClient();
  const { data: assignment } = await supabase
    .from("evaluation_assignments")
    .select("id, cycle_id, branch_id")
    .eq("id", parsed.assignmentId)
    .eq("employee_id", parsed.employeeId)
    .eq("organization_id", profile.organization_id)
    .single();

  const assignmentRow = assignment as Record<string, unknown> | null;
  if (!assignmentRow) {
    throw new Error("Evaluation assignment was not found.");
  }

  const payload =
    parsed.status === "closed"
      ? { status: parsed.status, reviewed_at: new Date().toISOString() }
      : { status: parsed.status };

  const { error } = await supabase
    .from("evaluation_assignments")
    .update(payload)
    .eq("id", parsed.assignmentId)
    .eq("organization_id", profile.organization_id);

  if (error) throw new Error(error.message);

  if (assignmentRow.cycle_id && assignmentRow.branch_id) {
    await supabase.rpc("refresh_team_report", {
      p_cycle_id: String(assignmentRow.cycle_id),
      p_branch_id: String(assignmentRow.branch_id)
    });
  }

  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${parsed.employeeId}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/reports");
}

async function setEmployeeAccountActive(formData: FormData, active: boolean) {
  const profile = await requireAdminProfile();
  const id = z.uuid().parse(formData.get("id"));

  if (!profile.organization_id) {
    throw new Error("Admin profile is not linked to an organization.");
  }

  const supabase = await createSupabaseServerClient();
  const { data: employee } = await supabase
    .from("employees")
    .select("profile_id")
    .eq("id", id)
    .eq("organization_id", profile.organization_id)
    .single();

  const { error } = await supabase
    .from("employees")
    .update({
      status: active ? "active" : "inactive",
      employment_status: active ? "active" : "inactive",
      active
    })
    .eq("id", id)
    .eq("organization_id", profile.organization_id);

  if (error) throw new Error(error.message);

  const profileId = (employee as { profile_id?: string | null } | null)?.profile_id;
  if (profileId) {
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ active })
      .eq("id", profileId)
      .eq("organization_id", profile.organization_id);

    if (profileError) throw new Error(profileError.message);
  }

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_profile_id: profile.id,
    action: active ? "activate_employee" : "deactivate_employee",
    entity_type: "employee",
    entity_id: id,
    metadata: {
      profile_id: profileId ?? null,
      active
    }
  });

  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${id}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/reports");
  revalidatePath("/employee");
}

async function activateEmployeeActionImpl(formData: FormData) {
  await setEmployeeAccountActive(formData, true);
}

async function deactivateEmployeeActionImpl(formData: FormData) {
  await setEmployeeAccountActive(formData, false);
}

async function permanentlyDeleteEmployeeActionImpl(
  _previousState: PermanentDeleteState,
  formData: FormData
): Promise<PermanentDeleteState> {
  const profile = await requireAdminProfile();
  const employeeId = z.uuid().parse(formData.get("id"));

  if (!profile.organization_id) {
    return { error: "حساب الإدارة غير مرتبط بمؤسسة." };
  }

  if (!["platform_owner", "org_owner", "admin"].includes(profile.role)) {
    return { error: "الحذف النهائي متاح لمالك المؤسسة أو مسؤول النظام فقط." };
  }

  if (!hasSupabaseServiceRole()) {
    return {
      error:
        "الحذف النهائي يحتاج SUPABASE_SERVICE_ROLE_KEY لحذف حساب الدخول والبيانات المرتبطة."
    };
  }

  const adminClient = createSupabaseAdminClient();
  const { data: employee, error: employeeError } = await adminClient
    .from("employees")
    .select("id, profile_id, full_name")
    .eq("id", employeeId)
    .eq("organization_id", profile.organization_id)
    .maybeSingle();

  if (employeeError) return { error: employeeError.message };
  if (!employee) return { error: "الموظف غير موجود أو تم حذفه مسبقا." };

  const employeeRow = employee as {
    id: string;
    profile_id: string | null;
    full_name: string;
  };

  const { data: assignments } = await adminClient
    .from("evaluation_assignments")
    .select("cycle_id, branch_id")
    .eq("organization_id", profile.organization_id)
    .eq("employee_id", employeeId);

  const affectedReports = Array.from(
    new Map(
      ((assignments ?? []) as Array<{ cycle_id: string | null; branch_id: string | null }>)
        .filter((item) => item.cycle_id && item.branch_id)
        .map((item) => [
          `${item.cycle_id}:${item.branch_id}`,
          { cycleId: item.cycle_id as string, branchId: item.branch_id as string }
        ])
    ).values()
  );

  const { error: deleteError } = await adminClient
    .from("employees")
    .delete()
    .eq("id", employeeId)
    .eq("organization_id", profile.organization_id);

  if (deleteError) return { error: deleteError.message };

  let authCleanupFailed = false;
  if (employeeRow.profile_id) {
    const { error: authError } = await adminClient.auth.admin.deleteUser(
      employeeRow.profile_id
    );

    if (authError) {
      authCleanupFailed = true;
      await adminClient
        .from("profiles")
        .delete()
        .eq("id", employeeRow.profile_id)
        .eq("organization_id", profile.organization_id);
    }
  }

  await Promise.all([
    ...affectedReports.map(({ cycleId, branchId }) =>
      adminClient.rpc("refresh_team_report", {
        p_cycle_id: cycleId,
        p_branch_id: branchId
      })
    ),
    adminClient.from("audit_logs").insert({
      organization_id: profile.organization_id,
      actor_profile_id: profile.id,
      action: "permanently_delete_employee",
      entity_type: "employee",
      entity_id: employeeId,
      metadata: {
        employee_name: employeeRow.full_name,
        auth_cleanup_failed: authCleanupFailed
      }
    })
  ]);

  revalidatePath("/admin/employees");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/reports");
  revalidatePath("/admin/reviews");
  revalidatePath("/employee");

  redirect(
    authCleanupFailed
      ? "/admin/employees?deleted=1&authCleanup=failed"
      : "/admin/employees?deleted=1"
  );
}

export async function createEmployeeAction(
  previousState: CreateEmployeeState,
  formData: FormData
): Promise<CreateEmployeeState> {
  return withServerActionTiming("createEmployeeAction", () =>
    createEmployeeActionImpl(previousState, formData)
  );
}

export async function assignEvaluationToEmployeeAction(
  previousState: AssignEvaluationState,
  formData: FormData
): Promise<AssignEvaluationState> {
  return withServerActionTiming("assignEvaluationToEmployeeAction", () =>
    assignEvaluationToEmployeeActionImpl(previousState, formData)
  );
}

export async function updateEvaluationAssignmentStatusAction(formData: FormData) {
  return withServerActionTiming("updateEvaluationAssignmentStatusAction", () =>
    updateEvaluationAssignmentStatusActionImpl(formData)
  );
}

export async function activateEmployeeAction(formData: FormData) {
  return withServerActionTiming("activateEmployeeAction", () =>
    activateEmployeeActionImpl(formData)
  );
}

export async function deactivateEmployeeAction(formData: FormData) {
  return withServerActionTiming("deactivateEmployeeAction", () =>
    deactivateEmployeeActionImpl(formData)
  );
}

export async function permanentlyDeleteEmployeeAction(
  previousState: PermanentDeleteState,
  formData: FormData
): Promise<PermanentDeleteState> {
  return withServerActionTiming("permanentlyDeleteEmployeeAction", () =>
    permanentlyDeleteEmployeeActionImpl(previousState, formData)
  );
}

export type ManagerRatingState = {
  error?: string;
};

async function submitManagerRatingActionImpl(
  assignmentId: string,
  _previousState: ManagerRatingState,
  formData: FormData
): Promise<ManagerRatingState> {
  await requireAdminProfile();

  const picks: Array<{
    question_id: string;
    most_option_id: string;
    least_option_id: string;
  }> = [];

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith("most_")) continue;
    const questionId = key.slice("most_".length);
    const most = String(value ?? "");
    const least = String(formData.get(`least_${questionId}`) ?? "");
    if (!most || !least) {
      return { error: "اختر الأقرب والأبعد لكل سؤال قبل الإرسال." };
    }
    if (most === least) {
      return { error: "الأقرب والأبعد لازم يكونوا مختلفين بكل سؤال." };
    }
    picks.push({ question_id: questionId, most_option_id: most, least_option_id: least });
  }

  if (picks.length === 0) {
    return { error: "ما في أي إجابة. جاوب على كل الأسئلة." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc("submit_manager_disc_assessment", {
    p_evaluation_id: assignmentId,
    p_answers: picks
  });

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/admin/profiles");
  revalidatePath("/admin/dashboard");
  redirect("/admin/profiles");
}

export async function submitManagerRatingAction(
  assignmentId: string,
  previousState: ManagerRatingState,
  formData: FormData
): Promise<ManagerRatingState> {
  return withServerActionTiming("submitManagerRatingAction", () =>
    submitManagerRatingActionImpl(assignmentId, previousState, formData)
  );
}
