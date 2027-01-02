// Today: your plan for the day in plain numbers, what to do next, and the shortcuts you use most.
import { S, save, $, $$, esc, money, money0, ring, dayTotals, myTargets, planSentence, goalETA, latestWeight, weightTrend, logWeight, startSteps, streak, expiringSoon, daysLeft,
  RECIPES, recipeInfo, recipeFits, pantryMatch, lastTrip, storeById, sheet, toast, today as todayId, mealNow, GOALS, logRecipe, makePlan } from "../core.js";
import { icon } from "../icons.js";
import { modeSeg, bindMode } from "./account.js";
import { pic, recipePic } from "../art.js";
import { macroBar, spark } from "../charts.js";
import { logSheet } from "../food.js";
import { logRun } from "../receipt.js";
import { openRecipe } from "./cook.js";
import { weekCard, bindWeek, inboxSheet, unread } from "../remind.js";
import { smartCard, bindSmart, quickAdd } from "./smartui.js";
import { catList } from "./cook.js";
import { habitCard, bindHabits } from "../habits.js";
import "../depth.js";

// dinner ideas for tonight: what you can mostly make already, then the best for your goal (never what you can't eat)
function ideas() { const din = (l) => l.filter((r) => r.meals.includes("dinner")), out = din(catList("have")).slice(0, 4); for (const r of din(catList("goal"))) if (out.length < 7 && !out.includes(r)) out.push(r); return out; }

const MEALS = [["breakfast", "Breakfast", "sunrise"], ["lunch", "Lunch", "sun"], ["dinner", "Dinner", "moon"], ["snack", "Snacks", "cookie"]];

export function today(el, nav, sub) {
  const me = S.answers.members[0], T = myTargets(), t = dayTotals(), name = S.account ? S.account.name.split(" ")[0] : "there";
  const left = Math.round(T.kcal - t.kcal), steps = startSteps(), done = steps.filter((s) => s[3]).length, eta = goalETA(), lw = latestWeight(), tr = weightTrend(), st = streak();
  const d = new Date(), hour = d.getHours();
  const plan = S.plan && S.plan.week.find((x) => x.day === ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][d.getDay()]);
  const exp = expiringSoon(3);
  const wk = weekSpend(), lt = lastTrip();
  el.innerHTML = `<header class="top"><div><p class="muted small brandline"><img src="assets/logo.svg" alt="" class="brand-s">${d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p><h1>${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, ${esc(name)}</h1></div><div class="top-r"><button class="round" id="qadd" aria-label="Quick add">${icon("plus", 20)}</button><button class="round bell" id="bell" aria-label="Reminders">${icon("bell", 20)}${unread() ? `<i class="dotn">${unread()}</i>` : ""}</button><button class="avatar" id="acct" aria-label="Account">${S.account && S.account.photo ? `<img src="${S.account.photo}" alt="">` : `<span class="av-i">${esc(name[0] || "?").toUpperCase()}</span>`}</button></div></header>

  ${S.family ? `<div class="famrow">${modeSeg()}${S.mode === "family" ? `<p class="small muted">Planning for ${S.answers.members.length} people · ${S.answers.restrictions.length ? "avoiding " + esc(S.answers.restrictions.join(", ")) : "no restrictions"}</p>` : ""}</div>` : ""}
  <section class="card plan-hero">
    <div class="ph-top"><button class="ringbtn" id="daylog" aria-label="See everything you logged today">${ring(t.kcal, T.kcal, left < 0 ? "#E4533A" : "#2F9E5F", `<span data-roll="kcal">${Math.abs(left).toLocaleString()}</span>`, left >= 0 ? "calories left" : "calories over")}<span class="see">See log ${icon("chevron-right", 12)}</span></button>
      <div class="ph-txt"><span class="goal-chip">${icon(me.goal === "lose" ? "trending-down" : me.goal === "gain" ? "dumbbell" : "target", 14)} ${GOALS[me.goal] || "Your goal"}</span><p>${planSentence()}</p>
      <p class="small muted">${Math.round(t.kcal).toLocaleString()} eaten of ${T.kcal.toLocaleString()}${st > 1 ? ` · ${st}-day logging streak` : ""}</p></div></div>
    ${macroBar("Protein", t.protein, T.protein, "#1F7A47")}${macroBar("Carbs", t.carbs, T.carbs, "#6CC08B")}${macroBar("Fat", t.fat, T.fat, "#A9D8B8")}
    ${coach(t, T, me)}
  </section>

  <button class="snaphero" data-a="snap"><span class="snapic">${icon("camera", 26)}</span><span><b>Snap your meal</b><em>A photo or a sentence becomes calories and macros</em></span>${icon("chevron-right", 18)}</button>
  <section class="quick4"><button data-a="log">${icon("utensils", 22)}<span>Log food</span></button><button data-a="run">${icon("receipt", 22)}<span>Grocery run</span></button><button data-a="scan">${icon("scan-barcode", 22)}<span>Scan</span></button><button data-a="cook">${icon("chef-hat", 22)}<span>What can I cook?</span></button></section>

  ${habitCard()}

  ${done < steps.length && !S.seen.start ? `<section class="card start"><div class="card-h"><b>Get started</b><span class="small muted">${done} of ${steps.length}</span></div><div class="bar"><i style="width:${done / steps.length * 100}%;background:var(--green)"></i></div>
    ${steps.map(([k, l, sub, ok]) => `<button class="srow${ok ? " ok" : ""}" data-s="${k}"><span class="sck">${ok ? icon("check", 16) : ""}</span><span><b>${l}</b><em>${sub}</em></span>${ok ? "" : icon("chevron-right", 18)}</button>`).join("")}
    <button class="link small" id="hide">Hide this</button></section>` : ""}

  ${smartCard()}
  ${weekCard()}

  <section class="card"><div class="card-h"><b>Today's meals</b><button class="link" data-a="log">${icon("plus", 16)} Add</button></div>
    ${MEALS.map(([m, l, ic]) => { const es = S.log.filter((e) => e.day === todayId() && (e.meal || "snack") === m), kc = es.reduce((a, e) => a + e.kcal, 0), pr = plan && plan.meals[m] && RECIPES.find((r) => r.id === plan.meals[m]);
      return `<div class="mrow">${es.find((e) => e.img) ? `<img class="mthumb" src="${es.find((e) => e.img).img}" alt="">` : `<span class="mic">${icon(ic, 18)}</span>`}<div class="mrow-m"><b>${l}</b>${es.length ? `<em>${esc([...new Set(es.map((e) => e.dish || e.name))].join(", "))}</em>` : pr ? `<em>Planned: ${esc(pr.name)}</em>` : `<em class="muted">Nothing yet</em>`}</div>
        ${es.length ? `<b class="kc">${Math.round(kc)}</b>` : pr ? `<button class="chip" data-cook="${pr.id}">Cook it</button>` : `<button class="chip ghost" data-log="${m}">Log</button>`}</div>`; }).join("")}</section>

  ${(() => { const L = ideas(); return L.length > 2 ? `<section class="card tonight"><div class="card-h"><b>Ideas for tonight</b><button class="link" data-a="cook">All recipes ›</button></div>
    <div class="deck">${L.map((r) => { const i = recipeInfo(r).per; return `<button class="dcard" data-idea="${r.id}">${recipePic(r)}<b>${esc(r.name)}</b><em>${r.min} min · ${Math.round(i.kcal)} kcal · ${Math.round(i.protein)} g protein</em></button>`; }).join("")}</div></section>` : ""; })()}

  <section class="card"><div class="card-h"><b>Weight</b><button class="link" id="wlog">${icon("plus", 16)} Log weight</button></div>
    ${lw ? `<div class="wrow"><div><b class="bignum">${lw.toFixed(1)}</b> <span class="muted">lb</span>${tr ? `<p class="small ${(me.goal === "lose" ? tr.perWeek < 0 : tr.perWeek > 0) ? "good" : "muted"}">${tr.perWeek > 0 ? "+" : ""}${tr.perWeek.toFixed(1)} lb a week lately</p>` : ""}</div>${spark(S.weights.slice(-14).map((w) => w.lb))}</div>
      ${eta ? `<p class="small">${eta.done ? `You've reached your goal of ${me.goalLb} lb. Nice work.` : `${eta.left.toFixed(1)} lb to go. At ${me.pace || (me.goal === "lose" ? 1 : 0.5)} lb a week you'll reach ${me.goalLb} lb around <b>${eta.date.toLocaleDateString(undefined, { month: "long", day: "numeric" })}</b>.`}</p>` : ""}`
    : `<p class="small muted">Log your weight once or twice a week to see your trend${me.goalLb ? " and the date you'll reach " + me.goalLb + " lb" : ""}.</p>`}</section>

  ${exp.length ? `<section class="card"><div class="card-h"><b>Use these first</b><button class="link" data-a="pantry">Kitchen ›</button></div><div class="chips-row">${exp.slice(0, 6).map((x) => `<span class="ichip">${pic({ id: x.id }, "xs")}${esc(x.name)}<em>${daysLeft(x.exp) <= 0 ? "today" : daysLeft(x.exp) + "d"}</em></span>`).join("")}</div>
    ${useUp(exp)}</section>` : ""}

  <section class="card"><div class="card-h"><b>Groceries this week</b><button class="link" data-a="spend">Spending ›</button></div>
    <div class="wrow"><div><b class="bignum">${money(wk)}</b> <span class="muted">of ${money0(S.answers.budget)}</span></div></div><div class="bar"><i style="width:${Math.min(100, wk / Math.max(1, S.answers.budget) * 100)}%;background:${wk > S.answers.budget ? "#E4533A" : "var(--green)"}"></i></div>
    ${lt ? `<p class="small muted">Last run: ${money(lt.total)} at ${esc(storeById(lt.store).name)}, ${new Date(lt.day + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })} · ${lt.items.length} items</p>` : `<p class="small muted">Log a grocery run with a photo of the receipt and your spending, prices and kitchen update by themselves.</p>`}</section>`;

  $("#daylog", el).onclick = () => dayLogSheet(redraw);
  $("#acct", el).onclick = () => nav("account");
  const deck = $(".deck", el); if (deck) { window.SCDepth(deck, { onOpen: (c) => openRecipe(RECIPES.find((r) => r.id === c.dataset.idea), { after: redraw }) }); }
  const redraw = () => today(el, nav);
  bindMode(el, () => today(el, nav));
  $("#bell", el).onclick = () => inboxSheet(redraw, nav); bindWeek(el, redraw); bindSmart(el, redraw); bindHabits(el);
  import("../feel.js").then((F) => { if (!el.isConnected || !$("#qadd", el) || $(".plus", el)) return; F.plus(el, [["shopping-cart", "Add to my list", () => quickAdd(redraw)], ["camera", "Snap a meal", () => import("./meal.js").then((M) => M.mealSnap(redraw))], ["scan-barcode", "Scan a food", () => nav("scan")], ["receipt", "Log a grocery run", () => import("../receipt.js").then((R) => R.logRun(redraw))]]); $("#qadd", el).style.display = "none"; });
  $("#qadd", el).onclick = () => quickAdd(redraw); if (sub === "add") setTimeout(() => quickAdd(redraw), 300);
  $$("[data-a]", el).forEach((b) => b.onclick = () => ({ snap: () => import("./meal.js").then((M) => M.mealSnap(redraw)), log: () => logSheet(redraw), run: () => logRun((to) => to === "cook" ? nav("cook", "bought") : redraw()), scan: () => nav("scan"), cook: () => nav("cook", "have"), pantry: () => nav("cook", "kitchen"), spend: () => nav("shop", "spending") })[b.dataset.a]());
  $$("[data-log]", el).forEach((b) => b.onclick = () => logSheet(redraw, b.dataset.log));
  $$("[data-cook]", el).forEach((b) => b.onclick = () => openRecipe(RECIPES.find((r) => r.id === b.dataset.cook), { after: redraw }));
  $$("[data-r]", el).forEach((b) => b.onclick = () => openRecipe(RECIPES.find((r) => r.id === b.dataset.r), { after: redraw }));
  $("#wlog", el).onclick = () => weightSheet(redraw);
  const hd = $("#hide", el); if (hd) hd.onclick = () => { S.seen.start = 1; save(); redraw(); };
  $$("[data-s]", el).forEach((b) => b.onclick = () => ({ goal: () => nav("account"), meal: () => logSheet(redraw), run: () => logRun((to) => to === "cook" ? nav("cook", "bought") : redraw()), fridge: () => nav("scan", "fridge"), cook: () => nav("cook", "have"), weigh: () => weightSheet(redraw) })[b.dataset.s]());
}

// the calories circle, tapped: everything logged so far today, meal by meal, with what it adds up to. Remove one here, or add more
export function dayLogSheet(after) {
  let shut = null, changed = false;
  const g = (v) => Math.round(v || 0) + " g", entry = (e, i) => `<div class="dl">${e.recipe ? recipePic(RECIPES.find((r) => r.id === e.recipe) || { ing: [] }, "xs") : pic({ art: e.art, img: e.img, name: e.name }, "xs")}<span class="grow"><b>${esc(e.name)}</b><em>${[e.amount || (e.servings ? `${e.servings} serving${e.servings === 1 ? "" : "s"}` : e.g ? g(e.g) : ""), `${g(e.protein)} protein`, `${g(e.carbs)} carbs`, `${g(e.fat)} fat`].filter(Boolean).map(esc).join(" · ")}</em></span><span class="kc"><b>${Math.round(e.kcal || 0).toLocaleString()}</b> <small class="muted">cal</small></span><button class="x" data-del="${i}" aria-label="Remove ${esc(e.name)}">${icon("x", 16)}</button></div>`;
  const body = () => { const T = myTargets(), t = dayTotals(), L = S.log.map((e, i) => [e, i]).filter(([e]) => e.day === todayId()), left = Math.round(T.kcal - t.kcal);
    return `<h2>Today so far</h2><p class="muted small">${L.length ? `${L.length} thing${L.length === 1 ? "" : "s"} logged · ${Math.abs(left).toLocaleString()} calories ${left >= 0 ? "left" : "over"}` : "Nothing logged yet."}</p>
      <div class="dl-sum"><div><b>${Math.round(t.kcal).toLocaleString()}</b><span>eaten</span></div><div><b>${T.kcal.toLocaleString()}</b><span>goal</span></div><div><b>${Math.abs(left).toLocaleString()}</b><span>${left >= 0 ? "left" : "over"}</span></div></div>
      ${MEALS.map(([m, l]) => { const es = L.filter(([e]) => (MEALS.some((x) => x[0] === e.meal) ? e.meal : "snack") === m); return es.length ? `<div class="dl-h"><b>${l}</b><span>${Math.round(es.reduce((a, [e]) => a + (e.kcal || 0), 0)).toLocaleString()} calories</span></div>${es.map(([e, i]) => entry(e, i)).join("")}` : ""; }).join("")}
      <button class="btn big" id="dl-add" style="margin-top:16px">${icon("plus", 18)} Log food</button>`; };
  const draw = (box) => { box.innerHTML = body(); $$("[data-del]", box).forEach((b) => b.onclick = (ev) => { ev.stopPropagation(); const [e] = S.log.splice(+b.dataset.del, 1); save(); changed = true; draw(box); toast(`Removed ${e.name}`); after && after(); });
    $("#dl-add", box).onclick = () => { shut && shut(); logSheet(after); }; };
  shut = sheet(`<div id="dl"></div>`, (sh) => draw($("#dl", sh)));
}

// one useful next step, worded for the goal
function coach(t, T, me) {
  const h = new Date().getHours(), pLeft = T.protein - t.protein, kLeft = T.kcal - t.kcal;
  let tip;
  if (!t.kcal) tip = h < 11 ? "Start with breakfast: log it, or tap Cook for ideas that fit your numbers." : "Nothing logged yet today. Logging even roughly keeps you on track.";
  else if (kLeft < 0) tip = me.goal === "lose" ? `You're ${Math.round(-kLeft)} calories over. One day doesn't undo a week. Lighter dinner tomorrow and you're back on pace.` : `You're past your calories for today.`;
  else if (pLeft > 25 && kLeft > 200) { const per = pLeft / kLeft * 100; tip = `You still need <b>${Math.round(pLeft)} g protein</b> in ${Math.round(kLeft)} calories. ${per > 12 ? "Go lean: chicken breast, Greek yogurt, shrimp or cottage cheese." : "A chicken or salmon dinner covers it."}`; }
  else if (kLeft < 300) tip = `About ${Math.round(kLeft)} calories left: a light snack like fruit, yogurt or veggies and hummus fits.`;
  else tip = `${Math.round(kLeft)} calories and ${Math.max(0, Math.round(pLeft))} g protein left. You're on track.`;
  return `<p class="coach">${icon("lightbulb", 16)}<span>${tip}</span></p>`;
}
function useUp(exp) {
  const ids = exp.map((x) => x.id), r = RECIPES.filter((x) => recipeFits(x).ok).map((x) => ({ x, n: x.ing.filter(([i]) => ids.includes(i)).length, pm: pantryMatch(x) })).filter((a) => a.n).sort((a, b) => b.n - a.n || b.pm - a.pm).slice(0, 2);
  return r.map(({ x }) => `<button class="meal" data-r="${x.id}">${recipePic(x)}<span><b>${esc(x.name)}</b><em>${x.min} min · ${Math.round(recipeInfo(x).per.kcal)} kcal · ${Math.round(recipeInfo(x).per.protein)} g protein</em></span>${icon("chevron-right", 18)}</button>`).join("");
}
function weekSpend() { const d = new Date(); d.setDate(d.getDate() - 6); const from = d.toISOString().slice(0, 10); return S.spent.filter((x) => x.day >= from).reduce((t, x) => t + x.total, 0); }

export function weightSheet(after) {
  const lw = latestWeight() || S.answers.members[0].weightLb;
  sheet(`<h3>Log your weight</h3><p class="small muted">Same time of day is best (first thing in the morning). Daily ups and downs are normal; the trend is what counts.</p>
    <div class="wpick"><button class="round" id="wm">${icon("minus", 20)}</button><input type="number" step="0.1" inputmode="decimal" id="wv" value="${lw.toFixed(1)}"><span>lb</span><button class="round" id="wp">${icon("plus", 20)}</button></div>
    <button class="btn big" id="ws">Save</button>`, (sh, close) => {
    const v = $("#wv", sh); $("#wm", sh).onclick = () => v.value = (+v.value - 0.2).toFixed(1); $("#wp", sh).onclick = () => v.value = (+v.value + 0.2).toFixed(1);
    $("#ws", sh).onclick = () => { const x = +v.value; if (!(x > 50 && x < 800)) return toast("Enter your weight in pounds"); logWeight(x); toast("Weight saved"); close(); after && after(); };
  });
}
