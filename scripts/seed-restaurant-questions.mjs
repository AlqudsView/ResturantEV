import fs from "node:fs";
import process from "node:process";
import { createClient } from "@supabase/supabase-js";

const QUESTIONS_PER_POSITION = 25;
const FRAMEWORK_VERSION = "restaurant-role-framework-v2-jo";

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

loadLocalEnvironment();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error(
    "Seeding requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
  );
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const dimensions = [
  {
    key: "safety",
    nameAr: "السلامة والنظافة",
    nameEn: "Safety and Hygiene",
    referenceAr: "إجراءات السلامة والنظافة بالمطعم",
    referenceEn: "Restaurant Safety and Hygiene SOP",
    referenceType: "food_safety_sop",
    weight: 1.3
  },
  {
    key: "execution",
    nameAr: "تنفيذ مهام المنصب",
    nameEn: "Role Execution",
    referenceAr: "إجراءات تشغيل المنصب وقوائم الفتح والإغلاق",
    referenceEn: "Position Operating Procedures and Checklists",
    referenceType: "role_operating_sop",
    weight: 1.2
  },
  {
    key: "quality",
    nameAr: "الجودة والدقة",
    nameEn: "Quality and Accuracy",
    referenceAr: "معايير الجودة والدقة بالتشغيل",
    referenceEn: "Quality Control and Accuracy Standards",
    referenceType: "quality_standard",
    weight: 1.2
  },
  {
    key: "service",
    nameAr: "الخدمة والتواصل",
    nameEn: "Service and Communication",
    referenceAr: "معايير خدمة الزباين والتواصل بين الفريق",
    referenceEn: "Guest Service and Team Communication Standards",
    referenceType: "service_standard",
    weight: 1
  },
  {
    key: "reliability",
    nameAr: "الالتزام والتطوير",
    nameEn: "Reliability and Improvement",
    referenceAr: "سياسة الحضور والتسليم والتطوير المستمر",
    referenceEn: "Attendance, Handover, and Continuous Improvement Policy",
    referenceType: "people_policy",
    weight: 1
  }
];

const roles = [
  {
    nameEn: "Restaurant Manager",
    nameAr: "مدير مطعم",
    aliasesAr: [],
    department: "الإدارة",
    competencies: {
      safety: "متابعة سلامة الغذاء والنظافة وأمان الشفت كامل",
      execution: "تنظيم الشفت وتوزيع الفريق والاستراحات حسب ضغط الشغل",
      quality: "متابعة جودة التشغيل والمبيعات والكاش والهدر",
      service: "التعامل مع شكاوى الزباين والتواصل الواضح مع كل الأقسام",
      reliability: "تدريب الفريق ومتابعة الأداء وإغلاق المشاكل من جذورها"
    }
  },
  {
    nameEn: "Assistant Restaurant Manager",
    nameAr: "مساعد مدير مطعم",
    aliasesAr: [],
    department: "الإدارة",
    competencies: {
      safety: "متابعة فحوصات السلامة والنظافة خلال الشفت",
      execution: "تنفيذ خطة الشفت ومتابعة الفتح والإغلاق",
      quality: "مراقبة الخدمة والنظافة والكاش وتوثيق الملاحظات",
      service: "حل المشاكل اليومية والتنسيق بين الصالة والمطبخ",
      reliability: "تسليم المدير تقرير واضح عن الشفت ومتابعة المهام الناقصة"
    }
  },
  {
    nameEn: "Executive Chef",
    nameAr: "الشيف التنفيذي",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "تطبيق سلامة الغذاء والتخزين والحساسية بكل أقسام المطبخ",
      execution: "تخطيط الإنتاج والمنيو وتوزيع فريق المطبخ",
      quality: "تثبيت الوصفات والطعم والوزن والتقديم بكل مرة",
      service: "التنسيق مع الإدارة والصالة بخصوص المنيو والطلبات الخاصة",
      reliability: "ضبط كلفة الطعام والهدر وتدريب طاقم المطبخ"
    }
  },
  {
    nameEn: "Sous Chef",
    nameAr: "سو شيف",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "متابعة حرارة الأكل والليبل والتخزين ومنع التلوث",
      execution: "تنظيم التحضير وتوزيع الطهاة وتشغيل المطبخ",
      quality: "تذوق الأكل ومراجعة الوصفة والوزن والتقديم",
      service: "إدارة الباس وتوضيح التأخير والتعديلات للصالة",
      reliability: "تسليم المطبخ ومتابعة النواقص وتدريب الطهاة"
    }
  },
  {
    nameEn: "Chef de Partie",
    nameAr: "شيف دي بارتي",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "الحفاظ على سلامة ونظافة محطة الطبخ",
      execution: "تجهيز المحطة والميس أون بلاس والبدائل قبل الخدمة",
      quality: "الالتزام بالوصفة والوزن والطعم والتقديم",
      service: "تنسيق توقيت الطلبات مع باقي محطات المطبخ",
      reliability: "ضبط مخزون المحطة وتدريب الكوميس وتسليم الشفت"
    }
  },
  {
    nameEn: "Commis Chef / Line Cook",
    nameAr: "كوميس شيف / طباخ خط",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "غسل الإيدين ومنع التلوث وحفظ الأكل بالطريقة الصح",
      execution: "تجهيز المحطة وطبخ الطلبات حسب الوصفة والترتيب",
      quality: "فحص الاستواء والطعم والحرارة وشكل الطبق",
      service: "سماع نداءات المطبخ وتأكيد التعديلات والحساسيات",
      reliability: "تنظيف المحطة وطلب المساعدة بدري وتسليمها جاهزة"
    }
  },
  {
    nameEn: "Prep Cook",
    nameAr: "طباخ تحضير",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "غسل وتحضير وتبريد وتخزين المواد بطريقة آمنة",
      execution: "إنجاز قائمة التحضير بالكمية والوقت المطلوبين",
      quality: "دقة التقطيع والأوزان والدفعات حسب الوصفة",
      service: "إبلاغ الشيف بدري عن أي نقص أو تأخير بالتحضير",
      reliability: "وضع الليبل والتاريخ وتدوير المخزون وتقليل الهدر"
    }
  },
  {
    nameEn: "Pastry Chef / Baker",
    nameAr: "شيف حلويات / خباز",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "حفظ الكريمات والعجين والحساسيات بدرجات الحرارة المناسبة",
      execution: "وزن المقادير والخلط والتخمير والخبز حسب الوصفة",
      quality: "ثبات الحجم واللون والقوام والطعم والتزيين",
      service: "توضيح توفر الحلويات والحساسيات ووقت تجهيز الطلبات الخاصة",
      reliability: "تخطيط الإنتاج حسب الطلب والعمر التخزيني وتقليل الهدر"
    }
  },
  {
    nameEn: "Steward / Dishwasher",
    nameAr: "ستيوارد / غسيل صحون",
    aliasesAr: [],
    department: "المطبخ",
    competencies: {
      safety: "استخدام مواد التنظيف والقفازات والتعامل مع الزجاج المكسور بأمان",
      execution: "غسيل وشطف وتعقيم وتجفيف وترتيب الأدوات بالطريقة الصح",
      quality: "فحص الصحون والأدوات وإعادة غسل أي قطعة مش نظيفة",
      service: "تزويد المطبخ والصالة بالأدوات النظيفة قبل ما تنقص",
      reliability: "تنظيف منطقة الجلي والمصارف والنفايات وتسليمها مرتبة"
    }
  },
  {
    nameEn: "Captain / Head Waiter",
    nameAr: "كابتن صالة / رئيس ويتر",
    aliasesAr: [],
    department: "الصالة والخدمة",
    competencies: {
      safety: "متابعة نظافة الصالة والحساسيات وأي خطر على الزباين",
      execution: "توزيع الطاولات والمهام ومتابعة تسلسل الخدمة",
      quality: "فحص تجهيز الطاولات ودقة الطلبات والفواتير",
      service: "حل شكاوى الزباين والتنسيق مع المطبخ والكاشير",
      reliability: "عمل بريفنج واضح ومتابعة الفريق وتسليم الشفت"
    }
  },
  {
    nameEn: "Waiter / Server",
    nameAr: "ويتر",
    aliasesAr: ["نادل", "ويتر / نادل"],
    department: "الصالة والخدمة",
    competencies: {
      safety: "الحفاظ على النظافة ونقل طلبات الحساسية للمطبخ بوضوح",
      execution: "أخذ الطلب وإدخاله وتقديمه وترتيب الطاولة حسب التسلسل",
      quality: "معرفة المنيو والتأكد من كل صنف قبل تقديمه",
      service: "استقبال الزبون ومتابعة الطاولة والتعامل اللطيف مع الملاحظات",
      reliability: "تجهيز القسم وإنهاء السايد وورك وتسليم الطاولات صح"
    }
  },
  {
    nameEn: "Host / Hostess",
    nameAr: "مضيف / مضيفة",
    aliasesAr: [],
    department: "الصالة والخدمة",
    competencies: {
      safety: "الحفاظ على مدخل آمن ومرتب ومراعاة احتياجات الوصول",
      execution: "تنظيم الحجوزات والانتظار وتوزيع الطاولات",
      quality: "تسجيل بيانات الحجز والطلبات الخاصة بدقة",
      service: "استقبال وتوديع الزباين وتحديثهم عن وقت الانتظار بلطف",
      reliability: "تحديث حالة الطاولات والتنسيق المستمر مع الكابتن والمدير"
    }
  },
  {
    nameEn: "Food Runner / Busser",
    nameAr: "رانر / مساعد صالة",
    aliasesAr: [],
    department: "الصالة والخدمة",
    competencies: {
      safety: "حمل الصحون وتنظيف الانسكابات والتعامل مع الكسر بأمان",
      execution: "استلام الطلب من الباس وتوصيله للطاولة والمقعد الصح",
      quality: "فحص عدد الأصناف والتعديلات وشكل الطبق قبل التقديم",
      service: "تنظيف وترتيب الطاولات ومساندة الويتر بسرعة",
      reliability: "تعبئة محطات الخدمة وإبلاغ الفريق عن أي نقص أو تأخير"
    }
  },
  {
    nameEn: "Barista",
    nameAr: "باريستا",
    aliasesAr: [],
    department: "المشروبات",
    competencies: {
      safety: "تنظيف وتعقيم ماكينة القهوة والأدوات والحليب والثلج",
      execution: "تجهيز البار وتحضير المشروبات حسب الوصفة والترتيب",
      quality: "ضبط جرعة الإسبريسو والاستخلاص وحرارة وقوام الحليب",
      service: "فهم ذوق الزبون واقتراح مشروب مناسب وتوضيح التأخير",
      reliability: "ضبط مخزون القهوة والحليب والأكواب وتقليل الهدر"
    }
  },
  {
    nameEn: "Bartender",
    nameAr: "بارتندر",
    aliasesAr: [],
    department: "المشروبات",
    competencies: {
      safety: "التعامل الآمن مع الزجاج والثلج والكحول ومعدات البار",
      execution: "تجهيز البار وتحضير كل مشروب حسب الوصفة والقياس",
      quality: "ثبات الطعم والتخفيف والحرارة والكاسة والتزيين",
      service: "خدمة الزبون بمهنية والالتزام بسياسة التقديم المسؤول",
      reliability: "جرد البار وضبط الصب والهدر والكسر وتسليم الشفت"
    }
  },
  {
    nameEn: "Cashier",
    nameAr: "كاشير",
    aliasesAr: [],
    department: "الكاشير",
    competencies: {
      safety: "حماية الكاش والبطاقات وكلمات السر وبيانات الزباين",
      execution: "فتح الصندوق وإدخال الطلبات وتنفيذ الدفع والخصومات حسب النظام",
      quality: "مراجعة الفاتورة والمبلغ وطريقة الدفع والباقي قبل الإغلاق",
      service: "خدمة الزبون وتنظيم الدور وشرح الفاتورة والعروض بوضوح",
      reliability: "مطابقة الصندوق وتوثيق الفروقات وتسليم الشفت بدون نقص"
    }
  },
  {
    nameEn: "Storekeeper / Receiving Clerk",
    nameAr: "أمين مستودع / موظف استلام",
    aliasesAr: [],
    department: "المخزون والمشتريات",
    competencies: {
      safety: "فحص حرارة ونظافة وسلامة المواد وقت الاستلام والتخزين",
      execution: "استلام الطلبات وترتيبها وصرفها حسب FIFO وFEFO",
      quality: "مطابقة الصنف والكمية والوزن والجودة وتاريخ الصلاحية",
      service: "توضيح النواقص والتأخير والبدائل للمطبخ والإدارة بسرعة",
      reliability: "عمل الجرد والتحقيق بالفروقات ومتابعة التالف وقريب الانتهاء"
    }
  },
  {
    nameEn: "Cleaner / Housekeeping",
    nameAr: "عامل نظافة",
    aliasesAr: [],
    department: "النظافة",
    competencies: {
      safety: "تخفيف مواد التنظيف واستخدام الأدوات ولوحات التحذير بأمان",
      execution: "تنفيذ جدول تنظيف الصالة والحمامات والمداخل والمناطق الخلفية",
      quality: "فحص الروائح والبقع والغبار والدهون بعد التنظيف",
      service: "الاستجابة بسرعة لطلبات التنظيف بدون إزعاج الزباين",
      reliability: "تعبئة مواد النظافة والإبلاغ عن الأعطال والحشرات والنواقص"
    }
  },
  {
    nameEn: "HR Manager",
    nameAr: "مدير علاقات بشرية",
    aliasesAr: ["مدير موارد بشرية"],
    department: "الموارد البشرية",
    competencies: {
      safety: "حفظ سرية ملفات الموظفين والشكاوى والمعلومات الطبية",
      execution: "متابعة العقود والحضور والإجازات والتعيين والتهيئة",
      quality: "تدقيق بيانات الرواتب والغياب والإجراءات والتوثيق",
      service: "سماع الموظفين وحل الخلافات وشرح السياسات باحترام",
      reliability: "متابعة التدريب والأداء والشكاوى ورفع تقارير واضحة للإدارة"
    }
  },
  {
    nameEn: "Delivery and Takeaway Coordinator",
    nameAr: "منسق التوصيل والطلبات الخارجية",
    aliasesAr: [],
    department: "التوصيل والطلبات الخارجية",
    competencies: {
      safety: "فحص حرارة الأكل وإغلاق التغليف والحساسيات قبل التسليم",
      execution: "متابعة المنصات وتجميع الطلب وتسليمه للسائق بالترتيب",
      quality: "مطابقة الاسم والرقم والأصناف والإضافات وطريقة الدفع",
      service: "تحديث الزبون والتعامل مع التأخير أو النقص أو الطلب الغلط",
      reliability: "تسجيل الإلغاءات والتأخير والريمك والتنسيق مع كل الأقسام"
    }
  }
];

function questionVariants(competency) {
  return [
    `بتلتزم بـ${competency} بكل شفت ومن غير ما حدا يذكّرك؟`,
    `بتقدر تطبّق ${competency} صح وبنفس المستوى كل مرة؟`,
    `وقت الضغط، بتضل محافظ على ${competency} من غير استعجال أو تقصير؟`,
    `إذا صار خلل بموضوع ${competency}، بتتصرف بسرعة وبتبلّغ المسؤول؟`,
    `بتراجع شغلك وبتدور على طريقة تحسّن فيها ${competency}؟`
  ];
}

async function selectAll(table, columns) {
  const { data, error } = await supabase.from(table).select(columns).limit(5000);
  if (error) throw error;
  return data ?? [];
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

for (const restaurantRole of roles) {
  const generated = dimensions.flatMap((dimension) =>
    questionVariants(restaurantRole.competencies[dimension.key])
  );
  if (generated.length !== QUESTIONS_PER_POSITION) {
    throw new Error(
      `${restaurantRole.nameEn} must generate ${QUESTIONS_PER_POSITION} questions.`
    );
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

const [profiles, scales] = await Promise.all([
  selectAll("profiles", "id,organization_id,role,active"),
  selectAll("answer_scales", "id,organization_id,name")
]);
const ownerProfile = profiles.find(
  (profile) =>
    profile.organization_id === organization.id &&
    profile.active &&
    ["platform_owner", "org_owner", "admin"].includes(profile.role)
);
const answerScale = scales.find(
  (scale) => scale.organization_id === organization.id
);

if (!answerScale) {
  throw new Error("No answer scale exists for the restaurant.");
}

const { error: scaleError } = await supabase
  .from("answer_scales")
  .update({
    name: "مقياس الالتزام بالشغل",
    labels: [
      { value: 1, label: "أبدًا" },
      { value: 2, label: "نادر" },
      { value: 3, label: "مرات" },
      { value: 4, label: "غالبًا" },
      { value: 5, label: "دايمًا" }
    ]
  })
  .eq("id", answerScale.id);
if (scaleError) throw scaleError;

const existingReferences = (
  await selectAll(
    "reference_sources",
    "id,organization_id,title,title_ar,title_en,type,category,status,active"
  )
).filter((reference) => reference.organization_id === organization.id);
const referencesByDimension = new Map();

for (const dimension of dimensions) {
  let reference = existingReferences.find(
    (item) =>
      item.title_en === dimension.referenceEn ||
      item.title === dimension.referenceEn
  );

  if (!reference) {
    reference = await insertOne(
      "reference_sources",
      {
        organization_id: organization.id,
        title: dimension.referenceAr,
        title_ar: dimension.referenceAr,
        title_en: dimension.referenceEn,
        type: dimension.referenceType,
        category: dimension.nameAr,
        description: `${dimension.referenceAr}. معيار داخلي لتقييم شغل الفريق بالمطعم.`,
        source_owner: "إدارة المطعم",
        version: "2.0",
        default_weight: dimension.weight,
        status: "active",
        active: true,
        created_by: ownerProfile?.id ?? null
      },
      "id,organization_id,title,title_ar,title_en,type,category,status,active"
    );
    existingReferences.push(reference);
  } else {
    await updateById("reference_sources", reference.id, {
      title: dimension.referenceAr,
      title_ar: dimension.referenceAr,
      category: dimension.nameAr,
      description: `${dimension.referenceAr}. معيار داخلي لتقييم شغل الفريق بالمطعم.`,
      source_owner: "إدارة المطعم",
      version: "2.0",
      status: "active",
      active: true
    });
  }

  referencesByDimension.set(dimension.key, reference);
}

const allPositions = (
  await selectAll(
    "positions",
    "id,organization_id,name_ar,name_en,department,status,active"
  )
).filter((position) => position.organization_id === organization.id);
const allCategories = (
  await selectAll(
    "evaluation_categories",
    "id,organization_id,position_id,name_ar,name_en,weight,active"
  )
).filter((category) => category.organization_id === organization.id);
const allQuestions = (
  await selectAll(
    "questions",
    "id,organization_id,position_id,reference_note,active,status,approval_status"
  )
).filter((question) => question.organization_id === organization.id);
const summary = [];

for (const restaurantRole of roles) {
  let position = allPositions.find(
    (item) =>
      item.name_en === restaurantRole.nameEn ||
      item.name_ar === restaurantRole.nameAr ||
      restaurantRole.aliasesAr.includes(item.name_ar)
  );

  if (!position) {
    position = await insertOne(
      "positions",
      {
        organization_id: organization.id,
        name_ar: restaurantRole.nameAr,
        name_en: restaurantRole.nameEn,
        department: restaurantRole.department,
        description_ar: `منصب ${restaurantRole.nameAr} ومعه 25 سؤال تقييم باللهجة الأردنية.`,
        status: "active",
        active: true
      },
      "id,organization_id,name_ar,name_en,department,status,active"
    );
    allPositions.push(position);
  } else {
    await updateById("positions", position.id, {
      name_ar: restaurantRole.nameAr,
      name_en: restaurantRole.nameEn,
      department: restaurantRole.department,
      description_ar: `منصب ${restaurantRole.nameAr} ومعه 25 سؤال تقييم باللهجة الأردنية.`,
      status: "active",
      active: true
    });
  }

  const categoriesByDimension = new Map();
  for (const dimension of dimensions) {
    let category = allCategories.find(
      (item) =>
        item.position_id === position.id &&
        (item.name_en === dimension.nameEn || item.name_ar === dimension.nameAr)
    );

    if (!category) {
      category = await insertOne(
        "evaluation_categories",
        {
          organization_id: organization.id,
          position_id: position.id,
          name_ar: dimension.nameAr,
          name_en: dimension.nameEn,
          description_ar: `${dimension.nameAr} لمنصب ${restaurantRole.nameAr}.`,
          weight: dimension.weight,
          active: true
        },
        "id,organization_id,position_id,name_ar,name_en,weight,active"
      );
      allCategories.push(category);
    } else {
      await updateById("evaluation_categories", category.id, {
        name_ar: dimension.nameAr,
        description_ar: `${dimension.nameAr} لمنصب ${restaurantRole.nameAr}.`,
        weight: dimension.weight,
        active: true
      });
    }

    categoriesByDimension.set(dimension.key, category);
  }

  const desiredNotes = [];
  let sortOrder = 10;
  let inserted = 0;
  let updated = 0;

  for (const dimension of dimensions) {
    const category = categoriesByDimension.get(dimension.key);
    const reference = referencesByDimension.get(dimension.key);
    const questions = questionVariants(
      restaurantRole.competencies[dimension.key]
    );

    for (let index = 0; index < questions.length; index += 1) {
      const referenceNote = `${FRAMEWORK_VERSION}:${restaurantRole.nameEn}:${dimension.key}:${index + 1}`;
      desiredNotes.push(referenceNote);
      const payload = {
        organization_id: organization.id,
        position_id: position.id,
        category_id: category.id,
        question_text_ar: questions[index],
        question_text_en: null,
        answer_scale_id: answerScale.id,
        weight: dimension.weight,
        reference_id: reference.id,
        reference_note: referenceNote,
        question_type: "scale",
        is_reverse_question: false,
        requires_example_on_high_score: false,
        requires_note_on_low_score: false,
        risk_flag_threshold: null,
        evaluation_purpose: `نشوف قديش الموظف ملتزم بمعيار ${dimension.nameAr} بشغله اليومي.`,
        risk_signal_low: `العلامة الواطية معناها إنه في نقطة ضعف واضحة بمعيار ${dimension.nameAr} وبدها متابعة.`,
        admin_recommendation_logic: `احكوا مع الموظف بهدوء، راجعوا معه معيار ${dimension.nameAr}، واتفقوا على خطوة تحسين واضحة وموعد متابعة.`,
        answer_type: "rating_1_5",
        required: true,
        sort_order: sortOrder,
        status: "active",
        active: true,
        approval_status: "approved",
        created_by: ownerProfile?.id ?? null
      };
      const existing = allQuestions.find(
        (question) =>
          question.position_id === position.id &&
          question.reference_note === referenceNote
      );

      if (existing) {
        await updateById("questions", existing.id, payload);
        updated += 1;
      } else {
        const created = await insertOne(
          "questions",
          payload,
          "id,organization_id,position_id,reference_note,active,status,approval_status"
        );
        allQuestions.push(created);
        inserted += 1;
      }
      sortOrder += 10;
    }
  }

  const questionsToArchive = allQuestions.filter(
    (question) =>
      question.position_id === position.id &&
      question.active &&
      !desiredNotes.includes(question.reference_note)
  );
  if (questionsToArchive.length > 0) {
    const { error } = await supabase
      .from("questions")
      .update({
        status: "inactive",
        active: false,
        approval_status: "archived"
      })
      .in(
        "id",
        questionsToArchive.map((question) => question.id)
      );
    if (error) throw error;
  }

  summary.push({
    position: restaurantRole.nameAr,
    inserted,
    updated,
    archived: questionsToArchive.length,
    activeQuestions: QUESTIONS_PER_POSITION
  });
}

console.table(summary);
setTimeout(() => process.exit(0), 100);
console.log(
  `جهزنا ${roles.length} منصب، وكل منصب عليه ${QUESTIONS_PER_POSITION} سؤال نشط باللهجة الأردنية في ${organization.name}.`
);
