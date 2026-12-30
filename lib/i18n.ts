export type Lang = "fa" | "ps" | "en";

export const DEFAULT_LANG: Lang = "fa";

export const LANGS: { code: Lang; label: string; dir: "rtl" | "ltr"; htmlLang: string }[] = [
  { code: "fa", label: "دری", dir: "rtl", htmlLang: "fa-AF" },
  { code: "ps", label: "پښتو", dir: "rtl", htmlLang: "ps" },
  { code: "en", label: "English", dir: "ltr", htmlLang: "en" },
];

export const REASON_CODES = ["rationing", "repair", "fuel", "other"] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

// Reasons are stored in the database using the original Dari strings so that
// existing rows and the /api/status JSON endpoint remain compatible.
export const REASON_STORAGE: Record<ReasonCode, string> = {
  rationing: "سهمیه‌بندی",
  repair: "تعمیر",
  fuel: "سوخت",
  other: "سایر",
};

export interface Translation {
  pageTitle: string;
  brand: string;
  headerTitle: string;
  headerSubtitle: string;
  refresh: string;
  refreshing: string;
  languageLabel: string;
  summaryTitle: string;
  loading: string;
  loadError: string;
  retry: string;
  emptySummary: string;
  unknownNeedsUpdate: string;
  reportedLabel: string;
  sourceLink: string;
  power: string;
  water: string;
  out: string;
  on: string;
  noTime: string;
  timeRange: (start: string | null, end: string | null) => string;
  durationUnit: (hours: string) => string;
  formTitle: string;
  areaLabel: string;
  areaPlaceholder: string;
  utilityLabel: string;
  startTimeLabel: string;
  endTimeLabel: string;
  hoursLabel: string;
  hoursPlaceholder: string;
  reasonLabel: string;
  sourceFieldLabel: string;
  sourcePlaceholder: string;
  statusLabel: string;
  powerOut: string;
  powerOn: string;
  waterOut: string;
  waterOn: string;
  submit: string;
  submitting: string;
  success: string;
  successNeedsSource: string;
  requiredArea: string;
  invalidHours: string;
  submitError: (detail: string) => string;
  reasons: Record<ReasonCode, string>;
}

export const DICTIONARIES: Record<Lang, Translation> = {
  fa: {
    pageTitle: "وضعیت برق و آب محله | PowerCheck AFG",
    brand: "PowerCheck AFG",
    headerTitle: "وضعیت برق و آب محله",
    headerSubtitle: "آخرین گزارش‌های مردمی قطعی برق و آب",
    refresh: "بروزرسانی",
    refreshing: "...",
    languageLabel: "زبان",
    summaryTitle: "آخرین وضعیت مناطق",
    loading: "در حال بارگذاری...",
    loadError: "دسترسی به وضعیت ممکن نشد. لطفاً دوباره تلاش کنید.",
    retry: "تلاش دوباره",
    emptySummary: "هنوز گزارشی ثبت نشده است. اولین گزارش را از فرم زیر ارسال کنید.",
    unknownNeedsUpdate: "نامعلوم / نیاز به به‌روزرسانی",
    reportedLabel: "تاریخ گزارش",
    sourceLink: "منبع",
    power: "برق",
    water: "آب",
    out: "قطع",
    on: "وصل",
    noTime: "زمان ثبت نشده",
    timeRange: (start, end) => `${start || "—"} تا ${end || "—"}`,
    durationUnit: (hours) => `${hours} ساعت`,
    formTitle: "ثبت گزارش جدید",
    areaLabel: "منطقه / کوچه",
    areaPlaceholder: "مثلاً: کوچه سوم، کارته چهار",
    utilityLabel: "نوع",
    startTimeLabel: "ساعت شروع",
    endTimeLabel: "ساعت پایان",
    hoursLabel: "تعداد ساعت",
    hoursPlaceholder: "مثلاً ۴",
    reasonLabel: "دلیل قطعی",
    sourceFieldLabel: "لینک منبع (اختیاری)",
    sourcePlaceholder: "https://...",
    statusLabel: "وضعیت",
    powerOut: "برق قطع است",
    powerOn: "برق وصل شد",
    waterOut: "آب قطع است",
    waterOn: "آب وصل شد",
    submit: "ارسال گزارش",
    submitting: "در حال ارسال...",
    success: "گزارش شما با موفقیت ثبت شد.",
    successNeedsSource: "گزارش ثبت شد. برای نمایش در فهرست عمومی، لینک منبع اضافه کنید.",
    requiredArea: "لطفاً منطقه یا کوچه را وارد کنید.",
    invalidHours: "تعداد ساعت معتبر نیست.",
    submitError: (detail) => `ثبت گزارش ممکن نشد${detail}. لطفاً دوباره تلاش کنید.`,
    reasons: {
      rationing: "سهمیه‌بندی",
      repair: "تعمیر",
      fuel: "سوخت",
      other: "سایر",
    },
  },
  ps: {
    pageTitle: "د سیمې د برېښنا او اوبو وضعیت | PowerCheck AFG",
    brand: "PowerCheck AFG",
    headerTitle: "د سیمې د برېښنا او اوبو وضعیت",
    headerSubtitle: "د برېښنا او اوبو د پرې کېدو وروستي راپورونه",
    refresh: "تازه کول",
    refreshing: "...",
    languageLabel: "ژبه",
    summaryTitle: "د سیمو وروستی وضعیت",
    loading: "د بار کېدو په حال کې...",
    loadError: "وضعیت ته لاسرسی ممکن نه شو. مهرباني وکړئ بیا هڅه وکړئ.",
    retry: "بیا هڅه کول",
    emptySummary: "تر اوسه کوم راپور نه دی ثبت شوی. لومړی راپور د لاندې فارم څخه واستوئ.",
    unknownNeedsUpdate: "نامعلوم / تازه کولو ته اړتیا لري",
    reportedLabel: "د راپور نیټه",
    sourceLink: "سرچینه",
    power: "برېښنا",
    water: "اوبه",
    out: "پرې",
    on: "وصل",
    noTime: "وخت نه دی ثبت شوی",
    timeRange: (start, end) => `${start || "—"} تر ${end || "—"}`,
    durationUnit: (hours) => `${hours} ساعته`,
    formTitle: "نوی راپور ثبتول",
    areaLabel: "سیمه / کوڅه",
    areaPlaceholder: "لکه: درېیمه کوڅه، څلورم کارته",
    utilityLabel: "ډول",
    startTimeLabel: "د پیل وخت",
    endTimeLabel: "د پای وخت",
    hoursLabel: "د ساعتونو شمېر",
    hoursPlaceholder: "لکه ۴",
    reasonLabel: "د پرې کېدو لامل",
    sourceFieldLabel: "د سرچینې لینک (اختياري)",
    sourcePlaceholder: "https://...",
    statusLabel: "وضعیت",
    powerOut: "برېښنا پرې ده",
    powerOn: "برېښنا وصل شوه",
    waterOut: "اوبه پرې دي",
    waterOn: "اوبه وصل شوې",
    submit: "راپور استول",
    submitting: "د استولو په حال کې...",
    success: "ستاسو راپور په بریالیتوب سره ثبت شو.",
    successNeedsSource: "راپور ثبت شو. د عام لیست د ښودلو لپاره د سرچینې لینک اضافه کړئ.",
    requiredArea: "مهرباني وکړئ سیمه یا کوڅه ولیکئ.",
    invalidHours: "د ساعتونو شمېر سم نه دی.",
    submitError: (detail) => `راپور ثبت نه شو${detail}. مهرباني وکړئ بیا هڅه وکړئ.`,
    reasons: {
      rationing: "سهمیه بندي",
      repair: "ترمیم",
      fuel: "سونګ",
      other: "نور",
    },
  },
  en: {
    pageTitle: "Neighborhood Power & Water Status | PowerCheck AFG",
    brand: "PowerCheck AFG",
    headerTitle: "Neighborhood Power & Water Status",
    headerSubtitle: "Latest community outage reports",
    refresh: "Refresh",
    refreshing: "...",
    languageLabel: "Language",
    summaryTitle: "Latest Status by Area",
    loading: "Loading...",
    loadError: "Could not load status. Please try again.",
    retry: "Try again",
    emptySummary: "No reports yet. Submit the first report using the form below.",
    unknownNeedsUpdate: "Unknown / needs update",
    reportedLabel: "Reported",
    sourceLink: "Source",
    power: "Power",
    water: "Water",
    out: "Out",
    on: "On",
    noTime: "Time not reported",
    timeRange: (start, end) => `${start || "—"} to ${end || "—"}`,
    durationUnit: (hours) => `${hours} hrs`,
    formTitle: "Submit a New Report",
    areaLabel: "Area / Street",
    areaPlaceholder: "e.g. 3rd Alley, Karte 4",
    utilityLabel: "Utility",
    startTimeLabel: "Start time",
    endTimeLabel: "End time",
    hoursLabel: "Hours",
    hoursPlaceholder: "e.g. 4",
    reasonLabel: "Reason",
    sourceFieldLabel: "Source link (optional)",
    sourcePlaceholder: "https://...",
    statusLabel: "Current status",
    powerOut: "Power is out",
    powerOn: "Power is on",
    waterOut: "Water is out",
    waterOn: "Water is on",
    submit: "Submit report",
    submitting: "Submitting...",
    success: "Your report has been submitted.",
    successNeedsSource: "Report saved. Add a source link to show it in the public feed.",
    requiredArea: "Please enter the area or street.",
    invalidHours: "Please enter a valid number of hours.",
    submitError: (detail) => `Could not submit report${detail}. Please try again.`,
    reasons: {
      rationing: "Rationing",
      repair: "Repair",
      fuel: "Fuel",
      other: "Other",
    },
  },
};

export function isLang(value: unknown): value is Lang {
  return value === "fa" || value === "ps" || value === "en";
}

/** Finds the reason code for any stored value (canonical Dari string or localized label). */
function toReasonCode(value: string | null): ReasonCode | null {
  if (!value) return null;
  const trimmed = value.trim();
  for (const code of REASON_CODES) {
    if (
      trimmed === code ||
      trimmed === REASON_STORAGE[code] ||
      trimmed === DICTIONARIES.fa.reasons[code] ||
      trimmed === DICTIONARIES.ps.reasons[code] ||
      trimmed === DICTIONARIES.en.reasons[code]
    ) {
      return code;
    }
  }
  return null;
}

export function reasonLabel(value: string | null, lang: Lang): string | null {
  if (!value || !value.trim()) return null;
  const code = toReasonCode(value);
  return code ? DICTIONARIES[lang].reasons[code] : value;
}
