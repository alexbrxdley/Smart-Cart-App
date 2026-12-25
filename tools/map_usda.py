"""Gives every ALDI shelf item that isn't one of our catalog groceries its closest USDA food (by name), so the market database can
rank it by nutrition. Matches are labeled "closest USDA food" in the app and only kept when the name match is strong.
Run after build_data.py:  python3 tools/map_usda.py   (adds column 8 = USDA fdc_id, column 9 = match score to data/aldi.json)"""
import json, re, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = json.load(open(os.path.join(ROOT, "data/aldi.json"))); U = json.load(open(os.path.join(ROOT, "data/usda-sr.json")))
BRANDS = r"aldi|friendly farms|happy farms|simply nature|clancy's|millville|kirkwood|never any!?|specially selected|baker's corner|countryside creamery|bremer|season's choice|stonemill|l'oven fresh|savoritz|fit & active|elevation|sundae shoppe|barissimo|southern grove|nature's nectar|chef's cupboard|appleton farms|park street deli|little salad bar|casa mamita|mama cozzi's( pizza kitchen)?|priano|reggano|carlini|moser roth|benton's|belmont|fremont fish market|sea queen|burman's|tuscan garden|emporium selection|earth grown|choceur|peanut delight|simms|pueblo lindo|deutsche k(ü|u)che|puraqua|summit|sweet harvest|live g-free|natural ovens|lunch mate|village bakery|brookdale|northern catch|gianelli|usda|little journey|kirkland|chef's cupboard|whole & simple|specially selected|bake shop|l'oven|crofton|huntington home|nature's garden|stonemill|baker's treat|millville|pure|org|organic|premium|classic|original|homestyle|family size|value pack|party size|\d+\s*(count|ct|pack|oz|lb|fl oz)|- ?\d+.*$|per lb"
SKIPCAT = {"3", "21", "24", "25", "26", "27"}
STOP = set("and with in of the a an or style flavored flavor fresh frozen seasoned mix bag pack bites mini snack".split())
JOIN = [("soy milk", "soymilk"), ("almond milk", "almondmilk"), ("oat milk", "oatmilk"), ("low fat", "lowfat"), ("low-fat", "lowfat"), ("fat free", "fatfree"), ("fat-free", "fatfree"), ("non fat", "nonfat"), ("nonfat", "nonfat"), ("ice cream", "icecream"), ("ice creams", "icecream"), ("hot dog", "frankfurter"), ("peanut butter", "peanutbutter")]
# words that turn a food into a different food: a USDA entry with one of these is only right if the product says it too
CONFLICT = set("skin imitation non dessert dehydrated powder concentrate babyfood juice frosting syrup flour smoothie yogurt sauce gravy soup dry mix canned frozen fried breaded glazed spread substitute candy candies topping crust filling flavored beverage drink cereal liquid sprouted fatfree lowfat reduced light lite heated".split())
SPECIES = set("chicken turkey pork beef lamb veal bison duck goose".split())
TYPE = set("bar stick strip chip cracker cookie cake pie dressing sauce soup dip bread muffin jerky sausage bratwurst caramel cereal juice drink mix pizza burrito ravioli dumpling nugget tender patty burger bagel tortilla wrap spread butter cheese yogurt cream noodle pasta salad kit".split())
def toks(s):
    s = s.lower()
    for a, b in JOIN: s = s.replace(a, b)
    s = re.sub(BRANDS, " ", s); s = re.sub(r"[^a-z ]", " ", s)
    out = []
    for w in s.split():
        if w in STOP or len(w) < 3: continue
        w = re.sub(r"(ies)$", "y", w); w = re.sub(r"(es)$", "", w) if w.endswith(("toes", "ches", "shes")) else re.sub(r"s$", "", w)
        out.append(w)
    return out
rows = []
for f in U["foods"]:
    if str(f[2]) in SKIPCAT: continue
    parts = [p.strip() for p in f[1].lower().split(",")]
    head = toks(parts[0]); allt = toks(" ".join(parts))
    raw = 1 if re.search(r"\braw\b", f[1].lower()) else 0
    prep = 1 if re.search(r"prepared from recipe|dehydrated|dry form|unprepared|frozen concentrate", f[1].lower()) else 0
    rows.append((f, set(head), set(allt), raw, prep, len(parts)))
def best(name):
    tl = toks(name); t = set(tl)
    if not t: return None, 0
    first, last = tl[0], tl[-1]
    top = None, 0
    for f, head, allt, raw, prep, n in rows:
        if not (head & t): continue                       # the USDA food's main word must be in the product name
        if last not in allt and first not in head: continue  # …and it must be about the product's main thing
        if "protein" in t and "protein" not in allt: continue
        hit = len(allt & t); prec = hit / len(allt); rec = hit / len(t)
        bad = len((allt & CONFLICT) - t)
        if (allt & SPECIES) - t: continue                 # a different animal
        if last in TYPE and last not in allt: continue       # "granola bars" are not "almonds"
        la = re.search(r"(\d\d)% lean", name.lower()); lb = re.search(r"(\d\d)% lean", f[1].lower())
        if la and lb and la.group(1) != lb.group(1): bad += 1
        s = rec * 0.6 + prec * 0.4 + raw * 0.03 - prep * 0.1 - n * 0.004 - bad * 0.25
        if s > top[1]: top = f, s
    return top
n = 0; sample = []
for x in A["items"]:
    while len(x) < 10: x.append(None)
    if x[7]: continue
    f, s = best(x[1])
    if f and s >= 0.55: x[8] = f[0]; x[9] = round(s, 2); n += 1; sample.append((x[1], f[1], round(s, 2)))
    else: x[8] = None; x[9] = None
json.dump(A, open(os.path.join(ROOT, "data/aldi.json"), "w"), separators=(",", ":"))
print("matched", n, "of", sum(1 for x in A["items"] if not x[7]))
import random; random.seed(3)
for a, b, s in random.sample(sample, min(45, len(sample))): print(f"{s:.2f}  {a[:55]:55} -> {b[:70]}")
