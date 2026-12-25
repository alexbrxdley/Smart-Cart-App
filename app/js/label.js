// A digital Nutrition Facts label, drawn the way the FDA requires (2016 format, 21 CFR 101.9): its rounding rules
// and Daily Values. Input: nutrients per 100 g, the serving in grams and words, and servings per package.
const DV = { fat: 78, sat: 20, chol: 300, na: 2300, carb: 275, fib: 28, add: 50, vd: 20, ca: 1300, fe: 18, k: 4700 };

// FDA rounding
const rKcal = (v) => v < 5 ? 0 : v <= 50 ? Math.round(v / 5) * 5 : Math.round(v / 10) * 10;
const rFat = (v) => v < 0.5 ? "0g" : v < 5 ? (Math.round(v * 2) / 2) + "g" : Math.round(v) + "g";
const rG = (v) => v < 0.5 ? "0g" : v < 1 ? "Less than 1g" : Math.round(v) + "g";
const rNa = (v) => v < 5 ? "0mg" : v <= 140 ? Math.round(v / 5) * 5 + "mg" : Math.round(v / 10) * 10 + "mg";
const rChol = (v) => v < 2 ? "0mg" : v < 5 ? "Less than 5mg" : Math.round(v / 5) * 5 + "mg";
const pct = (v, dv) => v == null ? "" : Math.round(v / dv * 100) + "%";
const fmtN = (v, d = 1) => v == null ? "–" : (Math.round(v * 10 ** d) / 10 ** d).toString();

// n: { kcal, fat, sat, trans, chol, na, carb, fib, sug, add, pro, vd, ca, fe, k } per 100 g (null = not reported)
export function nutritionLabel(n, o = {}) {
  const g = o.servingG || 100, k = g / 100, s = {};
  for (const key in n) s[key] = n[key] == null ? null : n[key] * k;
  const spc = o.servings ? (o.servings >= 2 ? "About " + Math.round(o.servings) : o.servings.toFixed(1).replace(/\.0$/, "")) + " servings per container" : "";
  const row = (label, val, dv, cls = "") => `<div class="nf-row ${cls}"><span>${label} ${val}</span><b>${dv}</b></div>`;
  const mic = (label, v, u, dv) => v == null ? "" : `<div class="nf-row nf-mic"><span>${label} ${fmtN(v, u === "mg" ? 0 : 1)}${u}</span><span>${pct(v, dv)}</span></div>`;
  return `<div class="nf" role="table" aria-label="Nutrition Facts">
    <div class="nf-title">Nutrition Facts</div>
    ${spc ? `<div class="nf-spc">${spc}</div>` : ""}
    <div class="nf-serv"><b>Serving size</b><b>${esc(o.servingText || g + "g")}${o.servingText && !/\d+\s*g\)?$/.test(o.servingText) ? ` (${Math.round(g)}g)` : ""}</b></div>
    <div class="nf-bar thick"></div>
    <div class="nf-amt">Amount per serving</div>
    <div class="nf-cal"><b>Calories</b><b>${s.kcal == null ? "–" : rKcal(s.kcal)}</b></div>
    <div class="nf-bar mid"></div>
    <div class="nf-dvh"><b>% Daily Value*</b></div>
    ${row("<b>Total Fat</b>", s.fat == null ? "–" : rFat(s.fat), pct(s.fat, DV.fat))}
    ${row("Saturated Fat", s.sat == null ? "–" : rFat(s.sat), pct(s.sat, DV.sat), "ind")}
    ${row("<i>Trans</i> Fat", s.trans == null ? "–" : rFat(s.trans), "", "ind")}
    ${row("<b>Cholesterol</b>", s.chol == null ? "–" : rChol(s.chol), pct(s.chol, DV.chol))}
    ${row("<b>Sodium</b>", s.na == null ? "–" : rNa(s.na), pct(s.na, DV.na))}
    ${row("<b>Total Carbohydrate</b>", s.carb == null ? "–" : rG(s.carb), pct(s.carb, DV.carb))}
    ${row("Dietary Fiber", s.fib == null ? "–" : rG(s.fib), pct(s.fib, DV.fib), "ind")}
    ${row("Total Sugars", s.sug == null ? "–" : rG(s.sug), "", "ind")}
    ${s.add != null ? row(`Includes ${rG(s.add).replace("Less than 1g", "<1g")} Added Sugars`, "", pct(s.add, DV.add), "ind2") : ""}
    ${row("<b>Protein</b>", s.pro == null ? "–" : rG(s.pro), "")}
    <div class="nf-bar thick"></div>
    ${mic("Vitamin D", s.vd, "mcg", DV.vd)}${mic("Calcium", s.ca, "mg", DV.ca)}${mic("Iron", s.fe, "mg", DV.fe)}${mic("Potassium", s.k, "mg", DV.k)}
    <div class="nf-bar mid"></div>
    <p class="nf-foot">* The % Daily Value (DV) tells you how much a nutrient in a serving of food contributes to a daily diet. 2,000 calories a day is used for general nutrition advice.</p>
    ${o.source ? `<p class="nf-src">${esc(o.source)}</p>` : ""}</div>`;
}
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Open Food Facts nutriments (per 100 g) -> the label's keys
export function fromOFF(m) {
  const g = (k) => m[k + "_100g"] == null ? null : +m[k + "_100g"];
  const mg = (k) => g(k) == null ? null : g(k) * 1000, ug = (k) => g(k) == null ? null : g(k) * 1e6;
  return { kcal: g("energy-kcal") != null ? g("energy-kcal") : g("energy") != null ? g("energy") / 4.184 : null, fat: g("fat"), sat: g("saturated-fat"), trans: g("trans-fat"), chol: mg("cholesterol"), na: mg("sodium"),
    carb: g("carbohydrates"), fib: g("fiber"), sug: g("sugars"), add: g("added-sugars"), pro: g("proteins"), vd: ug("vitamin-d"), ca: mg("calcium"), fe: mg("iron"), k: mg("potassium") };
}
