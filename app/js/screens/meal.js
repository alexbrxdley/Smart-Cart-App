// Snap a meal (like Cal AI): a photo, or a sentence ("2 eggs, toast with butter, a latte"), becomes foods with weights.
// The AI names the foods and estimates the portions; the calories and macros come from USDA wherever the food can be matched.
// You can fix anything: change grams, remove a food, or tell it what's wrong in plain words.
import { S, save, $, $$, esc, toast, sheet, today, mealNow, myTargets, dayTotals } from "../core.js";
import { icon } from "../icons.js";

const MEALS = [["breakfast", "Breakfast"], ["lunch", "Lunch"], ["dinner", "Dinner"], ["snack", "Snack"]];
const r0 = (x) => Math.round(x || 0);
export function mealSnap(after, o = {}) {
  sheet(`<div class="msnap" id="ms"></div>`, async (sh, close) => {
    const A = await import("../ai.js"), box = $("#ms", sh);
    let est = null, photo = null, thumb = null, meal = o.meal || mealNow(), file = null;
    const start = () => {
      box.innerHTML = `<h3>${icon("camera", 20)} Snap a meal</h3>
        ${A.aiOn() ? "" : `<div class="note-card"><p class="small"><b>AI isn't on yet.</b> Meal photos need AI on your Smart Cart server (free with Cloudflare Workers AI). Account → AI shows how. Until then, search for foods instead.</p></div>`}
        <label class="snapbig file${A.aiOn() ? "" : " off"}">${icon("camera", 40)}<b>Take a photo of your food</b><span>Top-down, whole plate in view, good light</span><input type="file" id="mp" accept="image/*" capture="environment" hidden ${A.aiOn() ? "" : "disabled"}></label>
        <label class="btn ghost file${A.aiOn() ? "" : " off"}">${icon("image", 18)} Choose a photo<input type="file" id="mp2" accept="image/*" hidden ${A.aiOn() ? "" : "disabled"}></label>
        <p class="small center muted">or</p><textarea class="search" id="mt" rows="2" placeholder="Describe it: 2 scrambled eggs, a slice of toast with butter, black coffee" ${A.aiOn() ? "" : "disabled"}></textarea>
        <button class="btn" id="mgo" ${A.aiOn() ? "" : "disabled"}>${icon("sparkles", 16)} Count it</button><button class="btn ghost" data-close>Close</button>`;
      const pickF = async (f) => { if (!f) return; file = f; photo = URL.createObjectURL(f); thumb = await A.photoURL(f, 160, 0.7); run(() => A.vision("meal", f, 1280)); };
      $("#mp", box).onchange = (e) => pickF(e.target.files[0]); $("#mp2", box).onchange = (e) => pickF(e.target.files[0]);
      $("#mgo", box).onclick = () => { const t = $("#mt", box).value.trim(); if (t.length < 3) return toast("Say what you ate"); run(() => A.text("meal_text", { text: t })); };
    };
    const run = async (call, msg = "Looking at your food…") => {
      box.innerHTML = `${photo ? `<img class="mphoto" src="${photo}" alt="">` : ""}<div class="mscan"><i></i></div><p class="center small">${msg}</p>`;
      try { const r = await call(); if (!r.items || !r.items.length) { box.innerHTML = `${photo ? `<img class="mphoto" src="${photo}" alt="">` : ""}<p class="center">We couldn't find food in that. Try a closer photo, or describe it.</p><button class="btn" id="again">Try again</button>`; $("#again", box).onclick = start; return; }
        est = { dish: r.dish || "Meal", items: r.items.filter((x) => x && x.name).map((x) => Object.assign({}, x, { grams: Math.max(1, r0(x.grams) || 100) })), notes: r.notes || "", by: r.by };
        for (const it of est.items) { it.base = Object.assign({}, it); it.n = await A.itemNutrition(it); it.g0 = it.grams; }
        show();
      } catch (e) { box.innerHTML = `<p class="center bad">${esc(e.message)}</p><button class="btn" id="again">Try again</button>`; $("#again", box).onclick = start; }
    };
    const scale = (it) => { const k = it.grams / it.g0, n = it.n, o = {}; for (const key of ["kcal", "protein", "carbs", "fat", "fiber", "sugar", "sodium"]) o[key] = (n[key] || 0) * k; return o; };
    const totals = () => est.items.reduce((t, it) => { const n = scale(it); for (const k in n) t[k] = (t[k] || 0) + n[k]; return t; }, {});
    const show = () => {
      const t = totals(), hs = A.healthScore(t), T = myTargets(), left = T.kcal - dayTotals().kcal;
      box.innerHTML = `${photo ? `<img class="mphoto" src="${photo}" alt="">` : ""}
        <div class="mhead"><div><h3>${esc(est.dish)}</h3><p class="small muted">${est.items.length} food${est.items.length > 1 ? "s" : ""} · ${Math.round(est.items.reduce((a, x) => a + x.grams, 0))} g</p></div>
          <div class="hscore s${hs >= 7 ? "g" : hs >= 4 ? "m" : "b"}"><b>${hs}</b><span>health</span></div></div>
        <div class="mtot"><div class="mk"><b>${r0(t.kcal)}</b><span>calories</span></div><div><b>${r0(t.protein)}g</b><span>protein</span></div><div><b>${r0(t.carbs)}g</b><span>carbs</span></div><div><b>${r0(t.fat)}g</b><span>fat</span></div></div>
        <p class="small muted">${left - t.kcal >= 0 ? `Leaves ${r0(left - t.kcal)} calories for today.` : `${r0(t.kcal - left)} over today's target.`}</p>
        <div class="seg sm" id="mm">${MEALS.map(([k, l]) => `<button data-m="${k}" class="${meal === k ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="mitems">${est.items.map((it, i) => { const n = scale(it); return `<div class="mit"><div class="mit-t"><b>${esc(it.name.charAt(0).toUpperCase() + it.name.slice(1))}</b><em>${r0(n.kcal)} kcal · ${r0(n.protein)}P ${r0(n.carbs)}C ${r0(n.fat)}F · <i class="src ${it.n.src === "USDA" ? "u" : ""}" title="${esc(it.n.match || "")}">${it.n.src}</i></em></div>
          <div class="mg"><button data-d="${i}" data-k="-1" aria-label="Less">${icon("minus", 14)}</button><input inputmode="numeric" data-gi="${i}" value="${r0(it.grams)}"><span>g</span><button data-d="${i}" data-k="1" aria-label="More">${icon("plus", 14)}</button><button class="x sm" data-rm="${i}" aria-label="Remove">${icon("x", 14)}</button></div></div>`; }).join("")}</div>
        ${est.notes ? `<p class="small muted">${esc(est.notes)}</p>` : ""}
        <div class="mfix"><input class="search" id="mfx" placeholder="Fix it: &quot;it was brown rice&quot;, &quot;no cheese&quot;, &quot;add a coke&quot;"><button class="btn sm" id="mfgo">Fix</button></div>
        <div class="row2"><button class="btn big" id="mlog">${icon("check", 20)} Log ${r0(t.kcal)} calories</button><button class="btn ghost" id="mshare" aria-label="Share">${icon("share-2", 18)}</button></div>
        <p class="tiny muted center">Foods named by AI${est.by ? " (" + esc(est.by) + ")" : ""}; numbers from USDA FoodData Central where marked. Portions from photos are estimates: adjust the grams if you know better.</p>`;
      $$("#mm button", box).forEach((b) => b.onclick = () => { meal = b.dataset.m; show(); });
      $$("[data-d]", box).forEach((b) => b.onclick = () => { const it = est.items[+b.dataset.d]; it.grams = Math.max(5, Math.round(it.grams * (+b.dataset.k > 0 ? 1.15 : 0.87))); show(); });
      $$("[data-gi]", box).forEach((inp) => inp.onchange = () => { const v = +inp.value; if (v > 0) { est.items[+inp.dataset.gi].grams = v; show(); } });
      $$("[data-rm]", box).forEach((b) => b.onclick = () => { est.items.splice(+b.dataset.rm, 1); if (!est.items.length) return start(); show(); });
      $("#mfgo", box).onclick = () => { const v = $("#mfx", box).value.trim(); if (!v) return; const cur = { dish: est.dish, items: est.items.map((x) => ({ name: x.name, usda: x.usda, grams: x.grams, kcal: r0(scale(x).kcal), protein: r0(scale(x).protein), carbs: r0(scale(x).carbs), fat: r0(scale(x).fat) })) };
        run(() => A.text("meal_fix", { estimate: cur, text: v }), "Fixing it…"); };
      $("#mshare", box).onclick = () => import("../share.js").then((Sh) => Sh.shareMeal(Object.assign({ dish: est.dish, hs, photo }, t)));
      $("#mlog", box).onclick = () => { const day = today();
        for (const [i, it] of est.items.entries()) { const n = scale(it); S.log.push({ day, name: it.name, src: "snap", g: it.grams, meal, kcal: Math.round(n.kcal * 10) / 10, protein: Math.round(n.protein * 10) / 10, carbs: Math.round(n.carbs * 10) / 10, fat: Math.round(n.fat * 10) / 10, fiber: Math.round((n.fiber || 0) * 10) / 10, sugar: Math.round((n.sugar || 0) * 10) / 10, sodium: Math.round(n.sodium || 0), img: i === 0 ? thumb : undefined, dish: est.dish, hs: A.healthScore(t) }); }
        save(); toast(`Logged ${est.dish}: ${r0(t.kcal)} calories`); close(); after && after(); };
    };
    start();
  });
}
