// cloudy.js — every player is a Cloudy. An avatar is a short code like "c3-h2-e1-n1-g0":
//   c = colour, h = hat / top, e = eyes, n = neck, g = glasses.
// cloudySVG(code) draws it; the same code is shown on the phone and on the big screen.

const CLOUDY = {
  colours: [
    ["Snow", "#FFFFFF"], ["Sky", "#9FD0FF"], ["Mint", "#97E6C4"], ["Lilac", "#CDB8FF"], ["Rose", "#FFB8D2"],
    ["Peach", "#FFC99E"], ["Lemon", "#FFE57F"], ["Coral", "#FF9B94"], ["Ocean", "#6E9BE8"], ["Storm", "#A9B4C6"],
  ],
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
  const line = shade(body === "#FFFFFF" ? "#9DB8D6" : body, body === "#FFFFFF" ? 0 : -0.38);
  const ink = "#17324D";
  const dx = { left: -4, right: 4 }[opts.face] || 0, dy = { up: -3, down: 3 }[opts.face] || 0;
  const p = [];
  // body
  p.push(`<path d="M28 70 C10 70 6 52 18 46 C14 30 34 22 44 32 C48 14 76 12 82 30 C98 24 112 40 102 52 C114 60 106 72 92 70 Z"
    fill="${body}" stroke="${line}" stroke-width="2.6" stroke-linejoin="round"/>`);
  p.push(`<ellipse cx="46" cy="36" rx="9" ry="5" fill="#fff" opacity=".55"/>`);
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
  if (G === 1) p.push(`<g fill="none" stroke="#3B2A20" stroke-width="2.2"><circle cx="${ex[0]}" cy="${ey}" r="7.5"/><circle cx="${ex[1]}" cy="${ey}" r="7.5"/><path d="M${ex[0] + 7.5} ${ey} L${ex[1] - 7.5} ${ey}"/></g>`);
  if (G === 2) p.push(`<rect x="${ex[0] - 9}" y="${ey - 6}" width="18" height="11" rx="4" fill="#1D2530"/><rect x="${ex[1] - 9}" y="${ey - 6}" width="18" height="11" rx="4" fill="#1D2530"/>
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
