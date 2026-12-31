// Cook: every recipe in the app, sorted the ways you'd actually pick one (what you have, what you just bought, what fits your goal),
// this week's plan, and your kitchen (what you have, what to use first). Recipes open to a page with a step-by-step cooking mode.
import { S, save, $, $$, esc, FOCUS, focusScore, money, money0, toast, sheet, bar, RECIPES, recipeInfo, recipeFits, pantryMatch, haveIds, makePlan, planList, planCost, productById, cheapestStore, storeById,
  householdServings, myTargets, logRecipe, lastTrip, addInv, removeInv, daysLeft, CATALOG, CATS, myStores, listTotal } from "../core.js";
import { TOOLS } from "../data/recipes.js";
import { icon } from "../icons.js";
import { pic, recipePic } from "../art.js";
import { prefsSheet, prefsOn } from "../prefs.js";
import { addPicker } from "../receipt.js";

const MEAL = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
const TOOL = Object.fromEntries(TOOLS);
const KINDS = [["bowl", "Bowls"], ["salad", "Salads"], ["soup", "Soups & chili"], ["pasta", "Pasta"], ["sandwich", "Sandwiches & wraps"], ["tacos", "Tacos"], ["smoothie", "Smoothies"], ["sheetpan", "Sheet pan"], ["onepot", "One pot"], ["dessert", "Treats"]];
let sub = "recipes", filt = { q: "", meal: "", kind: "", fit: true, sort: "best" };

export function cook(el, nav, s) {
  if (s) sub = ["week", "kitchen", "recipes"].includes(s) ? s : "recipes";
  el.innerHTML = `<header class="top"><h1>Cook</h1><button class="btn ghost sm" id="prefs">${icon("sliders", 16)} Settings${prefsOn() ? `<i class="pdot"></i>` : ""}</button></header><div class="seg wide" id="sg">${[["recipes", "Recipes"], ["week", "This week"], ["kitchen", "My kitchen"]].map(([v, l]) => `<button data-v="${v}" class="${sub === v ? "on" : ""}">${l}</button>`).join("")}</div><div id="cb"></div>`;
  $$("#sg button", el).forEach((b) => b.onclick = () => { sub = b.dataset.v; cook(el, nav); });
  const box = $("#cb", el), redraw = () => cook(el, nav);
  $("#prefs", el).onclick = () => prefsSheet(redraw);
  if (sub === "week") return week(box, redraw, nav);
  if (sub === "kitchen") return kitchen(box, redraw, nav);
  recipes(box, redraw, nav);
  if (["have", "bought", "goal", "quick", "prep", "treats"].includes(s)) category(s, redraw);
}

// ---------------------------------------------------------------- the categories
const goalScore = (r) => bodyScore(r) + focusScore(r) * 12;
function bodyScore(r) { const i = recipeInfo(r).per, g = S.answers.members[0].goal, T = myTargets();
  if (g === "lose") return i.protein / Math.max(1, i.kcal) * 100 - (i.kcal > T.kcal * 0.4 ? 3 : 0);
  if (g === "gain") return i.protein + i.kcal / 100;
  return i.fiber * 2 + r.ing.filter(([id]) => (productById(id) || {}).cat === "Produce").length * 2 - i.sugar / 5; }
const GOALLINE = () => (S.answers.focus || []).length ? S.answers.focus.map((k, i) => { const l = (FOCUS.find((f) => f[0] === k) || [])[1] || ""; return i ? l.toLowerCase() : l; }).join(", ") : ({ lose: "High protein for the calories, so you stay full", gain: "Protein-packed to build muscle", maintain: "Balanced, with plenty of produce", health: "More fiber and produce, less sugar" }[S.answers.members[0].goal] || "Fits your numbers");
export function catList(k) {
  const ok = RECIPES.filter((r) => recipeFits(r).ok);
  if (k === "have") return ok.map((r) => [r, pantryMatch(r)]).filter(([, m]) => m >= 0.5).sort((a, b) => b[1] - a[1]).map(([r]) => r);
  if (k === "bought") { const t = lastTrip(); if (!t) return []; const ids = new Set(t.items.map((x) => x.id)); return ok.map((r) => [r, r.ing.filter(([i]) => ids.has(i)).length]).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([r]) => r); }
  if (k === "goal") return ok.slice().sort((a, b) => goalScore(b) - goalScore(a)).slice(0, 24);
  if (k === "quick") return ok.filter((r) => r.min <= 15).sort((a, b) => a.min - b.min);
  if (k === "prep") return ok.filter((r) => r.tags.includes("mealprep"));
  if (k === "treats") return ok.filter((r) => r.meals.includes("snack"));
  return ok;
}
const CATN = { have: ["Cook now with what you have", "You have most of the ingredients"], bought: ["From your last grocery run", "Uses what you just bought"], goal: ["Best for your goal", ""], quick: ["Ready in 15 minutes", "Weeknight fast"], prep: ["Meal prep", "Cook once, eat all week"], treats: ["Snacks & treats", "Still fits your numbers"] };

const focusBit = (per) => { const f = (S.answers.focus || []).map((k) => FOCUS.find((x) => x[0] === k)).filter((x) => x && x[2] && x[0] !== "protein")[0]; return f ? ` · ${Math.round(per[f[0]])} ${f[2]}` : ""; };
function card(r, wide) { const i = recipeInfo(r), have = haveIds(), n = r.ing.filter(([id]) => have.includes(id)).length;
  return `<button class="rc2${wide ? " wide" : ""}" data-r="${r.id}">${recipePic(r)}<b>${esc(r.name)}</b><em>${icon("clock", 12)} ${r.min} min · ${Math.round(i.per.kcal)} kcal · ${Math.round(i.per.protein)} g protein${focusBit(i.per)}</em>
    ${n ? `<span class="have">${n}/${r.ing.length} in your kitchen</span>` : ""}</button>`; }
function recipes(box, redraw, nav) {
  const rails = ["have", "bought", "goal", "quick", "prep", "treats"].map((k) => [k, catList(k)]).filter(([, l]) => l.length);
  box.innerHTML = `<input class="search" id="rq" placeholder="Search ${RECIPES.length} recipes or an ingredient" value="${esc(filt.q)}">
    ${haveIds().length < 5 ? `<button class="banner" id="fridge">${icon("camera", 22)}<span><b>Show us your fridge</b><em>Snap a photo and we'll find recipes you can make right now.</em></span>${icon("chevron-right", 18)}</button>` : ""}
    <div id="rails">${rails.map(([k, l]) => `<section class="rail"><div class="rail-h"><span><b>${CATN[k][0]}</b><em>${k === "goal" ? GOALLINE() : CATN[k][1]}</em></span><button class="link" data-cat="${k}">All ${l.length} ›</button></div><div class="rail-s">${l.slice(0, 8).map((r) => card(r)).join("")}</div></section>`).join("")}</div>
    <h2 class="sec">All recipes</h2>
    <div class="filters">${[["", "All"]].concat(Object.entries(MEAL)).map(([k, l]) => `<button class="fchip${filt.meal === k ? " on" : ""}" data-meal="${k}">${l}</button>`).join("")}</div>
    <div class="filters">${KINDS.map(([k, l]) => `<button class="fchip${filt.kind === k ? " on" : ""}" data-kind="${k}">${l}</button>`).join("")}</div>
    <div class="sortrow"><label class="chkrow"><input type="checkbox" id="fit" ${filt.fit ? "checked" : ""}> Fits my diet & kitchen</label><select id="sort">${[["best", "Best match"], ["protein", "Most protein"], ["kcal", "Fewest calories"], ["time", "Quickest"], ["cost", "Cheapest"]].map(([v, l]) => `<option value="${v}"${filt.sort === v ? " selected" : ""}>${l}</option>`).join("")}</select></div>
    <div id="rl" class="grid2"></div>`;
  const draw = () => {
    const have = haveIds();
    let rs = RECIPES.filter((r) => (!filt.fit || recipeFits(r).ok) && (!filt.meal || r.meals.includes(filt.meal)) && (!filt.kind || r.tags.includes(filt.kind)) &&
      (!filt.q || (r.name + " " + r.ing.map(([i]) => (productById(i) || {}).name).join(" ")).toLowerCase().includes(filt.q)));
    const key = { best: (r) => -pantryMatch(r, have) * 3 - goalScore(r) / 20, protein: (r) => -recipeInfo(r).per.protein, kcal: (r) => recipeInfo(r).per.kcal, time: (r) => r.min, cost: (r) => recipeInfo(r).cost }[filt.sort];
    rs = rs.sort((a, b) => key(a) - key(b));
    $("#rl", box).innerHTML = rs.length ? rs.map((r) => card(r, true)).join("") : `<p class="muted center">No recipes match. Try fewer filters.</p>`;
    $("#rails", box).style.display = filt.q || filt.meal || filt.kind ? "none" : "";
    $$("#rl [data-r]", box).forEach((b) => b.onclick = () => openRecipe(RECIPES.find((r) => r.id === b.dataset.r), { after: redraw }));
  };
  $("#rq", box).oninput = (e) => { filt.q = e.target.value.toLowerCase(); draw(); };
  $$("[data-meal]", box).forEach((b) => b.onclick = () => { filt.meal = b.dataset.meal; $$("[data-meal]", box).forEach((x) => x.classList.toggle("on", x === b)); draw(); });
  $$("[data-kind]", box).forEach((b) => b.onclick = () => { filt.kind = filt.kind === b.dataset.kind ? "" : b.dataset.kind; $$("[data-kind]", box).forEach((x) => x.classList.toggle("on", x.dataset.kind === filt.kind)); draw(); });
  $("#fit", box).onchange = (e) => { filt.fit = e.target.checked; draw(); }; $("#sort", box).onchange = (e) => { filt.sort = e.target.value; draw(); };
  $$("#rails [data-r]", box).forEach((b) => b.onclick = () => openRecipe(RECIPES.find((r) => r.id === b.dataset.r), { after: redraw }));
  $$("[data-cat]", box).forEach((b) => b.onclick = () => category(b.dataset.cat, redraw));
  const fr = $("#fridge", box); if (fr) fr.onclick = () => nav("scan", "fridge");
  draw();
}
function category(k, redraw) {
  const l = catList(k);
  sheet(`<h2>${CATN[k][0]}</h2><p class="muted small">${k === "goal" ? GOALLINE() : CATN[k][1]}</p>${l.length ? `<div class="grid2">${l.map((r) => card(r, true)).join("")}</div>` : `<p class="muted">${k === "have" ? "Add what's in your kitchen (Cook → My kitchen, or scan your fridge) and recipes you can make will show up here." : k === "bought" ? "Log a grocery run and recipes using what you bought will show up here." : "Nothing here yet."}</p>`}`, (sh, close) => {
    $$("[data-r]", sh).forEach((b) => b.onclick = () => { close(); openRecipe(RECIPES.find((r) => r.id === b.dataset.r), { after: redraw }); });
  });
}

// ---------------------------------------------------------------- one recipe
export function openRecipe(r, o = {}) {
  const f = recipeFits(r), i = f.info, p = i.per, T = myTargets(), have = haveIds(), missing = r.ing.filter(([id]) => !have.includes(id));
  sheet(`<div class="rd-hero">${recipePic(r, "xl")}</div><h2>${esc(r.name)}</h2>
    <p class="muted small">${icon("clock", 13)} ${r.min} min · serves ${r.serves} · ${i.unpriced ? `about ${money(i.cost)}+` : money(i.cost)} a serving</p>
    ${f.ok ? "" : `<p class="warn">${icon("triangle-alert", 16)} ${f.why.map(esc).join(" · ")}</p>`}
    <div class="macro4"><div><b>${Math.round(p.kcal)}</b><span>calories</span><i>${Math.round(p.kcal / T.kcal * 100)}% of day</i></div><div><b>${Math.round(p.protein)} g</b><span>protein</span><i>${Math.round(p.protein / T.protein * 100)}% of day</i></div><div><b>${Math.round(p.carbs)} g</b><span>carbs</span></div><div><b>${Math.round(p.fat)} g</b><span>fat</span></div></div>
    <p class="small muted">Per serving, from USDA FoodData Central · fiber ${Math.round(p.fiber)} g · sugar ${Math.round(p.sugar)} g · sodium ${Math.round(p.sodium)} mg${i.allergens.length ? " · contains " + i.allergens.join(", ") : ""}</p>
    ${r.tools.length ? `<h3>You'll use</h3><div class="chips-row">${r.tools.map((t) => `<span class="ichip${S.answers.tools.includes(t) ? "" : " bad"}">${esc(TOOL[t])}</span>`).join("")}</div>` : ""}
    <h3>Ingredients <span class="small muted">· you have ${r.ing.length - missing.length} of ${r.ing.length}</span></h3><div class="ing">${r.ing.map(([id, g]) => { const pr = productById(id), h = have.includes(id), c = h ? null : cheapestStore(pr);
      return `<button class="ingb" data-f="${id}">${pic({ id }, "xs")}<span class="grow">${esc(pr.name)} <small class="muted">${g} g</small></span>${h ? `<em class="pill good">${icon("check", 12)} have it</em>` : c ? `<em class="small muted">${money(c.price)} · ${esc(storeById(c.id).name)}</em>` : `<em class="small muted">need it</em>`}</button>`; }).join("")}</div>
    ${missing.length ? `<button class="btn ghost" id="al">${icon("shopping-cart", 18)} Add the ${missing.length} missing to my list</button>` : ""}
    <h3>Steps</h3><ol class="steps">${r.steps.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
    <button class="btn big" id="go">${icon("chef-hat", 20)} Start cooking</button>
    <div class="row2"><button class="btn ghost" id="sv">${icon("bookmark", 18)} ${S.saved.includes(r.id) ? "Saved" : "Save"}</button><button class="btn ghost" id="lg">${icon("plus", 18)} Log a serving</button></div>
    ${o.swap ? `<button class="btn ghost" id="sw">${icon("refresh-cw", 18)} Swap this meal</button>` : ""}`, (sh, close) => {
    $("#sv", sh).onclick = () => { const k = S.saved.indexOf(r.id); if (k >= 0) S.saved.splice(k, 1); else S.saved.push(r.id); save(); $("#sv", sh).innerHTML = icon("bookmark", 18) + (k >= 0 ? " Save" : " Saved"); $("#sv", sh).classList.toggle("popped", k < 0); };
    $("#lg", sh).onclick = () => { logRecipe(r, 1); toast("Logged " + Math.round(p.kcal) + " kcal"); close(); o.after && o.after(); };
    const al = $("#al", sh); if (al) al.onclick = () => { for (const [id] of missing) if (!S.list.find((x) => x.id === id)) S.list.push({ id, qty: 1 }); save(); toast(missing.length + " added to your list"); al.remove(); };
    $("#go", sh).onclick = () => { close(); cookMode(r, o.after); };
    $$(".ingb", sh).forEach((b) => b.onclick = () => import("../food.js").then((F) => F.openFood(F.fromItem(productById(b.dataset.f)))));
    const sw = $("#sw", sh); if (sw) sw.onclick = () => { close(); o.swap(); };
  });
}

// ---------------------------------------------------------------- cooking mode: one big step at a time, with timers
function cookMode(r, after) {
  let i = 0, tm = 0, left = 0, run = false;
  const ov = document.createElement("div"); ov.className = "cookmode"; document.body.appendChild(ov);
  const mins = (s) => { const m = s.match(/(\d+)(?:–(\d+))?\s*(minute|min)/i); return m ? +(m[2] || m[1]) : 0; };
  const draw = () => {
    const last = i === r.steps.length, m = last ? 0 : mins(r.steps[i]);
    ov.innerHTML = `<header><button class="round" id="x" aria-label="Close">${icon("x", 22)}</button><b>${esc(r.name)}</b><span>${last ? "Done" : `Step ${i + 1} of ${r.steps.length}`}</span></header>
      <div class="cm-prog"><i style="width:${(i / r.steps.length) * 100}%"></i></div>
      ${last ? `<div class="cm-body center">${recipePic(r, "xl")}<h2>Enjoy it.</h2><p class="muted">Log your serving so today's numbers stay right.</p>
        ${r.ing.some(([id]) => S.inv.some((x) => x.id === id)) ? `<p class="small">Used anything up?</p><div class="chips-row" id="used">${r.ing.filter(([id]) => S.inv.some((x) => x.id === id)).map(([id]) => `<button class="ichip" data-u="${id}">${pic({ id }, "xs")}${esc(productById(id).name)}</button>`).join("")}</div>` : ""}
        <button class="btn big" id="log">${icon("plus", 20)} Log a serving</button><button class="btn ghost" id="done">Close</button></div>`
      : `<div class="cm-body"><p class="cm-step">${esc(r.steps[i])}</p>${i === 0 ? `<div class="cm-ing">${r.ing.map(([id, g]) => `<span>${pic({ id }, "xs")}${esc(productById(id).name)} <em>${g} g</em></span>`).join("")}</div>` : ""}
        ${m ? `<button class="cm-timer" id="tmr">${icon("timer", 22)} <span id="tt">${run ? fmt(left) : m + ":00"}</span> <em>${run ? "tap to stop" : "start timer"}</em></button>` : ""}</div>`}
      ${last ? "" : `<footer><button class="btn ghost" id="pv" ${i ? "" : "disabled"}>${icon("chevron-left", 20)} Back</button><button class="btn" id="nx">${i === r.steps.length - 1 ? "Finish" : "Next"} ${icon("chevron-right", 20)}</button></footer>`}`;
    $("#x", ov).onclick = end;
    const pv = $("#pv", ov), nx = $("#nx", ov); if (pv) pv.onclick = () => { i--; stopT(); draw(); }; if (nx) nx.onclick = () => { i++; stopT(); draw(); };
    const t = $("#tmr", ov); if (t) t.onclick = () => { if (run) { stopT(); draw(); return; } left = m * 60; run = true; tm = setInterval(() => { left--; const e = $("#tt", ov); if (e) e.textContent = fmt(left); if (left <= 0) { stopT(); navigator.vibrate && navigator.vibrate([300, 150, 300]); toast("Time's up"); draw(); } }, 1000); draw(); };
    const lg = $("#log", ov); if (lg) lg.onclick = () => { logRecipe(r, 1); toast("Logged"); end(); };
    const dn = $("#done", ov); if (dn) dn.onclick = end;
    $$("[data-u]", ov).forEach((b) => b.onclick = () => { removeInv(b.dataset.u); b.remove(); toast("Removed from your kitchen"); });
  };
  const fmt = (s) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  const stopT = () => { clearInterval(tm); run = false; };
  function end() { stopT(); ov.remove(); after && after(); }
  draw();
}

// ---------------------------------------------------------------- this week
function week(box, redraw, nav) {
  if (!S.plan) { S.plan = makePlan(); save(); }
  const a = S.answers, pc = planCost(), L = planList(), best = myStores().map((id) => ({ id, ...listTotal(id, L) })).filter((x) => x.priced).sort((x, y) => y.priced - x.priced || x.total - y.total)[0];
  box.innerHTML = `<section class="card"><div class="card-h"><b>${money0(pc.week)}${pc.unpriced ? "+" : ""} for the week</b><span class="small muted">${pc.meals} meals</span></div>
    ${bar(pc.week, Math.max(a.budget, pc.week), pc.week > a.budget ? "#E4533A" : "#2F9E5F")}<p class="small muted">Budget ${money0(a.budget)} · ${money(pc.meal)} a serving${pc.unpriced ? ` · ${pc.unpriced} ingredients not priced yet` : ""}</p>
    ${L.length && best ? `<p class="small">${icon("shopping-cart", 14)} Shopping for it: <b>${money(best.total)}</b> at ${esc(storeById(best.id).name)} (${best.priced} of ${L.length} items priced).</p>` : ""}
    <div class="row2"><button class="btn ghost" id="re">${icon("refresh-cw", 18)} New plan</button><button class="btn ghost" id="cheap">${icon("piggy-bank", 18)} Make it cheaper</button></div></section>
    ${S.plan.week.map((d) => `<section class="card day"><div class="card-h"><b>${d.label}</b><span class="small muted">${a.mealPrep ? "" : d.mins ? d.mins + " min to cook" : "no cooking"}</span></div>
      ${Object.entries(d.meals).map(([m, id]) => { const r = RECIPES.find((x) => x.id === id); return r ? `<button class="meal" data-r="${r.id}" data-d="${d.day}" data-m="${m}">${recipePic(r)}<span><small>${MEAL[m]}</small><b>${esc(r.name)}</b><em>${r.min} min · ${Math.round(recipeInfo(r).per.kcal)} kcal · ${Math.round(recipeInfo(r).per.protein)} g protein</em></span>${icon("chevron-right", 18)}</button>` : `<div class="meal empty"><small>${MEAL[m]}</small> Nothing fits. Loosen something in Settings, at the top.</div>`; }).join("")}</section>`).join("")}
    <button class="btn big" id="tolist">${icon("shopping-cart", 20)} Put the plan on my list</button>`;
  $("#re", box).onclick = () => { S.plan = makePlan(); save(); redraw(); };
  $("#cheap", box).onclick = () => { const before = planCost().week; S.plan = makePlan(S.answers, { cheap: true }); save(); toast("Saved " + money(Math.max(0, before - planCost().week))); redraw(); };
  $("#tolist", box).onclick = () => { for (const it of planList()) { const f = S.list.find((x) => x.id === it.id); if (f) f.qty = Math.max(f.qty, it.qty); else S.list.push(Object.assign({ auto: "plan" }, it)); } save(); toast("Added to your list"); nav("shop", "list"); };
  $$(".meal[data-r]", box).forEach((b) => b.onclick = () => openRecipe(RECIPES.find((r) => r.id === b.dataset.r), { after: redraw, swap: () => swapMeal(b.dataset.d, b.dataset.m, redraw) }));
}
function swapMeal(day, meal, redraw) {
  const d = S.plan.week.find((x) => x.day === day), cur = d.meals[meal], opts = RECIPES.filter((r) => r.meals.includes(meal) && r.id !== cur && recipeFits(r).ok).sort((a, b) => pantryMatch(b) - pantryMatch(a));
  sheet(`<h3>Swap ${MEAL[meal].toLowerCase()} · ${d.label}</h3><div class="list">${opts.map((r) => `<button class="meal" data-r="${r.id}">${recipePic(r)}<span><b>${esc(r.name)}</b><em>${r.min} min · ${Math.round(recipeInfo(r).per.kcal)} kcal · ${Math.round(recipeInfo(r).per.protein)} g protein</em></span></button>`).join("")}</div>`, (sh, close) => {
    $$("[data-r]", sh).forEach((b) => b.onclick = () => { d.meals[meal] = b.dataset.r; save(); close(); redraw(); });
  });
}

// ---------------------------------------------------------------- my kitchen
function kitchen(box, redraw, nav) {
  const inv = S.inv.slice().sort((a, b) => (a.exp || "9").localeCompare(b.exp || "9")), staples = S.answers.pantry;
  const byCat = {}; for (const x of inv) { const p = productById(x.id); const c = p ? p.cat : "Other"; (byCat[c] = byCat[c] || []).push(x); }
  box.innerHTML = `<button class="banner" id="fridge">${icon("camera", 22)}<span><b>Scan your fridge or pantry</b><em>One photo finds what you have.</em></span>${icon("chevron-right", 18)}</button>
    <div id="add"></div>
    ${inv.length ? CATS.concat(["Brands", "Other"]).filter((c) => byCat[c]).map((c) => `<h3>${c}</h3>${byCat[c].map((x) => { const d = daysLeft(x.exp), p = productById(x.id);
      return `<div class="invrow">${pic(p && p.img ? p : { id: x.id }, "sm")}<span class="grow"><b>${esc(p ? (p.brand ? p.brand + " " : "") + p.name : x.name)}</b><em>${x.src === "run" ? "bought" : x.src === "photo" ? "seen in your photo" : "added"} ${new Date(x.at + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}</em></span>
        ${d != null ? `<span class="exp ${d <= 1 ? "bad" : d <= 3 ? "warn" : ""}">${d < 0 ? "past date" : d === 0 ? "use today" : d + "d left"}</span>` : ""}<button class="x" data-rm="${esc(x.id)}" aria-label="Used up">${icon("check", 16)}</button></div>`; }).join("")}`).join("")
      : `<div class="empty-state">${icon("refrigerator", 40)}<p>Your kitchen is empty here. Log a grocery run, scan your fridge, or add items.</p></div>`}
    <h3>Staples you always have</h3><div class="chips-row">${staples.map((id) => `<span class="ichip">${pic({ id }, "xs")}${esc((productById(id) || {}).name || id)}</span>`).join("") || `<span class="small muted">None set</span>`}</div>
    ${inv.length ? `<button class="btn big" id="cooknow">${icon("chef-hat", 20)} What can I make?</button>` : ""}`;
  $("#fridge", box).onclick = () => nav("scan", "fridge");
  addPicker($("#add", box), (p) => { addInv([{ id: p.id, qty: 1 }], "hand"); toast("Added"); redraw(); }, "Add something you have");
  $$("[data-rm]", box).forEach((b) => b.onclick = () => { removeInv(b.dataset.rm); toast("Marked as used up"); redraw(); });
  const cn = $("#cooknow", box); if (cn) cn.onclick = () => category("have", redraw);
}
