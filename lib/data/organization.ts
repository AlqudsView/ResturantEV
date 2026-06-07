import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { AnswerScaleOption, Profile } from "@/types/app";

export type OrganizationRuntimeSettings = {
  organizationId: string;
  organizationName: string;
  logoUrl: string | null;
  defaultLanguage: string;
  timezone: string;
  brandColor: string;
  allowEmployeeComments: boolean;
  requireAllQuestions: boolean;
  showScoreToEmployee: boolean;
  reportVisibility: "admin_only" | "manager_and_admin" | "employee_after_review";
  evaluationScaleLabels: AnswerScaleOption[];
};

export type OrganizationContext = {
  profile: Profile;
  settings: OrganizationRuntimeSettings;
};

const bootstrapScaleLabels: AnswerScaleOption[] = [
  { value: 1, label: "ضعيف جداً" },
  { value: 2, label: "ضعيف" },
  { value: 3, label: "مقبول" },
  { value: 4, label: "جيد" },
  { value: 5, label: "ممتاز" }
];

function text(value: unknown, defaultValue = "") {
  if (value === null || value === undefined || value === "") return defaultValue;
  return String(value);
}

function nullableText(value: unknown) {
  return value === null || value === undefined || value === "" ? null : String(value);
}

function validBrandColor(value: unknown) {
  const color = text(value);
  return /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#982828";
}

export function parseScaleLabels(value: unknown): AnswerScaleOption[] {
  if (!Array.isArray(value)) return bootstrapScaleLabels;

  const labels = value
    .map((item, index) => {
      if (typeof item === "string" && item.trim()) {
        return { value: index + 1, label: item.trim() };
      }

      if (item && typeof item === "object" && "label" in item) {
        const option = item as { value?: unknown; label?: unknown };
        const label = text(option.label);
        if (!label) return null;

        return {
          value: Number(option.value ?? index + 1),
          label
        };
      }

      return null;
    })
    .filter(Boolean) as AnswerScaleOption[];

  return labels.length > 0 ? labels : bootstrapScaleLabels;
}

export const getOrganizationSettingsById = cache(
  async (organizationId: string): Promise<OrganizationRuntimeSettings> => {
    const supabase = await createSupabaseServerClient();

    const [{ data: settings }, { data: organization }] = await Promise.all([
      supabase
        .from("organization_settings")
        .select(
          "organization_name, logo_url, default_language, timezone, brand_color, allow_employee_comments, require_all_questions, show_score_to_employee, report_visibility, evaluation_scale_labels"
        )
        .eq("organization_id", organizationId)
        .maybeSingle(),
      supabase
        .from("organizations")
        .select("name, logo_url, language, timezone, primary_color")
        .eq("id", organizationId)
        .maybeSingle()
    ]);

    const settingsRow = (settings ?? {}) as Record<string, unknown>;
    const organizationRow = (organization ?? {}) as Record<string, unknown>;

    return {
      organizationId,
      organizationName: text(settingsRow.organization_name ?? organizationRow.name, "غماس بلدي"),
      logoUrl: nullableText(settingsRow.logo_url ?? organizationRow.logo_url),
      defaultLanguage: text(settingsRow.default_language ?? organizationRow.language, "ar"),
      timezone: text(settingsRow.timezone ?? organizationRow.timezone, "Asia/Amman"),
      brandColor: validBrandColor(settingsRow.brand_color ?? organizationRow.primary_color),
      allowEmployeeComments: Boolean(settingsRow.allow_employee_comments ?? true),
      requireAllQuestions: Boolean(settingsRow.require_all_questions ?? true),
      showScoreToEmployee: Boolean(settingsRow.show_score_to_employee ?? false),
      reportVisibility: text(settingsRow.report_visibility, "admin_only") as
        | "admin_only"
        | "manager_and_admin"
        | "employee_after_review",
      evaluationScaleLabels: parseScaleLabels(settingsRow.evaluation_scale_labels)
    };
  }
);

export async function getOrganizationContext(profile: Profile): Promise<OrganizationContext> {
  if (!profile.organization_id) {
    throw new Error("This profile is not linked to an organization.");
  }

  return {
    profile,
    settings: await getOrganizationSettingsById(profile.organization_id)
  };
}
