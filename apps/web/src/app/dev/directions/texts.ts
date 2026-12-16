import type { Lang } from "@/lib/i18n";

// The texts of the mocks: docs/redesign/D1-directions.md 1.5 (keys L1…C5). Uzbek: Bekzod checks it at STOP 1.
export const LANGS: Lang[] = ["uz", "ru", "en"];

const T = {
  L1: ["Narxlar", "Цены", "Pricing"],
  L2: ["Kirish", "Войти", "Log in"],
  L3: ["Bolalar serebral falaji (BSF) boʻlgan bolalar uchun uyda terapiya", "Домашняя терапия для детей с ДЦП", "Home therapy for children with cerebral palsy"],
  L4: ["Javoblaringiz asosida farzandingiz uchun kundalik reja", "Ежедневный план для вашего ребёнка по вашим ответам", "A daily plan for your child, made from your answers"],
  L5: [
    "Har kuni uyda bitta qisqa vazifa: birga qiladigan mashqlar va farzandingiz oʻynaydigan oʻyinlar.",
    "Каждый день дома одно короткое задание: упражнения вместе с вами и игры, в которые играет ребёнок.",
    "One short task at home each day: exercises you do together and games your child plays.",
  ],
  L6: ["Bepul boshlash", "Начать бесплатно", "Start free"],
  L7: ["Demoni sinab koʻring", "Попробовать демо", "Try a demo"],
  L8: ["Videolarni fizioterapevt tekshirgan", "Видео проверил физиотерапевт", "Videos checked by a physiotherapist"],
  L9: ["Shoshilmang. Men shu yerdaman.", "Не торопитесь. Я рядом.", "Take your time. I'm right here."],
  P1: ["Salom, Dilnoza", "Здравствуйте, Дильноза", "Hello, Dilnoza"],
  P2: ["Bugun uyda nima qilamiz?", "Чем займёмся сегодня дома?", "What shall we do at home today?"],
  P3: ["Bugun", "Сегодня", "Today"],
  P4: ["Siz va Ali birga", "Вы и Али вместе", "You and Ali together"],
  P5: ["Barmoqlar sayri", "Пальчики гуляют", "Finger walk"],
  P6: ["Ali oʻynaydi", "Играет Али", "Ali plays"],
  P7: ["3 ta oʻyin", "3 игры", "3 games"],
  P8a: ["3 daq", "3 мин", "3 min"],
  P8b: ["9 daq", "9 мин", "9 min"],
  P9: ["Hammasi boʻlib taxminan 12 daqiqa", "Всего около 12 мин", "About 12 min in all"],
  P10: ["Kunni boshlash", "Начать день", "Start the day"],
  P11: ["Shu hafta", "Эта неделя", "This week"],
  done: ["Bajarildi", "Сделано", "Done"],
  paused: ["Dam olish", "Пауза", "Paused"],
  coming: ["Keyin", "Впереди", "Coming"],
  overview: ["Umumiy", "Обзор", "Overview"],
  games: ["Oʻyinlar", "Игры", "Games"],
  exercises: ["Mashqlar", "Упражнения", "Exercises"],
  plan: ["Reja", "План", "Plan"],
  more: ["Yana", "Ещё", "More"],
  C1: ["Tingla va top", "Послушай и найди", "Listen and find"],
  C2: ["Yana tinglash", "Послушать ещё раз", "Listen again"],
  C3: ["Barakalla!", "Молодец!", "Nice work!"],
  C4: ["Keyingi", "Дальше", "Next"],
  apple: ["olma", "яблоко", "apple"],
  cat: ["mushuk", "кошка", "cat"],
  ball: ["koptok", "мяч", "ball"],
  fish: ["baliq", "рыба", "fish"],
  // Options E to H: texts that are on the site today, with their key in src/messages.
  assistant: ["Yordamchi", "Помощник", "Assistant"], // parent.nav.assistant
  ask: ["Savolingizni yozing", "Напишите вопрос", "Type your question"], // parent.ai.placeholder
  tasks: ["Bugungi topshiriqlar: 2", "Заданий на сегодня: 2", "Tasks for today: 2"], // play.tasks.count
  total: ["12 daq", "12 мин", "12 min"], // plan.minutes
  week: ["2-hafta", "Неделя 2", "Week 2"], // plan.week
  allGames: ["Barcha oʻyinlar", "Все игры", "All games"], // parent.games.all
  videos: ["Videolar", "Видео", "Videos"], // parent.stored.videosTitle
  voice: ["Mening ovozim", "Мой голос", "My Voice"], // aac.title
} as const;

export type Key = keyof typeof T;
export const NAMES = { ali: ["Ali", "Али", "Ali"], long: ["Muhammadali", "Мухаммадали", "Muhammadali"] } as const;

/** `text("uz")("L1")`. `long` puts the long name in place of Ali. */
export const text =
  (lang: Lang, long = false) =>
  (key: Key): string => {
    const i = LANGS.indexOf(lang);
    const s: string = T[key][i];
    return long ? s.replace(NAMES.ali[i], NAMES.long[i]) : s;
  };
export type Say = ReturnType<typeof text>;

// What toLocaleDateString(…, { weekday: "short" }) gives in Node. Fixed here: some browsers answer in English for Uzbek
// (lib/format.ts), and then the server and the browser would not agree.
export const WEEKDAYS: Record<Lang, string[]> = {
  uz: ["Dush", "Sesh", "Chor", "Pay", "Jum", "Shan", "Yak"],
  ru: ["пн", "вт", "ср", "чт", "пт", "сб", "вс"],
  en: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
};
