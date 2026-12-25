// "What's in my fridge?" from one photo, entirely on the phone. Four readers, combined, and every find is outlined on the photo:
//  1. an object detector (COCO-SSD, TensorFlow.js) finds produce it knows by sight (bananas, apples, oranges, broccoli, carrots, pizza…)
//     and, just as useful, containers: bottles, jars, cups and bowls. Those get a "What's this?" with guesses from their color and shape.
//  2. color regions: anything colorful that stands out from a white or gray fridge wall gets outlined as "maybe food" for you to name
//  3. text reading (Tesseract) finds names printed on packages ("Greek yogurt", "hummus", "Oreo") and where they are
//  4. a barcode reader picks up any UPC in the picture and looks it up
// What you name is remembered (by color and shape), so the next scan of your fridge guesses better. Nothing is added without your tap.
import { CATALOG, BRANDS, S, save } from "./core.js";
import { ocr } from "./receipt.js";
import { barcodesInImage } from "./scanner.js";
import { offProduct, offSearch } from "./food.js";

const load = (src) => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
let model = null;
async function detector() { if (model) return model; await load("vendor/tf/tf.min.js"); await load("vendor/coco-ssd/coco-ssd.min.js"); model = await window.cocoSsd.load({ modelUrl: "vendor/coco-ssd/model.json" }); return model; }
const SEEN = { banana: "banana", apple: "apple", orange: "orange", broccoli: "broccoli", carrot: "carrot", pizza: "frozenpizza" };
const SEEN_OTHER = { sandwich: "Sandwich", "hot dog": "Hot dogs", donut: "Donuts", cake: "Cake" };
const CONTAINER = { bottle: "bottle", "wine glass": "glass", cup: "cup", bowl: "bowl", vase: "bottle" };

// words printed on packages -> catalog items (longest phrase wins)
const PHRASES = [["greek yogurt", "greekyogurt"], ["yogurt", "greekyogurt"], ["almond milk", "almondmilk"], ["almondmilk", "almondmilk"], ["whole milk", "wholemilk"], ["2% milk", "milk"], ["reduced fat milk", "milk"], ["milk", "milk"],
  ["cottage cheese", "cottagecheese"], ["cream cheese", "creamcheese"], ["sour cream", "sourcream"], ["cheddar", "cheddar"], ["mozzarella", "mozzarella"], ["parmesan", "parmesan"], ["butter", "butter"], ["peanut butter", "peanutbutter"],
  ["eggs", "eggs"], ["tofu", "tofu"], ["hummus", "hummus"], ["salsa", "salsa"], ["ketchup", "ketchup"], ["mustard", "mustard"], ["mayonnaise", "mayo"], ["mayo", "mayo"], ["orange juice", "orangejuice"],
  ["tortillas", "tortilla"], ["tortilla chips", "chips"], ["bagels", "bagel"], ["whole wheat", "bread"], ["bread", "bread"], ["brown rice", "brownrice"], ["rice", "rice"], ["spaghetti", "pasta"], ["penne", "penne"], ["pasta sauce", "marinara"], ["marinara", "marinara"],
  ["oats", "oats"], ["oatmeal", "oats"], ["quinoa", "quinoa"], ["panko", "breadcrumbs"], ["bread crumbs", "breadcrumbs"], ["breadcrumbs", "breadcrumbs"], ["flour", "flour"], ["olive oil", "oliveoil"], ["canola oil", "vegoil"], ["vegetable oil", "vegoil"],
  ["soy sauce", "soysauce"], ["black beans", "blackbeans"], ["chickpeas", "chickpeas"], ["garbanzo", "chickpeas"], ["lentils", "lentils"], ["crushed tomatoes", "crushedtomato"], ["chicken broth", "broth"], ["vegetable broth", "vegbroth"], ["broth", "broth"],
  ["almonds", "almonds"], ["honey", "honey"], ["maple syrup", "maple"], ["chili powder", "chilipowder"], ["curry powder", "currypowder"], ["coconut milk", "coconutmilk"], ["granola", "granola"], ["chia", "chiaseeds"], ["whey", "proteinpowder"], ["protein powder", "proteinpowder"],
  ["preserves", "jam"], ["jam", "jam"], ["sugar", "sugar"], ["ice cream", "icecream"], ["popcorn", "popcorn"], ["dark chocolate", "darkchoc"], ["sandwich cookies", "cookies"], ["cola", "cola"], ["sparkling water", "sparkling"], ["seltzer", "sparkling"],
  ["coffee", "coffee"], ["jerky", "jerky"], ["bacon", "bacon"], ["turkey breast", "turkeydeli"], ["ground beef", "groundbeef"], ["ground turkey", "groundturkey"], ["chicken breast", "chickenbreast"], ["chicken thighs", "chickenthigh"], ["salmon", "salmon"],
  ["shrimp", "shrimp"], ["tuna", "tuna"], ["spinach", "spinach"], ["kale", "kale"], ["romaine", "lettuce"], ["lettuce", "lettuce"], ["mushrooms", "mushroom"], ["blueberries", "blueberry"], ["strawberries", "strawberry"], ["grapes", "grapes"],
  ["mixed vegetables", "frozenveg"], ["peas", "frozenpeas"], ["fries", "frozenfries"], ["pizza", "frozenpizza"], ["avocado", "avocado"], ["lemons", "lemon"], ["limes", "lime"]].sort((a, b) => b[0].length - a[0].length);

// ---------------------------------------------------------------- reading names on packages
// Fuzzy: OCR drops or swaps letters ("KETCHIP", "BARBECU", "WIENER5"), so long words may differ by a letter or two,
// and words OCR ran together ("BBQSAUCE") still match. Longest phrases win; each word is used once.
function lev(a, b, max) { if (Math.abs(a.length - b.length) > max) return max + 1; let prev = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; let best = i; for (let k = 1; k <= b.length; k++) { cur[k] = Math.min(prev[k] + 1, cur[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); if (cur[k] < best) best = cur[k]; } if (best > max) return max + 1; prev = cur; } return prev[b.length]; }
const near = (tok, w) => { if (tok === w) return true; const L = w.length; if (L < 4) return false; const fix = tok.replace(/0/g, "o").replace(/1/g, "l").replace(/5/g, "s").replace(/8/g, "b"); if (fix === w) return true;
  // short words must be exact (one wrong letter turns "jelly" into "belly"); longer ones may be off by one, very long by two
  const m = L >= 9 ? 2 : L >= 6 ? 1 : 0; return (m && lev(fix, w, m) <= m) || (L >= 7 && fix.length >= L - 1 && w.startsWith(fix)) || (L >= 6 && fix.startsWith(w) && fix.length <= L + 3) || (L >= 4 && fix === w + "s"); };
// brands that tell you what's inside (used when the label's own words aren't readable). sure: safe to use on a whole-fridge photo
const BRAND_FOOD = [["sweet baby ray", "BBQ sauce", 1], ["stubbs", "BBQ sauce", 1], ["kc masterpiece", "BBQ sauce", 1], ["bulls eye", "BBQ sauce", 1], ["heinz", "Ketchup", 0], ["hunts", "Ketchup", 0], ["frenchs", "Yellow mustard", 0], ["grey poupon", "Dijon mustard", 1],
  ["hellmanns", "Mayonnaise", 1], ["best foods", "Mayonnaise", 1], ["dukes", "Mayonnaise", 0], ["miracle whip", "Mayonnaise", 1], ["franks redhot", "Hot sauce", 1], ["redhot", "Hot sauce", 1], ["cholula", "Hot sauce", 1], ["tapatio", "Hot sauce", 1], ["valentina", "Hot sauce", 1], ["huy fong", "Sriracha", 1],
  ["hidden valley", "Ranch dressing", 1], ["kikkoman", "Soy sauce", 1], ["la choy", "Soy sauce", 0], ["lea perrins", "Worcestershire sauce", 1], ["oscar mayer", "Hot dogs", 0], ["ball park", "Hot dogs", 1], ["nathans", "Hot dogs", 1], ["hebrew national", "Hot dogs", 1], ["bar s", "Hot dogs", 0],
  ["hillshire", "Sausage", 0], ["johnsonville", "Sausage", 1], ["jimmy dean", "Sausage", 0], ["smithfield", "Bacon", 0], ["hormel", "Bacon", 0], ["philadelphia", "Cream cheese", 1], ["kraft singles", "Sliced cheese", 1], ["velveeta", "Sliced cheese", 1], ["tillamook", "Cheddar cheese", 0], ["cabot", "Cheddar cheese", 0],
  ["chobani", "Greek yogurt", 1], ["fage", "Greek yogurt", 1], ["oikos", "Greek yogurt", 1], ["yoplait", "Yogurt cups", 1], ["dannon", "Yogurt cups", 0], ["activia", "Yogurt cups", 1], ["daisy", "Sour cream", 0], ["breakstone", "Sour cream", 0], ["land o lakes", "Butter", 0], ["kerrygold", "Butter", 0], ["country crock", "Butter", 1],
  ["tropicana", "Orange juice", 1], ["simply orange", "Orange juice", 1], ["minute maid", "Orange juice", 0], ["florida natural", "Orange juice", 1], ["martinelli", "Apple cider", 1], ["motts", "Apple juice", 1], ["ocean spray", "Cranberry juice", 1], ["silk", "Almond milk", 0], ["almond breeze", "Almond milk", 1],
  ["oatly", "Oat milk", 1], ["planet oat", "Oat milk", 1], ["fairlife", "Milk", 1], ["horizon", "Milk", 0], ["coffee mate", "Coffee creamer", 1], ["international delight", "Coffee creamer", 1], ["coca cola", "Cola", 1], ["pepsi", "Cola", 1], ["la croix", "Sparkling water", 1], ["lacroix", "Sparkling water", 1], ["bubly", "Sparkling water", 1], ["polar", "Sparkling water", 0],
  ["gatorade", "Sports drink", 1], ["powerade", "Sports drink", 1], ["red bull", "Energy drink", 1], ["celsius", "Energy drink", 1], ["smuckers", "Strawberry jam", 0], ["welchs", "Grape jelly", 0], ["jif", "Peanut butter", 1], ["skippy", "Peanut butter", 1], ["peter pan", "Peanut butter", 1], ["nutella", "Nutella", 1],
  ["sabra", "Hummus", 1], ["tostitos", "Salsa", 0], ["pace", "Salsa", 0], ["prego", "Marinara sauce", 1], ["raos", "Marinara sauce", 1], ["ragu", "Marinara sauce", 1], ["bertolli", "Marinara sauce", 0], ["vlasic", "Pickles", 1], ["claussen", "Pickles", 1], ["mt olive", "Pickles", 1], ["wholly", "Guacamole", 0],
  ["eggland", "Eggs", 1], ["pete and gerry", "Eggs", 1], ["vital farms", "Eggs", 1], ["eggo", "Waffles", 1], ["thomas", "Bagels", 0], ["daves killer", "Bread", 1], ["sara lee", "Bread", 0], ["pepperidge", "Bread", 0], ["wonder", "Bread", 0], ["mission", "Tortillas", 0], ["guerrero", "Tortillas", 1],
  ["perdue", "Chicken breast", 0], ["tyson", "Chicken breast", 0], ["foster farms", "Chicken breast", 0], ["butterball", "Sliced turkey", 0], ["boars head", "Sliced turkey", 0], ["dietz", "Sliced turkey", 0], ["hersheys syrup", "Chocolate syrup", 1], ["hersheys", "Chocolate syrup", 0], ["nesquik", "Chocolate syrup", 0], ["smuckers magic", "Chocolate syrup", 1], ["ben jerry", "Ice cream", 1], ["haagen", "Ice cream", 1], ["breyers", "Ice cream", 1], ["talenti", "Ice cream", 1],
  ["digiorno", "Frozen pizza", 1], ["red baron", "Frozen pizza", 1], ["totinos", "Frozen pizza", 1], ["birds eye", "Frozen vegetables", 1], ["green giant", "Frozen vegetables", 0], ["ore ida", "Frozen fries", 1], ["barilla", "Pasta", 1], ["kraft mac", "Pasta", 1], ["quaker", "Oats", 0], ["cheerios", "Cereal", 1], ["frosted flakes", "Cereal", 1]];
let DICT_ = null; const dict = () => DICT_ || (DICT_ = (() => { const d = [];
  for (const [ph, id] of PHRASES) d.push({ w: ph.split(" "), id, kind: "food" });
  for (const [w, name] of LABEL_WORDS) d.push({ w: w.trim().split(" "), name, kind: "food" });
  for (const [ph, name, sure] of BRAND_FOOD) d.push({ w: ph.split(" "), name, kind: "brand", sure: !!sure });
  return d.sort((a, b) => b.w.join(" ").length - a.w.join(" ").length); })());
function hits(tokens) {
  const used = new Array(tokens.length).fill(false), out = [];
  for (const e of dict()) { const n = e.w.length;
    for (let i = 0; i < tokens.length; i++) { if (used[i]) continue;
      let ok = i + n <= tokens.length && e.w.every((w, k) => !used[i + k] && near(tokens[i + k], w)), span = n;
      // in a two-word phrase one word may be a letter off ("grape jely") if the other is exact
      if (!ok && n > 1 && i + n <= tokens.length && e.w.some((w, k) => tokens[i + k] === w) && e.w.every((w, k) => !used[i + k] && (near(tokens[i + k], w) || (w.length >= 5 && lev(tokens[i + k], w, 1) <= 1)))) ok = true;
      if (!ok && n > 1 && e.w.join("").length >= 6 && near(tokens[i], e.w.join(""))) { ok = true; span = 1; }      // "bbqsauce"
      if (ok) { for (let k = 0; k < span; k++) used[i + k] = true; out.push(Object.assign({ at: i }, e)); } } }
  return out;
}
const itemOf = (e) => { if (e.id) { const p = CATALOG.find((x) => x.id === e.id); return { id: e.id, name: p.name, ph: e.w.join(" ") }; } const v = VOCAB.find((x) => x[0] === e.name); return { id: v && v[1] ? v[1] : slugId(e.name), name: e.name, ph: e.w.join(" ") }; };
// text: what OCR read. one: true when the text comes from one package (a cropped box), so a brand alone can name it
export function itemsInText(text, one = false) {
  const t = " " + text.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9% ]+/g, " ").replace(/\s+/g, " ") + " ", out = new Map();
  const tokens = t.trim().split(" ").filter(Boolean), hs = hits(tokens), foods = hs.filter((h) => h.kind === "food");
  // words that name a food together even when they aren't side by side ("Syrup ... Genuine Chocolate Flavor")
  for (const [need, name] of [[["chocolate", "syrup"], "Chocolate syrup"], [["chocolate", "sauce"], "Chocolate syrup"], [["hot", "dogs"], "Hot dogs"], [["grape", "jelly"], "Grape jelly"], [["peanut", "butter"], "Peanut butter"], [["barbecue", "sauce"], "BBQ sauce"]])
    if (need.every((w) => tokens.some((x) => near(x, w))) && !foods.some((h) => (h.name || "") === name || (h.id && itemOf(h).name === name))) foods.push({ w: need, name, kind: "food" });
  // a product the app knows by brand: the brand AND one of its own words must be on the label ("Chobani" + "greek")
  const best = new Map();
  for (const b of BRANDS) { const bw = (b.brand || "").toLowerCase().replace(/['’]/g, "").split(/[ ,]/)[0]; if (bw.length < 4 || !tokens.some((x) => near(x, bw))) continue;
    const bws = b.brand.toLowerCase().replace(/['’]/g, "").split(/[ ,]+/), own = b.name.toLowerCase().replace(/['’]/g, "").replace(/[^a-z ]/g, " ").split(" ").filter((w) => w.length >= 4 && !bws.some((x) => near(w, x) || near(x, w))), n = own.filter((w) => tokens.some((x) => near(x, w))).length;
    if ((n >= 2 || n / Math.max(1, own.length) >= 0.5) && (!best.has(bw) || n > best.get(bw).n)) best.set(bw, { b, n }); }
  for (const [bw, { b }] of best) { const nm = (b.name.toLowerCase().startsWith(b.brand.toLowerCase()) ? b.name : b.brand + " " + b.name).replace(/,?\s*(value|family|club|party) (pack|size)\b.*$/i, "").replace(/,\s*/g, " "); out.set(b.id, { id: b.id, name: nm, src: "label", ph: bw }); }
  for (const h of foods) { const it = itemOf(h); if ([...out.values()].some((x) => x.name === it.name || x.name.toLowerCase().includes(h.w.join(" ")))) continue; out.set(it.id, Object.assign(it, { src: "label" })); }
  // a brand alone: only when it's the whole story for one package, or a brand that only makes one kind of food
  for (const h of hs.filter((h) => h.kind === "brand")) { if (one ? foods.length : !h.sure) continue; if ([...out.values()].some((x) => x.ph === h.w[0] || x.name.toLowerCase().startsWith(h.w[0]))) continue; const it = itemOf(h); if (![...out.values()].some((x) => x.name === it.name)) out.set(it.id, Object.assign(it, { src: "label", brand: h.w.join(" ") })); }
  return [...out.values()];
}
export const slugId = (name) => "x:" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const LABEL_WORDS = [["bbq", "BBQ sauce"], ["barbecue", "BBQ sauce"], ["barbeque", "BBQ sauce"], ["sriracha", "Sriracha"], ["hot sauce", "Hot sauce"], ["tabasco", "Hot sauce"], ["buffalo", "Hot sauce"], ["ranch", "Ranch dressing"], ["caesar", "Caesar dressing"], ["italian dressing", "Italian dressing"],
  ["vinaigrette", "Balsamic vinaigrette"], ["teriyaki", "Teriyaki sauce"], ["worcestershire", "Worcestershire sauce"], ["pesto", "Pesto"], ["alfredo", "Alfredo sauce"], ["nutella", "Nutella"], ["hazelnut spread", "Nutella"], ["grape jelly", "Grape jelly"], ["jelly", "Grape jelly"],
  ["pickle", "Pickles"], ["dill", "Pickles"], ["olives", "Olives"], ["jalape", "Jalapeños"], ["guacamole", "Guacamole"], ["apple cider", "Apple cider"], ["cider", "Apple cider"], ["apple juice", "Apple juice"], ["lemonade", "Lemonade"], ["iced tea", "Iced tea"], ["cranberry", "Cranberry juice"],
  ["kombucha", "Kombucha"], ["creamer", "Coffee creamer"], ["heavy cream", "Heavy cream"], ["whipping cream", "Heavy cream"], ["oat milk", "Oat milk"], ["oatmilk", "Oat milk"], ["string cheese", "String cheese"], ["sausage", "Sausage"], ["bratwurst", "Sausage"], ["franks", "Hot dogs"], ["hot dogs", "Hot dogs"], ["hot dog", "Hot dogs"], ["wieners", "Hot dogs"], ["wiener", "Hot dogs"], ["frankfurters", "Hot dogs"], ["barbecue sauce", "BBQ sauce"], ["bbq sauce", "BBQ sauce"], ["hickory", "BBQ sauce"],
  ["tomato ketchup", "Ketchup"], ["catsup", "Ketchup"], ["salad dressing", "Italian dressing"], ["maple syrup", "Maple syrup"], ["pancake syrup", "Maple syrup"], ["waffles", "Waffles"], ["leftover", "Leftovers"], ["kimchi", "Kimchi"], ["sauerkraut", "Sauerkraut"], ["tahini", "Tahini"], ["horseradish", "Horseradish"], ["relish", "Relish"], ["cocktail sauce", "Cocktail sauce"], ["tartar", "Tartar sauce"], ["applesauce", "Applesauce"], ["cool whip", "Whipped topping"], ["whipped", "Whipped topping"],
  ["ham ", "Ham"], ["rotisserie", "Rotisserie chicken"], ["cereal", "Cereal"], ["crackers", "Crackers"], ["chocolate syrup", "Chocolate syrup"], ["chocolate sauce", "Chocolate syrup"], ["fudge", "Chocolate syrup"], ["caramel", "Caramel sauce"], ["gatorade", "Sports drink"], ["powerade", "Sports drink"], ["red bull", "Energy drink"], ["monster", "Energy drink"]];


// ---------------------------------------------------------------- what a box could be
// Everyday fridge and pantry foods: [name, catalog id or null]. Used for guesses and the "What is it?" dropdown.
export const VOCAB = [["BBQ sauce"], ["Ketchup", "ketchup"], ["Hot sauce"], ["Sriracha"], ["Soy sauce", "soysauce"], ["Teriyaki sauce"], ["Worcestershire sauce"], ["Yellow mustard", "mustard"], ["Dijon mustard"], ["Mayonnaise", "mayo"],
  ["Ranch dressing"], ["Italian dressing"], ["Caesar dressing"], ["Balsamic vinaigrette"], ["Salsa", "salsa"], ["Marinara sauce", "marinara"], ["Pesto"], ["Alfredo sauce"], ["Maple syrup", "maple"], ["Honey", "honey"], ["Chocolate syrup"],
  ["Peanut butter", "peanutbutter"], ["Strawberry jam", "jam"], ["Grape jelly"], ["Nutella"], ["Pickles"], ["Olives"], ["Jalapeños"], ["Hummus", "hummus"], ["Guacamole"], ["Sour cream", "sourcream"], ["Cream cheese", "creamcheese"],
  ["Milk", "milk"], ["Whole milk", "wholemilk"], ["Almond milk", "almondmilk"], ["Oat milk"], ["Coffee creamer"], ["Heavy cream"], ["Orange juice", "orangejuice"], ["Apple juice"], ["Apple cider"], ["Lemonade"], ["Iced tea"], ["Cranberry juice"],
  ["Cola", "cola"], ["Sparkling water", "sparkling"], ["Water bottle"], ["Sports drink"], ["Energy drink"], ["Kombucha"], ["Beer"], ["White wine"], ["Red wine"], ["Champagne"],
  ["Eggs", "eggs"], ["Butter", "butter"], ["Cheddar cheese", "cheddar"], ["Shredded mozzarella", "mozzarella"], ["Parmesan", "parmesan"], ["Sliced cheese"], ["String cheese"], ["Greek yogurt", "greekyogurt"], ["Yogurt cups"], ["Cottage cheese", "cottagecheese"], ["Tofu", "tofu"],
  ["Chicken breast", "chickenbreast"], ["Chicken thighs", "chickenthigh"], ["Rotisserie chicken"], ["Ground beef", "groundbeef"], ["Ground turkey", "groundturkey"], ["Steak", "steak"], ["Pork chops", "porkchop"], ["Bacon", "bacon"], ["Sausage"], ["Hot dogs"], ["Ham"], ["Sliced turkey", "turkeydeli"], ["Salmon", "salmon"], ["Shrimp", "shrimp"], ["Leftovers"],
  ["Apples", "apple"], ["Bananas", "banana"], ["Oranges", "orange"], ["Grapes", "grapes"], ["Strawberries", "strawberry"], ["Blueberries", "blueberry"], ["Lemons", "lemon"], ["Limes", "lime"], ["Avocados", "avocado"], ["Pineapple", "pineapple"], ["Watermelon"], ["Peaches"],
  ["Tomatoes", "tomato"], ["Onions", "onion"], ["Garlic", "garlic"], ["Potatoes", "potato"], ["Sweet potatoes", "sweetpotato"], ["Carrots", "carrot"], ["Broccoli", "broccoli"], ["Spinach", "spinach"], ["Lettuce", "lettuce"], ["Kale", "kale"], ["Cabbage", "cabbage"], ["Celery", "celery"],
  ["Bell peppers", "bellpepper"], ["Cucumbers", "cucumber"], ["Zucchini", "zucchini"], ["Mushrooms", "mushroom"], ["Cilantro", "cilantro"], ["Green onions", "greenonion"], ["Corn", "corn"], ["Green beans"], ["Asparagus"], ["Cauliflower"],
  ["Bread", "bread"], ["Tortillas", "tortilla"], ["Bagels", "bagel"], ["Rice", "rice"], ["Pasta", "pasta"], ["Oats", "oats"], ["Cereal"], ["Granola", "granola"], ["Chips", "chips"], ["Crackers"], ["Cookies", "cookies"], ["Popcorn", "popcorn"],
  ["Ice cream", "icecream"], ["Frozen pizza", "frozenpizza"], ["Frozen vegetables", "frozenveg"], ["Frozen fries", "frozenfries"], ["Frozen berries", "frozenberries"], ["Canned tuna", "tuna"], ["Black beans", "blackbeans"], ["Chickpeas", "chickpeas"], ["Chicken broth", "broth"], ["Olive oil", "oliveoil"], ["Coffee", "coffee"], ["Waffles"], ["Relish"], ["Applesauce"], ["Whipped topping"], ["Kimchi"], ["Sauerkraut"], ["Tahini"], ["Horseradish"], ["Cocktail sauce"], ["Tartar sauce"], ["Dijon mustard"], ["Sliced cheese"], ["Hot dog buns"], ["Hamburger buns"], ["Lunch meat"], ["Pepperoni"], ["Salami"], ["Bagged salad"], ["Baby carrots"], ["Cherry tomatoes"], ["Fruit cups"], ["Pudding cups"], ["Frozen waffles"], ["Frozen burritos"], ["Chicken nuggets"], ["Fish sticks"]];
const V = (n) => { const v = VOCAB.find((x) => x[0] === n); return { name: n, id: (v && v[1]) || null }; };
// colors a box can be, from the middle of the box
export function colorName([h, s, v]) {
  if (v < 0.18) return "dark"; if (s < 0.14) return v > 0.72 ? "white" : "gray";
  if (s < 0.3 && v > 0.55 && h > 20 && h < 60) return "beige";
  if (h < 14 || h >= 340) return v < 0.45 ? "brown" : "red"; if (h < 40) return v < 0.55 ? "brown" : s > 0.55 ? "orange" : "amber";
  if (h < 68) return "yellow"; if (h < 165) return "green"; if (h < 255) return "blue"; return "purple";
}
// what a container of that shape and color usually holds, most likely first
const BY_SHAPE = {
  bottle: { red: ["Ketchup", "Hot sauce", "Sriracha", "Cranberry juice", "Red wine", "Sports drink"], brown: ["BBQ sauce", "Soy sauce", "Teriyaki sauce", "Worcestershire sauce", "Maple syrup", "Iced tea", "Cola"], dark: ["Soy sauce", "Cola", "Red wine", "Balsamic vinaigrette", "Worcestershire sauce"],
    amber: ["Apple cider", "Apple juice", "Maple syrup", "Honey", "Beer", "Iced tea"], orange: ["Orange juice", "Sports drink", "Hot sauce", "Italian dressing"], yellow: ["Yellow mustard", "Lemonade", "White wine", "Champagne", "Apple juice"],
    white: ["Milk", "Ranch dressing", "Coffee creamer", "Almond milk", "Caesar dressing", "Mayonnaise"], beige: ["Coffee creamer", "Oat milk", "Ranch dressing", "Caesar dressing", "Almond milk"], gray: ["Water bottle", "Sparkling water", "Milk", "White wine"],
    green: ["Sparkling water", "White wine", "Beer", "Sports drink", "Pesto", "Olive oil"], blue: ["Sports drink", "Water bottle", "Sparkling water", "Milk"], purple: ["Grape jelly", "Sports drink", "Red wine", "Kombucha"] },
  jar: { red: ["Salsa", "Marinara sauce", "Strawberry jam", "Ketchup", "Hot sauce"], brown: ["Peanut butter", "Nutella", "BBQ sauce", "Honey"], dark: ["Nutella", "Olives", "Soy sauce"], amber: ["Honey", "Peanut butter", "Maple syrup", "Apple cider"],
    orange: ["Salsa", "Hummus", "Cheddar cheese"], yellow: ["Butter", "Yellow mustard", "Pickles", "Mayonnaise"], white: ["Mayonnaise", "Greek yogurt", "Sour cream", "Cream cheese", "Cottage cheese", "Yogurt cups"], beige: ["Hummus", "Peanut butter", "Mayonnaise", "Alfredo sauce"],
    gray: ["Leftovers", "Greek yogurt", "Sour cream"], green: ["Pickles", "Pesto", "Jalapeños", "Guacamole", "Olives"], blue: ["Greek yogurt", "Yogurt cups", "Cottage cheese"], purple: ["Grape jelly", "Strawberry jam"] },
  thing: { red: ["Tomatoes", "Strawberries", "Apples", "Bell peppers", "Steak", "Ground beef"], orange: ["Carrots", "Oranges", "Cheddar cheese", "Sweet potatoes", "Salmon"], amber: ["Bread", "Potatoes", "Onions", "Chicken breast", "Bagels"], yellow: ["Bananas", "Lemons", "Butter", "Corn", "Bell peppers", "Pineapple"],
    green: ["Broccoli", "Lettuce", "Spinach", "Cucumbers", "Bell peppers", "Green onions", "Limes", "Avocados", "Kale", "Zucchini"], brown: ["Bread", "Potatoes", "Mushrooms", "Onions", "Steak", "Bagels"], dark: ["Avocados", "Leftovers", "Blueberries"],
    purple: ["Grapes", "Cabbage", "Onions", "Blueberries"], blue: ["Blueberries", "Yogurt cups"], white: ["Eggs", "Cauliflower", "Garlic", "Tofu", "Chicken breast", "Leftovers"], beige: ["Bread", "Chicken breast", "Tortillas", "Potatoes", "Hummus", "Eggs"], gray: ["Leftovers", "Eggs"] } };
function hsv(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; }
// average color of the middle of a box, ignoring near-white glare
function boxColor(cx, b, sc) {
  const x = Math.max(0, Math.round((b.x + b.w * 0.25) * sc)), y = Math.max(0, Math.round((b.y + b.h * 0.25) * sc)), w = Math.max(1, Math.round(b.w * 0.5 * sc)), h = Math.max(1, Math.round(b.h * 0.5 * sc));
  const d = cx.getImageData(x, y, w, h).data; let r = 0, g = 0, bl = 0, n = 0, r2 = 0, g2 = 0, b2 = 0, n2 = 0;
  for (let i = 0; i < d.length; i += 4) { r2 += d[i]; g2 += d[i + 1]; b2 += d[i + 2]; n2++; if (d[i] > 235 && d[i + 1] > 235 && d[i + 2] > 235) continue; r += d[i]; g += d[i + 1]; bl += d[i + 2]; n++; }
  return n > n2 * 0.25 ? hsv(r / n, g / n, bl / n) : hsv(r2 / n2, g2 / n2, b2 / n2);
}
// features used to remember what you named things: hue (as a point on a circle), saturation, brightness, shape
const feat = (c, b) => [Math.cos(c[0] * Math.PI / 180) * c[1], Math.sin(c[0] * Math.PI / 180) * c[1], c[2], Math.min(3, b.h / b.w) / 3];
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
function remembered(f, shape) {
  const mem = (S.visionMem || []).filter((m) => m.shape === shape).map((m) => ({ m, d: dist(m.f, f) })).filter((x) => x.d < 0.16).sort((a, b) => a.d - b.d);
  const out = []; for (const { m } of mem) if (!out.find((o) => o.name === m.name)) out.push({ name: m.name, id: m.id, mine: true }); return out.slice(0, 3);
}
export function remember(box) {
  if (!box.f || !box.name) return; S.visionMem = (S.visionMem || []).filter((m) => !(m.name === box.name && dist(m.f, box.f) < 0.05));
  S.visionMem.push({ f: box.f, shape: box.shape, name: box.name, id: box.id || null }); if (S.visionMem.length > 300) S.visionMem.shift(); save();
}
function guessesFor(b) {
  const list = (BY_SHAPE[b.shape] || BY_SHAPE.thing)[b.color] || [];
  const mine = remembered(b.f, b.shape), out = [...mine];
  for (const n of list) if (!out.find((o) => o.name === n)) out.push(V(n));
  return out.slice(0, 7);
}
const iou = (a, b) => { const x0 = Math.max(a.x, b.x), y0 = Math.max(a.y, b.y), x1 = Math.min(a.x + a.w, b.x + b.w), y1 = Math.min(a.y + a.h, b.y + b.h); const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0); return i / Math.min(a.w * a.h, b.w * b.h); };

// colorful areas that stand out from a white or gray fridge wall, as boxes (in the small picture's pixels)
function colorRegions(cx, w, h) {
  const d = cx.getImageData(0, 0, w, h).data, G = 6, gw = Math.ceil(w / G), gh = Math.ceil(h / G), m = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let n = 0, k = 0;
    for (let y = gy * G; y < Math.min(h, gy * G + G); y++) for (let x = gx * G; x < Math.min(w, gx * G + G); x++) { const i = (y * w + x) * 4, c = hsv(d[i], d[i + 1], d[i + 2]); k++; if (c[1] > 0.38 && c[2] > 0.22) n++; }
    m[gy * gw + gx] = n > k * 0.5 ? 1 : 0; }
  const seen = new Uint8Array(m.length), out = [];
  for (let i = 0; i < m.length; i++) { if (!m[i] || seen[i]) continue; const st = [i]; seen[i] = 1; let x0 = 1e9, y0 = 1e9, x1 = 0, y1 = 0, n = 0;
    while (st.length) { const j = st.pop(), x = j % gw, y = (j / gw) | 0; n++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + dx, Y = y + dy, k = Y * gw + X; if (X >= 0 && Y >= 0 && X < gw && Y < gh && m[k] && !seen[k]) { seen[k] = 1; st.push(k); } } }
    const bw = (x1 - x0 + 1) * G, bh = (y1 - y0 + 1) * G, area = bw * bh / (w * h);
    if (n >= 4 && area > 0.004 && area < 0.22 && n / ((x1 - x0 + 1) * (y1 - y0 + 1)) > 0.3) { const cx0 = Math.min(w - 1, ((x0 + x1 + 1) / 2) * G | 0), cy0 = Math.min(h - 1, ((y0 + y1 + 1) / 2) * G | 0), q = (cy0 * w + cx0) * 4;
      out.push({ x: x0 * G, y: y0 * G, w: bw, h: bh, n, hue: hsv(d[q], d[q + 1], d[q + 2])[0] }); } }
  // one package is often split in two by its white label: join pieces stacked above each other in the same color family
  for (let again = true; again;) { again = false;
    for (let i = 0; i < out.length && !again; i++) for (let j = i + 1; j < out.length && !again; j++) { const A = out[i], B = out[j];
      const ox = Math.min(A.x + A.w, B.x + B.w) - Math.max(A.x, B.x), gap = Math.max(A.y, B.y) - Math.min(A.y + A.h, B.y + B.h), dh = Math.min(Math.abs(A.hue - B.hue), 360 - Math.abs(A.hue - B.hue));
      const oy = Math.min(A.y + A.h, B.y + B.h) - Math.max(A.y, B.y), gapx = Math.max(A.x, B.x) - Math.min(A.x + A.w, B.x + B.w);
      // stacked halves of one label (same width, small gap), or a bunch of the same thing side by side (carrots, bananas)
      const stacked = ox > 0.8 * Math.max(A.w, B.w) && gap < 1.1 * Math.min(A.h, B.h) + G, bunch = oy > 0.6 * Math.min(A.h, B.h) && gapx <= 2 * G && Math.max(A.w, B.w) < 0.25 * w;
      if ((stacked || bunch) && dh < 25) {
        const x0 = Math.min(A.x, B.x), y0 = Math.min(A.y, B.y); out[i] = { x: x0, y: y0, w: Math.max(A.x + A.w, B.x + B.w) - x0, h: Math.max(A.y + A.h, B.y + B.h) - y0, n: A.n + B.n, hue: A.hue }; out.splice(j, 1); again = true; } } }
  return out.filter((r) => r.w * r.h / (w * h) < 0.3).sort((a, b) => b.n - a.n).slice(0, 10);
}

// ---------------------------------------------------------------- read a photo
// onBox(box) is called as each outline is found, so the photo fills in while it works.
// A box: { x, y, w, h (photo pixels), state: "known" | "ask" | "maybe", name, id, src, shape, color, guesses, f }
export async function readFridge(file, progress = () => {}, onBox = () => {}) {
  const url = URL.createObjectURL(file), img = new Image(); img.src = url; await img.decode();
  const W = img.naturalWidth, H = img.naturalHeight, sc = Math.min(1, 480 / Math.max(W, H)), cv = document.createElement("canvas"); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
  const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(img, 0, 0, cv.width, cv.height);
  const boxes = [], extra = [];
  const push = (b) => { if (boxes.some((o) => iou(o, b) > 0.6 && (o.state === "known" || b.state !== "known"))) return; const c = boxColor(cx, b, sc); b.color = b.color || colorName(c); b.f = feat(c, b);
    if (b.state !== "known") b.guesses = guessesFor(b);   // what you named before is offered first, never applied on its own (colors fool it)
    b.n = boxes.length + 1; boxes.push(b); onBox(b); };
  // 1) objects and containers
  progress(0.05, "Looking for food and containers…");
  try { const m = await detector(); const preds = await m.detect(img, 40, 0.3);
    for (const p of preds.sort((a, b) => b.score - a.score)) { const [x, y, w, h] = p.bbox, b = { x, y, w, h, conf: p.score };
      if (SEEN[p.class]) { const c = CATALOG.find((q) => q.id === SEEN[p.class]); push(Object.assign(b, { state: "known", id: c.id, name: c.name, src: "seen", shape: "thing" })); }
      else if (SEEN_OTHER[p.class]) push(Object.assign(b, { state: "known", id: null, name: SEEN_OTHER[p.class], src: "seen", shape: "thing" }));
      else if (CONTAINER[p.class]) push(Object.assign(b, { state: "ask", src: "container", kind: CONTAINER[p.class], shape: p.class === "bottle" || p.class === "vase" ? (h / w > 1.5 ? "bottle" : "jar") : "jar" })); } } catch (e) { console.warn("detector", e); }
  // 2) colorful things the detector doesn't know
  progress(0.25, "Outlining everything else…");
  for (const r of colorRegions(cx, cv.width, cv.height)) { const b = { x: r.x / sc, y: r.y / sc, w: r.w / sc, h: r.h / sc }; if (boxes.some((o) => iou(o, b) > 0.35)) continue; push(Object.assign(b, { state: "maybe", src: "region", shape: b.h / b.w > 1.8 ? "bottle" : "thing" })); }
  // 3) barcodes
  progress(0.3, "Checking for barcodes…");
  try { for (const code of await barcodesInImage(img)) { const b = BRANDS.find((x) => x.code && (x.code === code || x.code.replace(/^0+/, "") === code.replace(/^0+/, "")));
      if (b) extra.push({ id: b.id, name: b.brand + " " + b.name, src: "barcode" }); else { const p = await offProduct(code).catch(() => null); if (p) extra.push({ id: p.id, name: (p.brand ? p.brand + " " : "") + p.name, src: "barcode", off: p }); } } } catch (e) {}
  // 4) package text, read on the whole photo and on overlapping strips, as a page and as scattered words
  progress(0.4, "Reading the labels…");
  const strips = [], frames = [], k = Math.min(1, 1600 / W);
  for (const [y0, y1] of [[0, 0.55], [0.45, 1], [0.25, 0.75]]) { const c = document.createElement("canvas"); c.width = Math.round(W * k); c.height = Math.round(H * (y1 - y0) * k); c.getContext("2d").drawImage(img, 0, H * y0, W, H * (y1 - y0), 0, 0, c.width, c.height); strips.push(c); frames.push({ ox: 0, oy: H * y0, sx: 1 / k, sy: 1 / k }); }
  try { const words = [];
    const t1 = await ocr(file, (p) => progress(0.4 + p * 0.15, "Reading the labels…"), { words }), t2 = await ocr(strips, (p) => progress(0.55 + p * 0.12, "Reading the labels…"), { words, frames }), t3 = await ocr(file, (p) => progress(0.67 + p * 0.08, "Reading the labels…"), { sparse: true, words }), text = [t1, t2, t3].join("\n");
    for (const it of itemsInText(text)) { const wd = wordFor(it, words);
      if (wd) { const b = { x: wd.x0 - 8, y: wd.y0 - 8, w: wd.x1 - wd.x0 + 16, h: wd.y1 - wd.y0 + 16 }, mx = b.x + b.w / 2, my = b.y + b.h / 2, hit = boxes.find((o) => o.state !== "known" && mx > o.x && mx < o.x + o.w && my > o.y && my < o.y + o.h);
        if (hit) { Object.assign(hit, { state: "known", id: it.id, name: it.name, src: "label" }); onBox(hit); } else push(Object.assign(b, { state: "known", id: it.id, name: it.name, src: "label", shape: "thing" })); }
      else extra.push(it); }
    for (const m of text.match(/\b\d{12,13}\b/g) || []) if (upcOK(m)) { const b = BRANDS.find((x) => x.code && x.code.replace(/^0+/, "") === m.replace(/^0+/, "")); if (b) extra.push({ id: b.id, name: b.brand + " " + b.name, src: "barcode" }); }
    // 5) zoom in: every unnamed outline, and every patch of text too small to read from afar, is cut out, enlarged, sharpened and read again
    progress(0.76, "Zooming in on each item…");
    await zoomRead(img, boxes, words, push, onBox, extra, (p) => progress(0.76 + p * 0.22, "Zooming in on each item…"));
  } catch (e) { console.warn("ocr", e); }
  // one package read twice (its brand from afar, its words up close): keep the outline that holds the other
  const sig = (n) => new Set(String(n).toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4));
  for (const a of boxes) for (const o of boxes) { if (a === o || a.state !== "known" || o.state !== "known" || o.gone2) continue; const cx = a.x + a.w / 2, cy = a.y + a.h / 2;
    const A = sig(a.name), O = sig(o.name), share = [...A].filter((w) => O.has(w)).length, inside = cx > o.x && cx < o.x + o.w && cy > o.y && cy < o.y + o.h,
      close = Math.hypot(cx - (o.x + o.w / 2), cy - (o.y + o.h / 2)) < Math.max(o.w, o.h, a.w, a.h) * 1.2;
    if (a.w * a.h <= o.w * o.h && ((inside && (share || a.name === o.name)) || (close && share >= 2))) { a.state = "gone"; a.gone2 = true; if (String(a.id).startsWith("b:") && !String(o.id).startsWith("b:")) { o.id = a.id; o.name = a.name; onBox(o); } onBox(a); } }
  progress(1, "Done");
  return { boxes, extra: extra.filter((x, i) => extra.findIndex((y) => y.id === x.id) === i && !boxes.some((b) => b.id === x.id)), W, H, url };
}
async function zoomRead(img, boxes, words, push, onBox, extra, prog) {
  const W = img.naturalWidth, H = img.naturalHeight, inKnown = (w) => boxes.some((b) => b.state === "known" && b.src === "label" && w.x0 >= b.x - 4 && w.x1 <= b.x + b.w + 4 && w.y0 >= b.y - 4 && w.y1 <= b.y + b.h + 4);
  // text patches: words OCR saw but couldn't make sense of, grouped with their neighbors
  const ws = words.filter((w) => w.t.replace(/[^a-z]/g, "").length >= 3 && !inKnown(w) && (w.x1 - w.x0) < W * 0.5);
  const groups = []; for (const w of ws) { const h = w.y1 - w.y0, g = groups.find((g) => w.x0 < g.x1 + h * 2 && w.x1 > g.x0 - h * 2 && w.y0 < g.y1 + h * 1.5 && w.y1 > g.y0 - h * 1.5);
    if (g) { g.x0 = Math.min(g.x0, w.x0); g.y0 = Math.min(g.y0, w.y0); g.x1 = Math.max(g.x1, w.x1); g.y1 = Math.max(g.y1, w.y1); g.hs.push(h); } else groups.push({ x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, hs: [h] }); }
  const jobs = [];
  for (const b of boxes.filter((b) => b.state !== "known").sort((a, c) => c.w * c.h - a.w * a.h).slice(0, 10)) jobs.push({ box: b, x: b.x, y: b.y, w: b.w, h: b.h, up: Math.max(1, Math.min(3, 700 / Math.min(b.w, b.h))) });
  for (const g of groups.filter((g) => !jobs.some((j) => g.x0 >= j.x && g.x1 <= j.x + j.w && g.y0 >= j.y && g.y1 <= j.y + j.h)).slice(0, 8)) { const h = g.hs.sort((a, c) => a - c)[g.hs.length >> 1], pad = h * 1.5;
    jobs.push({ text: true, x: g.x0 - pad, y: g.y0 - pad, w: g.x1 - g.x0 + 2 * pad, h: g.y1 - g.y0 + 2 * pad, up: Math.max(1, Math.min(4, 44 / Math.max(6, h))) }); }
  if (!jobs.length) return;
  const { sharpen } = await import("./scanner.js");
  const crops = jobs.map((j) => { const x = Math.max(0, j.x - j.w * 0.08), y = Math.max(0, j.y - j.h * 0.08), w = Math.min(W - x, j.w * 1.16), h = Math.min(H - y, j.h * 1.16), k = Math.min(j.up, 2200 / Math.max(w, h));
    const c = document.createElement("canvas"); c.width = Math.max(8, Math.round(w * k)); c.height = Math.max(8, Math.round(h * k)); const cx = c.getContext("2d", { willReadFrequently: true }); cx.imageSmoothingQuality = "high"; cx.drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
    cx.putImageData(sharpen(cx.getImageData(0, 0, c.width, c.height), 1.2, 2), 0, 0); return c; });
  const texts = await ocr(crops, prog, { sparse: true, each: true });
  const unknown = [];
  jobs.forEach((j, i) => { const txt = texts[i] || "", found = itemsInText(txt, true);
    if (found.length) { const it = found[0];
      if (j.box) { Object.assign(j.box, { state: "known", id: it.id, name: it.name, src: "label", read: txt.slice(0, 80) }); onBox(j.box); }
      else push({ x: j.x, y: j.y, w: j.w, h: j.h, state: "known", id: it.id, name: it.name, src: "label", shape: "thing" });
      for (const more of found.slice(1)) if (!more.brand) extra.push(more); }
    else if (j.box) { const ws2 = txt.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length >= 4); if (ws2.length) { j.box.read = ws2.join(" ").slice(0, 60); unknown.push(j.box); } } });
  // 6) words we couldn't place: ask Open Food Facts what product has them (e.g. a brand the app doesn't know)
  for (const b of unknown.slice(0, 4)) { try { const ws2 = b.read.split(" ").filter((w) => w.length >= 4).slice(0, 4); if (ws2.length < 2) continue;
      const r = await offSearch(ws2.join(" "), 5); const hit = (r || []).find((p) => { const n = ((p.brand || "") + " " + p.name).toLowerCase(); return ws2.filter((w) => n.split(/[^a-z]+/).some((x) => x.length >= 4 && near(w, x))).length >= 2; });
      if (hit) { const nm = (hit.brand && !hit.name.toLowerCase().startsWith(hit.brand.toLowerCase()) ? hit.brand + " " : "") + hit.name; Object.assign(b, { state: "known", id: slugId(nm), name: nm, src: "label", img: hit.img }); onBox(b); } } catch (e) {} }
}
// color, shape and guesses for a box you drew yourself
export function describe(img, b) { const W = img.naturalWidth, H = img.naturalHeight, sc = Math.min(1, 480 / Math.max(W, H)), cv = document.createElement("canvas"); cv.width = Math.round(W * sc); cv.height = Math.round(H * sc);
  const cx = cv.getContext("2d", { willReadFrequently: true }); cx.drawImage(img, 0, 0, cv.width, cv.height); const c = boxColor(cx, b, sc); b.color = colorName(c); b.shape = b.h / b.w > 1.6 ? "bottle" : "thing"; b.f = feat(c, b); b.guesses = guessesFor(b); return b; }
// the printed word that named an item (its first long word)
function wordFor(it, words) { const key = (it.ph || it.name).toLowerCase().split(/[ ,]/).find((w) => w.length >= 4) || it.name.toLowerCase(); const k5 = key.slice(0, Math.min(5, key.length));
  return words.filter((w) => w.c > 20 && w.t.replace(/[^a-z]/g, "").startsWith(k5)).sort((a, b) => b.c - a.c)[0] || null; }

// ---------------------------------------------------------------- ideas from what you have
// Quick ideas that need things the recipe library doesn't stock (sauces, drinks): each slot is a catalog id or words in a name you gave
const QUICK = [["BBQ chicken", [["bbq"], ["chickenbreast", "chickenthigh", "rotisserie"]], "Brush chicken with BBQ sauce and bake at 425°F for 20–25 minutes, or air-fry 18 minutes."],
  ["BBQ pulled-chicken sandwich", [["bbq"], ["rotisserie", "chickenbreast", "chickenthigh"], ["bread", "bagel", "bun"]], "Shred cooked chicken, warm it in BBQ sauce and pile it on bread."],
  ["Buffalo chicken wrap", [["hot sauce", "buffalo", "sriracha"], ["chickenbreast", "rotisserie"], ["tortilla"]], "Toss sliced chicken in hot sauce, wrap with lettuce and a little ranch or yogurt."],
  ["Spicy scrambled eggs", [["eggs"], ["hot sauce", "sriracha", "salsa"]], "Scramble eggs in butter and finish with a few dashes of hot sauce."],
  ["Ham & cheese sandwich", [["ham"], ["bread", "bagel"], ["cheddar", "sliced cheese", "mozzarella"]], "Layer ham and cheese on bread; toast it in a pan if you like it melty."],
  ["Hot dogs", [["hot dog"], ["bread", "bun", "tortilla"]], "Pan-fry or microwave the hot dogs; ketchup and mustard if you have them."],
  ["Sausage & peppers", [["sausage"], ["bellpepper", "onion"]], "Brown sliced sausage, add sliced peppers and onions, cook 10 minutes."],
  ["Ranch veggie plate", [["ranch"], ["carrot", "celery", "cucumber", "bellpepper", "broccoli"]], "Cut the vegetables into sticks and dip."],
  ["Pickle & turkey roll-ups", [["pickle"], ["turkeydeli", "ham"]], "Wrap a slice of turkey (and cheese) around each pickle spear."],
  ["Teriyaki stir-fry", [["teriyaki"], ["chickenbreast", "shrimp", "tofu", "steak"], ["broccoli", "frozenveg", "bellpepper"]], "Stir-fry the protein, add vegetables, finish with teriyaki sauce. Serve over rice."],
  ["Pesto pasta", [["pesto"], ["pasta", "penne"]], "Toss hot pasta with pesto and a splash of the pasta water."],
  ["Nutella toast", [["nutella"], ["bread", "bagel"]], "Toast the bread and spread on the Nutella; banana slices on top are great."],
  ["Cereal & milk", [["cereal", "granola"], ["milk", "wholemilk", "almondmilk", "oat milk"]], "Pour and eat."],
  ["Guac & chips", [["guacamole", "avocado"], ["chips"]], "Mash avocado with lime and salt, or open the guac."],
  ["Yogurt & honey bowl", [["greekyogurt", "yogurt"], ["honey", "maple", "jam"]], "Swirl honey into the yogurt; add fruit or granola if you have it."],
  ["Cheese & crackers", [["crackers"], ["cheddar", "sliced cheese", "string cheese"]], "Slice the cheese and stack on crackers."]];
const hasSlot = (slot, ids, names) => slot.some((k) => ids.has(k) || names.some((n) => n.includes(k)));
export function quickIdeas(ids, names) { names = names.map((n) => n.toLowerCase()); return QUICK.filter(([, slots]) => slots.every((s) => hasSlot(s, ids, names))).map(([name, , how]) => ({ name, how })); }

function upcOK(c) { const d = c.padStart(13, "0").split("").map(Number); const sum = d.slice(0, 12).reduce((t, v, i) => t + v * (i % 2 ? 3 : 1), 0); return (10 - sum % 10) % 10 === d[12]; }
