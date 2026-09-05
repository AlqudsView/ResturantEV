import fs from "node:fs";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

// Seeds the DISC personality assessment (db/disc-bank.json) for every position.
// One shared 22-tetrad instrument + 3 validity items per position; the per-position
// difference is only the fit profile. Run AFTER applying db/migrations/013.
// The legacy rating importer (import-question-bank.mjs) is left untouched.

const DEFAULT_BANK_PATH = "db/disc-bank.json";
const TETRAD_COUNT = 22;
const VALIDITY_COUNT = 3;
const QUESTIONS_PER_POSITION = TETRAD_COUNT + VALIDITY_COUNT;
const BANK_KEY = "disc-bank";

const DISC_CATEGORY = { nameAr: "السمات الشخصية (DISC)", nameEn: "DISC Personality" };
const DISC_REFERENCE = {
  type: "disc_model",
  titleAr: "نموذج DISC للسمات الشخصية",
  category: "السمات الشخصية"
};
const AGREE_SCALE = {
  name: "مقياس الموافقة (تحقق الصدق)",
  labels: [
    { value: 1, label: "غير موافق إطلاقاً" },
    { value: 2, label: "غير موافق" },
    { value: 3, label: "محايد" },
    { value: 4, label: "موافق" },
    { value: 5, label: "موافق بشدة" }
  ]
};

const departments = {
  "Restaurant Manager": "الإدارة",
  "Assistant Restaurant Manager": "الإدارة",
  "Executive Chef": "المطبخ",
  "Sous Chef": "المطبخ",
  "Chef de Partie": "المطبخ",
  "Commis Chef / Line Cook": "المطبخ",
  "Prep Cook": "المطبخ",
  "Pastry Chef / Baker": "المطبخ",
  "Steward / Dishwasher": "المطبخ",
  "Head Waiter / Floor Captain": "الصالة",
  Waiter: "الصالة",
  "Host / Hostess": "الصالة",
  "Food Runner": "الصالة",
  Barista: "المشروبات",
  Bartender: "المشروبات",
  Cashier: "الكاش",
  "Storekeeper / Receiving Clerk": "المستودع",
  Cleaner: "النظافة",
  "Human Resources Manager": "الموارد البشرية",
  "Delivery and Takeaway Coordinator": "التوصيل والطلبات الخارجية"
};

const DISC_TYPES = ["D", "I", "S", "C"];

function loadLocalEnvironment() {
  if (!fs.existsSync(".env.local")) return;
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const sep = trimmed.indexOf("=");
    if (sep < 1) continue;
    const name = trimmed.slice(0, sep);
    if (process.env[name] === undefined) process.env[name] = trimmed.slice(sep + 1);
  }
}

function requiredText(value, label) {
  if (typeof value !== "string" || value.trim().length < 2) {
    throw new Error(`Missing or invalid ${label}.`);
  }
  return value.trim();
}

function validateBank(bank) {
  if (!bank || bank.format !== "disc") {
    throw new Error('Bank must have format "disc".');
  }
  const tetrads = bank.instrument?.tetrads;
  const validity = bank.instrument?.validity;
  if (!Array.isArray(tetrads) || tetrads.length !== TETRAD_COUNT) {
    throw new Error(`instrument.tetrads must contain exactly ${TETRAD_COUNT} blocks.`);
  }
  if (!Array.isArray(validity) || validity.length !== VALIDITY_COUNT) {
    throw new Error(`instrument.validity must contain exactly ${VALIDITY_COUNT} items.`);
  }
  for (const tetrad of tetrads) {
    if (!Number.isInteger(tetrad.number)) throw new Error("Tetrad missing number.");
    for (const type of DISC_TYPES) {
      requiredText(tetrad.options?.[type], `tetrad ${tetrad.number} option ${type}`);
    }
  }
  for (const item of validity) {
    requiredText(item.text_ar, `validity ${item.number} text`);
    if (!["social_desirability", "honesty"].includes(item.validity_role)) {
      throw new Error(`validity ${item.number} has an invalid validity_role.`);
    }
  }
  if (!Array.isArray(bank.positions) || bank.positions.length === 0) {
    throw new Error("Bank must contain a non-empty positions array.");
  }
  for (const position of bank.positions) {
    requiredText(position.position_ar, "position_ar");
    requiredText(position.position_en, "position_en");
    for (const key of ["primary", "secondary"]) {
      if (!DISC_TYPES.includes(position.fit?.[key])) {
        throw new Error(`${position.position_en} fit.${key} must be D/I/S/C.`);
      }
    }
    if (position.fit.watch != null && !DISC_TYPES.includes(position.fit.watch)) {
      throw new Error(`${position.position_en} fit.watch must be D/I/S/C or null.`);
    }
  }
  return bank;
}

function slug(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function referenceNote(positionEn, number) {
  return `${BANK_KEY}:${slug(positionEn)}:${number}`;
}

loadLocalEnvironment();

const dryRun = process.argv.includes("--dry-run") || process.env.QUESTION_BANK_DRY_RUN === "1";
const bankPath = process.env.DISC_BANK_PATH || DEFAULT_BANK_PATH;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!fs.existsSync(bankPath)) {
  console.error(`DISC bank file was not found: ${bankPath}`);
  process.exit(1);
}

const bank = validateBank(JSON.parse(fs.readFileSync(bankPath, "utf8")));

// Dry-run validates only and NEVER connects or writes, regardless of credentials.
if (dryRun) {
  console.log(
    JSON.stringify(
      {
        ok: true,
        positions: bank.positions.length,
        questionsPerPosition: QUESTIONS_PER_POSITION,
        totalQuestions: bank.positions.length * QUESTIONS_PER_POSITION,
        note: "Validation passed (offline dry-run, no database writes)."
      },
      null,
      2
    )
  );
  process.exit(0);
}

if (!url || !serviceRoleKey) {
  console.error("Import requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

async function selectAll(table, columns) {
  const pageSize = 1000;
  const rows = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order("id", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < pageSize) break;
  }
  return rows;
}

async function insertOne(table, payload, select = "*") {
  const { data, error } = await supabase.from(table).insert(payload).select(select).single();
  if (error) throw error;
  return data;
}

async function updateById(table, id, payload) {
  const { error } = await supabase.from(table).update(payload).eq("id", id);
  if (error) throw error;
}

const organizations = await selectAll("organizations", "id,name");
const requestedOrganizationId = process.env.RESTAURANT_ORGANIZATION_ID;
const organization =
  organizations.find((item) => item.id === requestedOrganizationId) ??
  (organizations.length === 1 ? organizations[0] : null);

if (!organization) {
  console.error("Set RESTAURANT_ORGANIZATION_ID because the database contains multiple organizations.");
  process.exit(1);
}

const [profiles, scales, references, positions, categories, questions] = await Promise.all([
  selectAll("profiles", "id,organization_id,role,active"),
  selectAll("answer_scales", "id,organization_id,name"),
  selectAll("reference_sources", "id,organization_id,title_ar,type,active"),
  selectAll("positions", "id,organization_id,name_ar,name_en"),
  selectAll("evaluation_categories", "id,organization_id,position_id,name_ar,name_en"),
  selectAll("questions", "id,organization_id,position_id,reference_note,active")
]);

const ownerProfile = profiles.find(
  (p) =>
    p.organization_id === organization.id &&
    p.active &&
    ["platform_owner", "org_owner", "admin"].includes(p.role)
);

const orgCategories = categories.filter((c) => c.organization_id === organization.id);
const orgPositions = positions.filter((p) => p.organization_id === organization.id);
const orgQuestions = questions.filter((q) => q.organization_id === organization.id);

// Shared answer scale (validity items) + shared DISC reference.
let agreeScale = scales.find((s) => s.organization_id === organization.id && s.name === AGREE_SCALE.name);
if (!agreeScale) {
  agreeScale = await insertOne(
    "answer_scales",
    { organization_id: organization.id, name: AGREE_SCALE.name, labels: AGREE_SCALE.labels, min_value: 1, max_value: 5 },
    "id,name"
  );
} else {
  await updateById("answer_scales", agreeScale.id, { labels: AGREE_SCALE.labels, min_value: 1, max_value: 5 });
}

let discReference = references.find(
  (r) => r.organization_id === organization.id && r.type === DISC_REFERENCE.type
);
if (!discReference) {
  discReference = await insertOne(
    "reference_sources",
    {
      organization_id: organization.id,
      title: DISC_REFERENCE.titleAr,
      title_ar: DISC_REFERENCE.titleAr,
      title_en: "DISC Personality Model",
      type: DISC_REFERENCE.type,
      category: DISC_REFERENCE.category,
      description: "نموذج DISC المعتمد لقياس السمات الشخصية لأغراض التطوير والكوتشينج.",
      source_owner: "إدارة المطعم",
      version: bank.version ?? "2026.06",
      default_weight: 1,
      status: "active",
      active: true,
      created_by: ownerProfile?.id ?? null
    },
    "id"
  );
}

function findPosition(bankPosition) {
  return orgPositions.find(
    (p) => p.name_en === bankPosition.position_en || p.name_ar === bankPosition.position_ar
  );
}

const summary = [];

for (const bankPosition of bank.positions) {
  // Position row.
  let position = findPosition(bankPosition);
  const positionPayload = {
    organization_id: organization.id,
    name_ar: bankPosition.position_ar,
    name_en: bankPosition.position_en,
    department: departments[bankPosition.position_en] ?? "التشغيل",
    description_ar: `منصب ${bankPosition.position_ar} ومعه تقييم سمات شخصية DISC.`,
    status: "active",
    active: true
  };
  if (position) {
    await updateById("positions", position.id, positionPayload);
  } else {
    position = await insertOne("positions", positionPayload, "id,name_ar,name_en");
    orgPositions.push(position);
  }

  // One DISC category per position (carries the questions; types live on options).
  let category = orgCategories.find(
    (c) => c.position_id === position.id && c.name_en === DISC_CATEGORY.nameEn
  );
  const categoryPayload = {
    organization_id: organization.id,
    position_id: position.id,
    name_ar: DISC_CATEGORY.nameAr,
    name_en: DISC_CATEGORY.nameEn,
    description_ar: `سمات DISC لمنصب ${bankPosition.position_ar}.`,
    weight: 1,
    active: true
  };
  if (category) {
    await updateById("evaluation_categories", category.id, categoryPayload);
  } else {
    category = await insertOne(
      "evaluation_categories",
      categoryPayload,
      "id,position_id,name_ar,name_en"
    );
    orgCategories.push(category);
  }

  const currentQuestions = orgQuestions.filter((q) => q.position_id === position.id);
  const desiredNotes = new Set();
  let inserted = 0;
  let updated = 0;

  // Base payload shared by every question on this position.
  const base = {
    organization_id: organization.id,
    position_id: position.id,
    category_id: category.id,
    question_text_en: null,
    weight: 1,
    reference_id: discReference.id,
    is_reverse_question: false,
    requires_example_on_high_score: false,
    requires_note_on_low_score: false,
    risk_flag_threshold: null,
    evaluation_purpose: "قياس سمة شخصية ضمن نموذج DISC لأغراض التطوير.",
    risk_signal_low: "النمط الناتج يوجّه الكوتشينج، ولا يوجد جواب صحيح أو خاطئ.",
    admin_recommendation_logic: "استخدم البروفايل لمطابقة الملاءمة وتحديد نقاط التطوير.",
    required: true,
    status: "active",
    active: true,
    approval_status: "approved",
    created_by: ownerProfile?.id ?? null
  };

  // 22 tetrads.
  for (const tetrad of bank.instrument.tetrads) {
    const note = referenceNote(bankPosition.position_en, tetrad.number);
    desiredNotes.add(note);
    const payload = {
      ...base,
      question_text_ar: "اختر العبارة الأقرب إلك والأبعد عنك",
      answer_scale_id: null,
      question_type: "text",
      answer_type: "disc_tetrad",
      validity_role: null,
      reference_note: note,
      sort_order: tetrad.number * 10
    };
    const existing = currentQuestions.find((q) => q.reference_note === note);
    let questionId;
    if (existing) {
      await updateById("questions", existing.id, payload);
      questionId = existing.id;
      updated += 1;
    } else {
      const created = await insertOne("questions", payload, "id");
      questionId = created.id;
      inserted += 1;
    }
    // Refresh options (delete + reinsert keeps re-runs clean).
    await supabase.from("question_options").delete().eq("question_id", questionId);
    const optionRows = DISC_TYPES.map((type, index) => ({
      organization_id: organization.id,
      question_id: questionId,
      disc_type: type,
      option_text_ar: tetrad.options[type],
      sort_order: index + 1
    }));
    const { error: optionError } = await supabase.from("question_options").insert(optionRows);
    if (optionError) throw optionError;
  }

  // 3 validity items (agree scale, excluded from the profile).
  for (const item of bank.instrument.validity) {
    const note = referenceNote(bankPosition.position_en, item.number);
    desiredNotes.add(note);
    const payload = {
      ...base,
      question_text_ar: item.text_ar,
      answer_scale_id: agreeScale.id,
      question_type: "scale",
      answer_type: "rating_1_5",
      validity_role: item.validity_role,
      reference_note: note,
      sort_order: item.number * 10
    };
    const existing = currentQuestions.find((q) => q.reference_note === note);
    if (existing) {
      await updateById("questions", existing.id, payload);
      updated += 1;
    } else {
      await insertOne("questions", payload, "id");
      inserted += 1;
    }
  }

  // Fit profile.
  const { error: fitError } = await supabase.from("position_fit_profiles").upsert(
    {
      organization_id: organization.id,
      position_id: position.id,
      primary_type: bankPosition.fit.primary,
      secondary_type: bankPosition.fit.secondary,
      watch_type: bankPosition.fit.watch ?? null
    },
    { onConflict: "position_id" }
  );
  if (fitError) throw fitError;

  // Archive any old questions for this position that are not part of the DISC bank
  // (this replaces the legacy rating questions).
  const archiveIds = currentQuestions
    .filter((q) => q.active && !desiredNotes.has(q.reference_note))
    .map((q) => q.id);
  if (archiveIds.length > 0) {
    const { error } = await supabase
      .from("questions")
      .update({ status: "inactive", active: false, approval_status: "archived" })
      .in("id", archiveIds);
    if (error) throw error;
  }

  summary.push({
    position: bankPosition.position_ar,
    inserted,
    updated,
    archivedOld: archiveIds.length,
    fit: `${bankPosition.fit.primary}+${bankPosition.fit.secondary}`
  });
}

console.table(summary);
console.log(
  `Imported the DISC assessment (${QUESTIONS_PER_POSITION} items) for ${bank.positions.length} positions in ${organization.name}.`
);
