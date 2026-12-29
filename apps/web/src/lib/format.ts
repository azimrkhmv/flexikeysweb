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

// B246: Chrome says it knows Uzbek but has no words for it: "2026 M12 31", "31, Thu", lists without "va". So Uzbek comes
// from our own words here, as Edge and Node write it, and no screen asks the browser for an Uzbek date.
const UZ = {
  months: ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"],
  days: ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"],
};
const EN_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "31-dek, 2026" · "31-dek" · "31-dek, 14:05" · "Pay, 31-dek, 14:05": the parts that `o` asks for, in its time zone. */
function uzDate(d: Date, o: Intl.DateTimeFormatOptions) {
  const at = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { ...o, month: "numeric", hourCycle: "h23" }).formatToParts(d).map((p) => [p.type, p.value]));
  return [at.weekday && UZ.days[EN_DAYS.indexOf(at.weekday)], `${+at.day}-${UZ.months[+at.month - 1]}`, at.year, at.hour && `${at.hour}:${at.minute}`].filter(Boolean).join(", ");
}

export function fmtDate(iso: string | undefined, lang: string, style: DateStyle = "date") {
  if (!iso) return "—";
  const d = new Date(iso);
  // Russian browsers end a date with "г.", and a sentence that ends with a date had two full stops (B250).
  return lang === "uz" ? uzDate(d, DATE_OPTIONS[style]) : d.toLocaleString(lang, DATE_OPTIONS[style]).replace(/\s*г\.$/, "");
}

/** A day (YYYY-MM-DD) of the week strip: "28, Dush" · "пн, 28" · "28 Mon". */
export function fmtWeekday(date: string, lang: string) {
  const d = new Date(`${date}T00:00:00`);
  return lang === "uz" ? `${d.getDate()}, ${UZ.days[d.getDay()]}` : d.toLocaleDateString(lang, { weekday: "short", day: "numeric" });
}

/** "diqqat, xotira va mantiq" · "внимание, память и логика" · "attention, memory, and reasoning". */
export function fmtList(items: string[], lang: string) {
  if (lang !== "uz") return new Intl.ListFormat(lang, { type: "conjunction" }).format(items);
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} va ${items[items.length - 1]}` : items.join("");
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
