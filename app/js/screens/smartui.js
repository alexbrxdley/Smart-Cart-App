// Smart Cart's smart features on screen: the Today card, the "best way to shop" and "running low" parts of the list,
// Automation settings and Quick add (type a whole list in one line).
import { S, save, $, $$, esc, money, storeById, productById, CATALOG, sheet, toast } from "../core.js";
import { icon } from "../icons.js";
import * as Sm from "../smart.js";

// ---------------------------------------------------------------- Today: what Smart Cart noticed
export function smartCard() {
  Sm.auto(); const low = Sm.dueSoon(3).slice(0, 4), drops = Sm.auto().watch ? Sm.priceWatch().slice(0, 3) : [], b = Sm.weekBudget();
  const rows = [];
  if (low.length) rows.push(`<div class="sm-row"><span class="sm-ic">${icon("refresh-cw", 16)}</span><span class="grow"><b>Running low soon</b><em>${low.map((x) => `${esc(x.name)} (${Sm.fmtLeft(x.left)})`).join(", ")}</em></span><button class="btn sm" data-sm="low">Add ${low.length}</button></div>`);
  if (drops.length) rows.push(`<div class="sm-row"><span class="sm-ic good">${icon("trending-down", 16)}</span><span class="grow"><b>Price drop${drops.length > 1 ? "s" : ""}</b><em>${drops.map((x) => `${esc(x.name)} ${money(x.price)} <s>${money(x.was)}</s> at ${esc((storeById(x.store) || {}).name || "")}`).join(" · ")}</em></span>${drops.some((x) => !x.onList) ? `<button class="btn ghost sm" data-sm="drops">Add</button>` : ""}</div>`);
  if (b.budget && (b.spent || b.planned)) rows.push(`<div class="sm-row"><span class="sm-ic ${b.after < 0 ? "bad" : ""}">${icon("wallet", 16)}</span><span class="grow"><b>${b.after < 0 ? `${money(-b.after)} over budget if you buy your list` : `${money(b.left)} left of ${money(b.budget)} this week`}</b><em>${money(b.spent)} spent${b.planned ? ` · list about ${money(b.planned)}` : ""}</em></span></div>`);
  if (!rows.length) return "";
  return `<section class="card smart"><div class="card-h"><b>${icon("sparkles", 16)} Smart Cart noticed</b><button class="link small" data-sm="auto">Automation</button></div>${rows.join("")}</section>`;
}
export function bindSmart(el, redraw) {
  const on = (k, f) => $$(`[data-sm="${k}"]`, el).forEach((b) => b.onclick = f);
  on("low", () => { const n = Sm.addToList(Sm.dueSoon(3).map((x) => x.id), "restock"); toast(n ? `Added ${n} to your list` : "Already on your list"); redraw && redraw(); });
  on("drops", () => { const n = Sm.addToList(Sm.priceWatch().filter((x) => !x.onList).map((x) => x.id), "deal"); toast(n ? `Added ${n} to your list` : "Already on your list"); redraw && redraw(); });
  on("auto", () => automationSheet(redraw));
}

// ---------------------------------------------------------------- Shop → List: the best way to shop it, and what's running low
export function listSmart() {
  const w = Sm.bestWay(), low = Sm.dueSoon(3);
  let out = "";
  if (low.length) out += `<div class="sm-strip"><span>${icon("refresh-cw", 14)} Running low:</span>${low.slice(0, 5).map((x) => `<button class="chip" data-low="${esc(x.id)}">${icon("plus", 12)} ${esc(x.name)}</button>`).join("")}</div>`;
  if (w && w.single && S.list.filter((x) => !x.got).length > 1) {
    const s1 = storeById(w.single.id) || { name: w.single.id };
    out += `<button class="card way" id="way"><span class="sm-ic">${icon("map-pin", 16)}</span><span class="grow"><b>${w.split ? `Save ${money(w.split.save)} by splitting: ${esc(w.split.stores.map((s) => (storeById(s) || {}).name).join(" + "))}` : `Cheapest in one trip: ${esc(s1.name)}`}</b>
      <em>${w.split ? `${money(w.split.total)} vs ${money(w.single.total)} at ${esc(s1.name)}` : `${money(w.single.total)} for ${w.single.priced} priced item${w.single.priced === 1 ? "" : "s"}`}${w.unpriced ? ` · ${w.unpriced} not priced yet` : ""}</em></span>${icon("chevron-right", 16)}</button>`;
  }
  return out;
}
export function bindListSmart(box, redraw) {
  $$("[data-low]", box).forEach((b) => b.onclick = () => { Sm.addToList([b.dataset.low], "restock"); redraw(); });
  const w = $("#way", box); if (w) w.onclick = () => waySheet(redraw);
}
function waySheet(redraw) {
  const w = Sm.bestWay(); if (!w || !w.single) return;
  const nm = (id) => esc((storeById(id) || {}).name || id), line = (it) => `<li>${esc(Sm.itemName(it.id, it.name))}${it.qty > 1 ? ` ×${it.qty}` : ""}</li>`;
  sheet(`<h2>The best way to shop your list</h2><p class="small muted">Real prices only, at your stores${w.unpriced ? `. ${w.unpriced} item${w.unpriced === 1 ? " has" : "s have"} no price yet, so totals leave ${w.unpriced === 1 ? "it" : "them"} out` : ""}.</p>
    <div class="way-opt${w.split ? "" : " best"}"><b>One trip: ${nm(w.single.id)}</b><span>${money(w.single.total)}</span><em>${w.single.priced} items priced${w.single.coupons > 0.005 ? ` · ${money(w.single.coupons)} in coupons` : ""}</em></div>
    ${w.split ? `<div class="way-opt best"><b>Two stops: ${w.split.stores.map(nm).join(" + ")}</b><span>${money(w.split.total)}</span><em>saves ${money(w.split.save)}</em>
      <div class="grid2"><div><h4>${nm(w.split.stores[0])}</h4><ul class="small">${w.split.a.map(line).join("")}</ul></div><div><h4>${nm(w.split.stores[1])}</h4><ul class="small">${w.split.b.map(line).join("")}</ul></div></div></div>` : `<p class="small muted">Splitting between two of your stores wouldn't save at least ${money(Sm.auto().splitMin)}, so one trip is best.</p>`}
    <label class="switch-row"><span><b>Suggest two-store trips</b><em>Only when it saves at least</em></span><select id="smin">${[3, 5, 10, 15].map((v) => `<option value="${v}"${Sm.auto().splitMin === v ? " selected" : ""}>${money(v).replace(".00", "")}</option>`).join("")}</select><input type="checkbox" class="sw" id="spl" ${Sm.auto().split ? "checked" : ""}></label>
    <button class="btn ghost" data-close>Done</button>`, (sh) => {
    $("#spl", sh).onchange = (e) => { Sm.auto().split = e.target.checked; save(); redraw && redraw(); };
    $("#smin", sh).onchange = (e) => { Sm.auto().splitMin = +e.target.value; save(); redraw && redraw(); };
  });
}

// ---------------------------------------------------------------- Automation settings
export function automationSheet(after) {
  const a = Sm.auto(), fc = Sm.restockForecast(), D = [["sun", "Sunday"], ["mon", "Monday"], ["tue", "Tuesday"], ["wed", "Wednesday"], ["thu", "Thursday"], ["fri", "Friday"], ["sat", "Saturday"]];
  sheet(`<h2>Automation</h2><p class="small muted">Smart Cart learns from your grocery runs and does the busywork. Everything it adds is marked on your list, so nothing sneaks in.</p>
    <label class="switch-row"><span><b>${icon("refresh-cw", 15)} Know when I'm running low</b><em>Learns how often you buy each item from your receipts and predicts the next time</em></span><input type="checkbox" class="sw" id="rs" ${a.restock ? "checked" : ""}></label>
    <label class="switch-row"><span><b>Add them to my list by itself</b><em>Only items it's fairly sure about (bought 3+ times on a steady rhythm or 2+ times)</em></span><input type="checkbox" class="sw" id="aa" ${a.autoAdd ? "checked" : ""}></label>
    <label class="switch-row"><span><b>How early</b><em>Days before you'd run out</em></span><select id="ld">${[1, 2, 3, 5].map((v) => `<option value="${v}"${a.restockLead === v ? " selected" : ""}>${v} day${v > 1 ? "s" : ""}</option>`).join("")}</select></label>
    <label class="switch-row"><span><b>${icon("rocket", 15)} Weekly autopilot</b><em>Every week: a fresh meal plan, and your list built from it minus what's in your kitchen</em></span><input type="checkbox" class="sw" id="ap" ${a.autopilot ? "checked" : ""}></label>
    <label class="switch-row"><span><b>Autopilot day</b><em>Runs the first time you open Smart Cart that day</em></span><select id="ad">${D.map(([v, l]) => `<option value="${v}"${a.autopilotDay === v ? " selected" : ""}>${l}</option>`).join("")}</select></label>
    <label class="switch-row"><span><b>${icon("trending-down", 15)} Watch prices on what I buy</b><em>Tells you when something you buy drops 10% or more</em></span><input type="checkbox" class="sw" id="pw" ${a.watch ? "checked" : ""}></label>
    <button class="btn ghost" id="runnow">${icon("rocket", 16)} Run autopilot now</button>
    <h3>What Smart Cart has learned</h3>
    ${fc.length ? `<div class="fc">${fc.slice(0, 12).map((x) => `<div class="fc-row"><span><b>${esc(x.name)}</b><em>every ~${x.every} day${x.every === 1 ? "" : "s"} · ${x.times} buys · ${x.sure} confidence</em></span><i class="${x.left <= a.restockLead ? "soon" : ""}">${x.left < 0 ? "overdue" : "runs out " + Sm.fmtLeft(x.left)}</i></div>`).join("")}</div>`
      : `<p class="small muted">Log a few grocery runs (Shop → Log a run, or snap a receipt) and Smart Cart starts predicting. It needs each item bought at least twice.</p>`}
    <button class="btn ghost" data-close>Done</button>`, (sh) => {
    const set = (k, v) => { a[k] = v; save(); after && after(); };
    $("#rs", sh).onchange = (e) => set("restock", e.target.checked); $("#aa", sh).onchange = (e) => set("autoAdd", e.target.checked);
    $("#ld", sh).onchange = (e) => set("restockLead", +e.target.value); $("#ap", sh).onchange = (e) => set("autopilot", e.target.checked);
    $("#ad", sh).onchange = (e) => set("autopilotDay", e.target.value); $("#pw", sh).onchange = (e) => set("watch", e.target.checked);
    $("#runnow", sh).onclick = () => { const n = Sm.runAutopilot(); toast(`New plan made, ${n} item${n === 1 ? "" : "s"} added to your list`); after && after(); };
  });
}

// ---------------------------------------------------------------- Quick add: "2 milk, eggs, chicken breast and bananas"
function parse(text) {
  return text.split(/\s*(?:,|;|\n|\band\b|&|\+)\s*/i).map((s) => s.trim()).filter(Boolean).map((raw) => {
    let qty = 1, s = raw.replace(/^(?:a|an|one)\s+/i, "");
    const m = s.match(/^(\d+(?:\.\d+)?)\s*(?:x\s*)?(.*)$/i); if (m) { qty = Math.max(1, Math.round(+m[1])); s = m[2]; }
    s = s.replace(/^(?:lbs?|pounds?|oz|ounces?|packs?|packages?|bags?|boxes?|cans?|jars?|bottles?|cartons?|dozen|gallons?|loaf|loaves|bunch(?:es)?)\s+(?:of\s+)?/i, "").replace(/^of\s+/i, "");
    return { raw, qty, q: s };
  });
}
export function quickAdd(after) {
  sheet(`<h2>Quick add</h2><p class="small muted">Type or paste your whole list. Commas, "and" or new lines split it; numbers set the amount.</p>
    <textarea id="qa" class="search" rows="3" placeholder="2 milk, eggs, chicken breast and bananas"></textarea>
    <div id="qp" class="qa-prev"></div><button class="btn big" id="qgo" disabled data-why="Type what you need first, like: milk, 2 avocados">${icon("shopping-cart", 18)} Add to my list</button>
    <button class="btn ghost" id="qlog">${icon("utensils", 16)} Log food instead</button>`, async (sh, close) => {
    const V = await import("../vision.js"); let rows = [];
    const find = (q) => { const hit = V.itemsInText(q)[0]; if (hit) return hit; const l = q.toLowerCase(); const c = CATALOG.find((p) => p.name.toLowerCase() === l) || CATALOG.find((p) => p.name.toLowerCase().startsWith(l)) || CATALOG.find((p) => l.length > 3 && p.name.toLowerCase().includes(l));
      return c ? { id: c.id, name: c.name } : null; };
    const draw = () => { const t = $("#qa", sh).value; rows = parse(t).map((r) => { const f = find(r.q); return Object.assign(r, f ? { id: f.id, name: f.name, known: true } : { id: V.slugId(r.q || r.raw), name: (r.q || r.raw).replace(/^./, (c) => c.toUpperCase()), known: false }); });
      $("#qp", sh).innerHTML = rows.map((r, i) => `<div class="qa-row"><b>${r.qty}×</b><span>${esc(r.name)}</span><em>${r.known ? (productById(r.id) ? "matched" : "known food") : "new item"}${S.list.some((x) => x.id === r.id) ? " · on list" : ""}</em><button class="icon-btn" data-x="${i}" aria-label="Remove">${icon("x", 14)}</button></div>`).join("");
      $$("[data-x]", sh).forEach((b) => b.onclick = () => { const r = rows[+b.dataset.x]; $("#qa", sh).value = $("#qa", sh).value.replace(r.raw, "").replace(/(,\s*){2,}/g, ", ").replace(/^\s*,\s*|\s*,\s*$/g, ""); draw(); });
      const n = rows.length; $("#qgo", sh).disabled = !n; $("#qgo", sh).innerHTML = `${icon("shopping-cart", 18)} ${n ? `Add ${n} to my list` : "Add to my list"}`; };
    $("#qa", sh).oninput = draw; setTimeout(() => $("#qa", sh).focus(), 250);
    $("#qgo", sh).onclick = () => { let n = 0; for (const r of rows) { const ex = S.list.find((x) => x.id === r.id); if (ex) { ex.qty = Math.max(ex.qty, r.qty); continue; }
        S.list.push(Object.assign({ id: r.id, qty: r.qty }, productById(r.id) ? {} : { name: r.name, p: { id: r.id, name: r.name, cat: "Other", tags: [], custom: true } })); n++; }
      save(); toast(n ? `Added ${n} to your list` : "Updated amounts on your list"); close(); after && after(); };
    $("#qlog", sh).onclick = () => { close(); import("../food.js").then((F) => F.logSheet(after)); };
  });
}
