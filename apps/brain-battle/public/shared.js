// shared.js — small helpers for both pages.
const $ = id => document.getElementById(id);
const ICONS = { order: "🔢", pairs: "🃏", slide: "🧩", pipes: "🚰", ebb: "🍃", maze: "🌀", stars: "⭐",
                flock: "☁️", cloudle: "🔤", grid: "🔠", calc: "⚡", sat: "📐" };
const areaClass = a => "area-" + String(a || "").replace(/[^A-Za-z]+/g, "-");

async function api(path, params, method) {
  const body = new URLSearchParams(params || {});
  try {
    const res = method === "GET"
      ? await fetch(path + "?" + body.toString(), { cache: "no-store" })
      : await fetch(path, { method: "POST", body });
    const data = await res.json().catch(() => ({ error: "bad_reply" }));
    if (!res.ok && !data.error) data.error = "http_" + res.status;
    return data;
  } catch (e) {
    return { error: "offline" };
  }
}

// Browser storage can be missing (private mode), so every read and write is wrapped.
function store(key, value) { try { value === null ? sessionStorage.removeItem(key) : sessionStorage.setItem(key, value); } catch (e) {} }
function load(key) { try { return sessionStorage.getItem(key); } catch (e) { return null; } }
function esc(s) { const d = document.createElement("div"); d.textContent = s; return d.innerHTML; }

// A countdown that keeps ticking smoothly between server updates.
function makeTimer(el, onTick) {
  let endsAt = 0;
  setInterval(() => {
    const ms = Math.max(0, endsAt - Date.now());
    if (el) el.textContent = endsAt ? Math.ceil(ms / 1000) : "";
    if (onTick) onTick(ms);
  }, 100);
  return { set(msLeft) { endsAt = msLeft > 0 ? Date.now() + msLeft : 0; }, left() { return Math.max(0, endsAt - Date.now()); } };
}

// Swipes on touch screens and arrow keys on laptops, as 0 up, 1 right, 2 down, 3 left.
function onDirection(el, fn) {
  let sx = 0, sy = 0, active = false;
  el.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; active = true; });
  el.addEventListener("pointerup", e => {
    if (!active) return;
    active = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    fn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  });
  const key = e => {
    const d = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3 }[e.key];
    if (d !== undefined) { e.preventDefault(); fn(d); }
  };
  document.addEventListener("keydown", key);
  return () => document.removeEventListener("keydown", key);
}
