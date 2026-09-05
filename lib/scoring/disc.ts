// Pure DISC interpretation helpers. No server-only imports — usable on client and
// server. The DISC profile numbers come from the database (submit_disc_assessment);
// this module turns a type / blend / fit into human-readable Arabic coaching text.

export type DiscType = "D" | "I" | "S" | "C";

export const DISC_TYPES: DiscType[] = ["D", "I", "S", "C"];

export function isDiscType(value: unknown): value is DiscType {
  return value === "D" || value === "I" || value === "S" || value === "C";
}

export type DiscTypeInfo = {
  code: DiscType;
  labelAr: string;
  wiredForAr: string;
  strengthAr: string;
  blindSpotAr: string;
  coachingAr: string;
};

export const discTypeInfo: Record<DiscType, DiscTypeInfo> = {
  D: {
    code: "D",
    labelAr: "الحسم والسيطرة",
    wiredForAr: "النتائج والسرعة والتحكم",
    strengthAr: "حاسم وبيدفع باتجاه النتيجة",
    blindSpotAr: "ممكن يكون حاد، قليل الصبر، ومتحكّم",
    coachingAr: "تمارين على الإصغاء، تفويض الصلاحيات، وتلطيف النبرة"
  },
  I: {
    code: "I",
    labelAr: "التأثير والاجتماعية",
    wiredForAr: "الناس والطاقة والإقناع",
    strengthAr: "بيحفّز الفريق وممتاز مع الزباين",
    blindSpotAr: "ممكن يهمل التفاصيل ويكون غير منظّم",
    coachingAr: "أدوات متابعة وتنظيم والالتزام بالتفاصيل والمواعيد"
  },
  S: {
    code: "S",
    labelAr: "الثبات والتعاون",
    wiredForAr: "الاستقرار والدعم والانسجام",
    strengthAr: "هادي، مخلص، وبيبني فريق متماسك",
    blindSpotAr: "بيقاوم التغيير وبيتجنّب المواجهات الصعبة",
    coachingAr: "تدريب على المحادثات الصعبة والتأقلم مع التغيير"
  },
  C: {
    code: "C",
    labelAr: "الدقة والالتزام",
    wiredForAr: "الجودة والمعايير والتحليل",
    strengthAr: "دقيق وبيحافظ على المعايير",
    blindSpotAr: "مثالي زيادة، بطيء بالقرار، وأحياناً جامد",
    coachingAr: "تمارين على الحسم السريع وتقبّل 'جيد بما يكفي'"
  }
};

export function blendLabel(primary: DiscType, secondary: DiscType): string {
  return `${discTypeInfo[primary].labelAr} + ${discTypeInfo[secondary].labelAr}`;
}

export type FitLevel = "high" | "medium" | "low";

export function fitVerdict(
  primary: DiscType,
  secondary: DiscType,
  idealPrimary: DiscType | null,
  idealSecondary: DiscType | null
): { level: FitLevel; labelAr: string } {
  if (!idealPrimary) return { level: "medium", labelAr: "غير محدد" };
  if (primary === idealPrimary) return { level: "high", labelAr: "ملاءمة عالية" };

  const have = new Set<DiscType>([primary, secondary]);
  const ideal = [idealPrimary, idealSecondary].filter(isDiscType) as DiscType[];
  const overlap = ideal.some((type) => have.has(type));
  return overlap
    ? { level: "medium", labelAr: "ملاءمة جزئية" }
    : { level: "low", labelAr: "ملاءمة منخفضة" };
}
