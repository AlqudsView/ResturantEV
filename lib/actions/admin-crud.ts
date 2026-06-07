"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminProfile } from "@/lib/auth/session";
import { getOrganizationSettingsById } from "@/lib/data/organization";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export type ActionState = {
  error?: string;
  success?: string;
};

const optionalUuid = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.uuid().optional()
);

const statusSchema = z.enum(["active", "inactive"]);

const branchSchema = z.object({
  id: optionalUuid,
  name_ar: z.string().trim().min(2, "Ø§ÙƒØªØ¨ Ø§Ø³Ù… Ø§Ù„ÙØ±Ø¹."),
  name_en: z.string().trim().optional(),
  location: z.string().trim().optional(),
  manager_name: z.string().trim().optional(),
  manager_email: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.email("Ø¨Ø±ÙŠØ¯ Ø§Ù„Ù…Ø¯ÙŠØ± ØºÙŠØ± ØµØ­ÙŠØ­.").optional()
  ),
  phone: z.string().trim().optional(),
  status: statusSchema.default("active")
});

const positionSchema = z.object({
  id: optionalUuid,
  name_ar: z.string().trim().min(2, "Ø§ÙƒØªØ¨ Ø§Ø³Ù… Ø§Ù„Ù…Ù†ØµØ¨."),
  name_en: z.string().trim().optional(),
  department: z.string().trim().optional(),
  description_ar: z.string().trim().optional(),
  status: statusSchema.default("active")
});

const referenceSchema = z.object({
  id: optionalUuid,
  title_ar: z.string().trim().min(2, "Ø§ÙƒØªØ¨ Ø§Ø³Ù… Ø§Ù„Ù…Ø¹ÙŠØ§Ø±."),
  title_en: z.string().trim().optional(),
  description: z.string().trim().min(2, "Ø§ÙƒØªØ¨ ÙˆØµÙØ§Ù‹ Ù…Ø®ØªØµØ±Ø§Ù‹."),
  category: z.string().trim().min(2, "Ø§ÙƒØªØ¨ Ø§Ù„ØªØµÙ†ÙŠÙ."),
  default_weight: z.coerce.number().positive().max(10),
  applies_to_position_id: optionalUuid,
  status: statusSchema.default("active")
});

const questionSchema = z.object({
  id: optionalUuid,
  question_text_ar: z.string().trim().min(8, "Ø§ÙƒØªØ¨ Ø§Ù„Ø³Ø¤Ø§Ù„."),
  question_text_en: z.string().trim().optional(),
  position_id: z.uuid("Ø§Ø®ØªØ± Ø§Ù„Ù…Ù†ØµØ¨."),
  reference_id: z.uuid("Ø§Ø®ØªØ± Ù…Ø¹ÙŠØ§Ø±Ø§Ù‹ Ù…Ø±Ø¬Ø¹ÙŠØ§Ù‹."),
  answer_type: z.enum(["rating_1_5", "yes_no", "text"]),
  weight: z.coerce.number().positive().max(10),
  required: z.preprocess((value) => value === "on", z.boolean()),
  status: statusSchema.default("active"),
  sort_order: z.coerce.number().int().min(0).default(100)
});

const cycleSchema = z.object({
  id: optionalUuid,
  name: z.string().trim().min(2, "Ø§ÙƒØªØ¨ Ø§Ø³Ù… Ø§Ù„Ø¯ÙˆØ±Ø©."),
  start_date: z.string().min(1, "Ø§Ø®ØªØ± ØªØ§Ø±ÙŠØ® Ø§Ù„Ø¨Ø¯Ø§ÙŠØ©."),
  end_date: z.string().min(1, "Ø§Ø®ØªØ± ØªØ§Ø±ÙŠØ® Ø§Ù„Ù†Ù‡Ø§ÙŠØ©."),
  status: z.enum(["draft", "active", "closed"]),
  branch_id: optionalUuid,
  position_id: optionalUuid,
  notes: z.string().trim().optional()
});

const settingsSchema = z.object({
  organization_name: z.string().trim().min(2, "Ø§ÙƒØªØ¨ Ø§Ø³Ù… Ø§Ù„Ù…Ø¤Ø³Ø³Ø©."),
  logo_url: z.string().trim().optional(),
  default_language: z.string().trim().default("ar"),
  timezone: z.string().trim().default("Asia/Amman"),
  brand_color: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, "Ø§Ø®ØªØ± Ù„ÙˆÙ†Ø§Ù‹ ØµØ­ÙŠØ­Ø§Ù‹."),
  allow_employee_comments: z.preprocess((value) => value === "on", z.boolean()),
  require_all_questions: z.preprocess((value) => value === "on", z.boolean()),
  show_score_to_employee: z.preprocess((value) => value === "on", z.boolean()),
  report_visibility: z.enum([
    "admin_only",
    "manager_and_admin",
    "employee_after_review"
  ]),
  scale_label_1: z.string().trim().min(1),
  scale_label_2: z.string().trim().min(1),
  scale_label_3: z.string().trim().min(1),
  scale_label_4: z.string().trim().min(1),
  scale_label_5: z.string().trim().min(1)
});

const reviewSchema = z.object({
  assignment_id: z.uuid(),
  manager_rating: z.coerce.number().int().min(1).max(5),
  comments: z.string().trim().optional(),
  improvement_plan: z.string().trim().optional(),
  final_recommendation: z.enum(["keep", "train", "promote", "warning", "reassign"])
});

async function orgProfile() {
  const profile = await requireAdminProfile();
  if (!profile.organization_id) {
    throw new Error("Ø­Ø³Ø§Ø¨Ùƒ ØºÙŠØ± Ù…Ø±ØªØ¨Ø· Ø¨Ù…Ø¤Ø³Ø³Ø©.");
  }
  return profile;
}

function clean(value: string | undefined) {
  return value?.trim() ? value.trim() : null;
}

function nullableId(value: unknown) {
  return value === null || value === undefined || value === "" ? null : String(value);
}

function revalidateAdminData(...paths: string[]) {
  const uniquePaths = new Set([
    "/admin/dashboard",
    "/admin/reports",
    "/admin/employees",
    ...paths
  ]);

  for (const path of uniquePaths) {
    revalidatePath(path);
  }
}

export async function saveBranchAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = branchSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();
  const payload = {
    organization_id: profile.organization_id,
    name_ar: parsed.data.name_ar,
    name_en: clean(parsed.data.name_en),
    location: clean(parsed.data.location),
    manager_name: clean(parsed.data.manager_name),
    manager_email: clean(parsed.data.manager_email),
    phone: clean(parsed.data.phone),
    status: parsed.data.status,
    active: parsed.data.status === "active"
  };

  const query = parsed.data.id
    ? supabase
        .from("branches")
        .update(payload)
        .eq("id", parsed.data.id)
        .eq("organization_id", profile.organization_id)
    : supabase.from("branches").insert(payload);

  const { error } = await query;
  if (error) return { error: error.message };

  revalidateAdminData("/admin/branches", "/admin/evaluation-cycles", "/admin/questions");
  return { success: parsed.data.id ? "ØªÙ… ØªØ­Ø¯ÙŠØ« Ø§Ù„ÙØ±Ø¹." : "ØªÙ… Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„ÙØ±Ø¹." };
}

export async function deleteBranchAction(formData: FormData) {
  const profile = await orgProfile();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createSupabaseServerClient();

  const [{ count: employees }, { count: evaluations }] = await Promise.all([
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("branch_id", id),
    supabase
      .from("evaluation_assignments")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("branch_id", id)
  ]);

  if ((employees ?? 0) > 0 || (evaluations ?? 0) > 0) {
    await supabase
      .from("branches")
      .update({ status: "inactive", active: false })
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  } else {
    await supabase
      .from("branches")
      .delete()
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  }

  revalidateAdminData("/admin/branches", "/admin/evaluation-cycles");
}

export async function savePositionAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = positionSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();
  const payload = {
    organization_id: profile.organization_id,
    name_ar: parsed.data.name_ar,
    name_en: clean(parsed.data.name_en),
    department: clean(parsed.data.department) ?? "Ø¹Ø§Ù…",
    description_ar: clean(parsed.data.description_ar),
    status: parsed.data.status,
    active: parsed.data.status === "active"
  };

  const query = parsed.data.id
    ? supabase
        .from("positions")
        .update(payload)
        .eq("id", parsed.data.id)
        .eq("organization_id", profile.organization_id)
    : supabase.from("positions").insert(payload);

  const { error } = await query;
  if (error) return { error: error.message };

  revalidateAdminData("/admin/positions", "/admin/evaluation-cycles", "/admin/questions", "/admin/references");
  return { success: parsed.data.id ? "ØªÙ… ØªØ­Ø¯ÙŠØ« Ø§Ù„Ù…Ù†ØµØ¨." : "ØªÙ… Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ù…Ù†ØµØ¨." };
}

export async function deletePositionAction(formData: FormData) {
  const profile = await orgProfile();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createSupabaseServerClient();

  const [{ count: employees }, { count: questions }] = await Promise.all([
    supabase
      .from("employees")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("position_id", id),
    supabase
      .from("questions")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", profile.organization_id)
      .eq("position_id", id)
  ]);

  if ((employees ?? 0) > 0 || (questions ?? 0) > 0) {
    await supabase
      .from("positions")
      .update({ status: "inactive", active: false })
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  } else {
    await supabase
      .from("positions")
      .delete()
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  }

  revalidateAdminData("/admin/positions", "/admin/evaluation-cycles", "/admin/questions", "/admin/references");
}

export async function saveReferenceAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = referenceSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();
  const payload = {
    organization_id: profile.organization_id,
    title: parsed.data.title_ar,
    title_ar: parsed.data.title_ar,
    title_en: clean(parsed.data.title_en),
    type: parsed.data.category,
    category: parsed.data.category,
    description: parsed.data.description,
    default_weight: parsed.data.default_weight,
    applies_to_position_id: parsed.data.applies_to_position_id ?? null,
    status: parsed.data.status,
    active: parsed.data.status === "active",
    created_by: profile.id
  };

  const query = parsed.data.id
    ? supabase
        .from("reference_sources")
        .update(payload)
        .eq("id", parsed.data.id)
        .eq("organization_id", profile.organization_id)
    : supabase.from("reference_sources").insert(payload);

  const { error } = await query;
  if (error) return { error: error.message };

  revalidateAdminData("/admin/references", "/admin/questions");
  return { success: parsed.data.id ? "ØªÙ… ØªØ­Ø¯ÙŠØ« Ø§Ù„Ù…Ø¹ÙŠØ§Ø±." : "ØªÙ… Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ù…Ø¹ÙŠØ§Ø±." };
}

export async function deleteReferenceAction(formData: FormData) {
  const profile = await orgProfile();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createSupabaseServerClient();

  const { count } = await supabase
    .from("questions")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", profile.organization_id)
    .eq("reference_id", id);

  if ((count ?? 0) > 0) {
    await supabase
      .from("reference_sources")
      .update({ status: "inactive", active: false })
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  } else {
    await supabase
      .from("reference_sources")
      .delete()
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  }

  revalidateAdminData("/admin/references", "/admin/questions");
}

async function ensureQuestionSupport(
  organizationId: string,
  positionId: string
): Promise<{ categoryId: string; scaleId: string }> {
  const supabase = await createSupabaseServerClient();

  const { data: scale } = await supabase
    .from("answer_scales")
    .select("id")
    .eq("organization_id", organizationId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  let scaleId = (scale as { id?: string } | null)?.id;
  if (!scaleId) {
    const settings = await getOrganizationSettingsById(organizationId);
    const { data: newScale, error } = await supabase
      .from("answer_scales")
      .insert({
        organization_id: organizationId,
        name: "Ù…Ù‚ÙŠØ§Ø³ Ø§Ù„ØªÙ‚ÙŠÙŠÙ… Ø§Ù„Ø§ÙØªØ±Ø§Ø¶ÙŠ",
        labels: settings.evaluationScaleLabels,
        min_value: 1,
        max_value: 5
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    scaleId = (newScale as { id: string }).id;
  }

  const { data: category } = await supabase
    .from("evaluation_categories")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("position_id", positionId)
    .eq("name_ar", "Ø§Ù„ØªÙ‚ÙŠÙŠÙ… Ø§Ù„Ø¹Ø§Ù…")
    .maybeSingle();

  let categoryId = (category as { id?: string } | null)?.id;
  if (!categoryId) {
    const { data: newCategory, error } = await supabase
      .from("evaluation_categories")
      .insert({
        organization_id: organizationId,
        position_id: positionId,
        name_ar: "Ø§Ù„ØªÙ‚ÙŠÙŠÙ… Ø§Ù„Ø¹Ø§Ù…",
        weight: 1,
        active: true
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    categoryId = (newCategory as { id: string }).id;
  }

  return { categoryId, scaleId };
}

export async function saveQuestionAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = questionSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();

  const [{ data: position }, { data: reference }] = await Promise.all([
    supabase
      .from("positions")
      .select("id")
      .eq("id", parsed.data.position_id)
      .eq("organization_id", profile.organization_id)
      .single(),
    supabase
      .from("reference_sources")
      .select("id")
      .eq("id", parsed.data.reference_id)
      .eq("organization_id", profile.organization_id)
      .single()
  ]);

  if (!position || !reference) {
    return { error: "Ø§Ø®ØªØ± Ù…Ù†ØµØ¨Ø§Ù‹ ÙˆÙ…Ø¹ÙŠØ§Ø±Ø§Ù‹ Ù…Ù† Ù†ÙØ³ Ø§Ù„Ù…Ø¤Ø³Ø³Ø©." };
  }

  const { categoryId, scaleId } = await ensureQuestionSupport(
    profile.organization_id!,
    parsed.data.position_id
  );

  const payload = {
    organization_id: profile.organization_id,
    position_id: parsed.data.position_id,
    category_id: categoryId,
    question_text_ar: parsed.data.question_text_ar,
    question_text_en: clean(parsed.data.question_text_en),
    answer_scale_id: scaleId,
    weight: parsed.data.weight,
    reference_id: parsed.data.reference_id,
    reference_note: "Ù…Ø±ØªØ¨Ø· Ø¨Ù…Ø¹ÙŠØ§Ø± ØªÙ‚ÙŠÙŠÙ… ØªØ´ØºÙŠÙ„ÙŠ Ù„Ù„Ù…Ø·Ø§Ø¹Ù….",
    answer_type: parsed.data.answer_type,
    question_type: parsed.data.answer_type === "text" ? "text" : "scale",
    required: parsed.data.required,
    sort_order: parsed.data.sort_order,
    status: parsed.data.status,
    active: parsed.data.status === "active",
    approval_status: parsed.data.status === "active" ? "approved" : "archived",
    evaluation_purpose: "Ù‚ÙŠØ§Ø³ Ø£Ø¯Ø§Ø¡ Ø§Ù„Ù…ÙˆØ¸Ù Ø­Ø³Ø¨ Ù…ØªØ·Ù„Ø¨Ø§Øª Ø§Ù„Ù…Ù†ØµØ¨.",
    risk_signal_low: "Ø¯Ø±Ø¬Ø© Ù…Ù†Ø®ÙØ¶Ø© ØªØ´ÙŠØ± Ø¥Ù„Ù‰ Ø­Ø§Ø¬Ø© Ù…ØªØ§Ø¨Ø¹Ø© Ø£Ùˆ ØªØ¯Ø±ÙŠØ¨.",
    admin_recommendation_logic: "Ø±Ø§Ø¬Ø¹ Ø§Ù„Ù…Ø¹ÙŠØ§Ø± Ù…Ø¹ Ø§Ù„Ù…ÙˆØ¸Ù ÙˆØ­Ø¯Ø¯ Ø®Ø·Ø© ØªØ¯Ø±ÙŠØ¨ Ù‚ØµÙŠØ±Ø©.",
    created_by: profile.id
  };

  const query = parsed.data.id
    ? supabase
        .from("questions")
        .update(payload)
        .eq("id", parsed.data.id)
        .eq("organization_id", profile.organization_id)
    : supabase.from("questions").insert(payload);

  const { error } = await query;
  if (error) return { error: error.message };

  revalidateAdminData("/admin/questions");
  return { success: parsed.data.id ? "ØªÙ… ØªØ­Ø¯ÙŠØ« Ø§Ù„Ø³Ø¤Ø§Ù„." : "ØªÙ… Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ø³Ø¤Ø§Ù„." };
}

export async function deleteQuestionAction(formData: FormData) {
  const profile = await orgProfile();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createSupabaseServerClient();

  const { count } = await supabase
    .from("evaluation_responses")
    .select("id", { count: "exact", head: true })
    .eq("question_id", id)
    .eq("organization_id", profile.organization_id);

  if ((count ?? 0) > 0) {
    await supabase
      .from("questions")
      .update({ status: "inactive", active: false, approval_status: "archived" })
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  } else {
    await supabase
      .from("questions")
      .delete()
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  }

  revalidateAdminData("/admin/questions");
}

export async function saveCycleAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = cycleSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();
  const payload = {
    organization_id: profile.organization_id,
    name: parsed.data.name,
    title: parsed.data.name,
    start_date: parsed.data.start_date,
    end_date: parsed.data.end_date,
    starts_at: `${parsed.data.start_date}T00:00:00+03:00`,
    ends_at: `${parsed.data.end_date}T23:59:59+03:00`,
    status: parsed.data.status,
    branch_id: parsed.data.branch_id ?? null,
    position_id: parsed.data.position_id ?? null,
    notes: clean(parsed.data.notes),
    created_by: profile.id
  };

  const query = parsed.data.id
    ? supabase
        .from("evaluation_cycles")
        .update(payload)
        .eq("id", parsed.data.id)
        .eq("organization_id", profile.organization_id)
        .select("id, branch_id, position_id, status")
        .single()
    : supabase
        .from("evaluation_cycles")
        .insert(payload)
        .select("id, branch_id, position_id, status")
        .single();

  const { error } = await query;
  if (error) return { error: error.message };
  revalidateAdminData("/admin/evaluation-cycles");
  return { success: parsed.data.id ? "ØªÙ… ØªØ­Ø¯ÙŠØ« Ø§Ù„Ø¯ÙˆØ±Ø©." : "ØªÙ… Ø¥Ù†Ø´Ø§Ø¡ Ø§Ù„Ø¯ÙˆØ±Ø©." };
}

export async function deleteCycleAction(formData: FormData) {
  const profile = await orgProfile();
  const id = z.uuid().parse(formData.get("id"));
  const supabase = await createSupabaseServerClient();

  const { count: assignments } = await supabase
    .from("evaluation_assignments")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", profile.organization_id)
    .eq("cycle_id", id);

  if ((assignments ?? 0) > 0) {
    await supabase
      .from("evaluation_cycles")
      .update({ status: "closed" })
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  } else {
    await supabase
      .from("evaluation_cycles")
      .delete()
      .eq("id", id)
      .eq("organization_id", profile.organization_id);
  }

  revalidateAdminData("/admin/evaluation-cycles");
}

export async function saveSettingsAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();
  const payload = {
    organization_id: profile.organization_id,
    organization_name: parsed.data.organization_name,
    logo_url: clean(parsed.data.logo_url),
    default_language: parsed.data.default_language,
    timezone: parsed.data.timezone,
    brand_color: parsed.data.brand_color,
    allow_employee_comments: parsed.data.allow_employee_comments,
    require_all_questions: parsed.data.require_all_questions,
    show_score_to_employee: parsed.data.show_score_to_employee,
    report_visibility: parsed.data.report_visibility,
    evaluation_scale_labels: [
      { value: 1, label: parsed.data.scale_label_1 },
      { value: 2, label: parsed.data.scale_label_2 },
      { value: 3, label: parsed.data.scale_label_3 },
      { value: 4, label: parsed.data.scale_label_4 },
      { value: 5, label: parsed.data.scale_label_5 }
    ]
  };

  const { error } = await supabase
    .from("organization_settings")
    .upsert(payload, { onConflict: "organization_id" });

  if (error) return { error: error.message };

  await supabase
    .from("organizations")
    .update({
      name: parsed.data.organization_name,
      logo_url: clean(parsed.data.logo_url),
      language: parsed.data.default_language,
      timezone: parsed.data.timezone,
      primary_color: parsed.data.brand_color
    })
    .eq("id", profile.organization_id);

  revalidatePath("/admin/settings");
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/employee");
  revalidateAdminData("/admin/settings", "/admin/questions");
  return { success: "ØªÙ… Ø­ÙØ¸ Ø§Ù„Ø¥Ø¹Ø¯Ø§Ø¯Ø§Øª." };
}

export async function saveManagerReviewAction(
  _previousState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const profile = await orgProfile();
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createSupabaseServerClient();
  const { data: evaluation } = await supabase
    .from("evaluation_assignments")
    .select("id, organization_id, cycle_id, branch_id")
    .eq("id", parsed.data.assignment_id)
    .eq("organization_id", profile.organization_id)
    .in("status", ["submitted", "reviewed"])
    .single();

  if (!evaluation) return { error: "Ù„Ø§ ÙŠÙ…ÙƒÙ† Ù…Ø±Ø§Ø¬Ø¹Ø© ØªÙ‚ÙŠÙŠÙ… ØºÙŠØ± Ù…Ø±Ø³Ù„." };

  const { error } = await supabase.from("manager_reviews").upsert(
    {
      organization_id: profile.organization_id,
      assignment_id: parsed.data.assignment_id,
      evaluation_id: null,
      reviewer_profile_id: profile.id,
      manager_ratings: { overall: parsed.data.manager_rating },
      comments: clean(parsed.data.comments),
      improvement_plan: clean(parsed.data.improvement_plan),
      final_recommendation: parsed.data.final_recommendation
    },
    { onConflict: "assignment_id" }
  );

  if (error) return { error: error.message };

  const { error: evaluationUpdateError } = await supabase
    .from("evaluation_assignments")
    .update({ status: "reviewed", reviewed_at: new Date().toISOString() })
    .eq("id", parsed.data.assignment_id)
    .eq("organization_id", profile.organization_id);

  if (evaluationUpdateError) return { error: evaluationUpdateError.message };

  revalidatePath("/admin/reviews");
  const assignment = evaluation as Record<string, unknown>;
  if (assignment.cycle_id && assignment.branch_id) {
    await supabase.rpc("refresh_team_report", {
      p_cycle_id: String(assignment.cycle_id),
      p_branch_id: String(assignment.branch_id)
    });
  }

  revalidatePath(`/admin/evaluations/${parsed.data.assignment_id}`);
  revalidatePath("/admin/reports");
  revalidatePath("/admin/dashboard");
  revalidatePath("/employee");
  return { success: "ØªÙ… Ø­ÙØ¸ Ù…Ø±Ø§Ø¬Ø¹Ø© Ø§Ù„Ù…Ø¯ÙŠØ±." };
}

