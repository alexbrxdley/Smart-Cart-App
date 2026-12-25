"""Builds the app's data files from the raw sources:
  /tmp/aldi_raw.json   - product cards read from aldi.us ({url: {t: card text, cat, sub}})
  /tmp/brands_raw.json - Open Food Facts products for the brand list ({key: product})
  data/usda-sr.json    - USDA FoodData Central SR Legacy (built earlier)
Writes data/aldi.json, js/data/catalog.js, js/data/brands.js.  Run: python3 tools/build_data.py"""
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from catalog_def import C

ALDI_STORE = "ALDI Rensselaer, NY (store TUL 180)"
ALDI_AT = "2026-12-24"
raw = json.load(open("/tmp/aldi_raw.json"))
SKIP = re.compile(r"^(/pkg.*|/ea.*|\$\d+|Original Price.*|\$[\d.,]+|\d+% off|each \(est\.\)|About .*|Many in stock|In stock|Limited stock|Out of stock|Low stock|Not sure|Sponsored|Add|.*\+\d+)$", re.I)
UNIT_G = {"oz": 28.3495, "lb": 453.592, "lbs": 453.592, "g": 1, "kg": 1000, "fl oz": 29.57, "ml": 1, "l": 1000, "gal": 3785.4, "qt": 946.4, "pt": 473.2}

def grams(size):
    if not size: return None
    s = size.lower().replace("fl. oz", "fl oz")
    m = re.search(r"(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(fl oz|oz|lb|lbs|g|kg|ml|l)\b", s)
    if m: return float(m.group(1)) * float(m.group(2)) * UNIT_G[m.group(3)]
    m = re.search(r"(\d+(?:\.\d+)?)\s*(fl oz|oz|lbs|lb|kg|g|ml|l|gal|qt|pt)\b", s)
    if m: return float(m.group(1)) * UNIT_G[m.group(2)]
    return None

items = []
for url, v in raw.items():
    t = v["t"]
    i = t.find("Current price:")
    if i < 0: continue
    segs = [x.strip() for x in t[i:].split("|")]
    m = re.search(r"\$([\d.,]+)", segs[0])
    if not m: continue
    price = float(m.group(1).replace(",", ""))
    orig = None; perlb = None; rest = []
    for s in segs[1:]:
        mo = re.match(r"Original Price: \$([\d.]+)", s)
        if mo: orig = float(mo.group(1)); continue
        ml = re.match(r"\$([\d.]+)\s*/\s*lb", s)
        if ml: perlb = float(ml.group(1)); continue
        if not s or SKIP.match(s): continue
        rest.append(s)
    if not rest: continue
    name = rest[0]; size = rest[1] if len(rest) > 1 and re.search(r"\d|each|per lb|bunch|bag|ct", rest[1], re.I) else ""
    if "per lb" in name.lower() or perlb: size = size or "per lb"
    slug = url.rstrip("/").split("/products/")[-1]
    if orig and orig <= price: orig = None
    items.append({"slug": slug, "name": name, "size": size, "price": price, "orig": orig, "perLb": perlb, "cat": v.get("cat", ""), "sub": v.get("sub", ""), "g": 453.592 if perlb else grams(size)})
# de-duplicate by slug
seen = {}; [seen.setdefault(x["slug"], x) for x in items]; items = list(seen.values())
print("aldi items", len(items), file=sys.stderr)

usda = json.load(open(os.path.join(ROOT, "data/usda-sr.json")))
F = {r[0]: r for r in usda["foods"]}
K = usda["keys"]
oldp = json.load(open("/tmp/oldp.json"))

NEG = {"garlic": r"bread|powder|salt|butter|sauce|naan|knots|toast|herb|minced|seasoning|hummus|chips|pita", "onion": r"ring|powder|soup|dip|fried", "potato": r"chip|salad|fries|tots|mashed|wedge|hash|soup|sweet|skins|gnocchi",
       "apple": r"juice|sauce|pie|chips|cider|bread|butter|crisp|turnover|fritter|cinnamon|vinegar|strudel|caramel|dried|bars?\b|pear", "banana": r"bread|chips|pepper|muffin|cream|pudding|peppers", "orange": r"juice|chicken|marmalade|soda|sparkling|drink|cranberry|tea|chocolate|bell",
       "strawberry": r"jam|preserve|yogurt|milk|frozen|pie|cream|lemonade|shortcake|bar|cereal|banana|syrup|fruit spread|wafer|soda|drink|kiwi|dried|sundae", "blueberry": r"muffin|pancake|waffle|bagel|yogurt|frozen|bar|cereal|pie|dried|jam|syrup|preserve",
       "lemon": r"juice|pepper|tea|cake|bar|lemonade|cookie|sparkling|water|curd|herb|wafer|seasoning|pie|soda", "lime": r"juice|tortilla|chip|sparkling|water|soda|seltzer|salt|seasoning", "avocado": r"oil|dip|guacamole|ranch|dressing|toast|mayo",
       "pineapple": r"juice|chunks in|canned|tidbits|crushed|salsa|ham|sliced in|dried|cup", "tomato": r"sauce|paste|crushed|diced|soup|ketchup|basil|sun|salsa|stewed|juice|bisque|puree|whole peeled|petite|rotel|chili|with green", "carrot": r"cake|juice|baby food|muffin",
       "broccoli": r"frozen|steam|cheese|slaw|soup|rice|florets in|cauliflower", "spinach": r"dip|artichoke|frozen|wrap|pasta|tortilla|ravioli|pie|spanakopita|chopped", "lettuce": r"wrap|salad kit|caesar", "kale": r"salad kit|chips|caesar", "cabbage": r"slaw|roll|kimchi|sauerkraut",
       "celery": r"salt|seed|soup", "bellpepper": r"jack|stuffed|black pepper|ground|crushed|seasoning|roasted red|sauce|chip|steak|frozen|cracked|salt|mill|jalapeno|chili|banana|sliced", "cucumber": r"pickle|dill|relish|sauce|water", "zucchini": r"bread|noodle|spiral|fries", "mushroom": r"soup|sauce|ravioli|cream of|canned|pieces|stems|risotto|swiss",
       "cilantro": r"dressing|lime rice|sauce|chutney|seasoning", "ginger": r"ale|snap|cookie|bread|tea|dressing|ground|beer|candied|soda|chew|crystallized|paste", "greenonion": r"dip|chip|cheese|potato", "corn": r"frozen|canned|chip|tortilla|flake|starch|bread|dog|muffin|meal|syrup|cereal|pop|nut|salsa|beef|cream|kernel|whole kernel",
       "chickenbreast": r"breaded|nugget|fried|frozen|deli|tender|rotisserie|sliced|grilled|canned|chunk|seasoned|marinated|strip|stuffed|pulled|patties|sandwich|salad|soup|broth|bites|wing", "chickenthigh": r"breaded|frozen|seasoned|marinated", "groundbeef": r"patties|frozen|meatball|burger|seasoned|sausage", "groundturkey": r"patties|frozen|meatball|burger|sausage",
       "steak": r"sauce|seasoning|sandwich|frozen|philly|fries|salt|rub", "porkchop": r"seasoning|frozen|breaded|stuffing", "bacon": r"bits|cheddar|ranch|turkey|jam|wrapped|dip|potato|cheese|egg|burger|biscuit|kale|flavor|mac|chips", "salmon": r"pink salmon|stuffed|canned|smoked|cake|burger|patties|seasoning|canned|pouch|jerky|dip|sushi|bites|nugget", "shrimp": r"sauce|ramen|rice|cocktail sauce|chips|seasoning|scampi|tempura|popcorn|breaded|coconut|egg roll|dumpling|potsticker|fried rice|soup|bowl|lo mein|gumbo|pasta|alfredo",
       "tuna": r"salad|kit|helper|steak|sushi", "turkeydeli": r"ground|bacon|sausage|burger|pepperoni|meatball|club|sub|wrap|lunchable|whole", "eggs": r"noodle|roll|nog|salad|bites|patty|sandwich|white|liquid|pasta|chocolate|easter|bagel", "milk": r"chocolate|almond|oat|soy|coconut|lactose|evaporated|condensed|powder|shake|cookie|bar|tea|cereal|rice|ultra|cashew|bread|buttermilk|dulce|cheese|whole|skim|1%|fat free|creamer|organic",
       "wholemilk": r"chocolate|almond|oat|soy|coconut|lactose|evaporated|condensed|powder|shake|yogurt|ricotta|mozzarella|cheese|cottage|organic|vitamin d", "almondmilk": r"creamer|chocolate|vanilla|sweetened|original|yogurt|cheese|cashew|coconut|oat|shake", "butter": r"peanut|almond|cookie|popcorn|biscuit|garlic|cracker|pecan|apple|bread|rolls|chicken|cake|cups|candy|croissant|swirl|sauce|spray|unsalted|herb|light|spreadable|caramel|scotch|crumb|noodle|mints|squash|toffee|lettuce|bean|milk|beer",
       "cheddar": r"cracker|chip|bacon|soup|mac|sauce|biscuit|bread|bagel|goldfish|cheez|jalapeno|bites|ritz|whisps|crisps|popcorn|broccoli|bratwurst|sausage|potato|snack|pretzel|stick", "mozzarella": r"stick|fresh|pearls|ball|log|ciliegine|breaded|pizza|bites|ravioli|smoked|burrata|whole milk|provolone|marinated|sliced|string", "parmesan": r"crisp|crusted|crisps|dressing|garlic|chicken|herb|sauce|bites|whisps|ranch|pasta|crouton|cracker|wedge|bread",
       "greekyogurt": r"vanilla|strawberry|blueberry|peach|honey|coconut|cherry|raspberry|mango|key lime|lemon|bar|bites|dip|frozen|cookie|chocolate|fruit|whole milk|2%|drink|smoothie|pretzel", "cottagecheese": r"pineapple|peach|fruit", "creamcheese": r"spread|strawberry|chive|veggie|garlic|bagel|frosting|cheesecake|wonton|rangoon|bites|jalapeno|brick|honey|whipped|danish|pumpkin|onion|light",
       "sourcream": r"onion|chip|dip|chive|light|fat free|cheddar|pringles|ruffles|lays|biscuit|cracker|powder|bites|loaded|potato", "tofu": r"bites|seasoned|baked|marinated|teriyaki|silken|sriracha", "bread": r"crumb|stick|pudding|mix|bowl|garlic|cheese|bun|roll|croutons|stuffing|banana|zucchini|pumpkin|cinnamon|naan|pita|flat|sourdough|white|italian|french|rye|potato|honey|multigrain|keto|raisin|swirl|toast|bagel",
       "tortilla": r"chip|strip|corn|bowl|soup|wrap|street|mini|low carb|whole wheat|keto|carb|spinach|tomato|sundried|organic|crisp", "corntortilla": r"chip|strip|bowl|soup|crisp", "bagel": r"chip|bites|seasoning|cream cheese|thin|mini|pizza|bread|everything bagel|dog|crisp", "rice": r"cake|krispie|pudding|vinegar|noodle|paper|cereal|mix|chex|bowl|seasoned|fried|spanish|cauliflower|brown|flour|ready|microwave|minute|cups|stuffing|bran|milk|wine|crisp|pilaf|bowl|frozen|cracker|chips|steam",
       "brownrice": r"cake|pasta|chip|bowl|ready|microwave|cracker|frozen|syrup|flour|minute|cups|steam|quinoa", "pasta": r"sauce|salad|bowl|alfredo|kit|meal|frozen|whole wheat|protein|chickpea|lentil|veggie|squash|gluten|thin|angel", "penne": r"sauce|salad|bowl|frozen|meal|chickpea|protein|veggie|lentil|gluten|vodka|whole wheat",
       "oats": r"bar|cookie|cereal|cup|bites|milk|flour|crisp|cluster|squares|bread|steel|quick|instant|overnight|protein|gluten|organic|granola", "quinoa": r"bowl|blend|pasta|rice|chip|frozen|salad|crisps|cracker|bar|microwave|ready|cups|kale", "breadcrumbs": r"chicken|shrimp|fish|stuffing|crusted|cod", "flour": r"tortilla|almond|coconut|rice|whole wheat|bread flour|self rising|gluten|\bcorn flour|cornmeal|oat|cake|cassava|chickpea|keto|spray",
       "oliveoil": r"spray|cooking spray|mayo|tuna|sardine|dressing|light|pure|bread|cracker|chip|hummus|garlic|herb|truffle|blend|avocado|infused|pomace|organic|anchov|artichoke|almond|pasta|cheese|kalamata|pepper|olive oil &", "vegoil": r"spray|cooking spray|olive|avocado|coconut|peanut|sesame|blend|sunflower|grapeseed|shortening|corn oil|canola mayo|popcorn|frying|mayo|chip|tuna",
       "soysauce": r"low sodium|lite|reduced|teriyaki|chicken|noodle|rice|packet|ginger|garlic|dumpling|edamame|stir fry|marinade|gluten", "blackbeans": r"chip|burger|soup|refried|salsa|corn|seasoned|low sodium|dip|patties|dried|bag|bowl|cuban|rice|organic", "chickpeas": r"pasta|snack|roasted|hummus|crisps|puffs|flour|chips|curry|masala|dried|organic|salad|low sodium|bowl|rice", "lentils": r"pasta|soup|chip|bowl|curry|dal|ready|cooked|microwave|steam|salad|snack|crisps|puffs|chickpea|chips",
       "crushedtomato": r"basil|garlic|oregano|onion|fire|roasted|organic|herb|italian", "marinara": r"pizza|dipping|cup|alfredo|vodka|frozen|meatball|ravioli|mozzarella sticks|bites|organic|arrabbiata|tomato basil|basil|chicken|lasagna|garlic|roasted|mushroom|meat|sausage|pesto|tortellini", "salsa": r"chip|verde|con queso|queso|mango|peach|pineapple|black bean|corn|chipotle|dip|organic|restaurant|fire|roasted|tomatillo|mild|hot|cantina|bowl|burrito|taco|bean|chicken|rice|pork|beef",
       "broth": r"low sodium|bone|stock|bouillon|soup|organic|beef|vegetable|unsalted|fat free|cream|flavored|seasoned|ramen|noodle", "vegbroth": r"low sodium|organic|bouillon|soup|beef|chicken|stock", "peanutbutter": r"cookie|cups|cracker|pretzel|bar|cereal|chips|candy|filled|powder|sandwich|crunchy|natural|honey|chocolate|bites|ice cream|pie|banana|protein|granola|reduced|organic|squeezable|sauce|dog|swirl|fudge|whips",
       "almonds": r"milk|butter|chocolate|flour|cluster|bar|smoked|honey|cereal|granola|trail|mix|salt|cocoa|roasted|sliced|slivered|cheese|creamer|joy|yogurt|cookie|crisp|crust|vanilla|dark|bark|toffee|candy|flavored|cashew|pistachio|praline|blanched", "honey": r"mustard|nut|bun|graham|roasted|bbq|ham|chicken|wheat|oat|turkey|cereal|crisp|sriracha|garlic|teddy|maid|bee|butter|dijon|almond|chipotle|lemon|ginger|yogurt|pretzel|glazed|baked|dew|bar|cheerios|smacks|bunches|granola|pepper|biscuit|cornbread|walnut|whipped|cinnamon|crunch|cracker|grahams|lavender|vanilla|coated|spread|sweet|wings|melon|pecan|tea|cookie|pie|ice|wafer",
       "maple": r"bacon|sausage|oatmeal|ham|pecan|bar|cereal|cookie|waffle|pancake|brown sugar|glazed|turkey|candy|cream|leaf|flavored|instant|bread|donut|almond|walnut|cinnamon|french toast|mustard|smoked|coffee|creamer|granola|chicken|syrup &|pumpkin|pecans|frosted|links|honey", "chilipowder": r"chili beans|sauce|chips|seasoning mix|con carne", "currypowder": r"sauce|paste|chicken|soup|noodle|ramen|simmer|rice|coconut|tofu|lentil|chickpea|potato|beef|seasoning mix|meal|vegetable|bowl|frozen|cauliflower|kit|ketchup",
       "coconutmilk": r"yogurt|creamer|ice cream|beverage|almond|frozen|curry|shrimp|soup|rice|lite|light|cream|water|oil|flakes|chips|bar|cocoa|chocolate", "hummus": r"chips|pita|cracker|snack|dip cups|singles|to go|bowl|wrap|pretzel", "granola": r"bar|bites|cereal|yogurt|clusters|cups|parfait|minis", "chiaseeds": r"pudding|bar|drink|kombucha|squeeze|pouch|cereal|bread|bites|chips|cracker|granola",
       "proteinpowder": r"bar|shake|cereal|pancake|cookie|bites|drink|pasta|chips|crisp|puffs|yogurt|ready to drink|water|coffee|bread|bagel|waffle", "ketchup": r"chips|seasoning", "mustard": r"honey|dijon|spicy brown|stone|chicken|potato|greens|seed|powder|ground|deli|horseradish|dressing|sauce|pretzel|pickle|bbq|vinaigrette|pork|beef|turkey|ham|hot dog|sausage|brat|salad|egg",
       "mayo": r"chicken|sandwich|potato|tuna|egg|spread|dressing|sriracha|chipotle|garlic|avocado|olive|light|vegan|lite|squeeze|real|organic", "jam": r"pop|tart|cookie|bar|yogurt|cereal|filled|wafer|danish|pastry", "sugar": r"cookie|cereal|candy|free|reduced|brown|powdered|cane|cinnamon|snap|peas|coated|frosted|donut|wafer|syrup|substitute|raw|organic|turbinado|pie|cone|plum|zero|monk|stevia|bar|gum|mint|scrub|less",
       "frozenberries": r"blueberr|mixed|banana|blend|smoothie|kiwi|mango|cherr|peach|rhubarb|pineapple|sliced|sugar", "frozenveg": r"rice|pasta|soup|stir|steam|sauce|teriyaki|lo mein|alfredo|gnocchi|cauliflower|broccoli|pot pie|pie|bowl|lasagna|chicken|beef|pork|egg roll|dumpling|potsticker|curry|asian|california|normandy|fiesta|italian|pizza|cheese|butter|garlic|organic",
       "frozenpeas": r"carrot|snow|snap|sugar|chick|black eyed|pigeon|split|rice|pasta|soup|wasabi|crisps|chips|pod|edamame|mixed|blend|corn|cheese|pearl|onion|steam|butter|sweet|garden|organic|baby", "frozenpizza": r"bites|rolls|sauce|crust|dough|kit|pepperoni|sausage|supreme|veggie|margherita|bbq|chicken|meat|deluxe|hawaiian|buffalo|white|mushroom|spinach|cauliflower|flatbread|french bread|bagel|snack|stuffed|pocket|crusts|gluten|keto|seasoning|cutter|stone|pan|lunchable|mini|personal|thin|rising|deep dish|pizzeria",
       "frozenfries": r"seasoning|sauce|ketchup|chicken|fish|shrimp|sweet potato|onion|zucchini|loaded|cheese|chili|gravy|poutine|curly|waffle|steak|crinkle|shoestring|wedge|tot|hash|potato chip", "icecream": r"sandwich|bar|cone|cake|cookie|cup|novelty|bites|pie|sundae|topping|sauce|scoop|bowl|mochi|frozen yogurt|sherbet|sorbet|light|no sugar|keto|cream cheese|chip|bean|fudge|swirl|almond|cherry|caramel|bean|peanut|strawberry|chocolate|mint|coffee|pecan|butter|cinnamon|toffee|oreo|cookies|brownie|dough|nut|pistachio|rum|raisin|coconut|peach|pumpkin|eggnog|neapolitan|birthday|cotton|marshmallow|crunch|whip|french|homemade|churned",
       "chips": r"salsa|dip|queso|blue|scoops|lime|restaurant|multigrain|organic|cantina|round|triangle|strips|white corn|yellow corn|hint|black bean|veggie|sweet potato|cauliflower|protein|kale|chipotle|nacho|ranch|cool|spicy|bbq|chili|hot|jalapeno|cheese|seasoned|fiesta|mini|thin|crisps|bowls|bites|rolled|takis|doritos|tostitos|cracker", "popcorn": r"kernel|caramel|kettle|cheddar|white cheddar|chicken|shrimp|ready|bag|tin|chocolate|drizzled|salt|candy|seasoning|light|mini|skinny|smartfood|cinema|jalapeno|truffle|peanut|zebra|cracker", "darkchoc": r"almond|sea salt|mint|orange|raspberry|caramel|cherry|pretzel|coconut|peanut|toffee|chili|nibs|morsels|chips|chunks|bark|truffle|cups|covered|coated|bites|cookie|bar|wafer|ice cream|milk|white|hazelnut|cranberry|blueberr|strawberr|espresso|coffee|ginger|quinoa|rice|crispy|cluster|thins|squares|tea|granola|protein|keto|sugar free",
       "cookies": r"ice cream|bar|cereal|dough|crumb|pie|crust|thins|mini|golden|double|mega|chocolate chip|vanilla|lemon|mint|peanut|birthday|holiday|red velvet|pumpkin|gingerbread|candy|cane|seasonal|gluten|keto|bites|bag", "cola": r"zero|diet|cherry|vanilla|lime|cream|caffeine free|mini|mixer|rum|whiskey|chicken|bbq|candy|gummy|lip|sparkling|flavored|water|lemon|syrup|ginger|orange|cranberry|grape|strawberry|tea|energy|coffee|protein|kombucha|probiotic",
       "sparkling": r"juice|lemonade|cider|wine|grape|tea|coffee|energy|vitamin|protein|caffeine|cbd|alcohol|hard|seltzer &|punch|cocktail", "orangejuice": r"chicken|marmalade|soda|sparkling|drink|cranberry|tea|chocolate|bell|mango|pineapple|tangerine|strawberry|carrot|blend|punch|lemonade|sauce|glaze|cake|candy|gum|pulp|calcium|light|low|organic|50|zero|ade|sparkling", "coffee": r"creamer|cake|ice cream|candy|beans|whole bean|k-cup|pods|cups|instant|cold brew|iced|latte|frappuccino|mocha|cappuccino|espresso|decaf|liqueur|flavored|cookie|bar|yogurt|milk|syrup|filter|maker|grinder|mug|table|crumb|protein|energy|drink|tea|chocolate|nut|vanilla|hazelnut|caramel|pumpkin|cinnamon|peppermint|bourbon|mint|toffee|coconut|almond|donut|single serve|keurig|k-cups|capsule",
       "jerky": r"cheese|pork|turkey|chicken|salmon|fish|plant|vegan|bites|stick|sticks|teriyaki|peppered|hot|spicy|sweet|bbq|garlic|maple|honey|pineapple|jalapeno|chili|smoked|ghost|habanero|korean|bulgogi|carne|lime|cracked|black pepper|orange|dog|cat|pet|treat|bar|mini|snack|trail"}
LEAN = {"groundbeef": 85}
GNEG = re.compile(r"baby food|puree|pouch|\bdog\b|\bcat\b|pet food|candle|cotton candy", re.I)
for k in list(NEG): NEG[k] = re.sub(r"\|?organic\|?", "|", NEG[k]).strip("|").replace("||", "|")
for k, extra in {"peanutbutter": "morsels|baking chips", "granola": "raisin bran|cereal", "steak": "tips with gravy|deli|bites|wrapped", "turkeydeli": "tenderloin|ground|whole turkey|salad|ham|sandwich|wrap|kit", "bacon": "beans|bits|baked", "shrimp": "skewer|butter|garlic|sauce", "cheddar": "brat|sausage|cracker|chip", "chickenbreast": "deli|sliced|buffalo|strips|grilled|breaded|nugget|tender|frozen", "kale": "salad kit|chips|caesar"}.items(): NEG[k] = NEG.get(k, "") + "|" + extra

def find_aldi(cid, pat):
    rx = re.compile(pat, re.I); neg = re.compile(NEG[cid], re.I) if cid in NEG else None
    c = [x for x in items if rx.search(x["name"]) and not (neg and neg.search(x["name"])) and not GNEG.search(x["name"])]
    if not c: return None, []
    def key(x):
        org = 1 if re.search(r"organic|simply nature", x["name"], re.I) else 0
        unit = x["price"] / x["g"] if x["g"] else (x["perLb"] or x["price"]) / 454
        return (org, unit)
    c.sort(key=key)
    return c[0], c

VEGAN_NOT = {"honey", "broth", "proteinpowder", "mayo", "granola", "darkchoc", "cookies", "jerky", "breadcrumbs", "bagel", "bread", "tortilla", "frozenpizza", "icecream"}
catalog = []; report = []
cmap = {}
for (cid, name, emoji, cat, fdc, pat, shelf, alg) in C:
    f = F[fdc]
    lab = dict(zip(K, f[3]))
    a, allm = find_aldi(cid, pat)
    old = oldp.get(cid, {})
    tags = list(old.get("tags", []))
    if cat in ("Meat & Seafood",) or "dairy" in alg or "eggs" in alg or cid in VEGAN_NOT:
        tags = [t for t in tags if t != "vegan"]
    if cid in ("salmon", "shrimp", "tuna") and "pescatarian" not in tags: tags.append("pescatarian")
    p = {"id": cid, "name": name, "emoji": emoji, "cat": cat, "fdc": fdc, "fdcName": f[1], "lab": {k: (None if v is None else round(v, 3)) for k, v in lab.items()}, "portions": f[4][:5],
         "allergens": alg, "tags": tags, "shelf": shelf, "pkgG": old.get("g") or 500}
    if a:
        p["aldi"] = {"name": a["name"], "size": a["size"], "price": a["perLb"] or a["price"], "orig": None if a["perLb"] else a["orig"], "perLb": a["perLb"], "g": round(a["g"]) if a["g"] else None, "url": a["slug"]}
        mct = re.search(r"(\d+)\s*(ct|count)", a["size"] + " " + a["name"], re.I)
        if p["aldi"]["g"] is None and mct and cid == "eggs": p["aldi"]["g"] = round(int(mct.group(1)) * f[4][0][1])   # e.g. 12 eggs x 50 g (USDA "1 large")
        if p["aldi"]["g"] is None: p["aldi"]["g"] = p["pkgG"]
        cmap[a["slug"]] = cid
        for x in allm[:8]: cmap.setdefault(x["slug"], cid)
    report.append((cid, a["name"] + " | " + a["size"] + " | $" + str(p["aldi"]["price"]) if a else "-- NO ALDI MATCH", len(allm)))
    catalog.append(p)
for r in report: print("%-14s %-3d %s" % (r[0], r[2], r[1]), file=sys.stderr)
print("priced at ALDI:", sum(1 for p in catalog if "aldi" in p), "/", len(catalog), file=sys.stderr)

# brands (Open Food Facts)
br_raw = json.load(open("/tmp/brands_raw.json")) if os.path.exists("/tmp/brands_raw.json") else {}
def off_lab(m):
    g = lambda k: None if m.get(k + "_100g") in (None, "") else float(m[k + "_100g"])
    mg = lambda k: None if g(k) is None else g(k) * 1000
    ug = lambda k: None if g(k) is None else g(k) * 1e6
    kcal = g("energy-kcal") if g("energy-kcal") is not None else (g("energy") / 4.184 if g("energy") is not None else None)
    d = {"kcal": kcal, "fat": g("fat"), "sat": g("saturated-fat"), "trans": g("trans-fat"), "chol": mg("cholesterol"), "na": mg("sodium"), "carb": g("carbohydrates"), "fib": g("fiber"), "sug": g("sugars"), "add": g("added-sugars"), "pro": g("proteins"), "vd": ug("vitamin-d"), "ca": mg("calcium"), "fe": mg("iron"), "k": mg("potassium")}
    return {k: (None if v is None else round(v, 3)) for k, v in d.items()}
ALG = {"peanuts": "peanuts", "nuts": "treenuts", "milk": "dairy", "eggs": "eggs", "gluten": "gluten", "soybeans": "soy", "crustaceans": "shellfish", "molluscs": "shellfish", "fish": "fish", "sesame-seeds": "sesame"}
BRAND_CAT = {"oreo": "Snacks & Drinks"}
brands = []
for key, pr in br_raw.items():
    if not isinstance(pr, dict): continue
    q = pr.get("_q", "")
    m = pr.get("nutriments") or {}
    sq = float(pr.get("serving_quantity") or 0) or None
    pq = pr.get("product_quantity"); pq = float(pq) if pq not in (None, "") else None
    b = {"key": key, "code": pr.get("code"), "name": pr.get("product_name") or q, "brand": (pr.get("brands") or "").split(",")[0].strip(), "serving": pr.get("serving_size") or (str(int(sq)) + " g" if sq else "100 g"), "servingG": sq or 100,
         "pkgG": pq, "qty": pr.get("quantity"), "lab": off_lab(m), "allergens": sorted({ALG[t.split(":", 1)[-1]] for t in pr.get("allergens_tags") or [] if t.split(":", 1)[-1] in ALG}), "ns": pr.get("nutriscore_grade") if (pr.get("nutriscore_grade") or "") in list("abcde") else None,
         "nova": pr.get("nova_group"), "img": pr.get("image_front_small_url"), "ingredients": (pr.get("ingredients_text_en") or pr.get("ingredients_text") or "").strip()[:1200], "tags": [], "cat": "Brands", "shelf": 180}
    # ALDI carries some national brands: price them when the brand and product words match a card
    words = [w for w in re.findall(r"[a-z0-9']+", (b["brand"] + " " + q).lower()) if len(w) > 2 and w not in ("the", "and", "original", "classic")]
    bw = re.findall(r"[a-z0-9']+", b["brand"].lower())[:1]
    best = None
    for x in items:
        n = x["name"].lower()
        if bw and bw[0] in n and sum(w in n for w in words) >= max(2, len(words) * 0.6):
            if not best or x["price"] < best["price"]: best = x
    if best:
        b["aldi"] = {"name": best["name"], "size": best["size"], "price": best["price"], "orig": best["orig"], "perLb": None, "g": round(best["g"]) if best["g"] else (pq or None), "url": best["slug"]}
        cmap.setdefault(best["slug"], "b:" + key)
    brands.append(b)
print("brands", len(brands), "priced at ALDI:", sum(1 for b in brands if "aldi" in b), file=sys.stderr)

aldi_out = {"store": ALDI_STORE, "at": ALDI_AT, "base": "https://www.aldi.us/store/aldi/products/", "source": "aldi.us online shelf (Instacart-powered); online prices can differ from in-store",
            "items": [[x["slug"], x["name"], x["size"], x["price"], x["orig"], x["perLb"], x["sub"] if x["cat"] == "search" else x["cat"], cmap.get(x["slug"]) if not str(cmap.get(x["slug"], "")).startswith("b:") else None] for x in sorted(items, key=lambda x: x["name"].lower())]}
json.dump(aldi_out, open(os.path.join(ROOT, "data/aldi.json"), "w"), separators=(",", ":"))
CATS = ["Produce", "Meat & Seafood", "Dairy & Eggs", "Bakery & Grains", "Pantry", "Frozen", "Snacks & Drinks"]
open(os.path.join(ROOT, "js/data/catalog.js"), "w").write(
    "// GENERATED by tools/build_data.py. Everyday groceries with real USDA FoodData Central nutrition (per 100 g, SR Legacy)\n// and, where ALDI sells it, the real aldi.us price (" + ALDI_STORE + ", read " + ALDI_AT + ").\n"
    "export const CATS = " + json.dumps(CATS) + ";\nexport const CATALOG = " + json.dumps(catalog, separators=(",", ":")) + ";\n")
open(os.path.join(ROOT, "js/data/brands.js"), "w").write(
    "// GENERATED by tools/build_data.py. Brand-name products with their real package Nutrition Facts from Open Food Facts (ODbL),\n// priced at ALDI when ALDI's online shelf carries them.\nexport const BRANDS = " + json.dumps(brands, separators=(",", ":")) + ";\n")
print("wrote", file=sys.stderr)
