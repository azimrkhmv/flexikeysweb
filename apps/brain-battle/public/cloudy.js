// cloudy.js — every player is a Cloudy. An avatar is a short code like "c3-h2-e1-n1-g0":
//   c = colour, h = hat / top, e = eyes, n = neck, g = glasses.
// cloudySVG(code) draws it; the same code is shown on the phone and on the big screen.

const CLOUDY = {
  // [name, colour, moving effect]. New colours go at the END so old avatar codes keep their colour.
  colours: [
    ["White", "#FFFFFF", "breeze"], ["Sky", "#9FD0FF"], ["Mint", "#97E6C4"], ["Lilac", "#CDB8FF"], ["Pink", "#FFB8D2", "sakura"],
    ["Peach", "#FFC99E"], ["Lemon", "#FFE57F"], ["Coral", "#FF9B94"], ["Ocean", "#6E9BE8"], ["Grey", "#A9B4C6"],
    ["Green", "#3DBE5F", "wind"], ["Red", "#EF4444", "fire"], ["Yellow", "#FFD21F", "lightning"], ["Orange", "#FF9124"],
    ["Black", "#2A2E37", "storm"],
  ],
  // The order on the Colour tab: white first, then the animated ones, then the plain ones.
  colourOrder: [0, 4, 11, 12, 14, 10, 1, 2, 3, 5, 6, 7, 8, 9, 13],
  hats: ["None", "Cap", "Beanie", "Crown", "Top hat", "Headphones", "Bow", "Flowers", "Tiara", "Cat ears"],
  eyes: ["Happy", "Open", "Wink", "Lashes", "Brave"],
  necks: ["None", "Scarf", "Bow tie", "Pearls", "Tie"],
  glasses: ["None", "Round", "Shades", "Stars"],
  // Starting looks. Everything can still be mixed.
  styles: {
    boy: [[8, 1, 4, 2, 0], [1, 2, 1, 1, 0], [9, 5, 0, 4, 2], [2, 4, 1, 2, 1], [3, 1, 4, 0, 2]],
    girl: [[4, 6, 3, 3, 0], [3, 7, 3, 1, 0], [0, 8, 3, 3, 3], [5, 9, 0, 0, 0], [2, 6, 2, 3, 3]],
  },
};

function cloudyParse(code) {
  const v = { c: 0, h: 0, e: 0, n: 0, g: 0 };
  String(code || "").split("-").forEach(part => {
    const k = part[0], n = parseInt(part.slice(1), 10);
    if (k in v && !isNaN(n)) v[k] = n;
  });
  v.c %= CLOUDY.colours.length; v.h %= CLOUDY.hats.length; v.e %= CLOUDY.eyes.length;
  v.n %= CLOUDY.necks.length; v.g %= CLOUDY.glasses.length;
  return v;
}
function cloudyCode(v) { return `c${v.c}-h${v.h}-e${v.e}-n${v.n}-g${v.g}`; }

function shade(hex, amount) {  // amount < 0 darker, > 0 lighter
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = c => Math.max(0, Math.min(255, Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount)));
  return "#" + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
}

// opts.face: "left" | "right" | "up" | "down" turns the eyes (used by Cloudy Flock); opts.tint overrides the colour.
function cloudySVG(code, opts = {}) {
  const v = cloudyParse(code);
  const body = opts.tint || CLOUDY.colours[v.c][1];
  const fx = opts.tint ? "" : CLOUDY.colours[v.c][2] || "";  // no effects in Cloudy Flock (it tints the birds)
  const dark = parseInt(body.slice(1, 3), 16) + parseInt(body.slice(3, 5), 16) + parseInt(body.slice(5, 7), 16) < 240;
  const line = dark ? "#6B7486" : shade(body === "#FFFFFF" ? "#9DB8D6" : body, body === "#FFFFFF" ? 0 : -0.38);
  const ink = dark ? "#F4F7FB" : "#17324D";  // face lines: white on a black Cloudy
  const dx = { left: -4, right: 4 }[opts.face] || 0, dy = { up: -3, down: 3 }[opts.face] || 0;
  const p = [];
  const flash = (values, dur, begin = "0s") =>
    `<animate attributeName="opacity" values="${values}" dur="${dur}" begin="${begin}" repeatCount="indefinite"/>`;
  const bolt = (d, values, dur, begin) => `<path d="${d}" fill="#FFE14D" stroke="#D99A00" stroke-width="1.4" stroke-linejoin="round" opacity="0">${flash(values, dur, begin)}</path>`;
  // effects behind the body
  if (fx === "lightning") {
    p.push(`<ellipse cx="62" cy="46" rx="58" ry="40" fill="#FFF3A6" opacity=".35">${flash(".15;.55;.15", "1.6s")}</ellipse>`);
    p.push(bolt("M18 -8 L31 -8 L24 6 L33 6 L11 32 L18 13 L9 13 Z", "0;1;1;0;0;1;0;0", "1.6s", "0s"));
    p.push(bolt("M103 -4 L116 -4 L109 9 L118 9 L96 34 L103 16 L94 16 Z", "0;0;0;1;1;0;1;0", "1.6s", "0.3s"));
  }
  if (fx === "storm") {
    p.push([30, 44, 58, 72, 86, 98].map((x, i) =>
      `<path d="M${x} 72 l-3 9" stroke="#7FB8F0" stroke-width="2.4" stroke-linecap="round" opacity="0">
        <animate attributeName="opacity" values="0;1;0" dur=".7s" begin="${(i * 0.23 % 0.7).toFixed(2)}s" repeatCount="indefinite"/>
        <animateTransform attributeName="transform" type="translate" values="0 0;-4 14" dur=".7s" begin="${(i * 0.23 % 0.7).toFixed(2)}s" repeatCount="indefinite"/></path>`).join(""));
    p.push(bolt("M64 68 L56 84 L63 84 L57 98 L73 80 L66 80 L71 68 Z", "0;0;0;0;1;0;1;0;0;0", "2.4s", "0s"));
  }
  let bodyFill = body;
  if (fx === "fire") {
    // flames licking up behind the cloud, each one flickering on its own beat, and sparks rising
    const flame = (x, y, s, dur, begin) => `<g transform="translate(${x} ${y}) scale(${s})">
      <path d="M-10 0 Q-13 -14 -3 -24 Q-4 -13 2 -11 Q5 -20 1 -30 Q15 -16 10 0 Z" fill="#FF7A1A">
        <animateTransform attributeName="transform" type="scale" values="1 1;1.08 1.22;.94 .9;1 1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></path>
      <path d="M-5 0 Q-7 -9 0 -16 Q1 -9 4 -8 Q6 -4 5 0 Z" fill="#FFD23F">
        <animateTransform attributeName="transform" type="scale" values="1 1;.9 1.25;1.05 .9;1 1" dur="${dur * 0.8}s" begin="${begin}s" repeatCount="indefinite"/></path></g>`;
    p.push(flame(22, 50, 0.8, 0.7, 0) + flame(38, 34, 1, 0.9, 0.2) + flame(60, 22, 1.25, 0.8, 0.1) + flame(80, 32, 1.05, 0.75, 0.35) +
      flame(100, 46, 0.85, 0.85, 0.15));
    p.push([[34, 0], [58, 0.5], [76, 0.9], [92, 0.3], [48, 1.2]].map(([x, b]) =>
      `<circle cx="${x}" cy="20" r="1.8" fill="#FFB43A" opacity="0">
        <animate attributeName="opacity" values="0;1;0" dur="1.4s" begin="${b}s" repeatCount="indefinite"/>
        <animateTransform attributeName="transform" type="translate" values="0 0;${x % 2 ? 4 : -4} -26" dur="1.4s" begin="${b}s" repeatCount="indefinite"/></circle>`).join(""));
    // the cloud itself glows from yellow at the bottom to red at the top
    const id = "fire" + Math.random().toString(36).slice(2, 8);
    p.push(`<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#FFB02E"/><stop offset=".55" stop-color="#FF5A2A"/><stop offset="1" stop-color="#E0302F"/></linearGradient></defs>`);
    bodyFill = `url(#${id})`;
  }
  // body
  p.push(`<path d="M28 70 C10 70 6 52 18 46 C14 30 34 22 44 32 C48 14 76 12 82 30 C98 24 112 40 102 52 C114 60 106 72 92 70 Z"
    fill="${bodyFill}" stroke="${line}" stroke-width="2.6" stroke-linejoin="round"/>`);
  p.push(`<ellipse cx="46" cy="36" rx="9" ry="5" fill="#fff" opacity="${dark ? ".18" : ".55"}"/>`);
  if (fx === "storm") p.push(`<path d="M24 66 Q62 80 100 66 L100 70 Q62 84 24 70 Z" fill="#fff" opacity="0">${flash("0;0;0;0;.35;0;.35;0;0;0", "2.4s")}</path>`);
  if (fx === "breeze") {  // soft, slow curls of air
    p.push([["M2 40 q8 -6 16 0 t16 0", "0s", "2.6s"], ["M88 62 q8 -6 16 0 t16 0", "1.1s", "2.6s"], ["M30 22 q10 -6 20 0 t20 0", "1.8s", "3s"]].map(([d, b, dur]) =>
      `<path d="${d}" fill="none" stroke="#9CC6EC" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="14 60" opacity=".85">
        <animate attributeName="stroke-dashoffset" values="74;0" dur="${dur}" begin="${b}" repeatCount="indefinite"/></path>`).join(""));
  }
  if (fx === "sakura") {  // cherry blossom petals drifting down
    p.push([[20, 0, 3.4], [44, 1.3, 3.8], [70, 0.6, 3.2], [92, 2.0, 3.6], [58, 2.7, 4], [32, 1.9, 3.5]].map(([x, b, dur], i) =>
      `<g opacity="0"><animate attributeName="opacity" values="0;1;1;0" dur="${dur}s" begin="${b}s" repeatCount="indefinite"/>
        <animateTransform attributeName="transform" type="translate" values="${x} -12;${x + 10} 40;${x - 4} 92" dur="${dur}s" begin="${b}s" repeatCount="indefinite"/>
        <path d="M0 8 Q-8 2 -6 -5 Q-4 -9 -1.5 -6.5 L0 -4 L1.5 -6.5 Q4 -9 6 -5 Q8 2 0 8 Z" fill="${i % 2 ? "#FF7FB4" : "#FFC2DA"}" stroke="#D9558E" stroke-width="1">
          <animateTransform attributeName="transform" type="rotate" values="0;180;360" dur="${dur * 0.7}s" repeatCount="indefinite"/></path></g>`).join(""));
  }
  if (fx === "wind") {  // gusts sweeping across, and a leaf blowing past
    p.push([["M4 30 Q26 22 44 30 T84 28", "0s"], ["M10 64 Q40 56 66 64 T118 60", ".5s"], ["M2 48 Q14 44 24 48", ".9s"]].map(([d, b]) =>
      `<path d="${d}" fill="none" stroke="#E9FFF0" stroke-width="3" stroke-linecap="round" stroke-dasharray="18 90" opacity=".9">
        <animate attributeName="stroke-dashoffset" values="108;0" dur="1.4s" begin="${b}" repeatCount="indefinite"/></path>`).join(""));
    p.push(`<path d="M0 0 q6 -6 12 0 q-6 6 -12 0 Z" fill="#2E9E4E" stroke="#1F7A38" stroke-width="1">
      <animateTransform attributeName="transform" type="translate" values="10 18;60 8;116 20" dur="2.8s" repeatCount="indefinite"/></path>`);
  }
  // neck items (drawn before the face so the face stays on top)
  const N = v.n;
  if (N === 1) p.push(`<path d="M30 62 Q62 74 96 62 L97 70 Q62 82 29 70 Z" fill="#E2565C"/><path d="M78 68 l6 18 l8 -3 l-5 -16 Z" fill="#C9434A"/>
    <path d="M36 66 L40 70 M50 70 L53 74 M66 72 L68 76 M82 69 L84 73" stroke="#fff" stroke-width="2" opacity=".6"/>`);
  if (N === 2) p.push(`<path d="M62 70 L50 63 L50 77 Z M62 70 L74 63 L74 77 Z" fill="#2F78C4" stroke="#1B4E86" stroke-width="1.5"/><circle cx="62" cy="70" r="3.6" fill="#1B4E86"/>`);
  if (N === 3) p.push([0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => {
    const t = i / 8, x = 38 + 48 * t, y = 66 + 6 * Math.sin(Math.PI * t);
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="#FFF7FB" stroke="#E7B8CC" stroke-width="1"/>`;
  }).join(""));
  if (N === 4) p.push(`<path d="M58 66 L66 66 L64 71 L60 71 Z" fill="#7A2E3A"/><path d="M60 71 L64 71 L67 90 L62 95 L57 90 Z" fill="#A23B4C"/>`);
  // eyes
  const E = v.e, ex = [50 + dx, 72 + dx], ey = 47 + dy;
  const happy = x => `<path d="M${x - 5} ${ey} q5 5 10 0" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round"/>`;
  const open = x => `<circle cx="${x}" cy="${ey}" r="3.6" fill="${ink}"/><circle cx="${x + 1.3}" cy="${ey - 1.3}" r="1.2" fill="#fff"/>`;
  if (E === 0) p.push(happy(ex[0]) + happy(ex[1]));
  if (E === 1) p.push(open(ex[0]) + open(ex[1]));
  if (E === 2) p.push(open(ex[0]) + happy(ex[1]));
  if (E === 3) p.push(happy(ex[0]) + happy(ex[1]) + ex.map(x =>
    `<path d="M${x - 5} ${ey} l-3 -3 M${x - 1} ${ey + 2} l-1 -4 M${x + 4} ${ey + 1} l2 -3" stroke="${ink}" stroke-width="1.6" stroke-linecap="round"/>`).join(""));
  if (E === 4) p.push(open(ex[0]) + open(ex[1]) +
    `<path d="M${ex[0] - 6} ${ey - 8} L${ex[0] + 4} ${ey - 5} M${ex[1] + 6} ${ey - 8} L${ex[1] - 4} ${ey - 5}" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"/>`);
  // mouth + cheeks
  p.push(`<path d="M${55 + dx} ${57 + dy} q6 5 12 0" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>`);
  p.push(`<circle cx="${42 + dx}" cy="${56 + dy}" r="4" fill="#F4A9B5" opacity=".75"/><circle cx="${80 + dx}" cy="${56 + dy}" r="4" fill="#F4A9B5" opacity=".75"/>`);
  // glasses
  const G = v.g;
  if (G === 1) p.push(`<g fill="none" stroke="${dark ? ink : "#3B2A20"}" stroke-width="2.2"><circle cx="${ex[0]}" cy="${ey}" r="7.5"/><circle cx="${ex[1]}" cy="${ey}" r="7.5"/><path d="M${ex[0] + 7.5} ${ey} L${ex[1] - 7.5} ${ey}"/></g>`);
  const rim = dark ? ` stroke="${ink}" stroke-width="1.4"` : "";
  if (G === 2) p.push(`<rect x="${ex[0] - 9}" y="${ey - 6}" width="18" height="11" rx="4" fill="#1D2530"${rim}/><rect x="${ex[1] - 9}" y="${ey - 6}" width="18" height="11" rx="4" fill="#1D2530"${rim}/>
    <path d="M${ex[0] + 9} ${ey - 2} L${ex[1] - 9} ${ey - 2}" stroke="#1D2530" stroke-width="2.4"/><path d="M${ex[0] - 6} ${ey - 3} l5 0" stroke="#fff" stroke-width="1.6" opacity=".7"/>`);
  if (G === 3) p.push(ex.map(x => `<path d="M${x} ${ey - 9} L${x + 2.6} ${ey - 2.6} L${x + 9} ${ey - 2} L${x + 4} ${ey + 2.4} L${x + 5.6} ${ey + 9} L${x} ${ey + 5.2} L${x - 5.6} ${ey + 9} L${x - 4} ${ey + 2.4} L${x - 9} ${ey - 2} L${x - 2.6} ${ey - 2.6} Z" fill="#FF7EB6" stroke="#C44A86" stroke-width="1.2" opacity=".92"/>`).join(""));
  // hats / tops
  const H = v.h;
  if (H === 1) p.push(`<path d="M43 26 Q62 4 82 26 Z" fill="#E2565C" stroke="#A93339" stroke-width="2"/><path d="M78 25 Q94 23 100 29 Q86 31 78 28 Z" fill="#C9434A"/><circle cx="62" cy="12" r="2.4" fill="#A93339"/>`);
  if (H === 2) p.push(`<path d="M40 28 Q62 -2 84 28 Z" fill="#3F7DD0"/><rect x="38" y="24" width="48" height="8" rx="4" fill="#2C5FA8"/><circle cx="62" cy="4" r="6" fill="#F5F7FF" stroke="#D6DEEF"/>`);
  if (H === 3) p.push(`<path d="M44 28 L46 8 L54 18 L62 2 L70 18 L78 8 L80 28 Z" fill="#FFCE3A" stroke="#C99416" stroke-width="2" stroke-linejoin="round"/><circle cx="62" cy="21" r="3" fill="#E2565C"/><circle cx="51" cy="23" r="2" fill="#2F78C4"/><circle cx="73" cy="23" r="2" fill="#2E9E5B"/>`);
  if (H === 4) p.push(`<rect x="49" y="-12" width="26" height="32" rx="3" fill="#24303F"/><rect x="49" y="10" width="26" height="5" fill="#E2565C"/><rect x="40" y="18" width="44" height="6" rx="3" fill="#1A2330"/>`);
  if (H === 5) p.push(`<path d="M24 50 Q22 6 62 6 Q102 6 100 50" fill="none" stroke="#33404F" stroke-width="5" stroke-linecap="round"/><rect x="16" y="40" width="13" height="20" rx="5" fill="#2F78C4" stroke="#33404F" stroke-width="2"/><rect x="95" y="40" width="13" height="20" rx="5" fill="#2F78C4" stroke="#33404F" stroke-width="2"/>`);
  if (H === 6) p.push(`<path d="M80 22 L66 12 L66 32 Z M80 22 L94 12 L94 32 Z" fill="#FF6FA8" stroke="#D2457F" stroke-width="2" stroke-linejoin="round"/><circle cx="80" cy="22" r="4.5" fill="#D2457F"/>`);
  if (H === 7) p.push([[40, 26, "#FF8FB8"], [50, 18, "#FFD45C"], [62, 14, "#FF7E7E"], [74, 18, "#B99CFF"], [84, 26, "#7FD4A8"]].map(([x, y, c]) =>
    `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<circle cx="${(5 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(5 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="3.6" fill="${c}"/>`).join("")}<circle r="2.6" fill="#FFF3B0"/></g>`).join(""));
  if (H === 8) p.push(`<path d="M44 26 Q62 14 80 26" fill="none" stroke="#D7DEE8" stroke-width="3"/><path d="M52 21 L55 11 L58 19 L62 6 L66 19 L69 11 L72 21" fill="#EEF2F8" stroke="#B8C3D3" stroke-width="1.6" stroke-linejoin="round"/><circle cx="62" cy="15" r="2.6" fill="#7FD0FF"/>`);
  if (H === 9) p.push(`<path d="M36 34 L38 10 L54 24 Z" fill="${body}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M40 28 L41 16 L49 24 Z" fill="#FFB3C9"/>
    <path d="M88 34 L86 10 L70 24 Z" fill="${body}" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/><path d="M84 28 L83 16 L75 24 Z" fill="#FFB3C9"/>`);
  const size = opts.size || 64;
  return `<svg class="cloudy-av" viewBox="6 -14 112 110" width="${size}" height="${size}" aria-hidden="true">${p.join("")}</svg>`;
}

function cloudyRandom(style) {
  const list = CLOUDY.styles[style] || CLOUDY.styles.boy;
  const [c, h, e, n, g] = list[Math.floor(Math.random() * list.length)];
  return { c: (c + Math.floor(Math.random() * 3)) % CLOUDY.colours.length, h, e, n, g };
}

// Boy / Girl style buttons: always the same look (the first one in the list), keeping the colour already chosen.
function cloudyStyle(style, keepColour) {
  const [, h, e, n, g] = (CLOUDY.styles[style] || CLOUDY.styles.boy)[0];
  return { c: keepColour, h, e, n, g };
}
