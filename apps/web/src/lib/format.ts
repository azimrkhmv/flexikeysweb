// Shared display formatters (one implementation each; previously duplicated in parent/pro/marketing code).

/** "date" = 12 Sep 2026 (parent views) · "dayMonth" = 12 Sep (professional lists) · "dateTime" = 12 Sep, 14:05 ·
 * "visit" = Mon 12 Sep, 14:05 in Tashkent time (bookings, wherever the parent is). */
export type DateStyle = "date" | "dayMonth" | "dateTime" | "visit";

const DATE_OPTIONS: Record<DateStyle, Intl.DateTimeFormatOptions> = {
  date: { day: "numeric", month: "short", year: "numeric" },
  dayMonth: { day: "numeric", month: "short" },
  dateTime: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
  visit: { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tashkent" },
};

export function fmtDate(iso: string | undefined, lang: string, style: DateStyle = "date") {
  if (!iso) return "—";
  const d = new Date(iso);
  return style === "dateTime" || style === "visit" ? d.toLocaleString(lang, DATE_OPTIONS[style]) : d.toLocaleDateString(lang, DATE_OPTIONS[style]);
}

// B128: plan days in words from our own table: browsers have no Uzbek month names ("M11 29, Sun") and some give
// English weekdays for uz. Sunday first, as Date.getUTCDay counts. uz text drafted 29 Nov 2026 — native-speaker check (B44).
const DAY_WORDS: Record<"en" | "ru" | "uz", { months: string[]; days: string[] }> = {
  en: {
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    days: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  },
  ru: {
    months: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
    days: ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"],
  },
  uz: {
    months: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"],
    days: ["yakshanba", "dushanba", "seshanba", "chorshanba", "payshanba", "juma", "shanba"],
  },
};

/** A plan day (YYYY-MM-DD) in words: "Sunday, 29 November" · «29 ноября, воскресенье» · "29-noyabr, yakshanba".
 * `short` drops the weekday. The same on every browser and on the server render. */
export function fmtPlanDay(date: string, lang: string, short = false) {
  const [y, m, d] = date.split("-").map(Number);
  const w = DAY_WORDS[(lang in DAY_WORDS ? lang : "en") as keyof typeof DAY_WORDS];
  const month = w.months[m - 1];
  const weekday = w.days[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  if (lang === "uz") return short ? `${d}-${month}` : `${d}-${month}, ${weekday}`;
  if (lang === "ru") return short ? `${d} ${month}` : `${d} ${month}, ${weekday}`;
  return short ? `${d} ${month}` : `${weekday}, ${d} ${month}`;
}

/** Tiyin → so'm with thin grouping: 49_000_00 → "49 000". Deterministic on server and client. */
export const fmtSum = (tiyin: number) => String(Math.round(tiyin / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
