// "How much did you have?" in the units people actually think in: pieces, cookies, chips, servings, cups, glasses,
// cans, ounces, or "I finished the whole bag". The grams are worked out from the package's own serving size.
// Drinks get drink units, and alcoholic drinks get glasses or shots with their alcohol and calories.
import { $, $$, esc } from "./core.js";
import { icon } from "./icons.js";

const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, half: 0.5 };
const frac = (s) => { s = s.trim().toLowerCase(); if (NUM[s] != null) return NUM[s]; const m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/); if (m) return +m[1] + m[2] / m[3]; const f = s.match(/^(\d+)\/(\d+)$/); if (f) return f[1] / f[2]; return parseFloat(s); };
const SING = (w) => /^(cookies|brownies|smoothies|pies|ties|veggies|hoagies)$/.test(w) ? w.slice(0, -1) : w.replace(/ies$/, "y").replace(/(ch|sh|x|s)es$/, "$1").replace(/([^s])s$/, "$1");
const PLUR = (w) => /(ch|sh|x|s)$/.test(w) ? w + "es" : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : w + "s";
const FLOZ = 29.5735;

// "12 pieces (40 g)", "2 cookies (29g)", "1/2 cup (130 g)", "17 chips (28 g)", "1 bar (40g)", "8 fl oz (240 mL)", and the other ways
// labels write it: "3 COOKIES", "28 g (about 7 pieces)", "2 slices | 56 g", "4 crackers/30g". g: the serving's grams, when the words don't say
const AMT = "((?:\\d+\\s+)?\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)";
const UNIT = /^(g|gr|grams?|grm|kg|mg|ml|mlt|cl|l|liters?|litres?|oz|onz|ounces?|lb|serving|servings|portions?|about|approx\.?)$/;
export function parseServing(txt, g0) {
  if (!txt) return null; const t = String(txt).replace(/[½]/g, " 1/2").replace(/[¼]/g, " 1/4").replace(/[¾]/g, " 3/4").replace(/[⅓]/g, " 1/3").replace(/[⅔]/g, " 2/3").trim();
  const w = t.match(/(\d+(?:[.,]\d+)?)\s*(g|gr|grams?|grm|ml|mlt)\b/i), g = w ? +w[1].replace(",", ".") : +g0 || 0; if (!(g > 0)) return null;
  const rx = new RegExp("(?:^|[\\s(,|/;=-])(?:about\\s+|approx\\.?\\s+|~\\s*)?" + AMT + "\\s*([a-z][a-z .'-]*?)\\s*(?=$|[(),|/;=]|\\d)", "gi"); let m;
  while ((m = rx.exec(t))) { const n = frac(m[1].replace(",", ".")), word = m[2].trim().toLowerCase().replace(/\s+(drained|prepared|dry|cooked|as packaged|unprepared|frozen)$/, "").replace(/[.\s-]+$/, ""); rx.lastIndex = m.index + Math.max(1, m[0].length - 1);
    if (n > 0 && word && !UNIT.test(word)) return { n, word, g, per: g / n }; }
  return null;
}

// what kind of thing is this? Wine labels often say only the grape ("Pinot Grigio"), and Open Food Facts may tag it in any
// language (fr:vins-blancs, de:weissweine) or not at all, so the name, the categories and the alcohol all count.
const WINE_RX = /\b(wine|wines|vino|vin|vinho|wein|champagne|prosecco|cava|cr[eé]mant|brut|spumante|lambrusco|sangria|chardonnay|sauvignon|pinot|grigio|gris|riesling|moscato|muscat|gew[uü]rztraminer|viognier|chenin|albari[nñ]o|verdejo|gr[uü]ner|vinho verde|semillon|merlot|cabernet|malbec|zinfandel|syrah|shiraz|grenache|tempranillo|sangiovese|chianti|barolo|rioja|bordeaux|burgundy|bourgogne|beaujolais|c[oô]tes|montepulciano|nebbiolo|carmen[eè]re|petite sirah|ros[eé]|blush|port|sherry|vermouth|marsala|madeira|sake|mead|white blend|red blend|cuv[eé]e)(?![a-z])/i;
const BEER_RX = /\b(beer|beers|lager|pilsner|pils|ale|ipa|stout|porter|hefeweizen|witbier|saison|kölsch|kolsch|bock|cider|hard seltzer|seltzer|shandy|radler)\b/i;
const SPIRIT_RX = /\b(vodka|whiskey|whisky|bourbon|scotch|rye whiskey|rum|tequila|mezcal|gin|liqueur|brandy|cognac|schnapps|absinthe|amaro|aperitif|bitters|soju|baijiu)\b/i;
const NOT_DRINK = /\b(vinegar|mustard|sauce|dressing|marinade|creamer|jelly|jam|gummies|candy|chips|glaze|reduction|cooking wine|wine-flavored)\b/i;
const NONALC = /\b(non[- ]?alcoholic|alcohol[- ]free|dealcoholi[sz]ed|0\.0%?|zero alcohol|n\/a beer)\b/i;
const DRINK_RX = /\b(wine|champagne|prosecco|cava|brut|beer|lager|ale|ipa|stout|cider|seltzer|soda|pop|cola|juice|water|lemonade|kombucha|coffee|cold brew|espresso|tea|milk|drink|smoothie|shake|vodka|whiskey|whisky|bourbon|rum|tequila|gin|liqueur|sake|spritz|cocktail|energy drink|sparkling|sports drink|electrolyte|nectar)\b/i;
// (Open Food Facts files nearly everything that grows under "plant-based foods AND BEVERAGES", so a bag of chips said "Log drink":
//  a category only makes something a drink when it's a drink itself. Words in a name come last: "milk chocolate", "tuna in water",
//  "pop tarts" and "root beer floats" are food)
const CAT_DRINK = /(^|[:-])(beverages?|drinks?|waters?|juices?|nectars?|sodas?|colas?|milks?|coffees?|teas?|kombuchas?|milk-substitutes|plant-based-milks|smoothies|lemonades|iced-teas|boissons?|getranke|getraenke|bebidas|bevande)(-with-.*|-and-beverages-preparations)?$/;
const CAT_NOT = /foods-and-(beverages|drinks)|condensed|evaporated|powder|dried|for-cooking|culinary/;
const CAT_FOOD = /(snacks?|cheeses?|meats?|hams?|sausages?|desserts?|confectioner|breads?|cereals?|biscuits?|cookies|crackers|chips|crisps|candies|chocolates?|sauces?|frozen|meals?|nuts|spreads?|seafood|fishes|pastas?|noodles|rices?|yogurts?|ice-creams?|condiments?|oils?|fats|soups?|canned|bars|legumes|seeds|cakes?|pastries|pies|doughs?|eggs?|fruits|vegetables|pizzas?|sandwich|sweeteners|syrups?|sugars|honeys|jams|popcorn|groceries|breakfasts)/;
const PIECE = /^(pieces?|slices?|cookies?|crackers?|chips?|crisps?|bars?|sticks?|wafers?|biscuits?|muffins?|bagels?|buns?|rolls?|tortillas?|patt(y|ies)|links?|strips?|nuggets?|eggs?|waffles?|pancakes?|pastr(y|ies)|squares?|cand(y|ies)|gummies|pretzels?|nuts?|almonds?|olives?|pickles?|spears?|mints?|wedges?|wings?|tenders?|fillets?|filets?|dumplings?|ravioli|meatballs?|cakes?|brownies?|donuts?|doughnuts?|pops?|sheets?|pieces? .*|slices? .*)$/;
const FOODNAME = /\b(chips?|crisps|candy|candies|cookies?|crackers?|bars?|gumm(y|ies)|chocolates?|cake|cakes|cheese|cheddar|bread|buns?|bagels?|muffins?|tarts?|corn|popcorn|pretzels?|nuts|almonds|cereal|granola|oats|oatmeal|pasta|noodles|soup|ramen|rice|beans|tuna|salmon|chicken|beef|pork|bacon|ham|turkey|sausages?|brats?|fish|shrimp|pizza|yogurt|ice cream|sorbet|pudding|pie|donuts?|brownies?|waffles?|pancakes?|syrup|creamer|honey|spread|butter|oil|dip|salsa|hummus|seasoning|powder|mix|chunks|slices|tidbits|fruit cup|peaches|pears|pineapple|mandarin|fruit cocktail|shrimp cocktail|batter|biscuits?|rolls?|floats?|pops|popsicles?|bites|snacks?|jerky|salad|bake)\b/i;
export function kindOf(f) {
  const tags = (f.cats || []).map((c) => String(c).toLowerCase()).concat(f.kind === "usda" && f.cat ? [String(f.cat).toLowerCase().replace(/\s+/g, "-")] : []), cats = tags.join(" "), name = ((f.brand || "") + " " + (f.name || "")).toLowerCase(), sv = parseServing(f.servingText, f.servingG);
  if (NOT_DRINK.test(name) || /vinegars|condiments|sauces|mustards/.test(cats)) return "food";
  const abv = f.alcohol || 0, solid = !!sv && PIECE.test(sv.word) || FOODNAME.test(f.name || ""), catDrink = tags.some((t) => CAT_DRINK.test(t) && !CAT_NOT.test(t));
  const nonAlc = NONALC.test(name) || /non-alcoholic|alcohol-free/.test(cats) || (abv > 0 && abv <= 0.5);
  const catWine = /(^|[\s:-])(wines?|vins|weine|vinos|vinhos|champagnes?|sparkling-wines?|prosecco|cava|sakes?|ciders?-and-perrys)(?![a-z])/.test(cats), catBeer = /(^|[\s:-])(beers|bieres|biere|ciders|hard-seltzers)(?![a-z])/.test(cats), catSpirit = /(^|[\s:-])(spirits|liqueurs|whiskies|vodkas|rums|gins|tequilas|brandies)(?![a-z])/.test(cats);
  const catFood = !catDrink && tags.some((t) => CAT_FOOD.test(t)), catAlc = /(^|[\s:])(..:)?alcoholic-beverages/.test(cats) || catWine || catBeer || catSpirit;
  if (solid && !(abv > 0.5 && catAlc)) { if (!(catDrink && !(sv && PIECE.test(sv.word)))) return "food"; }
  const alc = !nonAlc && (abv > 0.5 || catAlc || !catFood && !catDrink && (WINE_RX.test(name) || BEER_RX.test(name) || SPIRIT_RX.test(name)) && !/\b(root|ginger) (beer|ale)\b|\b(ginger ale|cream ale)\b/.test(name) || catDrink && !/\b(root|ginger) beer\b|\bginger ale\b/.test(name) && /\b(wine|lager|ipa|stout|vodka|whiskey|bourbon|tequila)\b/.test(name));
  if (alc) return catBeer || !catWine && !catSpirit && BEER_RX.test(name) ? "beer" : catSpirit || SPIRIT_RX.test(name) ? "spirit" : "wine";
  if (catDrink || nonAlc && !catFood) return "drink"; if (catFood || tags.length && !catWine) return "food";
  // (nothing filed about it: its name and its serving. A drink's serving is a volume, a food's is a weight)
  const vol = /\b(ml|mlt|fl\.? ?oz|cups?|bottles?|cans?|glass)\b/i.test(f.servingText || "") || f.unitQ === "ml" || f.unitQ === "l" || f.unitQ === "cl" || f.per === "100ml" || /\b\d+(\.\d+)?\s*(ml|l|cl|fl\.? ?oz)\b/i.test(f.qty || f.size || "");
  if (/\b(bottle|can|glass|fl\.? ?oz)\b/i.test(f.servingText || "") && /\d\s*ml\b/i.test(f.servingText || "")) return "drink";
  return (DRINK_RX.test(name) || /almondmilk|oatmilk|soymilk|gatorade|powerade|pepsi|coke\b|sprite/.test(name)) && (vol || !/\d\s*(g|grm)\b/i.test(f.servingText || "")) ? "drink" : "food";
}
const TYPICAL_ABV = { wine: 12, beer: 5, spirit: 40 };

// the units on offer, each with grams (ml for drinks) per unit
export function unitsFor(f) {
  const type = kindOf(f), U = [], sv = parseServing(f.servingText, f.servingG), pkg = f.pkgG || (f.servings && f.servingG ? f.servings * f.servingG : null);
  const pkgWord = type === "food" ? (/chips|crisps|cand|gumm|snack|jerky|popcorn|pretzel|nuts/i.test(f.name + (f.cats || []).join(" ")) ? "bag" : /cereal|cookie|cracker|pasta|bar/i.test(f.name) ? "box" : /yogurt|hummus|dip/i.test(f.name) ? "container" : "package") : type === "drink" ? (/can\b|soda|cola|seltzer/i.test(f.name) && pkg && pkg <= 400 ? "can" : "bottle") : "bottle";
  if (type === "wine") U.push({ id: "glass", one: "glass (5 fl oz)", many: "glasses (5 fl oz)", g: 5 * FLOZ });
  if (type === "beer") U.push({ id: "beer", one: "12 fl oz beer", many: "12 fl oz beers", g: 12 * FLOZ }, { id: "pint", one: "pint (16 fl oz)", many: "pints", g: 16 * FLOZ });
  if (type === "spirit") U.push({ id: "shot", one: "shot (1.5 fl oz)", many: "shots (1.5 fl oz)", g: 1.5 * FLOZ });
  if (sv) { const w = SING(sv.word.replace(/^(fl\.? ?oz)$/, "fl oz")); if (!/fl oz/.test(w)) U.push({ id: "piece", one: w, many: PLUR(w), g: sv.per, note: `${sv.n % 1 ? sv.n : Math.round(sv.n)} ${sv.n === 1 ? w : PLUR(w)} = 1 serving` }); }
  if (f.servingG && type !== "wine" && type !== "spirit") U.push({ id: "serving", one: "serving", many: "servings", g: f.servingG, note: f.servingText ? `1 serving = ${f.servingText}` : "" });
  if (type === "drink") U.push({ id: "cup", one: "cup (8 fl oz)", many: "cups (8 fl oz)", g: 8 * FLOZ }, ...(pkgWord === "can" ? [] : [{ id: "can", one: "12 fl oz can", many: "12 fl oz cans", g: 12 * FLOZ }]));
  for (const [d, g] of (f.portions || []).slice(0, 4)) if (!U.find((u) => Math.abs(u.g - g) < 0.5)) U.push({ id: "p" + U.length, one: d, many: d, g, fixed: true });
  if (type === "food") U.push({ id: "g", one: "gram", many: "grams", g: 1 }, { id: "oz", one: "ounce", many: "ounces", g: 28.3495 });
  else U.push({ id: "floz", one: "fl oz", many: "fl oz", g: FLOZ }, { id: "ml", one: "mL", many: "mL", g: 1 });
  // (the way the label counts it comes first — pieces, slices, cookies — and "serving" is always the second choice)
  const si = U.findIndex((u) => u.id === "serving"); if (si > 1) U.splice(1, 0, U.splice(si, 1)[0]); else if (si === 0 && U[1] && U[1].fixed && PIECE.test(String(U[1].one).replace(/^[\d./ ]+/, "").split(/[ ,(]/)[0].toLowerCase())) U.unshift(U.splice(1, 1)[0]);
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
  const u0 = units[0], n0 = u0.id === "piece" && f.servingG ? Math.round(f.servingG / u0.g * 100) / 100 : 1;      // (it opens on what the label calls one serving: 15 chips, 3 cookies, 1 slice)
  const st = { u: u0, n: n0 > 0 ? n0 : 1, all: false };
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
