// games.js — the 12 games on the player's screen (phone or laptop).
// Each game is a function(root, data, ctx) that draws into `root` and returns a cleanup function.
// ctx.act(action, value) sends a move to the C++ server and returns its answer.
// The server decides what is right; the page only draws and sends taps.
const GAMES = {};
const DIRS = ["up", "right", "down", "left"];
const ARROWS = ["↑", "→", "↓", "←"];
const sleep = ms => new Promise(r => setTimeout(r, ms));

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}
// The largest square that fits in the game area, leaving `reserve` px for buttons under it.
function boardSize(root, reserve = 0, max = 560) {
  return Math.max(220, Math.min(root.clientWidth - 8, root.clientHeight - reserve, max));
}
function arrowPad(onDir) {
  const pad = el("div", "pad");
  [[0, "↑"], [3, "←"], [2, "↓"], [1, "→"]].forEach(([d, a]) => {
    const b = el("button", "padbtn p" + d, a);
    b.addEventListener("pointerdown", e => { e.preventDefault(); onDir(d); });
    pad.appendChild(b);
  });
  return pad;
}

// ============================================================== In Order (Memory)
GAMES.order = (root, data, ctx) => {
  let alive = true, trial = data, taps = [], accepting = false;
  const banner = el("div", "g-banner");
  const grid = el("div", "g-grid");
  root.append(banner, grid);
  const S = boardSize(root, 70, 480);

  async function show(t) {
    trial = t; taps = []; accepting = false;
    grid.style.cssText = `width:${S}px;height:${S}px;grid-template-columns:repeat(${t.size},1fr)`;
    grid.innerHTML = "";
    for (let i = 0; i < t.size * t.size; i++) {
      const c = el("button", "o-cell");
      c.onclick = () => tap(i, c);
      grid.appendChild(c);
    }
    banner.className = "g-banner" + (t.reverse ? " warn" : "");
    banner.textContent = t.reverse ? "🔁 Watch — then tap BACKWARDS!" : "👀 Watch the order…";
    await sleep(700);
    for (const i of t.seq) {
      if (!alive) return;
      grid.children[i].classList.add("lit");
      await sleep(t.showMs);
      grid.children[i].classList.remove("lit");
      await sleep(130);
    }
    banner.textContent = t.reverse ? `🔁 Your turn: BACKWARDS (${t.seq.length})` : `👉 Your turn: ${t.seq.length} tiles`;
    accepting = true;
  }
  async function tap(i, c) {
    if (!accepting) return;
    taps.push(i);
    c.classList.add("picked");
    c.textContent = taps.length;
    if (taps.length < trial.seq.length) return;
    accepting = false;
    const r = await ctx.act("answer", taps.join(","));
    if (!alive || r.error) return;
    ctx.flash(r.ok, r.ok ? `+${trial.seq.length}` : "Not quite");
    if (!r.ok) r.expected.forEach((cell, k) => { grid.children[cell].classList.add("answer"); grid.children[cell].textContent = k + 1; });
    await sleep(r.ok ? 500 : 1300);
    if (alive) show(r.next);
  }
  show(data);
  return () => { alive = false; };
};

// ============================================================== Card Pairs (Memory)
GAMES.pairs = (root, data, ctx) => {
  let alive = true, busy = false, first = -1;
  const info = el("div", "g-banner");
  const grid = el("div", "g-grid pairs");
  root.append(info, grid);

  function deal(b) {
    const rows = Math.ceil(b.n / b.cols);
    const W = Math.min(root.clientWidth - 8, 620), H = root.clientHeight - 60;
    const cell = Math.min(W / b.cols, H / rows);
    grid.style.cssText = `width:${cell * b.cols}px;grid-template-columns:repeat(${b.cols},1fr)`;
    grid.innerHTML = "";
    info.textContent = `Board ${b.board} · ${b.n / 2} pairs`;
    for (let i = 0; i < b.n; i++) {
      const c = el("button", "p-card", `<span class="back"></span><span class="face"></span>`);
      c.style.height = cell - 8 + "px";
      if (b.done && b.done[i]) { c.classList.add("up", "done"); c.querySelector(".face").textContent = b.done[i]; }
      c.onclick = () => flip(i, c);
      grid.appendChild(c);
    }
    first = -1;
  }
  async function flip(i, c) {
    if (busy || c.classList.contains("up")) return;
    busy = true;
    const r = await ctx.act("flip", i);
    if (!alive || r.error) { busy = false; return; }
    c.querySelector(".face").textContent = r.face;
    c.classList.add("up");
    if (r.j === undefined) { first = i; busy = false; return; }
    const other = grid.children[r.j];
    if (r.match) {
      c.classList.add("done"); other.classList.add("done");
      ctx.flash(true, "+1 pair");
      if (r.newBoard) { await sleep(700); if (alive) deal(r.newBoard); }
    } else {
      await sleep(650);
      c.classList.remove("up"); other.classList.remove("up");
    }
    first = -1; busy = false;
  }
  deal(data);
  return () => { alive = false; };
};

// ============================================================== Sliding Puzzle (Reasoning)
GAMES.slide = (root, data, ctx) => {
  let alive = true, busy = false;
  const info = el("div", "g-banner", "Slide the tiles into order 1 → 8");
  const grid = el("div", "g-grid slide");
  const goal = el("div", "s-goal", `<span>Goal</span><div>${[1, 2, 3, 4, 5, 6, 7, 8, ""].map(n => `<b>${n}</b>`).join("")}</div>`);
  root.append(info, grid, goal);
  const S = boardSize(root, 130, 420);
  grid.style.cssText = `width:${S}px;height:${S}px;grid-template-columns:repeat(3,1fr)`;

  function draw(s) {
    grid.innerHTML = "";
    s.board.forEach((v, i) => {
      const t = el("button", v ? "s-tile" + (v === i + 1 ? " home" : "") : "s-gap", v || "");
      if (v) t.onclick = () => move(i);
      grid.appendChild(t);
    });
    info.textContent = `Solved: ${s.solved}`;
  }
  async function move(i) {
    if (busy) return;
    busy = true;
    const r = await ctx.act("move", i);
    busy = false;
    if (!alive || r.error) return;
    if (r.solvedNow) { ctx.flash(true, "Solved! +10"); grid.classList.add("pop"); setTimeout(() => grid.classList.remove("pop"), 400); }
    draw(r);
  }
  draw(data);
  return () => { alive = false; };
};

// ============================================================== Water Pipes (Reasoning)
GAMES.pipes = (root, data, ctx) => {
  let alive = true, board = data, busy = false;
  const info = el("div", "g-banner");
  const wrap = el("div", "pipes-wrap");
  root.append(info, wrap);
  const S = boardSize(root, 60, 560);

  function tileSVG(mask, wet) {
    const c = wet ? "#2F8CFF" : "#9AA8B8", core = wet ? "#BFE3FF" : "#E3E9F0";
    const arm = (d) => {
      const [x, y, w, h] = [[40, 0, 20, 52], [48, 40, 52, 20], [40, 48, 20, 52], [0, 40, 52, 20]][d];
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/><rect x="${x + (w > h ? 0 : 6)}" y="${y + (w > h ? 6 : 0)}" width="${w > h ? w : 8}" height="${w > h ? 8 : h}" fill="${core}" opacity=".55"/>`;
    };
    let s = "";
    for (let d = 0; d < 4; d++) if (mask & (1 << d)) s += arm(d);
    s += `<circle cx="50" cy="50" r="13" fill="${c}"/><circle cx="50" cy="50" r="6" fill="${core}" opacity=".6"/>`;
    return `<svg viewBox="0 0 100 100" width="100%" height="100%">${s}</svg>`;
  }
  function draw(b, finished) {
    board = b;
    const n = b.n, cell = Math.floor((S - 16 - 3 * (n + 1)) / (n + 1.2));
    const wet = new Set(finished || b.filled);
    wrap.innerHTML = "";
    wrap.style.cssText = `grid-template-columns:${cell * 0.6}px repeat(${n},${cell}px) ${cell * 0.6}px`;
    for (let r = 0; r < n; r++) {
      wrap.appendChild(el("div", "p-side", r === b.src ? "🚰" : ""));
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        const t = el("button", "p-tile" + (wet.has(i) ? " wet" : ""), tileSVG(b.masks[i], wet.has(i)));
        t.style.height = cell + "px";
        t.onclick = () => turn(i, t);
        wrap.appendChild(t);
      }
      wrap.appendChild(el("div", "p-side", r === b.dst ? (finished ? "🌺" : "🌱") : ""));
    }
    info.textContent = `Boards done: ${b.boards} · solve as many as you can before the time runs out`;
  }
  async function turn(i, t) {
    if (busy) return;
    busy = true;
    t.firstChild.style.transform = "rotate(90deg)";
    const r = await ctx.act("rot", i);
    busy = false;
    if (!alive || r.error) return;
    if (r.solvedNow) {
      draw({ ...board, masks: board.masks.map((m, k) => k === i ? ((m << 1) | (m >> 3)) & 15 : m), filled: r.finished }, r.finished);
      ctx.flash(true, "Water flows! +10");
      await sleep(900);
      if (alive) draw(r.next);
    } else draw(r);
  }
  draw(data);
  return () => { alive = false; };
};

// ============================================================== Ebb and Flow (Flexibility)
GAMES.ebb = (root, data, ctx) => {
  let alive = true, i = data.next || 0, t0 = 0;
  const rule = el("div", "g-banner", `<span class="dot y"></span> YELLOW: way they <b>MOVE</b> &nbsp; <span class="dot g"></span> GREEN: way their <b>TIPS POINT</b>`);
  const pond = el("div", "pond");
  root.append(rule, pond);
  const W = Math.min(root.clientWidth - 8, 620), H = Math.max(200, Math.min(W * 0.72, root.clientHeight - 190));
  pond.style.cssText = `width:${W}px;height:${H}px`;
  // The leaf points to the RIGHT before rotation: a long sharp tip on the right, the round end and stem on the left.
  const leafSVG = (colour) => {
    const fill = colour === "y" ? "#F4B63F" : "#46A86B", ink = colour === "y" ? "#B67E12" : "#1E5E37";
    return `<svg viewBox="0 0 64 30" width="62" height="29"><path d="M1 15 L9 15" stroke="${ink}" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M63 15 Q46 3 22 4 Q8 7 8 15 Q8 23 22 26 Q46 27 63 15 Z" fill="${fill}" stroke="${ink}" stroke-width="2" stroke-linejoin="miter"/>` +
      `<path d="M9 15 L60 15" stroke="${ink}" stroke-width="1.6"/><path d="M50 9 L63 15 L50 21" fill="none" stroke="${ink}" stroke-width="2.6" stroke-linejoin="miter" stroke-linecap="round"/></svg>`;
  };
  let leaves = [], raf = 0;
  function showTrial() {
    const t = data.trials[i];
    pond.querySelectorAll(".leaf").forEach(n => n.remove());
    leaves = [];
    for (let k = 0; k < t.k; k++) {
      const l = el("div", "leaf", leafSVG(t.c));
      l.style.transform = `rotate(${t.p * 90 - 90}deg)`;
      const x = 0.2 * W + Math.random() * 0.6 * W, y = 0.2 * H + Math.random() * 0.6 * H;
      pond.appendChild(l);
      leaves.push({ l, x, y });
    }
    t0 = performance.now();
  }
  function frame(now) {
    if (!alive) return;
    const t = data.trials[i];
    if (t) {
      const dist = ((now - t0) / 1000) * data.speed;
      const [vx, vy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][t.m];
      leaves.forEach(({ l, x, y }) => {
        let px = ((x + vx * dist) % W + W) % W, py = ((y + vy * dist) % H + H) % H;
        l.style.left = px - 31 + "px"; l.style.top = py - 15 + "px";
      });
    }
    raf = requestAnimationFrame(frame);
  }
  function answer(d) {
    const t = data.trials[i];
    if (!t || !alive) return;
    const want = t.c === "y" ? t.m : t.p;
    ctx.act("ans", `${i},${d}`);  // the server checks and scores; we don't wait
    ctx.flash(d === want, d === want ? "✓" : (t.c === "y" ? "Yellow = MOVE" : "Green = POINT"), pond);
    i++;
    showTrial();
  }
  const off = onDirection(pond, answer);
  root.appendChild(arrowPad(answer));
  showTrial();
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); off(); };
};

// ============================================================== Mirror Maze (Flexibility)
GAMES.maze = (root, data, ctx) => {
  let alive = true, maze = data.maze, pos = 0, path = [], lastSent = "";
  const banner = el("div", "g-banner");
  const box = el("div", "maze-box");
  root.append(banner, box);
  const S = boardSize(root, 190, 520);
  const mirrored = () => data.flips.filter(t => t <= ctx.elapsed()).length % 2 === 1;
  function draw() {
    const n = maze.n, c = S / n;
    let walls = "";
    for (let i = 0; i < n * n; i++) {
      const x = (i % n) * c, y = Math.floor(i / n) * c, o = maze.open[i];
      if (!(o & 1)) walls += `M${x} ${y}h${c}`;
      if (!(o & 8)) walls += `M${x} ${y}v${c}`;
      if (i % n === n - 1 && !(o & 2)) walls += `M${x + c} ${y}v${c}`;
      if (Math.floor(i / n) === n - 1 && !(o & 4)) walls += `M${x} ${y + c}h${c}`;
    }
    box.innerHTML = `<svg width="${S}" height="${S}" viewBox="-2 -2 ${S + 4} ${S + 4}">
      <rect x="0" y="0" width="${S}" height="${S}" rx="8" fill="#F7FBFF"/>
      <path d="${walls}" stroke="#2C4A6B" stroke-width="${Math.max(2, c / 9)}" stroke-linecap="round" fill="none"/>
      <text x="${S - c / 2}" y="${S - c / 2}" font-size="${c * 0.75}" text-anchor="middle" dominant-baseline="central">⭐</text></svg>
      <div class="maze-me" style="width:${c}px;height:${c}px"></div>`;
    place();
  }
  function place() {
    const n = maze.n, c = S / n, me = box.querySelector(".maze-me");
    me.style.transform = `translate(${(pos % n) * c}px, ${Math.floor(pos / n) * c}px)`;
    me.innerHTML = cloudySVG(ctx.av, { size: c * 0.95, tint: mirrored() ? "#FF8FC0" : null });
  }
  function tickMirror() {
    const m = mirrored();
    banner.className = "g-banner" + (m ? " warn" : "");
    banner.textContent = m ? "🪞 MIRRORED! Up↔Down, Left↔Right" : "🧭 Normal controls — find the ⭐";
    box.classList.toggle("mirror", m);
    place();
  }
  async function step(d) {
    if (!alive) return;
    if (mirrored()) d = (d + 2) % 4;
    const n = maze.n, bit = 1 << d;
    if (!(maze.open[pos] & bit)) { box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake"); return; }
    pos += [-n, 1, n, -1][d];
    const ch = "URDL"[d], back = "DLUR"[d];
    if (path[path.length - 1] === back) path.pop(); else path.push(ch);  // keep the shortest way back
    place();
    if (pos === n * n - 1) {
      const r = await ctx.act("done", path.join(""));
      if (!alive) return;
      if (r.solvedNow) { ctx.flash(true, "Escaped! +10"); maze = r.maze; pos = 0; path = []; draw(); }
    }
  }
  const off = onDirection(box, step);
  root.appendChild(arrowPad(step));
  const timer = setInterval(() => {
    tickMirror();
    const p = path.join("");
    if (p !== lastSent) { lastSent = p; ctx.act("prog", p); }
  }, 1500);
  draw(); tickMirror();
  const flipCheck = setInterval(() => { if (alive) tickMirror(); }, 250);
  return () => { alive = false; off(); clearInterval(timer); clearInterval(flipCheck); };
};

// ============================================================== Tap the Star (Speed & Attention)
GAMES.stars = (root, data, ctx) => {
  let alive = true, raf = 0;
  const done = new Set();
  const info = el("div", "g-banner", "Tap ⭐ gold — never 🔴 red!");
  const grid = el("div", "g-grid stars");
  root.append(info, grid);
  const S = boardSize(root, 60, 520);
  grid.style.cssText = `width:${S}px;grid-template-columns:repeat(${data.grid},1fr)`;
  const holes = [];
  for (let i = 0; i < data.grid * data.grid; i++) {
    const h = el("button", "hole");
    h.addEventListener("pointerdown", e => { e.preventDefault(); hit(i, h); });
    grid.appendChild(h); holes.push(h);
  }
  const active = new Map();  // cell -> spawn
  function frame() {
    if (!alive) return;
    const now = ctx.elapsed();
    active.clear();
    for (const s of data.spawns) if (!done.has(s.id) && now >= s.t && now < s.t + s.life) active.set(s.cell, s);
    holes.forEach((h, i) => {
      const s = active.get(i);
      const k = s ? s.k : "";
      if (h.dataset.k !== k) {
        h.dataset.k = k;
        h.innerHTML = s ? `<span class="star ${k}">${k === "g" ? "★" : "★"}</span>` : "";
      }
    });
    raf = requestAnimationFrame(frame);
  }
  function hit(i, h) {
    const s = active.get(i);
    if (!s) return;
    done.add(s.id);
    ctx.act("tap", `${s.id},${Math.round(ctx.elapsed())}`);
    const good = s.k === "g";
    ctx.flash(good, good ? "+1" : "−1 red!", h);
    h.innerHTML = `<span class="burst ${s.k}">${good ? "✨" : "💥"}</span>`;
    h.dataset.k = "x";
  }
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); };
};

// ============================================================== Cloudy Flock (Speed & Attention)
GAMES.flock = (root, data, ctx) => {
  let alive = true, i = data.next || 0, t0 = 0, raf = 0;
  const info = el("div", "g-banner", "Which way is the <b>MIDDLE</b> Cloudy facing?");
  const sky = el("div", "flock-sky");
  root.append(info, sky);
  const W = Math.min(root.clientWidth - 8, 620), H = Math.max(200, Math.min(W * 0.72, root.clientHeight - 190));
  sky.style.cssText = `width:${W}px;height:${H}px`;
  let gap = 50, size = 48;
  const bird = dir => `<div class="bird-in b${dir}" style="width:${size}px;height:${size}px">${cloudySVG("c0-h0-e1", { size, face: DIRS[dir] })}<i class="beak"></i></div>`;
  const shapes = [
    k => k === 9 ? [[-4, 0], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [4, 0]] : [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]],
    k => k === 9 ? [[0, 0], [-1, 0], [-2, 0], [1, 0], [2, 0], [0, -1], [0, -2], [0, 1], [0, 2]] : [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]],
    k => k === 9 ? [[0, 0], [-1, -1], [-2, -2], [1, -1], [2, -2], [-3, -3], [3, -3], [-4, -4], [4, -4]] : [[0, 0], [-1, -1], [-2, -2], [1, -1], [2, -2]],
    k => k === 9 ? [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1], [-2, -2], [2, 2], [-2, 2], [2, -2]] : [[0, 0], [-1, -1], [1, 1], [-1, 1], [1, -1]],
  ];
  let flock = null;
  function showTrial() {
    const t = data.trials[i];
    sky.innerHTML = "";
    flock = el("div", "flock");
    const spots = shapes[t.s](t.k), span = Math.max(...spots.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) * 2 + 1.6;
    gap = Math.min(78, (Math.min(W, H * 1.3) - 30) / span); size = gap * 0.92;
    spots.forEach(([x, y], k) => {
      const b = el("div", "bird", bird(k === 0 ? t.c : t.f));
      b.style.left = x * gap - size / 2 + "px"; b.style.top = y * gap * 0.85 - size / 2 + "px";
      flock.appendChild(b);
    });
    sky.appendChild(flock);
    t0 = performance.now();
    flock.dataset.x = (0.45 + Math.random() * 0.1) * W; flock.dataset.y = (0.45 + Math.random() * 0.1) * H;
  }
  function frame(now) {
    if (!alive) return;
    const t = data.trials[i];
    if (t && flock) {
      const d = Math.min(40, (now - t0) / 1000 * 22), [vx, vy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][t.d];
      flock.style.transform = `translate(${+flock.dataset.x + vx * d}px, ${+flock.dataset.y + vy * d}px)`;
    }
    raf = requestAnimationFrame(frame);
  }
  function answer(d) {
    const t = data.trials[i];
    if (!t || !alive) return;
    ctx.act("ans", `${i},${d}`);
    ctx.flash(d === t.c, d === t.c ? "✓" : "Middle one!", sky);
    i++;
    showTrial();
  }
  const off = onDirection(sky, answer);
  root.appendChild(arrowPad(answer));
  showTrial();
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); off(); };
};

// ============================================================== Cloudle (Language)
GAMES.cloudle = (root, data, ctx) => {
  let alive = true, row = 0, cur = "", busy = false, len = data.len || 5;
  const info = el("div", "g-banner");
  const hint = el("div", "w-hint");
  const board = el("div", "w-board");
  // Typing uses the phone's own keyboard: a normal text box (no autocorrect, no capitals). Enter/Go sends the guess.
  const form = el("form", "w-type", `<input type="text" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="none"
      spellcheck="false" enterkeyhint="send" placeholder="Type your guess"><button class="btn" type="submit">Guess ▶</button>`);
  const input = form.querySelector("input");
  const used = el("div", "w-used");
  // Stuck on a hard word? Skip it (0 points for that word) and get the next one.
  const skip = el("button", "btn ghost w-skip", "Skip this word ⏭");
  skip.type = "button";
  root.append(info, hint, board, form, skip, used);
  const keyState = {};
  function reset(state) {
    row = 0; cur = ""; len = state.len || 5;
    input.value = ""; input.maxLength = len; input.placeholder = `Type your ${len}-letter guess`;
    const tileSize = Math.max(26, Math.min(50, (root.clientHeight - 280) / 6.6, (root.clientWidth - 24) / (len + 0.8)));
    board.innerHTML = "";
    for (let r = 0; r < 6; r++) {
      const line = el("div", "w-row");
      for (let c = 0; c < len; c++) { const t = el("div", "w-tile"); t.style.width = t.style.height = tileSize + "px"; t.style.fontSize = tileSize * 0.55 + "px"; line.appendChild(t); }
      board.appendChild(line);
    }
    Object.keys(keyState).forEach(k => delete keyState[k]);
    info.textContent = `Word ${state.word} · solved ${state.solved} · ${len} letters`;
    hint.innerHTML = state.clue ? `<span class="tag">${esc(state.category)}</span> ${esc(state.clue)}` : "";
    (state.guesses || []).forEach(([g, c]) => paint(g, c, false));
    drawKeys();
  }
  function paint(g, colours, animate) {
    const line = board.children[row];
    [...g].forEach((ch, k) => {
      const t = line.children[k];
      t.textContent = ch.toUpperCase();
      setTimeout(() => t.classList.add("c" + colours[k]), animate ? k * 120 : 0);
      const rank = { g: 3, y: 2, x: 1 };
      if (!keyState[ch] || rank[colours[k]] > rank[keyState[ch]]) keyState[ch] = colours[k];
    });
    row++;
  }
  function typed() {
    const line = board.children[row];
    if (!line) return;
    [...line.children].forEach((t, k) => { t.textContent = (cur[k] || "").toUpperCase(); t.classList.toggle("typed", !!cur[k]); });
  }
  // What the old letter keys showed: letters found, and letters that are not in the word.
  function drawKeys() {
    const list = c => Object.keys(keyState).filter(k => keyState[k] === c).sort().map(k => `<b class="c${c}">${k.toUpperCase()}</b>`).join("");
    const inWord = list("g") + list("y"), out = list("x");
    used.innerHTML = (inWord ? `<div><span>In the word:</span>${inWord}</div>` : "") + (out ? `<div><span>Not in the word:</span>${out}</div>` : "");
  }
  async function press(ch) {
    if (busy || !alive) return;
    if (ch === "⏎") {
      if (cur.length < len) { ctx.flash(false, `${len} letters, please`); return; }
      busy = true;
      const r = await ctx.act("guess", cur);
      busy = false;
      if (!alive || r.error) return;
      if (r.invalid) { board.children[row].classList.remove("shake"); void board.offsetWidth; board.children[row].classList.add("shake"); ctx.flash(false, "Not in word list"); return; }
      paint(r.guess, r.colours, true);
      cur = ""; input.value = "";
      drawKeys();
      if (r.finished) await finish(r);
    }
  }
  async function finish(r) {
    ctx.flash(r.win, r.win ? `${r.answer.toUpperCase()}! +${7 - row}` : `It was ${r.answer.toUpperCase()}`);
    // Out of tries or skipped: show the answer in the clue box long enough to read it.
    if (!r.win) hint.innerHTML = `The word was <b class="w-answer">${esc(r.answer.toUpperCase())}</b>`;
    busy = true;
    await sleep(r.win ? 1400 : 2600);
    busy = false;
    if (alive) reset(r.next);
  }
  skip.addEventListener("click", async () => {
    if (busy || !alive) return;
    busy = true;
    const r = await ctx.act("skip");
    busy = false;
    if (!alive || r.error || !r.finished) return;
    cur = ""; input.value = "";
    await finish(r);
  });
  // Only letters, small, and never longer than the word.
  input.addEventListener("input", () => {
    const clean = input.value.toLowerCase().replace(/[^a-z]/g, "").slice(0, len);
    if (input.value !== clean) input.value = clean;
    cur = clean;
    typed();
  });
  form.addEventListener("submit", e => { e.preventDefault(); press("⏎"); input.focus(); });
  board.addEventListener("click", () => input.focus());  // tapping the tiles opens the keyboard too
  reset(data);
  if (!matchMedia("(pointer: coarse)").matches) input.focus();  // laptops: type straight away
  return () => { alive = false; };
};

// ============================================================== Word Grid (Language)
GAMES.grid = (root, data, ctx) => {
  let alive = true, path = [], dragging = false;
  const info = el("div", "g-banner");
  const word = el("div", "wg-word");
  const grid = el("div", "g-grid wg");
  const list = el("div", "wg-list");
  root.append(info, word, grid, list);
  const S = boardSize(root, 150, 460), n = data.n, cell = S / n;
  grid.style.cssText = `width:${S}px;height:${S}px;grid-template-columns:repeat(${n},1fr);touch-action:none`;
  const found = new Set(data.found || []);
  const tiles = [...data.letters].map((ch, i) => { const t = el("div", "wg-tile", ch.toUpperCase()); t.style.fontSize = cell * 0.45 + "px"; grid.appendChild(t); return t; });
  const status = () => { info.textContent = `Found ${found.size} of ${data.total} hidden words`; list.textContent = [...found].join(" · "); };
  // Which tile is under the finger? Only the middle of a tile counts, so diagonal drags are easy.
  function tileAt(x, y) {
    const r = grid.getBoundingClientRect(), cx = (x - r.left) / cell, cy = (y - r.top) / cell;
    const c = Math.floor(cx), rr = Math.floor(cy);
    if (c < 0 || rr < 0 || c >= n || rr >= n) return -1;
    return Math.hypot(cx - c - 0.5, cy - rr - 0.5) < 0.42 ? rr * n + c : -1;
  }
  function add(i) {
    if (i < 0) return;
    if (path.length >= 2 && path[path.length - 2] === i) { tiles[path.pop()].classList.remove("on"); }  // drag back = undo
    else if (!path.includes(i) && (!path.length || (Math.abs(path[path.length - 1] % n - i % n) <= 1 && Math.abs(Math.floor(path[path.length - 1] / n) - Math.floor(i / n)) <= 1))) {
      path.push(i); tiles[i].classList.add("on");
    }
    word.textContent = path.map(k => data.letters[k]).join("").toUpperCase() || " ";
  }
  async function submit() {
    const p = path.slice();
    path.forEach(k => tiles[k].classList.remove("on"));
    path = [];
    if (p.length < 3) { word.textContent = " "; return; }
    const r = await ctx.act("word", p.join(","));
    if (!alive || r.error) return;
    if (r.ok) { found.add(r.word); ctx.flash(true, `${r.word.toUpperCase()} +${r.pts}`); status(); }
    else ctx.flash(false, r.why);
    word.textContent = " ";
  }
  grid.addEventListener("pointerdown", e => { e.preventDefault(); dragging = true; grid.setPointerCapture(e.pointerId); add(tileAt(e.clientX, e.clientY)); });
  grid.addEventListener("pointermove", e => { if (dragging) add(tileAt(e.clientX, e.clientY)); });
  grid.addEventListener("pointerup", () => { if (dragging) { dragging = false; submit(); } });
  status();
  return () => { alive = false; };
};

// ============================================================== Quick Calc (Math)
GAMES.calc = (root, data, ctx) => {
  let alive = true, q = data, typedNum = "", busy = false;
  const info = el("div", "g-banner");
  const question = el("div", "c-q");
  const display = el("div", "c-display");
  const pad = el("div", "c-pad");
  root.append(info, question, display, pad);
  ["7", "8", "9", "4", "5", "6", "1", "2", "3", "−", "0", "⌫"].forEach(k => {
    const b = el("button", "c-key", k);
    b.addEventListener("pointerdown", e => { e.preventDefault(); press(k); });
    pad.appendChild(b);
  });
  const ok = el("button", "c-key ok", "✓ Enter");
  ok.addEventListener("pointerdown", e => { e.preventDefault(); press("⏎"); });
  pad.appendChild(ok);
  function show(n) { q = n; question.textContent = n.q; info.textContent = `Question ${n.k}`; typedNum = ""; display.textContent = "?"; }
  async function press(k) {
    if (busy || !alive) return;
    if (k === "⌫") typedNum = typedNum.slice(0, -1);
    else if (k === "−") typedNum = typedNum.startsWith("-") ? typedNum.slice(1) : "-" + typedNum;
    else if (k === "⏎") {
      if (!typedNum || typedNum === "-") return;
      busy = true;
      const r = await ctx.act("ans", typedNum);
      busy = false;
      if (!alive || r.error) return;
      ctx.flash(r.ok, r.ok ? "✓" : `= ${r.answer}`);
      show(r.next);
      return;
    } else if (typedNum.replace("-", "").length < 6) typedNum += k;
    display.textContent = typedNum || "?";
  }
  const key = e => {
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === "-") press("−");
    else if (e.key === "Backspace") press("⌫");
    else if (e.key === "Enter") press("⏎");
  };
  document.addEventListener("keydown", key);
  show(data);
  return () => { alive = false; document.removeEventListener("keydown", key); };
};

// ============================================================== Math Sprint
GAMES.sat = (root, data, ctx) => {
  let alive = true, busy = false;
  const info = el("div", "g-banner");
  const question = el("div", "sat-q");
  const tiles = el("div", "sat-tiles");
  const note = el("div", "sat-note");
  root.append(info, question, tiles, note);
  function show(q) {
    info.innerHTML = `Question ${q.k} · <b>${esc(q.topic)}</b>`;
    question.textContent = q.q;
    note.textContent = "";
    tiles.innerHTML = "";
    q.options.forEach((o, i) => {
      const b = el("button", "sat-tile a" + i, `<span class="shape">${"▲◆●■"[i]}</span><span></span>`);
      b.lastChild.textContent = o;
      b.onclick = () => pick(i);
      tiles.appendChild(b);
    });
  }
  async function pick(i) {
    if (busy) return;
    busy = true;
    const r = await ctx.act("ans", i);
    if (!alive || r.error) { busy = false; return; }
    [...tiles.children].forEach((t, k) => t.classList.add(k === r.correct ? "right" : "dim"));
    ctx.flash(r.ok, r.ok ? "Correct!" : "Not this time");
    note.textContent = r.explain;
    await sleep(r.ok ? 900 : 2200);
    busy = false;
    if (alive) show(r.next);
  }
  show(data);
  return () => { alive = false; };
};
