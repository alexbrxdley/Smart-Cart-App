// "How much did you have?" in the units people actually think in: pieces, cookies, chips, servings, cups, glasses,
// cans, ounces, or "I finished the whole bag". The grams are worked out from the package's own serving size.
// Drinks get drink units, and alcoholic drinks get glasses or shots with their alcohol and calories.
import { $, $$, esc } from "./core.js";
import { icon } from "./icons.js";

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5 };
const frac = (s) => { s = s.trim().toLowerCase(); if (NUM[s] != null) return NUM[s]; const m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (m) return +m[1] + m[2] / m[3]; const f = s.match(/^(\d+)\/(\d+)$/); if (f) return f[1] / f[2]; return parseFloat(s); };
const SING = (w) => w.replace(/ies$/, "y").replace(/(ch|sh|x|s)es$/, "$1").replace(/([^s])s$/, "$1");
const PLUR = (w) => /(ch|sh|x|s)$/.test(w) ? w + "es" : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + "s";
const FLOZ = 29.5735;

// "12 pieces (40 g)", "2 cookies (29g)", "1/2 cup (130 g)", "17 chips (28 g)", "1 bar (40g)", "8 fl oz (240 mL)"
export function parseServing(txt) {
  if (!txt) return null;
  const m = txt.match(/^\s*(?:about\s+)?((?:\d+\s+)?\d+\/\d+|\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)\s+([a-z][a-z .'-]*?)\s*\(\s*(?:about\s+)?(\d+(?:\.\d+)?)\s*(g|ml|mL)\s*\)/i);
  if (!m) return null;
  const n = frac(m[1]), word = m[2].trim().toLowerCase().replace(/\.$/, ""), g = +m[3];
  if (!(n > 0) || !(g > 0)) return null;
  return { n, word, g, per: g / n };
}

// what kind of thing is this? Wine labels often say only the grape ("Pinot Grigio"), and Open Food Facts may tag it in any
// language (fr:vins-blancs, de:weissweine) or not at all, so the name, the categories and the alcohol all count.
const WINE_RX = /\b(wine|wines|vino|vin|vinho|wein|champagne|prosecco|cava|cr[eé]mant|brut|spumante|lambrusco|sangria|chardonnay|sauvignon|pinot|grigio|gris|riesling|moscato|muscat|gew[uü]rztraminer|viognier|chenin|albari[nñ]o|verdejo|gr[uü]ner|vinho verde|semillon|merlot|cabernet|malbec|zinfandel|syrah|shiraz|grenache|tempranillo|sangiovese|chianti|barolo|rioja|bordeaux|burgundy|bourgogne|beaujolais|c[oô]tes|montepulciano|nebbiolo|carmen[eè]re|petite sirah|ros[eé]|blush|port|sherry|vermouth|marsala|madeira|sake|mead|white blend|red blend|cuv[eé]e)(?![a-z])/i;
const BEER_RX = /\b(beer|beers|lager|pilsner|pils|ale|ipa|stout|porter|hefeweizen|witbier|saison|kölsch|kolsch|bock|cider|hard seltzer|seltzer|shandy|radler)\b/i;
const SPIRIT_RX = /\b(vodka|whiskey|whisky|bourbon|scotch|rye whiskey|rum|tequila|mezcal|gin|liqueur|brandy|cognac|schnapps|absinthe|amaro|aperitif|bitters|soju|baijiu)\b/i;
const NOT_DRINK = /\b(vinegar|mustard|sauce|dressing|marinade|jelly|jam|gummies|candy|chips|glaze|reduction|cooking wine|wine-flavored)\b/i;
const NONALC = /\b(non[- ]?alcoholic|alcohol[- ]free|dealcoholi[sz]ed|0\.0%?|zero alcohol|n\/a beer)\b/i;
const DRINK_RX = /\b(wine|champagne|prosecco|cava|brut|beer|lager|ale|ipa|stout|cider|seltzer|soda|pop|cola|juice|water|lemonade|kombucha|coffee|cold brew|espresso|tea|milk|drink|smoothie|shake|vodka|whiskey|whisky|bourbon|rum|tequila|gin|liqueur|sake|spritz|cocktail|energy drink|sparkling|sports drink|electrolyte|nectar)\b/i;
export function kindOf(f) {
  const cats = (f.cats || []).join(" ").toLowerCase(), name = ((f.brand || "") + " " + (f.name || "")).toLowerCase();
  if (NOT_DRINK.test(name) || /vinegars|condiments|sauces|mustards/.test(cats)) return "food";
  const nonAlc = NONALC.test(name) || /non-alcoholic|alcohol-free/.test(cats) || ((f.alcohol || 0) > 0 && f.alcohol <= 0.5);
  const catWine = /wines?\b|vins|weine|vinos|vinhos|champagne|sparkling-wine|prosecco|cava|sakes?\b|ciders?-and-perrys/.test(cats), catBeer = /beers|bieres|biere|ciders|hard-seltzers/.test(cats), catSpirit = /spirits|liqueurs|whiskies|vodkas|rums|gins|tequilas|brandies/.test(cats);
  const alc = !nonAlc && ((f.alcohol || 0) > 0.5 || /alcoholic-beverages|alcoholic beverages/.test(cats) || catWine || catBeer || catSpirit || WINE_RX.test(name) || BEER_RX.test(name) || SPIRIT_RX.test(name));
  if (alc) return catBeer || BEER_RX.test(name) ? "beer" : catSpirit || SPIRIT_RX.test(name) ? "spirit" : "wine";
  const drink = nonAlc || catWine || /beverages|drinks|waters|juices|sodas|milks|coffees|teas|boissons/.test(cats) || f.unitQ === "ml" || f.unitQ === "l" || f.unitQ === "cl" || f.per === "100ml" || /\b\d+(\.\d+)?\s*(ml|l|cl|fl\.? ?oz)\b/i.test(f.qty || f.size || "") || (!/chips|candy|cookie|bar\b|gumm/i.test(name) && DRINK_RX.test(name));
  return drink ? "drink" : "food";
}
const TYPICAL_ABV = { wine: 12, beer: 5, spirit: 40 };

// the units on offer, each with grams (ml for drinks) per unit
export function unitsFor(f) {
  const type = kindOf(f), U = [], sv = parseServing(f.servingText), pkg = f.pkgG || (f.servings && f.servingG ? f.servings * f.servingG : null);
  const pkgWord = type === "food" ? (/chips|crisps|cand|gumm|snack|jerky|popcorn|pretzel|nuts/i.test(f.name + (f.cats || []).join(" ")) ? "bag" : /cereal|cookie|cracker|pasta|bar/i.test(f.name) ? "box" : /yogurt|hummus|dip/i.test(f.name) ? "container" : "package") : type === "drink" ? (/can\b|soda|cola|seltzer/i.test(f.name) && pkg && pkg <= 400 ? "can" : "bottle") : "bottle";
  if (type === "wine") U.push({ id: "glass", one: "glass (5 fl oz)", many: "glasses (5 fl oz)", g: 5 * FLOZ });
  if (type === "beer") U.push({ id: "beer", one: "12 fl oz beer", many: "12 fl oz beers", g: 12 * FLOZ }, { id: "pint", one: "pint (16 fl oz)", many: "pints", g: 16 * FLOZ });
  if (type === "spirit") U.push({ id: "shot", one: "shot (1.5 fl oz)", many: "shots (1.5 fl oz)", g: 1.5 * FLOZ });
  if (sv && !/^(g|grams?|ml|serving|servings)$/.test(sv.word)) { const w = SING(sv.word.replace(/^(fl\.? ?oz)$/, "fl oz")); if (!/fl oz/.test(w)) U.push({ id: "piece", one: w, many: PLUR(w), g: sv.per, note: `${sv.n % 1 ? sv.n : Math.round(sv.n)} ${sv.n === 1 ? w : PLUR(w)} = 1 serving` }); }
  if (f.servingG && type !== "wine" && type !== "spirit") U.push({ id: "serving", one: "serving", many: "servings", g: f.servingG, note: f.servingText ? `1 serving = ${f.servingText}` : "" });
  if (type === "drink") U.push({ id: "cup", one: "cup (8 fl oz)", many: "cups (8 fl oz)", g: 8 * FLOZ }, ...(pkgWord === "can" ? [] : [{ id: "can", one: "12 fl oz can", many: "12 fl oz cans", g: 12 * FLOZ }]));
  for (const [d, g] of (f.portions || []).slice(0, 4)) if (!U.find((u) => Math.abs(u.g - g) < 0.5)) U.push({ id: "p" + U.length, one: d, many: d, g, fixed: true });
  if (type === "food") U.push({ id: "g", one: "gram", many: "grams", g: 1 }, { id: "oz", one: "ounce", many: "ounces", g: 28.3495 });
  else U.push({ id: "floz", one: "fl oz", many: "fl oz", g: FLOZ }, { id: "ml", one: "mL", many: "mL", g: 1 });
  return { type, units: U, pkg, pkgWord };
}

// alcohol: % by volume, grams of alcohol, US standard drinks (14 g), and calories (7 kcal/g alcohol + 4/g carbs) when the label has none
export function alcoholInfo(f, ml) {
  const type = kindOf(f), abv = f.alcohol > 0.5 ? f.alcohol : TYPICAL_ABV[type] || 0, grams = ml * abv / 100 * 0.789;
  const labKcal = f.lab && f.lab.kcal ? f.lab.kcal * ml / 100 : null, carbs = f.lab && f.lab.carb != null ? f.lab.carb * ml / 100 : (type === "beer" ? ml * 0.036 : type === "wine" ? ml * 0.015 : 0);
  return { abv, typical: !(f.alcohol > 0.5), grams, std: grams / 14, kcal: labKcal || grams * 7 + carbs * 4, carbs, estimated: !labKcal };
}

// the picker. Calls onChange({ g, label }) whenever the amount changes; returns { get }
export function portionPicker(box, f, onChange) {
  const { type, units, pkg, pkgWord } = unitsFor(f);
  const st = { u: units[0], n: 1, all: false };
  const draw = () => {
    box.innerHTML = `<div class="pp">
      <div class="pp-row"><button class="round" data-d="-1" aria-label="Less">${icon("minus", 18)}</button><input type="number" inputmode="decimal" id="ppn" value="${st.n}" min="0" step="${st.u.g < 5 ? 1 : 0.5}" ${st.all ? "disabled" : ""}><button class="round" data-d="1" aria-label="More">${icon("plus", 18)}</button>
        <select id="ppu" ${st.all ? "disabled" : ""}>${units.map((u, i) => `<option value="${i}"${u === st.u ? " selected" : ""}>${esc(st.n === 1 ? u.one : u.many)}</option>`).join("")}</select></div>
      ${st.u.note && !st.all ? `<p class="small muted">${esc(st.u.note)}</p>` : ""}
      ${pkg ? `<label class="chkrow"><input type="checkbox" id="ppall" ${st.all ? "checked" : ""}> I ${type === "food" ? "finished" : "drank"} the whole ${pkgWord}${pkg ? ` (${Math.round(pkg)} ${type === "food" ? "g" : "mL"})` : ""}</label>` : ""}
      <div class="pp-sum" id="pps"></div></div>`;
    $("#ppn", box).oninput = (e) => { st.n = Math.max(0, +e.target.value || 0); sum(); };
    $("#ppu", box).onchange = (e) => { st.u = units[+e.target.value]; st.n = st.u.id === "g" ? Math.round(f.servingG || 100) : st.u.id === "ml" ? 150 : st.u.id === "oz" || st.u.id === "floz" ? (type === "food" ? 1 : 5) : 1; draw(); };
    $$("[data-d]", box).forEach((b) => b.onclick = () => { const step = st.u.id === "g" || st.u.id === "ml" ? 10 : st.u.g < 15 ? 1 : 0.5; st.n = Math.max(0, Math.round((st.n + step * +b.dataset.d) * 100) / 100); $("#ppn", box).value = st.n; draw(); });
    const all = $("#ppall", box); if (all) all.onchange = () => { st.all = all.checked; draw(); };
    sum();
  };
  const grams = () => st.all ? pkg : st.n * st.u.g;
  const label = () => st.all ? `the whole ${pkgWord}` : `${st.n} ${st.n === 1 ? st.u.one : st.u.many}`;
  const sum = () => { const g = grams(), s = $("#pps", box), k = f.lab && f.lab.kcal != null ? f.lab.kcal * g / 100 : null, p = f.lab && f.lab.pro != null ? f.lab.pro * g / 100 : null;
    if (type === "wine" || type === "beer" || type === "spirit") { const a = alcoholInfo(f, g); s.innerHTML = `<b>${Math.round(a.kcal)} calories</b> · ${a.std.toFixed(1)} standard drink${Math.abs(a.std - 1) < 0.05 ? "" : "s"} · ${Math.round(g)} mL`; }
    else s.innerHTML = `${k != null ? `<b>${Math.round(k)} calories</b>` : "<b>calories not listed</b>"}${p != null ? ` · ${Math.round(p)} g protein` : ""} · ${Math.round(g)} ${type === "food" ? "g" : "mL"}`;
    onChange && onChange({ g, label: label() }); };
  draw();
  return { get: () => ({ g: grams(), label: label(), type }) };
}

// the panel shown for alcoholic drinks instead of a Nutrition Facts label
export function alcoholPanel(f) {
  const { type, units } = unitsFor(f), u = units[0], a = alcoholInfo(f, u.g), b = f.pkgG ? alcoholInfo(f, f.pkgG) : null;
  return `<div class="alc"><div class="alc-h">${icon(kindOf(f) === "beer" ? "beer" : "wine", 20)}<b>Alcohol facts</b></div>
    <div class="alc-g"><div><b>${a.abv.toFixed(a.abv % 1 ? 1 : 0)}%</b><span>alcohol by volume${a.typical ? " (typical)" : ""}</span></div><div><b>${Math.round(a.kcal)}</b><span>calories per ${esc(u.one)}</span></div><div><b>${a.std.toFixed(1)}</b><span>standard drinks per ${esc(u.one.split(" (")[0])}</span></div>${b ? `<div><b>${b.std.toFixed(1)}</b><span>standard drinks per bottle</span></div>` : ""}</div>
    <p class="small muted">A US standard drink is 14 g of alcohol. ${a.estimated ? "Calories worked out from the alcohol (7 per gram) and typical carbs, since the label doesn't list them." : "Calories from the product's label."} Alcohol calories count toward your day but give no protein.</p></div>`;
}
