// How the app feels under your finger: rows you can swipe, tick, drag and undo, messages that stack, buttons that say when
// they're done, hold and slide for the things you can't take back, and the light/dark wipe.
import { $, $$, S, save, esc, toast } from "./core.js";
import { icon } from "./icons.js";
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const buzz = (n = 8) => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };

// ---- the look changes in a circle that grows from your finger
export function wipe(change, at) {
  if (!document.startViewTransition || calm()) return change();
  const x = at ? at.x : innerWidth / 2, y = at ? at.y : innerHeight / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), h = document.documentElement;
  h.classList.add("wiping"); const v = document.startViewTransition(change);
  v.ready.then(() => h.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 520, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
  v.finished.finally(() => h.classList.remove("wiping"));
}

// ---- a button that works, then ticks: await busy(btn, "Asking Kroger", () => job(), "Prices are in")
export async function busy(btn, say, job, done) {
  const was = btn.innerHTML; btn.disabled = true; btn.classList.add("busy"); btn.innerHTML = `<i class="spin"></i> ${esc(say)}`;
  try { const v = await job(); btn.classList.replace("busy", "done"); btn.innerHTML = `<svg class="tickd" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg> ${esc(done)}`; buzz(); await new Promise((r) => setTimeout(r, 900)); return v; }
  catch (e) { btn.classList.add("nope"); setTimeout(() => btn.classList.remove("nope"), 400); throw e; }
  finally { btn.disabled = false; btn.classList.remove("busy", "done"); btn.innerHTML = was; }
}
// ---- copied: the button itself says so
export async function copy(btn, text) { try { await navigator.clipboard.writeText(text); } catch (e) { return toast("Couldn't copy. Press and hold the text instead."); }
  const was = btn.innerHTML; btn.classList.add("copied"); btn.innerHTML = `${icon("check", 16)} Copied`; buzz(); setTimeout(() => { btn.classList.remove("copied"); btn.innerHTML = was; }, 1500); }

// ---- hold a button to do something you can't take back (a tap only tells you to hold). Keyboard: hold Enter.
export function hold(btn, run, ms = 1100) {
  btn.classList.add("holdb"); let t = 0;
  const stop = (tapped) => { if (!t) return; clearTimeout(t); t = 0; btn.classList.remove("holding"); if (tapped) { btn.classList.add("holdtip"); setTimeout(() => btn.classList.remove("holdtip"), 1400); } };
  const start = () => { if (t) return; btn.style.setProperty("--ms", ms + "ms"); btn.classList.add("holding"); t = setTimeout(() => { t = 0; btn.classList.remove("holding"); buzz(20); run(); }, ms); };
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); start(); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k) => btn.addEventListener(k, () => stop(k === "pointerup")));
  btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) start(); } }); btn.addEventListener("keyup", () => stop(true)); btn.addEventListener("contextmenu", (e) => e.preventDefault());
}
// ---- slide the knob to the end to confirm
export function slide(el, label, run) {
  el.innerHTML = `<span class="sl-l">${esc(label)}</span><i class="sl-f"></i><button class="sl-k" type="button" aria-label="${esc(label)}">${icon("chevron-right", 22)}</button>`; el.classList.add("slider");
  const k = $(".sl-k", el), f = $(".sl-f", el); let d = null, x = 0, fin = false; const max = () => el.clientWidth - k.offsetWidth - 8;
  const set = (v, ease) => { x = Math.max(0, Math.min(max(), v)); el.classList.toggle("ease", !!ease); k.style.transform = `translateX(${x}px)`; f.style.width = x + k.offsetWidth + 4 + "px"; el.style.setProperty("--k", (x / max()).toFixed(3)); };
  const end = () => { if (fin) return; fin = true; set(max(), true); el.classList.add("fin"); k.innerHTML = `<svg class="tickd" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`; buzz(20); setTimeout(run, 420); };
  k.addEventListener("pointerdown", (e) => { d = e.clientX - x; k.setPointerCapture(e.pointerId); }); k.addEventListener("pointermove", (e) => { if (d != null && !fin) set(e.clientX - d); });
  const up = () => { if (d == null) return; d = null; if (x > max() * 0.86) end(); else set(0, true); }; k.addEventListener("pointerup", up); k.addEventListener("pointercancel", up);
  k.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); end(); } });
}

// ---- a row leaves: it slides off and the rows under it close up, then `after` runs
export function away(row, after, dir = -1) {
  if (calm()) return after(); row.style.height = row.offsetHeight + "px"; row.classList.add("leaving"); row.style.setProperty("--dir", dir); void row.offsetHeight; row.classList.add("gone"); setTimeout(after, 330); }

// ---- the shopping list: swipe right to tick, left to remove; press and hold a row, then drag it where you want it
export function listFeel(box, { tick, remove, redraw }) {
  $$(".li", box).forEach((row) => {
    let s = null, press = 0, drag = null, mute = 0;   // (mute: the click a phone sends right after a swipe is not a tap)
    row.addEventListener("click", (c) => { if (Date.now() < mute) { c.stopPropagation(); c.preventDefault(); } }, true);
    const inner = () => [...row.children];
    const reset = () => { row.classList.remove("swiping", "sw-l", "sw-r"); inner().forEach((c) => { c.style.transform = ""; }); };
    row.addEventListener("pointerdown", (e) => { const btn = e.target.closest(".qty, .chk"); s = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0 };
      if (!btn) press = setTimeout(() => { if (!s || s.dx) return; const sib = [...box.querySelectorAll(".li")], head = (r) => { let h = r; while (h && h.tagName !== "H3") h = h.previousElementSibling; return h; };
        const group = sib.filter((r) => head(r) === head(row)); if (group.length < 2) return; buzz(15); drag = { group, from: group.indexOf(row), to: group.indexOf(row), h: row.offsetHeight }; row.classList.add("dragging"); try { row.setPointerCapture(e.pointerId); } catch (_) {} }, 380); });
    row.addEventListener("pointermove", (e) => { if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (drag) { row.style.transform = `translateY(${dy}px) scale(1.02)`; const to = Math.max(0, Math.min(drag.group.length - 1, drag.from + Math.round(dy / drag.h)));
        if (to !== drag.to) { drag.to = to; buzz(4); } drag.group.forEach((r, i) => { if (r !== row) r.style.transform = i > drag.from && i <= to ? `translateY(${-drag.h}px)` : i < drag.from && i >= to ? `translateY(${drag.h}px)` : ""; }); return; }
      if (!s.dx && Math.abs(dy) > 9) { clearTimeout(press); s = null; return; }
      if (!s.dx && Math.abs(dx) < 9) return; if (!s.dx) { clearTimeout(press); row.classList.add("swiping"); try { row.setPointerCapture(e.pointerId); } catch (_) {} }
      s.dx = dx; const v = Math.sign(dx) * Math.min(Math.abs(dx), 96 + Math.max(0, Math.abs(dx) - 96) * 0.25); row.classList.toggle("sw-r", dx > 0); row.classList.toggle("sw-l", dx < 0); row.classList.toggle("ready", Math.abs(dx) > 84); inner().forEach((c) => { c.style.transform = `translateX(${v}px)`; }); });
    const end = (e) => { clearTimeout(press); if (drag) { const g = drag; drag = null; s = null; row.classList.remove("dragging"); g.group.forEach((r) => { r.style.transform = ""; }); row.style.transform = "";
        if (g.to !== g.from && e.type !== "pointercancel") { const ids = g.group.map((r) => r.dataset.id), moved = ids.splice(g.from, 1)[0]; ids.splice(g.to, 0, moved); const slots = S.list.map((x, i) => ids.includes(x.id) ? i : -1).filter((i) => i >= 0), by = Object.fromEntries(S.list.map((x) => [x.id, x])); slots.forEach((i, n) => { S.list[i] = by[ids[n]]; }); save(); redraw(); }
        mute = Date.now() + 90; return; }
      if (!s) return; const dx = s.dx; s = null; if (!dx) return; mute = Date.now() + 90; setTimeout(() => row.classList.remove("ready"), 0);
      if (e.type !== "pointercancel" && dx < -84) { reset(); return away(row, () => remove(row.dataset.id)); } reset(); if (e.type !== "pointercancel" && dx > 84) { buzz(); setTimeout(() => tick(row.dataset.id), 120); } };
    row.addEventListener("pointerup", end); row.addEventListener("pointercancel", end); row.addEventListener("contextmenu", (e) => e.preventDefault());
  });
}

// ---- a gray button says why when you tap it (data-why)
document.addEventListener("pointerdown", (e) => { for (const b of $$("button[disabled][data-why]")) { const r = b.getBoundingClientRect(); if (r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && b.contains(document.elementFromPoint(e.clientX, e.clientY) || b)) { b.classList.add("nope"); setTimeout(() => b.classList.remove("nope"), 400); toast(b.dataset.why); return; } } }, true);

// ---- the plus button on Today: it opens into the four things you add most
export function plus(el, items) {
  const w = document.createElement("div"); w.className = "plus"; w.innerHTML = `<div class="plus-m">${items.map(([ic, l], i) => `<button class="plus-i" data-i="${i}" style="--i:${items.length - 1 - i}"><b>${esc(l)}</b><span>${icon(ic, 20)}</span></button>`).join("")}</div><button class="plus-b" aria-label="Add" aria-expanded="false">${icon("plus", 26)}</button>`;
  el.appendChild(w); const b = $(".plus-b", w), open = (v) => { w.classList.toggle("open", v); b.setAttribute("aria-expanded", v); $$(".plus-i", w).forEach((x) => { x.tabIndex = v ? 0 : -1; }); }; open(false);
  b.onclick = (e) => { e.stopPropagation(); buzz(5); open(!w.classList.contains("open")); }; w.addEventListener("click", (e) => { const i = e.target.closest(".plus-i"); if (i) { open(false); items[+i.dataset.i][2](); } else if (e.target === w) open(false); });
}
