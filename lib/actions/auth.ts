"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ensureProfileForUser } from "@/lib/auth/profile-setup";
import { roleHome } from "@/lib/permissions/roles";
import { hasSupabaseConfig } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UserRole } from "@/types/app";

export type LoginState = {
  error?: string;
};

export type SignupState = {
  error?: string;
  success?: string;
};

export type ForgotPasswordState = {
  error?: string;
  success?: string;
};

export type ResetPasswordState = {
  error?: string;
  success?: string;
};

const signupSchema = z.object({
  fullName: z.string().trim().min(2, "اكتب اسمك الكامل."),
  companyName: z.string().trim().min(2, "اكتب اسم المطعم أو الشركة."),
  email: z.email("أدخل بريد إلكتروني صحيح."),
  password: z.string().min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل.")
});

const forgotPasswordSchema = z.object({
  email: z.email("أدخل بريد إلكتروني صحيح.")
});

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, "كلمة المرور يجب أن تكون 8 أحرف على الأقل."),
    confirmPassword: z.string().min(8, "أكد كلمة المرور الجديدة.")
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "كلمتا المرور غير متطابقتين.",
    path: ["confirmPassword"]
  });

const missingSupabaseError =
  "أضف إعدادات Supabase الحقيقية في ملف البيئة أولا.";

async function appUrl() {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");

  const headerStore = await headers();
  const origin = headerStore.get("origin");
  return origin?.replace(/\/$/, "") ?? "http://localhost:3000";
}

export async function loginAction(
  _previousState: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "أدخل البريد الإلكتروني وكلمة المرور." };
  }

  if (!hasSupabaseConfig()) {
    return { error: missingSupabaseError };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: "بيانات الدخول غير صحيحة." };
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "تعذر تحميل المستخدم." };
  }

  let profile;
  try {
    profile = await ensureProfileForUser(supabase, user);
  } catch {
    return {
      error:
        "تم تسجيل الدخول، لكن إعداد المؤسسة لم يكتمل. تأكد من تطبيق migrations ثم حاول مرة أخرى."
    };
  }

  if (!profile) {
    return {
      error:
        "هذا الحساب لا يملك ملف صلاحيات داخل النظام. اطلب من الإدارة إنشاء حسابك أو دعوتك."
    };
  }

  redirect(roleHome((profile as { role?: UserRole } | null)?.role));
}

export async function signupAction(
  _previousState: SignupState,
  formData: FormData
): Promise<SignupState> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    companyName: formData.get("companyName"),
    email: formData.get("email"),
    password: formData.get("password")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تحقق من البيانات." };
  }

  if (!hasSupabaseConfig()) {
    return { error: missingSupabaseError };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: {
        full_name: parsed.data.fullName,
        company_name: parsed.data.companyName,
        signup_type: "restaurant_owner"
      }
    }
  });

  if (error) {
    return { error: error.message };
  }

  if (!data.session) {
    return {
      success:
        "تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيد الحساب، ثم سجل الدخول."
    };
  }

  const { error: setupError } = await supabase.rpc("complete_owner_signup", {
    p_company_name: parsed.data.companyName,
    p_full_name: parsed.data.fullName
  });

  if (setupError) {
    return {
      error:
        "تم إنشاء حساب الدخول، لكن إعداد ملف المؤسسة لم يكتمل. تأكد من تطبيق migrations ثم حاول تسجيل الدخول."
    };
  }

  redirect("/admin/dashboard");
}

export async function forgotPasswordAction(
  _previousState: ForgotPasswordState,
  formData: FormData
): Promise<ForgotPasswordState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تحقق من البريد الإلكتروني." };
  }

  if (!hasSupabaseConfig()) {
    return { error: missingSupabaseError };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await appUrl()}/reset-password`
  });

  if (error) {
    return { error: error.message };
  }

  return {
    success:
      "إذا كان البريد موجودا في النظام، ستصلك رسالة فيها رابط إعادة تعيين كلمة المرور."
  };
}

export async function resetPasswordAction(
  _previousState: ResetPasswordState,
  formData: FormData
): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "تحقق من كلمة المرور." };
  }

  if (!hasSupabaseConfig()) {
    return { error: missingSupabaseError };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password
  });

  if (error) {
    return {
      error:
        "رابط إعادة التعيين غير صالح أو انتهت مدته. اطلب رابطا جديدا من صفحة نسيت كلمة المرور."
    };
  }

  return { success: "تم تحديث كلمة المرور. يمكنك الآن تسجيل الدخول بكلمتك الجديدة." };
}

export async function logoutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
