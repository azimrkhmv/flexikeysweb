/** Keywords (en/uz/ru stems) → the hint they suggest. ponytail: keyword stub for the LLM extraction (spec P39). */
const HINTS: [RegExp, string][] = [
  [/left hand|chap qo|левой рук|левая рук/i, "stronger_left"],
  [/right hand|o.ng qo|правой рук|правая рук/i, "stronger_right"],
  [/tired|tires|charcha|устаёт|устает|устал/i, "tires"],
  [/music|song|musiqa|qo.shiq|музык|песн/i, "loves_music"],
  [/animal|cat|dog|hayvon|mushuk|живот|кошк|собак/i, "loves_animals"],
  [/car\b|cars|mashina|машин/i, "loves_cars"],
];

/** A few hints from "in your own words"; the parent confirms each one (spec P39). Mock and live mode (B126). */
export const ownWordsHints = (text: string) => HINTS.filter(([re]) => re.test(text)).map(([, h]) => h);
