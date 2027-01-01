// The welcome screen and the 11-step setup. Each step can also be opened alone from Account to edit an answer.
import { APP, S, save, reset, $, $$, esc, money, money0, STORES, PRODUCTS, targetsFor, makePlan, planList, compareStores, householdServings, DAYS, toast, GOALS, planSentence, goalETA, logWeight } from "./core.js";
import { TOOLS } from "./data/recipes.js";
import { CATS, ALLERGENS } from "./data/products.js";
import { zipToPlace, storesNear } from "./geo.js";
import { icon } from "./icons.js";
import { food, hasArt, pic, storeBadge } from "./art.js";
import { hashPassword, checkPassword, strength, pwField, bindPw } from "./auth.js";
import { cookAt, prepDay, shopPlan } from "./notify.js";

// a small illustration for each question: our food drawings, or icons, on a soft background
const art = (items, bg = "#EAF6EE") => `<div class="art" style="--bg:${bg}">${items.map((x, i) => `<span style="--i:${i}">${hasArt(x) ? food(x) : icon(x, 34)}</span>`).join("")}</div>`;
const IC = (x) => hasArt(x) ? `<span class="oi art">${food(x)}</span>` : `<span class="oi">${icon(x, 20)}</span>`;

export const STEPS = [
  { key: "goals", title: "What's your main goal?", sub: "We'll set your calories and protein around it. Pick one, then anything else you want help with.", art: art(["target", "broccoli", "dumbbell"]), goal: true },
  { key: "blockers", title: "What gets in the way?", sub: "Be honest, we'll plan around it.", art: art(["clock", "receipt", "strawberry"], "#FDEDEA"), multi: [
    ["overspend", "wallet", "I spend too much"], ["whatcook", "chef-hat", "I don't know what to cook"], ["waste", "trash-2", "Food goes bad before I use it"],
    ["time", "clock", "Not enough time to cook"], ["takeout", "package", "I order takeout too often"], ["picky", "users", "Picky eaters at home"],
    ["planning", "calendar", "Planning meals is a chore"], ["healthy", "cookie", "Eating healthy is hard"], ["deals", "tag", "I miss the sales"]] },
  { key: "stores", title: "Where do you shop?", sub: "Add your ZIP, then pick your stores. We'll compare real prices and sales across them.", art: art(["store", "shopping-cart", "map-pin"], "#FFF6E0"), stores: true },
  { key: "members", title: "About you", sub: "This sets your daily calories and protein. Add anyone else you cook for, too.", art: art(["scale", "user", "flame"], "#EEF3FF"), members: true },
  { key: "meals", title: "Which meals should we plan?", sub: "Pick the meals you want ideas for.", art: art(["egg", "bread", "salmon"]), multi: [
    ["breakfast", "sunrise", "Breakfast"], ["lunch", "sun", "Lunch"], ["dinner", "moon", "Dinner"], ["snack", "cookie", "Snacks"]] },
  { key: "days", title: "When can you cook and shop?", sub: "Set how long you have each day and when you start. We'll remind you before you shop and before you cook.", art: art(["calendar", "timer", "cooking-pot"], "#FFF6E0"), days: true },
  { key: "restrictions", title: "Allergies, diets or dislikes?", sub: "We'll never plan around these.", art: art(["peanutbutter", "ban", "bread"], "#FDEDEA"), restrict: true },
  { key: "tools", title: "What's in your kitchen?", sub: "Tap every appliance you have and it turns on.", kitchen: true },
  { key: "budget", title: "What's your weekly grocery budget?", sub: "Slide it. The numbers update as you go.", art: art(["wallet", "coins", "piggy-bank"]), budget: true },
  { key: "pantry", title: "What do you always have?", sub: "Staples we'll use first and leave off your list. You can scan your fridge later.", art: art(["oliveoil", "rice", "garlic"], "#FFF6E0"), pantry: true },
  { key: "done", title: "Here's your plan", sub: "", savings: true }
];

// ---------------------------------------------------------------- welcome
export function welcome(root, onDone) {
  root.innerHTML = `<section class="welcome">
    <div class="welcome-top"><img src="assets/logo.svg" alt="" class="welcome-logo"><h1>${APP.name}</h1><p>${APP.tagline}</p></div>
    <div class="welcome-art">${["broccoli", "salmon", "apple", "eggs", "avocado"].map((x, i) => `<span style="--i:${i}">${food(x)}</span>`).join("")}</div>
    <ul class="welcome-points"><li>${icon("target", 22)}<span><b>Hit your numbers</b>Calories and protein set for losing weight or building muscle</span></li>
      <li>${icon("receipt", 22)}<span><b>Snap your receipts</b>Real prices and spending, store by store</span></li>
      <li>${icon("chef-hat", 22)}<span><b>Cook what you have</b>${117} recipes matched to your fridge and your goal</span></li></ul>
    <div class="welcome-cta"><button class="btn big" id="go">Get started</button><p class="small">Already have an account? <a href="#" id="signin">Sign in</a></p></div></section>`;
  $("#go", root).onclick = () => flow(root, 0, onDone);
  $("#signin", root).onclick = (e) => { e.preventDefault(); signIn(root, onDone); };
}
export function signIn(root, onDone) {
  root.innerHTML = `<section class="form-page"><button class="back" id="b" aria-label="Back">${icon("chevron-left", 22)}</button><img src="assets/logo.svg" class="mini-logo" alt=""><h2>Sign in</h2>
    <label>Email<input id="em" type="email" autocomplete="username" placeholder="you@example.com" value="${esc(S.account ? S.account.email : "")}"></label>
    ${pwField("pw", "Password", { auto: "current-password" })}<button class="btn big" id="ok">${icon("lock", 18)} Sign in</button><p class="bad small" id="err" hidden></p>
    <button class="link small" id="forgot">Forgot your password?</button>
    <p class="small muted">Your Smart Cart account works on any phone: signing in brings back everything, your answers, plan, list and history.</p></section>`;
  $("#b", root).onclick = () => welcome(root, onDone);
  bindPw(root, "pw");
  let tries = 0;
  const go = async () => { const em = $("#em", root).value.trim().toLowerCase(), pw = $("#pw", root).value, err = $("#err", root), btn = $("#ok", root); err.hidden = true;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em) || !pw) { err.textContent = "Enter your email and password."; err.hidden = false; return; }
    btn.disabled = true; btn.textContent = "Signing in…";
    // your Smart Cart account on the server: everything comes back, on any phone
    try { const C = await import("./cloud.js"); await C.signIn(em, pw); S.account.pw = await hashPassword(pw); save(); toast("Signed in. Everything's back"); onDone(); return; }
    catch (e) {
      btn.disabled = false; btn.innerHTML = `${icon("lock", 18)} Sign in`;
      // the server can't be reached: the account on this phone still works offline
      if (S.account && S.account.email === em && S.account.pw && !/match/i.test(e.message)) {
        if (await checkPassword(pw, S.account.pw)) { S.signedOut = false; save(); onDone(); return; }
      }
      tries++; err.textContent = /match/i.test(e.message) ? "That email and password don't match a Smart Cart account." + (tries >= 3 ? " Check caps lock, or tap Forgot your password." : "") : e.message; err.hidden = false;
    } };
  $("#ok", root).onclick = go; $("#pw", root).onkeydown = (e) => { if (e.key === "Enter") go(); };
  $("#forgot", root).onclick = () => import("./screens/pro.js").then((P) => P.accountSheet(() => onDone(), "Reset your password with a code we email you."));
}

// ---------------------------------------------------------------- the flow
let k3d = null;
export function flow(root, i, onDone, editOnly) {
  const st = STEPS[i], last = i === STEPS.length - 1;
  if (k3d) { k3d.dispose(); k3d = null; }
  root.innerHTML = `<section class="step">
    <header class="step-head"><button class="back" id="b" aria-label="Back">${icon("chevron-left", 22)}</button>${editOnly ? "<b>Edit answer</b>" : `<div class="prog"><i style="width:${((i + 1) / STEPS.length * 100).toFixed(0)}%"></i></div><span class="count">${i + 1}/${STEPS.length}</span>`}</header>
    <div class="step-body">${st.kitchen ? "" : st.art || ""}<h2>${st.title}</h2>${st.sub ? `<p class="muted">${st.sub}</p>` : ""}<div id="q"></div></div>
    <footer class="step-foot">${last && !editOnly ? "" : `<button class="btn big" id="next">${editOnly ? "Save" : "Continue"}</button>`}</footer></section>`;
  const q = $("#q", root);
  const go = (d) => { if (editOnly) return onDone(); const j = i + d; if (j < 0) return welcome(root, onDone); flow(root, j, onDone); };
  $("#b", root).onclick = () => go(-1);
  const n = $("#next", root); if (n) n.onclick = () => { save(); go(1); };
  render(st, q, root, onDone);
  root.scrollTop = 0; window.scrollTo(0, 0);
}

function chips(q, opts, key, cls = "opt") {
  const a = S.answers; a[key] = a[key] || [];
  q.innerHTML = `<div class="opts ${cls}s">${opts.map(([id, ic, label]) => `<button class="${cls}${a[key].includes(id) ? " on" : ""}" data-id="${id}">${IC(ic)}<span>${label}</span><i class="tick">${icon("check", 14)}</i></button>`).join("")}</div>`;
  $$("." + cls, q).forEach((b) => b.onclick = () => { const id = b.dataset.id, s = a[key], k = s.indexOf(id); if (k >= 0) s.splice(k, 1); else s.push(id); b.classList.toggle("on"); save(); });
}

function render(st, q, root, onDone) {
  const a = S.answers;
  if (st.goal) return goal(q);
  if (st.multi) return chips(q, st.multi, st.key);
  if (st.stores) return stores(q);
  if (st.members) return members(q);
  if (st.days) return days(q);
  if (st.restrict) return restrict(q);
  if (st.kitchen) return kitchen(q);
  if (st.budget) return budget(q);
  if (st.pantry) return pantry(q);
  if (st.savings) return savings(q, root, onDone);
}

// ---------------------------------------------------------------- 1. goal
function goal(q) {
  const a = S.answers, me = a.members[0];
  const MAIN = [["lose", "trending-down", "Lose weight", "A calorie target with plenty of protein"], ["gain", "dumbbell", "Build muscle", "More protein, a small calorie surplus"], ["maintain", "scale", "Maintain my weight", "Balanced meals at your calories"], ["health", "salad", "Eat healthier", "More produce and fiber, less sugar"]];
  const ALSO = [["spend", "piggy-bank", "Spend less on groceries"], ["prep", "package", "Meal prep for the week"], ["quick", "clock", "Quick, easy meals"], ["usehave", "refrigerator", "Cook with what I have"], ["track", "chart-column", "Track my nutrients"], ["family", "users", "Feed my family better"]];
  q.innerHTML = `<div class="opts">${MAIN.map(([id, ic, l, d]) => `<button class="opt gopt${me.goal === id ? " on" : ""}" data-g="${id}">${IC(ic)}<span><b>${l}</b><small>${d}</small></span><i class="tick">${icon("check", 14)}</i></button>`).join("")}</div><h3>Also help me…</h3><div id="also"></div>`;
  $$("[data-g]", q).forEach((b) => b.onclick = () => { me.goal = b.dataset.g; a.goalPicked = true; if (me.goal === "lose" && !me.pace) me.pace = 1; if (me.goal === "gain") me.pace = me.pace && me.pace <= 0.5 ? me.pace : 0.5; save(); $$("[data-g]", q).forEach((x) => x.classList.toggle("on", x === b)); });
  chips($("#also", q), ALSO, "goals", "tag");
}

// ---------------------------------------------------------------- 3. stores
function stores(q) {
  const a = S.answers;
  q.innerHTML = `<label class="zipl">Your ZIP code<input class="search" id="zip" inputmode="numeric" maxlength="5" placeholder="e.g. 12206" value="${esc(a.zip || "")}"></label><p class="small muted" id="zipm">${a.place ? esc(a.place.city + ", " + a.place.state) : "Used to find real stores and prices near you."}</p><input class="search" placeholder="Search stores" id="ss"><div class="opts stores">${STORES.map((s) => `<button class="opt store${a.stores.includes(s.id) ? " on" : ""}" data-id="${s.id}" data-n="${esc(s.name.toLowerCase())}">${storeBadge(s, 36, S.logo)}<span>${esc(s.name)}<small data-k="${esc(s.kind + (s.member ? " · membership" : ""))}">${s.kind}${s.member ? " · membership" : ""}</small></span><i class="tick">${icon("check", 14)}</i></button>`).join("")}</div>`;
  $$(".opt", q).forEach((b) => b.onclick = () => { const k = a.stores.indexOf(b.dataset.id); if (k >= 0) a.stores.splice(k, 1); else a.stores.push(b.dataset.id); b.classList.toggle("on"); save(); });
  $("#ss", q).oninput = (e) => { const v = e.target.value.toLowerCase(); $$(".opt", q).forEach((b) => b.style.display = b.dataset.n.includes(v) ? "" : "none"); };
  $("#zip", q).oninput = async (e) => { const z = e.target.value.replace(/\D/g, ""); if (z.length !== 5 || z === a.zip && a.place) return; a.zip = z; a.place = null; S.nearby = null; save(); const m = $("#zipm", q); m.textContent = "Finding stores near " + z + "…";
    try { const place = await zipToPlace(z); a.place = place; const st = await storesNear(place); S.nearby = { place, stores: st, at: Date.now() }; save();
      const chains = [...new Set(st.map((x) => x.chain).filter((c) => c !== "local"))]; m.innerHTML = `${esc(place.city)}, ${esc(place.state)} · ${st.length} grocery stores within 12 miles`;
      $$(".opt", q).forEach((b) => { const n = st.find((x) => x.chain === b.dataset.id); const sm = b.querySelector("small"); if (n) sm.innerHTML = sm.dataset.k + ` · <b class="good">${n.mi.toFixed(1)} mi away</b>`; else sm.innerHTML = sm.dataset.k; b.classList.toggle("near", !!n); });
      const box = $(".opts.stores", q); chains.map((c) => $(`.opt[data-id="${c}"]`, q)).filter(Boolean).reverse().forEach((b) => box.prepend(b));
    } catch (err) { m.textContent = err.message === "ZIP not found" ? "We couldn't find that ZIP." : "Couldn't reach the map right now; you can still pick stores."; } };
}

// setting up starts at $50 a week for each person (you, and everyone you add), until you move the slider yourself
function perPerson() { const a = S.answers; if (S.account || a.budgetSet) return; a.budget = Math.min(600, 50 * Math.max(1, a.members.length)); }
// setting up starts on "Lose weight"; if you never tapped a goal and that isn't right for your age or your weight for
// your height, it's "Maintain my weight"
function startGoal(a) { const m = a.members[0]; if (S.account || a.goalPicked) return; const bmi = m.weightLb * 703 / (m.heightIn * m.heightIn); m.goal = bmi < 18.5 || m.age < 18 ? "maintain" : "lose"; }

// ---------------------------------------------------------------- 4. about you (and anyone else you cook for)
function members(q) {
  const a = S.answers;
  const draw = () => {
    const me = a.members[0], t = targetsFor(me), eta = goalETA(me);
    const field = (m, k, label, html) => `<label>${label}${html}</label>`;
    const body = (m) => `<div class="grid3">
        ${field(m, "sex", "Sex", `<select data-f="sex"><option value="female"${m.sex === "female" ? " selected" : ""}>Female</option><option value="male"${m.sex === "male" ? " selected" : ""}>Male</option></select>`)}
        ${field(m, "age", "Age", `<input type="number" inputmode="numeric" data-f="age" value="${m.age}">`)}
        ${field(m, "heightIn", "Height", `<select data-f="heightIn">${Array.from({ length: 37 }, (_, k) => 54 + k).map((h) => `<option value="${h}"${h === m.heightIn ? " selected" : ""}>${Math.floor(h / 12)}′${h % 12}″</option>`).join("")}</select>`)}
        ${field(m, "weightLb", "Weight (lb)", `<input type="number" inputmode="decimal" data-f="weightLb" value="${m.weightLb}">`)}
        ${field(m, "activity", "Activity", `<select data-f="activity">${[["sedentary", "Mostly sitting"], ["light", "Light (some walking)"], ["moderate", "Moderate (exercise 3–5×/wk)"], ["active", "Very active"]].map(([v, l]) => `<option value="${v}"${m.activity === v ? " selected" : ""}>${l}</option>`).join("")}</select>`)}
        ${field(m, "goal", "Goal", `<select data-f="goal">${Object.entries(GOALS).map(([v, l]) => `<option value="${v}"${m.goal === v ? " selected" : ""}>${l}</option>`).join("")}</select>`)}</div>`;
    q.innerHTML = `<div class="member me" data-i="0"><div class="member-top"><input class="mname" value="${esc(me.name)}" aria-label="Your name" placeholder="Your name"></div>${body(me)}
      ${me.goal === "lose" || me.goal === "gain" ? `<div class="grid2"><label>Goal weight (lb)<input type="number" inputmode="decimal" data-f="goalLb" value="${me.goalLb || ""}" placeholder="${me.goal === "lose" ? Math.round(me.weightLb * 0.9) : Math.round(me.weightLb * 1.05)}"></label>
        <label>Pace<div class="seg sm" data-f="pace">${(me.goal === "lose" ? [0.5, 1, 1.5, 2] : [0.25, 0.5]).map((v) => `<button data-v="${v}" class="${(me.pace || (me.goal === "lose" ? 1 : 0.5)) === v ? "on" : ""}">${v} lb/wk</button>`).join("")}</div></label></div>` : ""}
      <div class="plan-card"><div class="pc-num"><div><b>${t.kcal.toLocaleString()}</b><span>calories a day</span></div><div><b>${t.protein} g</b><span>protein</span></div><div><b>${t.carbs} g</b><span>carbs</span></div><div><b>${t.fat} g</b><span>fat</span></div></div>
        <p>${planSentence(me)}</p><p class="small">Your body burns about ${t.tdee.toLocaleString()} a day.${t.delta ? ` That's a ${Math.abs(t.delta)}-calorie daily ${t.delta < 0 ? "deficit" : "surplus"}.` : ""}${eta && !eta.done ? ` You'd reach ${me.goalLb} lb around ${eta.date.toLocaleDateString(undefined, { month: "long", day: "numeric" })}.` : ""}</p>
        <details><summary>Set my own numbers</summary><div class="grid2"><label>Calories<input type="number" inputmode="numeric" data-f="kcal" placeholder="${t.kcal}" value="${me.kcal || ""}"></label><label>Protein (g)<input type="number" inputmode="numeric" data-f="protein" placeholder="${t.protein}" value="${me.protein || ""}"></label></div></details></div></div>
      ${a.members.slice(1).map((m, j) => `<div class="member" data-i="${j + 1}"><div class="member-top"><input class="mname" value="${esc(m.name)}" aria-label="Name"><div class="seg sm" data-f="kind"><button data-v="adult" class="${m.kind === "adult" ? "on" : ""}">Adult</button><button data-v="kid" class="${m.kind === "kid" ? "on" : ""}">Kid</button></div><button class="x" data-del aria-label="Remove">${icon("x", 16)}</button></div>${m.kind === "adult" ? body(m) : ""}<p class="small muted">About ${targetsFor(m).kcal.toLocaleString()} calories a day.</p></div>`).join("")}
      <button class="btn ghost" id="add">${icon("plus", 18)} Add someone you cook for</button>`;
    $$(".member", q).forEach((el) => { const m = a.members[+el.dataset.i];
      $(".mname", el).oninput = (e) => { m.name = e.target.value; save(); };
      $$("[data-f]", el).forEach((f) => { if (f.classList.contains("seg")) { $$("button", f).forEach((b) => b.onclick = () => { m[f.dataset.f] = f.dataset.f === "pace" ? +b.dataset.v : b.dataset.v; save(); draw(); }); return; }
        f.onchange = () => { const k = f.dataset.f, v = f.value; if (k === "goal" && m === me) a.goalPicked = true;
          m[k] = ["age", "heightIn", "weightLb", "kcal", "protein", "goalLb"].includes(k) ? (v ? +v : null) : v; if (k === "weightLb" && m === me && v) logWeight(+v); if (m === me) startGoal(a); save(); draw(); }; });
      const d = $("[data-del]", el); if (d) d.onclick = () => { a.members.splice(+el.dataset.i, 1); perPerson(); save(); draw(); }; });
    $("#add", q).onclick = () => { a.members.push({ name: "Person " + (a.members.length + 1), kind: "adult", sex: "male", age: 30, heightIn: 70, weightLb: 175, activity: "light", goal: "maintain", kcal: null, protein: null }); perPerson(); save(); draw(); };
  };
  draw();
}

// ---------------------------------------------------------------- 6. days & time
function days(q) {
  const a = S.answers;
  // setting up starts on 60 minutes at 3pm, every day, for cooking and shopping, until you change something here yourself
  if (!S.account && !a.daysSet) { a.mealPrep = false; a.days = {}; a.cookAt = {}; for (const [d] of DAYS) { a.days[d] = 60; a.cookAt[d] = "15:00"; } a.shop = { days: DAYS.map(([d]) => d), at: "15:00" }; save(); }
  q.addEventListener("input", () => { a.daysSet = true; }); q.addEventListener("click", (e) => { if (e.target.closest("button")) { a.daysSet = true; save(); } });
  const draw = () => {
    const total = DAYS.reduce((t, [d]) => t + (a.days[d] || 0), 0);
    q.innerHTML = `<div class="seg wide" id="mode"><button class="${a.mealPrep ? "" : "on"}" data-v="0">Cook day by day</button><button class="${a.mealPrep ? "on" : ""}" data-v="1">Meal prep once a week</button></div>
      ${a.mealPrep ? `<p class="muted">You'll cook bigger batches once (we'll pick recipes that keep well), and grab quick meals the rest of the week.</p>` : ""}
      <div class="dayrows">${DAYS.map(([d, l]) => `<div class="dayrow${a.days[d] ? " on" : ""}"><button class="daychip" data-d="${d}">${l}</button><input type="range" min="0" max="120" step="5" value="${a.days[d] || 0}" data-d="${d}"><b>${a.days[d] ? a.days[d] + " min" : "Off"}</b>${a.days[d] ? `<input type="time" class="tsel" data-t="${d}" value="${cookAt(d)}" aria-label="Start time">` : ""}</div>`).join("")}</div>
      ${a.mealPrep ? `<label class="srv">Prep day <select id="pday">${DAYS.map(([d, l]) => `<option value="${d}"${prepDay() === d ? " selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}
      <h3>When can you grocery shop?</h3><div class="opts tags" id="shd">${DAYS.map(([d, l]) => `<button class="tag${shopPlan().days.includes(d) ? " on" : ""}" data-s="${d}"><span>${l}</span></button>`).join("")}</div>
      <label class="srv">Around <input type="time" id="sht" value="${shopPlan().at}"></label>
      <div class="stat-row"><div><b>${Math.floor(total / 60)}h ${total % 60}m</b><span>cooking a week</span></div><div><b>${DAYS.filter(([d]) => a.days[d]).length}</b><span>cooking days</span></div></div>`;
    $$("#mode button", q).forEach((b) => b.onclick = () => { a.mealPrep = b.dataset.v === "1"; save(); draw(); });
    $$(".daychip", q).forEach((b) => b.onclick = () => { const d = b.dataset.d; a.days[d] = a.days[d] ? 0 : 60; save(); draw(); });
    $$("input[type=range]", q).forEach((r) => r.oninput = () => { a.days[r.dataset.d] = +r.value; r.nextElementSibling.textContent = +r.value ? r.value + " min" : "Off"; r.parentElement.classList.toggle("on", +r.value > 0); save(); });
    $$("input[type=range]", q).forEach((r) => r.onchange = draw);
    a.cookAt = a.cookAt || {}; $$("[data-t]", q).forEach((t) => t.onchange = () => { a.cookAt[t.dataset.t] = t.value; save(); });
    const pd = $("#pday", q); if (pd) pd.onchange = () => { a.prepDay = pd.value; save(); };
    $$("[data-s]", q).forEach((b) => b.onclick = () => { const sp = shopPlan(), k = sp.days.indexOf(b.dataset.s); if (k >= 0) sp.days.splice(k, 1); else sp.days.push(b.dataset.s); b.classList.toggle("on"); save(); });
    $("#sht", q).onchange = (e) => { shopPlan().at = e.target.value || "10:00"; save(); };
  };
  draw();
}

// ---------------------------------------------------------------- 7. restrictions
function restrict(q) {
  const a = S.answers;
  const diets = [["vegetarian", "carrot", "Vegetarian"], ["vegan", "leaf", "Vegan"], ["pescatarian", "fish", "Pescatarian"], ["keto", "avocado", "Keto"], ["highprotein", "dumbbell", "High protein"], ["lowcal", "flame", "Low calorie"], ["antiinflam", "blueberry", "Anti-inflammatory"]];
  const ALG = { peanuts: "peanutbutter", treenuts: "almonds", dairy: "milk", eggs: "egg", gluten: "wheat", soy: "tofu", shellfish: "shrimp", fish: "fish", sesame: "hummus" };
  q.innerHTML = `<h3>Allergies</h3><div id="al"></div><h3>Diets</h3><div id="di"></div><h3>Foods you don't like</h3><input class="search" id="ds" placeholder="Search foods to skip"><div class="opts tags" id="dl"></div>`;
  chips($("#al", q), ALLERGENS.map(([id, l]) => [id, ALG[id] || "ban", l]), "restrictions", "tag");
  chips($("#di", q), diets, "restrictions", "tag");
  const dl = $("#dl", q);
  const drawD = (v = "") => { dl.innerHTML = PRODUCTS.filter((p) => a.dislikes.includes(p.id) || (v && p.name.toLowerCase().includes(v))).slice(0, 24).map((p) => `<button class="tag${a.dislikes.includes(p.id) ? " on" : ""}" data-id="${p.id}">${IC(p.id)}<span>${esc(p.name)}</span><i class="tick">${icon("check", 14)}</i></button>`).join("") || `<p class="small muted">Type to find a food.</p>`;
    $$(".tag", dl).forEach((b) => b.onclick = () => { const k = a.dislikes.indexOf(b.dataset.id); if (k >= 0) a.dislikes.splice(k, 1); else a.dislikes.push(b.dataset.id); b.classList.toggle("on"); save(); }); };
  $("#ds", q).oninput = (e) => drawD(e.target.value.toLowerCase()); drawD();
}

// ---------------------------------------------------------------- 8. the kitchen, in 3D
function kitchen(q) {
  const a = S.answers; q.closest(".step").classList.add("kitchen-step");
  if (!a.toolsPicked && a.tools.join() === "stove,oven,microwave") { a.tools = []; save(); }   // (these three used to be picked for you; now everything starts off)
  const count = () => { const n = a.tools.length; const c = $("#kc", q); if (c) c.textContent = n + (n === 1 ? " tool" : " tools") + " on"; };
  q.innerHTML = `<div class="k3d" id="k3d"><p class="k3d-load">Building your kitchen…</p></div>
    <button class="k3d-more" id="more">${icon("list", 16)} Or pick them by name ${icon("chevron-right", 16, "down")}</button>
    <div class="opts tags" id="tl">${TOOLS.map(([id, l]) => `<button class="tag${a.tools.includes(id) ? " on" : ""}" data-id="${id}"><span>${l}</span><i class="tick">${icon("check", 14)}</i></button>`).join("")}</div>`;
  $("#more", q).onclick = () => $("#tl", q).scrollIntoView({ behavior: "smooth", block: "center" });
  const mark = (id, on) => { a.toolsPicked = true; const k = a.tools.indexOf(id); if (on && k < 0) a.tools.push(id); if (!on && k >= 0) a.tools.splice(k, 1); $$(`#tl [data-id="${id}"]`, q).forEach((x) => x.classList.toggle("on", on)); save(); count(); const tp = $(".k3d-tip", q); if (tp) tp.style.opacity = 0; };
  $$("#tl [data-id]", q).forEach((b) => b.onclick = () => { const on = !a.tools.includes(b.dataset.id); mark(b.dataset.id, on); if (k3d) k3d.set(b.dataset.id, on); });
  import("./kitchen3d.js").then(async ({ mountKitchen, webglOK, loadKitchen }) => { const host = $("#k3d", q); if (!host) return;
    if (!webglOK()) { host.style.height = "auto"; host.style.minHeight = "0"; host.innerHTML = `<p class="small muted center">Your browser can't show the 3D kitchen. Pick your tools below.</p>`; return; }
    await loadKitchen(); if (!host.isConnected) return; host.innerHTML = ""; k3d = await mountKitchen(host, a.tools.slice(), (id, on) => mark(id, on));
    host.insertAdjacentHTML("beforeend", `<span class="k3d-count" id="kc"></span><span class="k3d-tip">Tap what you have</span>`); count();
  }).catch(() => { const h = $("#k3d", q); if (h) { h.style.height = "auto"; h.innerHTML = `<p class="small muted center">Couldn't load the 3D kitchen. Pick your tools below.</p>`; } });
}

// ---------------------------------------------------------------- 9. budget
function budget(q) {
  const a = S.answers; perPerson();
  // the slider is drawn once and never replaced while you drag it (that's what made it stick); only the numbers update
  q.innerHTML = `<div class="budget-big" id="bgv"></div>
    <div class="bg-row"><button class="bg-step" id="bgm" aria-label="$5 less">${icon("minus", 20)}</button><input type="range" id="bg" class="bg-range" min="25" max="600" step="5" value="${a.budget}"><button class="bg-step" id="bgp" aria-label="$5 more">${icon("plus", 20)}</button></div>
    <div class="bg-chips">${[50, 75, 100, 150, 200].map((v) => `<button class="fchip" data-b="${v}">$${v}</button>`).join("")}</div>
    <div id="bgout"></div>`;
  const r = $("#bg", q);
  const draw = () => {
    const people = householdServings(), meals = Math.max(1, a.meals.length) * 7, perMeal = a.budget / (meals * people), perDay = a.budget / 7;
    // the USDA's moderate food plan for one adult runs about $92 a week (2024)
    const usdaWeek = 92 * people, cmp = a.budget / usdaWeek;
    $("#bgv", q).innerHTML = `${money0(a.budget)}<small>/week</small>`;
    r.style.setProperty("--p", ((a.budget - 25) / (600 - 25) * 100).toFixed(1) + "%");
    $$("[data-b]", q).forEach((b) => b.classList.toggle("on", +b.dataset.b === a.budget));
    $("#bgout", q).innerHTML = `<div class="stat-grid"><div><b>${money(perMeal)}</b><span>per meal, per person</span></div><div><b>${money(perDay)}</b><span>per day</span></div>
      <div><b>${money0(a.budget * 52 / 12)}</b><span>per month</span></div><div><b>${money0(a.budget * 52)}</b><span>per year</span></div></div>
      <div class="note-card"><b>${cmp < 0.85 ? "Tight but doable" : cmp < 1.2 ? "Right on the typical budget" : "Room to spare"}</b><p class="small">The USDA's moderate food plan runs about ${money0(usdaWeek)}/week for ${people.toFixed(1).replace(".0", "")} ${people === 1 ? "person" : "people"}. You're at ${Math.round(cmp * 100)}% of that.</p>${bar(Math.min(1.6, cmp), 1.6, cmp < 0.85 ? "#E4533A" : cmp < 1.2 ? "#2F9E5F" : "#F3B23C")}</div>`;
  };
  const set = (v) => { a.budget = Math.max(25, Math.min(600, Math.round(v / 5) * 5)); r.value = a.budget; a.budgetSet = true; draw(); };
  r.addEventListener("input", () => set(+r.value));
  r.addEventListener("change", () => save());
  $("#bgm", q).onclick = () => { set(a.budget - 5); save(); };
  $("#bgp", q).onclick = () => { set(a.budget + 5); save(); };
  $$("[data-b]", q).forEach((b) => b.onclick = () => { set(+b.dataset.b); save(); });
  draw();
}
const bar = (v, max, c) => `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%;background:${c}"></i></div>`;

// ---------------------------------------------------------------- 10. staples
function pantry(q) {
  const a = S.answers;
  q.innerHTML = `<input class="search" id="ps" placeholder="Search">` + CATS.map((c) => `<h3>${c}</h3><div class="opts tags">${PRODUCTS.filter((p) => p.cat === c).map((p) => `<button class="tag${a.pantry.includes(p.id) ? " on" : ""}" data-id="${p.id}" data-n="${esc(p.name.toLowerCase())}">${IC(p.id)}<span>${esc(p.name)}</span><i class="tick">${icon("check", 14)}</i></button>`).join("")}</div>`).join("");
  $$(".tag", q).forEach((b) => b.onclick = () => { const k = a.pantry.indexOf(b.dataset.id); if (k >= 0) a.pantry.splice(k, 1); else a.pantry.push(b.dataset.id); b.classList.toggle("on"); save(); });
  $("#ps", q).oninput = (e) => { const v = e.target.value.toLowerCase(); $$(".tag", q).forEach((b) => b.style.display = b.dataset.n.includes(v) ? "" : "none"); };
}

// ---------------------------------------------------------------- 11. the plan, savings, then the account
export function savingsModel() {
  const a = S.answers, plan = makePlan(a), list = planList(plan, a);
  const mine = (a.stores.length ? a.stores : ["aldi"]);
  const cmp = compareStores(list, mine.concat(mine.includes("aldi") ? [] : ["aldi"])), best = cmp[0] || { total: 0, priced: 0, saved: 0, s: { name: "your store" } };
  const storeSave = best.saved || 0;
  const waste = a.budget * 0.31 * 0.35;                     // US households waste ~31% of food (USDA); a plan cuts about a third of that
  const takeout = (a.blockers || []).includes("takeout") ? 15 : 0;
  const week = storeSave + waste + takeout;
  return { plan, list, best, storeSave, waste, takeout, week, month: week * 52 / 12, year: week * 52 };
}
function savings(q, root, onDone) {
  const m = savingsModel(), me = S.answers.members[0], t = targetsFor(me);
  q.innerHTML = `<div class="plan-card big"><div class="pc-num"><div><b>${t.kcal.toLocaleString()}</b><span>calories a day</span></div><div><b>${t.protein} g</b><span>protein a day</span></div></div><p>${planSentence(me)}</p></div>
    <div class="save-hero"><span>you could save about</span><b>${money0(m.month)}</b><span>a month</span><div class="save-year">${money0(m.year)} a year</div></div>
    ${m.best.priced ? `<div class="note-card"><b>Your first list: ${money(m.best.total)} at ${esc(m.best.s.name)}</b><p class="small">${m.best.priced} of ${m.list.length} items priced from real ${esc(m.best.s.name)} prices.</p></div>` : ""}
    <div class="breakdown">${m.storeSave > 0.005 ? `<div><span>${icon("tag", 16)} Sales on your list at ${esc(m.best.s.name)}</span><b>${money(m.storeSave)}/wk</b></div>` : ""}
    <div><span>${icon("leaf", 16)} Wasting less food (planned meals, kitchen first)</span><b>${money(m.waste)}/wk</b></div>${m.takeout ? `<div><span>${icon("package", 16)} One less takeout night</span><b>${money(m.takeout)}/wk</b></div>` : ""}</div>
    <p class="small muted">From your answers, real ALDI prices (aldi.us) and USDA food-waste data (US households waste about 31% of food).</p>
    <div class="acct"><label>Your name<input id="an" autocomplete="name" value="${esc(me.name === "Me" ? "" : me.name)}" placeholder="First name"></label>
    <label>Email<input id="ae" type="email" autocomplete="username" placeholder="you@example.com"></label>
    ${pwField("ap", "Create a password", { meter: true })}${pwField("ap2", "Confirm password")}
    <button class="btn big" id="mk">${icon("lock", 18)} Create my account</button><p class="small muted">One account for every phone: sign in anywhere and everything comes back. Your password itself is never sent or stored (only a PBKDF2 key). Your answers can be changed any time in Account.</p></div>`;
  bindPw(q, "ap", { meter: true, email: () => $("#ae", q).value }); bindPw(q, "ap2");
  $("#mk", q).onclick = async () => {
    const name = $("#an", q).value.trim(), email = $("#ae", q).value.trim().toLowerCase(), pw = $("#ap", q).value, pw2 = $("#ap2", q).value;
    if (!name) return toast("Add your name");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast("Add a valid email");
    const st = strength(pw, email); if (!st.ok) return toast("Make your password stronger: " + st.tips.join(", "));
    if (pw !== pw2) return toast("The two passwords don't match");
    const btn = $("#mk", q); btn.disabled = true; btn.textContent = "Securing your account…";
    S.account = { name, email, created: Date.now(), pw: await hashPassword(pw) }; S.signedOut = false; if (me.name === "Me" || !me.name) me.name = name;
    if (!S.weights.length) logWeight(me.weightLb);
    S.plan = m.plan; S.list = m.list.map((x) => Object.assign({ auto: "plan" }, x)); save();   // (marked, so Shop can say where they came from)
    // one Smart Cart account: made on the server too, so you stay signed in and can sign in on any phone (or after
    // reinstalling) with everything back
    try { const C = await import("./cloud.js"), r = await C.createFromSetup(email, pw, name);
      if (r === "restored") toast("Welcome back. Your account was already set up, so everything's been restored");
    } catch (e) { btn.disabled = false; btn.innerHTML = `${icon("lock", 18)} Create my account`; return toast(e.message); }
    onDone();
  };
}
