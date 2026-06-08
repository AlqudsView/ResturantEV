"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/session";
import {
  createSupabaseAdminClient,
  hasSupabaseServiceRole
} from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CreateEmployeeState = {
  error?: string;
  success?: string;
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
  password: z.string().min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل."),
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

export async function createEmployeeAction(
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
    password: formData.get("password"),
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
      password: parsed.data.password,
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
      temporary_password: parsed.data.password,
      invite_status: "account_created",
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

  await supabase.from("audit_logs").insert({
    organization_id: profile.organization_id,
    actor_profile_id: profile.id,
    action: "create_employee",
    entity_type: "employee",
    entity_id: employeeId,
    metadata: {
      branch_id: parsed.data.branchId,
      position_id: parsed.data.positionId
    }
  });

  revalidatePath("/admin/employees");
  revalidatePath("/admin/dashboard");
  revalidatePath("/admin/reports");

  return {
    employeeId,
    success:
      "تم إنشاء الموظف بنجاح. هل تريد تعيين تقييم له الآن؟"
  };
}

export async function assignEvaluationToEmployeeAction(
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

  const [{ data: branch }, { data: position }, { count: questionCount }] = await Promise.all([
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
      .eq("approval_status", "approved")
  ]);

  if (!branch || !position) {
    return { error: "فرع أو منصب الموظف غير نشط." };
  }

  if ((questionCount ?? 0) < 1) {
    return { error: "لا يوجد أي سؤال نشط ومعتمد لهذا المنصب." };
  }

  if (parsed.data.cycleId) {
    const { data: cycle } = await supabase
      .from("evaluation_cycles")
      .select("id, branch_id, position_id")
      .eq("id", parsed.data.cycleId)
      .eq("organization_id", profile.organization_id)
      .single();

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
    const { data: template } = await supabase
      .from("evaluation_templates")
      .select("id, position_id")
      .eq("id", parsed.data.templateId)
      .eq("organization_id", profile.organization_id)
      .eq("active", true)
      .single();

    const templateRow = template as Record<string, unknown> | null;
    if (!templateRow) {
      return { error: "قالب التقييم غير موجود." };
    }

    if (templateRow.position_id && String(templateRow.position_id) !== positionId) {
      return { error: "قالب التقييم لا يطابق منصب الموظف." };
    }
  }

  const { data: latestAssignment } = await supabase
    .from("evaluation_assignments")
    .select("attempt_number")
    .eq("organization_id", profile.organization_id)
    .eq("employee_id", parsed.data.employeeId)
    .order("attempt_number", { ascending: false })
    .limit(1)
    .maybeSingle();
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

export async function updateEvaluationAssignmentStatusAction(formData: FormData) {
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

export async function activateEmployeeAction(formData: FormData) {
  await setEmployeeAccountActive(formData, true);
}

export async function deactivateEmployeeAction(formData: FormData) {
  await setEmployeeAccountActive(formData, false);
}
