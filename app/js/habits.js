// The daily list on Today: the foods, supplements and exercises you want every day (a protein shake, magnesium, 10 push-ups).
// It starts empty. You write your own, or pick from suggestions that fit your goal and the foods you avoid. Ticks start over each day.
import { S, save, $, $$, esc, sheet, toast, GOALS, today as todayId } from "./core.js";
import { icon } from "./icons.js";

const KIND = { food: ["Food", "apple"], supplement: ["Supplement", "pill"], exercise: ["Exercise", "dumbbell"], other: ["Other", "heart"] };
const NOTE = "Ideas only, not medical advice. Check with a doctor or pharmacist before you start a supplement or a new exercise, especially if you take medicine, are pregnant or have a health condition.";
const list = () => (S.habits = S.habits || []);
const done = (day = todayId()) => ((S.habitLog = S.habitLog || {})[day] = S.habitLog[day] || []);
const DAY = (n) => { const d = new Date(todayId() + "T12:00"); d.setDate(d.getDate() - n); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
// days in a row (today counts once it's ticked, and doesn't break the run until it's over)
function run(id) { const L = S.habitLog || {}; let n = 0; for (let i = (L[DAY(0)] || []).includes(id) ? 0 : 1; (L[DAY(i)] || []).includes(id); i++) n++; return n; }

// [name, kind, icon, goals it suits most ("" = everyone), not for these restrictions, why]
const IDEAS = [
  ["Protein shake", "food", "milk", "gain lose", "dairy vegan", "An easy 20 to 30 g toward your protein"],
  ["Plant protein shake", "food", "leaf", "gain lose", "", "Protein without the dairy", "dairy vegan"],
  ["Greek yogurt", "food", "milk", "gain lose maintain", "dairy vegan", "High in protein, keeps you full"],
  ["2 eggs at breakfast", "food", "egg", "gain maintain", "eggs vegan", "About 12 g of protein"],
  ["A big glass of water before meals", "food", "droplet", "lose health", "", "Keeps you hydrated, and helps you feel full"],
  ["8 glasses of water", "food", "glass-water", "", "", "A simple target to sip toward"],
  ["5 fruits and vegetables", "food", "carrot", "health maintain lose", "", "Fiber, vitamins and color"],
  ["A salad or vegetables first", "food", "salad", "lose health", "", "Filling, for few calories"],
  ["A handful of nuts", "food", "cookie", "gain health", "treenuts", "Healthy fats and some protein"],
  ["Magnesium", "supplement", "moon", "", "", "Many people get little of it from food. Follow the label"],
  ["Creatine", "supplement", "dumbbell", "gain", "", "Well studied for strength training. Follow the label"],
  ["Vitamin D", "supplement", "sun", "", "", "Often low in winter. Follow the label"],
  ["Omega-3 fish oil", "supplement", "fish", "health maintain", "fish vegan vegetarian", "If you don't eat fish twice a week. Follow the label"],
  ["Algae omega-3", "supplement", "leaf", "health maintain", "", "Omega-3 without fish. Follow the label", "fish vegan vegetarian"],
  ["Vitamin B12", "supplement", "pill", "", "", "Hard to get without animal foods. Follow the label", "vegan vegetarian"],
  ["Multivitamin", "supplement", "pill", "health", "", "Covers small gaps. Follow the label"],
  ["10 push-ups", "exercise", "dumbbell", "gain", "", "On your knees or a wall is fine too"],
  ["20 squats", "exercise", "dumbbell", "gain maintain", "", "No equipment needed"],
  ["30-second plank", "exercise", "timer", "", "", "Works your whole middle"],
  ["20-minute walk", "exercise", "footprints", "lose health maintain", "", "Good any time, great after a meal"],
  ["8,000 steps", "exercise", "footprints", "lose", "", "Adds up through the day"],
  ["5-minute stretch", "exercise", "heart", "health", "", "Morning or before bed"],
  ["In bed by 11", "other", "bed", "", "", "Good sleep helps appetite and recovery"]
];
export function suggestions() {
  const me = S.answers.members[0], g = me.goal, no = S.answers.restrictions || [], have = list().map((h) => h.name.toLowerCase());
  return IDEAS.filter(([n, k, , , bad, , only]) => !have.includes(n.toLowerCase()) && !bad.split(" ").some((x) => x && no.includes(x)) && (!only || only.split(" ").some((x) => no.includes(x))) && !(k === "supplement" && me.age < 18))
    .map((x) => ({ name: x[0], kind: x[1], ic: x[2], fit: x[3].split(" ").includes(g) || !!x[6], why: x[5] })).sort((a, b) => b.fit - a.fit);
}
const add = (name, kind, ic) => { list().push({ id: "h" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, kind, ic: ic || KIND[kind][1] }); save(); };

// ---------------------------------------------------------------- the card
export function habitCard() { return `<section class="card habits" id="habits">${inside()}</section>`; }
function inside() {
  const L = list(), d = done(), n = L.filter((h) => d.includes(h.id)).length;
  return `<div class="card-h"><b>Daily list</b>${L.length ? `<span class="small muted">${n === L.length ? "All done today" : n + " of " + L.length}</span>` : ""}</div>
    ${L.length ? `<div class="bar"><i style="width:${n / L.length * 100}%;background:var(--green)"></i></div>` + L.map((h) => { const ok = d.includes(h.id), r = run(h.id);
      return `<div class="hrow${ok ? " ok" : ""}"><button class="hmain" data-h="${h.id}" role="checkbox" aria-checked="${ok}"><span class="mic">${icon(h.ic, 18)}</span><span class="grow"><b>${esc(h.name)}</b><em>${KIND[h.kind][0]}${r > 1 ? ` · ${r} days in a row` : ""}</em></span><span class="sck">${ok ? icon("check", 16) : ""}</span></button></div>`; }).join("")
    : `<p class="small muted">Foods, supplements or exercises you want to do every day, like a protein shake, magnesium or 10 push-ups. Tick them off as you go.</p>`}
    <div class="row gap hbtns"><button class="btn sm" id="hadd">${icon("plus", 16)} Add a habit</button><button class="btn ghost sm" id="hsug">${icon("sparkles", 16)} Suggestions</button>${L.length ? `<button class="link small" id="hedit">Edit</button>` : ""}</div>`;
}
export function bindHabits(el) {
  const box = $("#habits", el); if (!box) return;
  const draw = () => { if (!box.isConnected) return; box.innerHTML = inside(); bind(); };
  const bind = () => {
    $$("[data-h]", box).forEach((b) => b.onclick = () => { const d = done(), k = d.indexOf(b.dataset.h); if (k >= 0) d.splice(k, 1); else { d.push(b.dataset.h); if (navigator.vibrate) navigator.vibrate(12); }
      for (const day of Object.keys(S.habitLog)) if (day < DAY(400)) delete S.habitLog[day]; save(); draw(); if (k < 0 && list().every((h) => d.includes(h.id))) toast("Daily list done"); });
    $("#hadd", box).onclick = () => addSheet(draw); $("#hsug", box).onclick = () => suggestSheet(draw); const e = $("#hedit", box); if (e) e.onclick = () => editSheet(draw);
  };
  bind();
}
function addSheet(after) {
  let kind = "food";
  sheet(`<h2>Add a habit</h2><label>What do you want to do every day?<input id="hn" maxlength="60" placeholder="e.g. Protein shake" autocomplete="off"></label>
    <div class="seg" id="hk">${Object.entries(KIND).map(([k, [l]]) => `<button data-k="${k}" class="${k === kind ? "on" : ""}">${l}</button>`).join("")}</div><button class="btn big" id="hgo">${icon("plus", 18)} Add to my daily list</button><button class="link small center-b" id="hs">See suggestions</button>`, (sh, close) => {
    const inp = $("#hn", sh); setTimeout(() => inp.focus(), 300);
    $$("#hk button", sh).forEach((b) => b.onclick = () => { kind = b.dataset.k; $$("#hk button", sh).forEach((x) => x.classList.toggle("on", x === b)); });
    const go = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return toast("Type a habit first"); } add(v, kind); close(); after(); };
    $("#hgo", sh).onclick = go; inp.onkeydown = (e) => { if (e.key === "Enter") go(); }; $("#hs", sh).onclick = () => { close(); suggestSheet(after); };
  });
}
function suggestSheet(after) {
  const me = S.answers.members[0], L = suggestions(), row = (x) => `<button class="meal" data-n="${L.indexOf(x)}"><span class="mic">${icon(x.ic, 18)}</span><span><b>${esc(x.name)}</b><em>${esc(x.why)}</em></span><i class="hp">${icon("plus", 18)}</i></button>`;
  const fit = L.filter((x) => x.fit), rest = L.filter((x) => !x.fit);
  sheet(`<h2>Suggestions</h2><p class="small muted hnote">${NOTE}</p>${fit.length ? `<h3>Good for your goal: ${esc(GOALS[me.goal] || "eat well").toLowerCase()}</h3>${fit.map(row).join("")}` : ""}${rest.length ? `<h3>More ideas</h3>${rest.map(row).join("")}` : ""}<button class="btn big" data-close>Done</button>`, (sh) => {
    $$("[data-n]", sh).forEach((b) => b.onclick = () => { if (b.classList.contains("in")) return; const x = L[+b.dataset.n]; add(x.name, x.kind, x.ic); b.classList.add("in"); $(".hp", b).innerHTML = icon("check", 18); toast("Added " + x.name); after(); });
  });
}
function editSheet(after) {
  const close = sheet(`<h2>Edit your daily list</h2><div id="hl"></div><button class="btn big" data-close>Done</button>`, (sh) => {
    const draw = () => { $("#hl", sh).innerHTML = list().map((h, i) => `<div class="hedit"><span class="mic">${icon(h.ic, 18)}</span><input value="${esc(h.name)}" maxlength="60" data-e="${i}" aria-label="Habit"><button class="round sm" data-up="${i}" aria-label="Move up"${i ? "" : " disabled"}>${icon("chevron-right", 16)}</button><button class="round sm" data-x="${i}" aria-label="Remove">${icon("x", 16)}</button></div>`).join("") || `<p class="small muted">Nothing here yet.</p>`;
      $$("[data-e]", sh).forEach((f) => f.onchange = () => { const v = f.value.trim(); if (v) { list()[+f.dataset.e].name = v; save(); after(); } });
      $$("[data-up]", sh).forEach((b) => b.onclick = () => { const i = +b.dataset.up, L = list(); L.splice(i - 1, 0, L.splice(i, 1)[0]); save(); draw(); after(); });
      $$("[data-x]", sh).forEach((b) => b.onclick = () => { list().splice(+b.dataset.x, 1); save(); draw(); after(); }); };
    draw();
  }); return close;
}
