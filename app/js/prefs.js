// Food settings (the sliders button on Cook, and Account): which nutrients to put first, the tools in your kitchen, the
// longest you want to cook, allergies and diets. Recipes, "Best for your goal" and the week's plan all follow them.
import { S, save, $, $$, sheet, toast, makePlan, FOCUS, RECIPES, recipeFits } from "./core.js";
import { TOOLS } from "./data/recipes.js";
import { ALLERGENS } from "./data/products.js";
import { icon } from "./icons.js";

const DIETS = [["vegetarian", "Vegetarian"], ["vegan", "Vegan"], ["pescatarian", "Pescatarian"], ["keto", "Keto"], ["highprotein", "High protein"], ["lowcal", "Low calorie"], ["antiinflam", "Anti-inflammatory"]];
const TIMES = [[0, "Any"], [15, "15 min"], [30, "30 min"], [45, "45 min"], [60, "60 min"]];
export const prefsOn = () => !!((S.answers.focus || []).length || S.answers.maxMin);
export function prefsSheet(after) {
  const a = S.answers, d = { focus: (a.focus || []).slice(), tools: a.tools.slice(), restrictions: a.restrictions.slice(), maxMin: a.maxMin || 0 };
  const row = (key, opts) => `<div class="opts tags" data-k="${key}">${opts.map(([id, l]) => `<button class="tag${d[key].includes(id) ? " on" : ""}" data-id="${id}" aria-pressed="${d[key].includes(id)}"><span>${l}</span><i class="tick">${icon("check", 14)}</i></button>`).join("")}</div>`;
  sheet(`<h2>Food settings</h2><p class="muted small">Recipes and your week's plan follow these.</p>
    <h3>Prioritize</h3>${row("focus", FOCUS)}
    <h3>Most time to cook</h3><div class="seg five" id="pmin">${TIMES.map(([v, l]) => `<button data-v="${v}" class="${d.maxMin === v ? "on" : ""}">${l}</button>`).join("")}</div>
    <h3>Tools in your kitchen</h3>${row("tools", TOOLS)}
    <h3>Allergies</h3>${row("restrictions", ALLERGENS)}
    <h3>Diets</h3>${row("restrictions", DIETS)}
    <div class="prefs-foot"><button class="btn big" id="psave"></button></div>`, (sh, close) => {
    const count = () => { const n = RECIPES.filter((r) => recipeFits(r, Object.assign({}, a, d)).ok).length; $("#psave", sh).textContent = n ? `Save and show ${n} recipe${n === 1 ? "" : "s"}` : "Save (no recipes fit yet)"; };
    $$("[data-k] .tag", sh).forEach((b) => b.onclick = () => { const l = d[b.parentElement.dataset.k], k = l.indexOf(b.dataset.id); if (k >= 0) l.splice(k, 1); else l.push(b.dataset.id); b.classList.toggle("on", k < 0); b.setAttribute("aria-pressed", k < 0); count(); });
    $$("#pmin button", sh).forEach((b) => b.onclick = () => { d.maxMin = +b.dataset.v; $$("#pmin button", sh).forEach((x) => x.classList.toggle("on", x === b)); count(); });
    $("#psave", sh).onclick = () => { const was = JSON.stringify([a.focus || [], a.tools, a.restrictions, a.maxMin || 0]);
      if (a.tools.join() !== d.tools.join()) a.toolsPicked = true; Object.assign(a, d);
      if (was !== JSON.stringify([d.focus, d.tools, d.restrictions, d.maxMin])) { if (S.plan) S.plan = makePlan(); save(); toast("Saved. Your plan was updated"); }
      close(); after && after(); };
    count();
  });
}
