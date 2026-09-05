import fs from "node:fs";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const DEFAULT_BANK_PATH = "db/question-bank.json";
const QUESTIONS_PER_POSITION = 25;
const QUESTION_BANK_KEY = "question-bank";

const categoryConfigs = {
  safety_and_cleanliness: {
    nameAr: "السلامة والنظافة",
    nameEn: "Safety and Cleanliness",
    weight: 1.3
  },
  role_execution: {
    nameAr: "تنفيذ مهام المنصب",
    nameEn: "Role Execution",
    weight: 1.2
  },
  quality_and_accuracy: {
    nameAr: "الجودة والدقة",
    nameEn: "Quality and Accuracy",
    weight: 1.2
  },
  service_and_communication: {
    nameAr: "الخدمة والتواصل",
    nameEn: "Service and Communication",
    weight: 1
  },
  reliability_and_growth: {
    nameAr: "الالتزام والتطوير",
    nameEn: "Reliability and Growth",
    weight: 1
  }
};

const answerScaleConfigs = {
  frequency: {
    name: "مقياس التكرار اليومي الممتع",
    labels: [
      { value: 1, label: "🚫 ولا مرة" },
      { value: 2, label: "🌙 نادرا" },
      { value: 3, label: "🙂 أحيانا" },
      { value: 4, label: "💪 غالبا" },
      { value: 5, label: "⭐ دائما" }
    ]
  },
  confidence: {
    name: "مقياس الثقة بالمهارة",
    labels: [
      { value: 1, label: "😕 مش متأكد" },
      { value: 2, label: "🤝 أحتاج مساعدة" },
      { value: 3, label: "🙂 أقدر غالبا" },
      { value: 4, label: "💪 واثق" },
      { value: 5, label: "🚀 أعلّم غيري" }
    ]
  },
  pressure: {
    name: "مقياس الأداء وقت الضغط",
    labels: [
      { value: 1, label: "😵 بتلخبط" },
      { value: 2, label: "😬 بصعوبة" },
      { value: 3, label: "🙂 بمشي الحال" },
      { value: 4, label: "💪 بضل ثابت" },
      { value: 5, label: "🔥 بلمّ الشفت" }
    ]
  },
  action: {
    name: "مقياس التصرف عند المشكلة",
    labels: [
      { value: 1, label: "🙈 بتأخر" },
      { value: 2, label: "👀 أحتاج تذكير" },
      { value: 3, label: "🙂 أتصرف" },
      { value: 4, label: "📣 أبلغ بسرعة" },
      { value: 5, label: "🛠️ أحل وأتابع" }
    ]
  },
  growth: {
    name: "مقياس التطوير والتحسن",
    labels: [
      { value: 1, label: "😶 لا أراجع" },
      { value: 2, label: "👀 إذا تذكرت" },
      { value: 3, label: "🙂 أتعلم شوي" },
      { value: 4, label: "📝 أراجع وأعدل" },
      { value: 5, label: "🌟 أطور الطريقة" }
    ]
  }
};

const positionAliases = {
  "Head Waiter / Floor Captain": {
    english: ["Captain / Head Waiter"],
    arabic: ["كابتن صالة / رئيس ويتر"]
  },
  Waiter: {
    english: ["Waiter / Server"],
    arabic: ["ويتر"]
  },
  "Food Runner": {
    english: ["Food Runner / Busser"],
    arabic: ["رانر / مساعد صالة"]
  },
  Cleaner: {
    english: ["Cleaner / Housekeeping"],
    arabic: ["عامل نظافة"]
  },
  "Human Resources Manager": {
    english: ["HR Manager"],
    arabic: ["مدير علاقات بشرية", "مدير موارد بشرية"]
  }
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

function loadLocalEnvironment() {
  if (!fs.existsSync(".env.local")) return;

  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;

    const separator = trimmed.indexOf("=");
    if (separator < 1) continue;

    const name = trimmed.slice(0, separator);
    if (process.env[name] === undefined) {
      process.env[name] = trimmed.slice(separator + 1);
    }
  }
}

function requiredText(value, label) {
  if (typeof value !== "string" || value.trim().length < 2) {
    throw new Error(`Missing or invalid ${label}.`);
  }
  return value.trim();
}

function validateQuestionBank(rawBank) {
  if (!rawBank || !Array.isArray(rawBank.positions) || rawBank.positions.length === 0) {
    throw new Error("Question bank must contain a non-empty positions array.");
  }

  const seenPositions = new Set();
  const seenQuestionTexts = new Set();

  for (const position of rawBank.positions) {
    position.position_ar = requiredText(position.position_ar, "position_ar");
    position.position_en = requiredText(position.position_en, "position_en");

    if (seenPositions.has(position.position_en)) {
      throw new Error(`Duplicate position: ${position.position_en}.`);
    }
    seenPositions.add(position.position_en);

    if (
      !Array.isArray(position.questions) ||
      position.questions.length !== QUESTIONS_PER_POSITION
    ) {
      throw new Error(
        `${position.position_en} must contain exactly ${QUESTIONS_PER_POSITION} questions.`
      );
    }

    const numbers = new Set();
    for (const question of position.questions) {
      const number = Number(question.question_number);
      if (!Number.isInteger(number) || number < 1 || number > QUESTIONS_PER_POSITION) {
        throw new Error(`Invalid question number for ${position.position_en}.`);
      }
      if (numbers.has(number)) {
        throw new Error(`Duplicate question number ${number} for ${position.position_en}.`);
      }
      numbers.add(number);

      if (!categoryConfigs[question.category_key]) {
        throw new Error(`Unsupported category ${question.category_key}.`);
      }
      if (!answerScaleConfigs[question.answer_scale]) {
        throw new Error(`Unsupported answer scale ${question.answer_scale}.`);
      }

      question.question_text_ar = requiredText(
        question.question_text_ar,
        "question_text_ar"
      );
      question.evaluation_purpose_ar = requiredText(
        question.evaluation_purpose_ar,
        "evaluation_purpose_ar"
      );
      question.risk_signal_low_ar = requiredText(
        question.risk_signal_low_ar,
        "risk_signal_low_ar"
      );
      question.admin_recommendation_ar = requiredText(
        question.admin_recommendation_ar,
        "admin_recommendation_ar"
      );
      question.reference_type = requiredText(
        question.reference_type,
        "reference_type"
      );
      question.reference_title_ar = requiredText(
        question.reference_title_ar,
        "reference_title_ar"
      );

      if (seenQuestionTexts.has(question.question_text_ar)) {
        throw new Error(`Duplicate question text: ${question.question_text_ar}`);
      }
      seenQuestionTexts.add(question.question_text_ar);

      if (
        typeof question.requires_note_on_low_score !== "boolean" ||
        typeof question.requires_example_on_high_score !== "boolean"
      ) {
        throw new Error(`Invalid note/example flags for question ${number}.`);
      }
    }
  }

  return rawBank;
}

function slug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function questionReferenceNote(positionEn, questionNumber) {
  return `${QUESTION_BANK_KEY}:${slug(positionEn)}:${questionNumber}`;
}

function referenceKey(type, titleAr) {
  return `${type}::${titleAr}`;
}

function findPosition(positions, bankPosition) {
  const aliases = positionAliases[bankPosition.position_en] ?? {
    english: [],
    arabic: []
  };
  const englishNames = new Set([bankPosition.position_en, ...aliases.english]);
  const arabicNames = new Set([bankPosition.position_ar, ...aliases.arabic]);

  return positions.find(
    (position) =>
      englishNames.has(position.name_en) || arabicNames.has(position.name_ar)
  );
}

function chunks(items, size = 100) {
  const result = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

loadLocalEnvironment();

const dryRun =
  process.argv.includes("--dry-run") || process.env.QUESTION_BANK_DRY_RUN === "1";
const bankPath = process.env.QUESTION_BANK_PATH || DEFAULT_BANK_PATH;
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error(
    "Import requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
  );
  process.exit(1);
}

if (!fs.existsSync(bankPath)) {
  console.error(`Question bank file was not found: ${bankPath}`);
  process.exit(1);
}

const bank = validateQuestionBank(
  JSON.parse(fs.readFileSync(bankPath, "utf8"))
);
const supabase = createClient(url, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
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
  const { data, error } = await supabase
    .from(table)
    .insert(payload)
    .select(select)
    .single();
  if (error) throw error;
  return data;
}

async function updateById(table, id, payload) {
  const { error } = await supabase.from(table).update(payload).eq("id", id);
  if (error) throw error;
}

async function insertRows(table, rows) {
  for (const batch of chunks(rows)) {
    const { error } = await supabase.from(table).insert(batch);
    if (error) throw error;
  }
}

async function upsertRows(table, rows) {
  for (const batch of chunks(rows)) {
    const { error } = await supabase.from(table).upsert(batch);
    if (error) throw error;
  }
}

const organizations = await selectAll("organizations", "id,name");
const requestedOrganizationId = process.env.RESTAURANT_ORGANIZATION_ID;
const organization =
  organizations.find((item) => item.id === requestedOrganizationId) ??
  (organizations.length === 1 ? organizations[0] : null);

if (!organization) {
  console.error(
    "Set RESTAURANT_ORGANIZATION_ID because the database contains multiple organizations."
  );
  process.exit(1);
}

const [profiles, scales, references, positions, categories, questions] =
  await Promise.all([
    selectAll("profiles", "id,organization_id,role,active"),
    selectAll("answer_scales", "id,organization_id,name"),
    selectAll(
      "reference_sources",
      "id,organization_id,title,title_ar,type,category,status,active"
    ),
    selectAll(
      "positions",
      "id,organization_id,name_ar,name_en,department,status,active"
    ),
    selectAll(
      "evaluation_categories",
      "id,organization_id,position_id,name_ar,name_en,weight,active"
    ),
    selectAll(
      "questions",
      "id,organization_id,position_id,reference_note,active,status,approval_status"
    )
  ]);

const ownerProfile = profiles.find(
  (profile) =>
    profile.organization_id === organization.id &&
    profile.active &&
    ["platform_owner", "org_owner", "admin"].includes(profile.role)
);
const organizationScales = scales.filter(
  (scale) => scale.organization_id === organization.id
);
const organizationReferences = references.filter(
  (reference) => reference.organization_id === organization.id
);
const organizationPositions = positions.filter(
  (position) => position.organization_id === organization.id
);
const organizationCategories = categories.filter(
  (category) => category.organization_id === organization.id
);
const organizationQuestions = questions.filter(
  (question) => question.organization_id === organization.id
);

const mappedPositions = bank.positions.map((bankPosition) => ({
  bankPosition,
  existing: findPosition(organizationPositions, bankPosition)
}));
const bankReferenceKeys = new Set(
  bank.positions.flatMap((position) =>
    position.questions.map((question) =>
      referenceKey(question.reference_type, question.reference_title_ar)
    )
  )
);
const existingReferenceKeys = new Set(
  organizationReferences.map((reference) =>
    referenceKey(reference.type, reference.title_ar ?? reference.title)
  )
);
const desiredNotesByPositionId = new Map();

for (const { bankPosition, existing } of mappedPositions) {
  if (!existing) continue;
  desiredNotesByPositionId.set(
    existing.id,
    new Set(
      bankPosition.questions.map((question) =>
        questionReferenceNote(
          bankPosition.position_en,
          question.question_number
        )
      )
    )
  );
}

const dryRunSummary = mappedPositions.map(({ bankPosition, existing }) => {
  const existingQuestions = existing
    ? organizationQuestions.filter(
        (question) => question.position_id === existing.id
      )
    : [];
  const desiredNotes = new Set(
    bankPosition.questions.map((question) =>
      questionReferenceNote(
        bankPosition.position_en,
        question.question_number
      )
    )
  );

  return {
    position: bankPosition.position_ar,
    preservesPosition: Boolean(existing),
    insert: bankPosition.questions.filter(
      (question) =>
        !existingQuestions.some(
          (current) =>
            current.reference_note ===
            questionReferenceNote(
              bankPosition.position_en,
              question.question_number
            )
        )
    ).length,
    update: bankPosition.questions.filter((question) =>
      existingQuestions.some(
        (current) =>
          current.reference_note ===
          questionReferenceNote(
            bankPosition.position_en,
            question.question_number
          )
      )
    ).length,
    archive: existingQuestions.filter(
      (question) => question.active && !desiredNotes.has(question.reference_note)
    ).length
  };
});

if (dryRun) {
  console.table(dryRunSummary);
  console.log(
    JSON.stringify(
      {
        organization: organization.name,
        positions: bank.positions.length,
        questions: bank.positions.length * QUESTIONS_PER_POSITION,
        positionsCreated: mappedPositions.filter((item) => !item.existing).length,
        referencesCreated: [...bankReferenceKeys].filter(
          (key) => !existingReferenceKeys.has(key)
        ).length
      },
      null,
      2
    )
  );
  process.exit(0);
}

const answerScalesByKey = new Map();
for (const [key, scaleConfig] of Object.entries(answerScaleConfigs)) {
  let scale = organizationScales.find((item) => item.name === scaleConfig.name);
  const payload = {
    organization_id: organization.id,
    name: scaleConfig.name,
    labels: scaleConfig.labels,
    min_value: 1,
    max_value: 5
  };

  if (scale) {
    await updateById("answer_scales", scale.id, payload);
  } else {
    scale = await insertOne(
      "answer_scales",
      payload,
      "id,organization_id,name"
    );
    organizationScales.push(scale);
  }
  answerScalesByKey.set(key, scale);
}

const referencesByKey = new Map(
  organizationReferences.map((reference) => [
    referenceKey(reference.type, reference.title_ar ?? reference.title),
    reference
  ])
);

for (const position of bank.positions) {
  for (const question of position.questions) {
    const key = referenceKey(
      question.reference_type,
      question.reference_title_ar
    );
    if (referencesByKey.has(key)) continue;

    const category = categoryConfigs[question.category_key];
    const reference = await insertOne(
      "reference_sources",
      {
        organization_id: organization.id,
        title: question.reference_title_ar,
        title_ar: question.reference_title_ar,
        title_en: null,
        type: question.reference_type,
        category: category.nameAr,
        description: `${question.reference_title_ar}. مرجع معتمد في بنك أسئلة تقييم الفريق.`,
        source_owner:
          question.reference_type === "who_food_safety_guidance"
            ? "منظمة الصحة العالمية"
            : "إدارة المطعم",
        version: "2026.06",
        default_weight: category.weight,
        status: "active",
        active: true,
        created_by: ownerProfile?.id ?? null
      },
      "id,organization_id,title,title_ar,type,category,status,active"
    );
    organizationReferences.push(reference);
    referencesByKey.set(key, reference);
  }
}

const summary = [];
const questionInserts = [];
const questionUpdates = [];
const archiveIds = [];

for (const bankPosition of bank.positions) {
  let position = findPosition(organizationPositions, bankPosition);
  const positionPayload = {
    organization_id: organization.id,
    name_ar: bankPosition.position_ar,
    name_en: bankPosition.position_en,
    department: departments[bankPosition.position_en] ?? "التشغيل",
    description_ar: `منصب ${bankPosition.position_ar} ومعه ${QUESTIONS_PER_POSITION} سؤال تقييم معتمد.`,
    status: "active",
    active: true
  };

  if (position) {
    await updateById("positions", position.id, positionPayload);
    Object.assign(position, positionPayload);
  } else {
    position = await insertOne(
      "positions",
      positionPayload,
      "id,organization_id,name_ar,name_en,department,status,active"
    );
    organizationPositions.push(position);
  }

  const categoriesByKey = new Map();
  for (const [categoryKey, categoryConfig] of Object.entries(categoryConfigs)) {
    let category = organizationCategories.find(
      (item) =>
        item.position_id === position.id &&
        (item.name_en === categoryConfig.nameEn ||
          item.name_ar === categoryConfig.nameAr)
    );
    const categoryPayload = {
      organization_id: organization.id,
      position_id: position.id,
      name_ar: categoryConfig.nameAr,
      name_en: categoryConfig.nameEn,
      description_ar: `${categoryConfig.nameAr} لمنصب ${bankPosition.position_ar}.`,
      weight: categoryConfig.weight,
      active: true
    };

    if (category) {
      await updateById("evaluation_categories", category.id, categoryPayload);
      Object.assign(category, categoryPayload);
    } else {
      category = await insertOne(
        "evaluation_categories",
        categoryPayload,
        "id,organization_id,position_id,name_ar,name_en,weight,active"
      );
      organizationCategories.push(category);
    }
    categoriesByKey.set(categoryKey, category);
  }

  const currentQuestions = organizationQuestions.filter(
    (question) => question.position_id === position.id
  );
  const desiredNotes = new Set();
  let inserted = 0;
  let updated = 0;

  for (const question of bankPosition.questions) {
    const categoryConfig = categoryConfigs[question.category_key];
    const category = categoriesByKey.get(question.category_key);
    const answerScale = answerScalesByKey.get(question.answer_scale);
    const reference = referencesByKey.get(
      referenceKey(question.reference_type, question.reference_title_ar)
    );
    const referenceNote = questionReferenceNote(
      bankPosition.position_en,
      question.question_number
    );
    desiredNotes.add(referenceNote);

    const payload = {
      organization_id: organization.id,
      position_id: position.id,
      category_id: category.id,
      question_text_ar: question.question_text_ar,
      question_text_en: null,
      answer_scale_id: answerScale.id,
      weight: categoryConfig.weight,
      reference_id: reference.id,
      reference_note: referenceNote,
      question_type: "scale",
      is_reverse_question: false,
      requires_example_on_high_score: false,
      requires_note_on_low_score: false,
      risk_flag_threshold: 2,
      evaluation_purpose: question.evaluation_purpose_ar,
      risk_signal_low: question.risk_signal_low_ar,
      admin_recommendation_logic: question.admin_recommendation_ar,
      answer_type: "rating_1_5",
      required: true,
      sort_order: Number(question.question_number) * 10,
      status: "active",
      active: true,
      approval_status: "approved",
      created_by: ownerProfile?.id ?? null
    };
    const existing = currentQuestions.find(
      (current) => current.reference_note === referenceNote
    );

    if (existing) {
      questionUpdates.push({ id: existing.id, ...payload });
      updated += 1;
    } else {
      questionInserts.push(payload);
      inserted += 1;
    }
  }

  const positionArchiveIds = currentQuestions
    .filter(
      (question) => question.active && !desiredNotes.has(question.reference_note)
    )
    .map((question) => question.id);
  archiveIds.push(...positionArchiveIds);
  summary.push({
    position: bankPosition.position_ar,
    inserted,
    updated,
    archived: positionArchiveIds.length,
    activeQuestions: QUESTIONS_PER_POSITION
  });
}

await upsertRows("questions", questionUpdates);
await insertRows("questions", questionInserts);

for (const batch of chunks(archiveIds)) {
  const { error } = await supabase
    .from("questions")
    .update({
      status: "inactive",
      active: false,
      approval_status: "archived"
    })
    .in("id", batch);
  if (error) throw error;
}

console.table(summary);
console.log(
  `Imported ${bank.positions.length * QUESTIONS_PER_POSITION} active questions across ${bank.positions.length} positions for ${organization.name}.`
);
