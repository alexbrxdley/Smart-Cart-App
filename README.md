# Smart Cart

A grocery app built on analytics: real prices and sales, real Nutrition Facts labels, a checkout QR, meal plans that fit your kitchen, your time and your budget, a food scanner, a recipe library, food tracking, and phone-sensor health tests.

The website lives at **smart-cart-app.com** (Cloudflare): a landing page with the animated logo and the store buttons, a **Log in** page that shows your synced data on any computer, and the app itself at **smart-cart-app.com/app/**. Setup and updates, step by step: **docs/STARTUP.md** (everything) and **docs/WEBSITE.md** (just the website).

Folders: `app/` is the app (what the App Store and Google Play versions are built from too), `index.html`, `account.html`, `404.html` and `site/` are the website, `server/` is the data server, `native/` the iPhone and Android extras, `tools/` the icon and opening-animation builders, `docs/` the guides.

To update it: change files in this folder, then in GitHub Desktop click **Commit**, then **Push origin**. Cloudflare publishes it in about a minute.

## What's new in version 12

- **Shop list explained:** items Smart Cart adds for your week's meals now say "for your meals", with a note at the top
  (See the meals / Start empty). "Checkout" is now **At the store**, and it says plainly what the barcode is (your own store
  card) and that coupons only count when they're loaded in the store's own app or card.
- **Coupons:** picking ALDI shows only ALDI (your list's sales come from the store you picked; no manufacturer coupons at
  ALDI or Trader Joe's, which don't take them).
- **Weekly budget (setup):** a smooth slider that doesn't stick, plus −/+ and quick picks ($50–$200).
- **3D kitchen:** every appliance has a name tag (green with a check when it's on); appliances you don't have are solid
  and muted instead of see-through; the whole kitchen fits on screen.
- **Opening animation:** black from the very first frame (no white flash), "Smart Cart" in Helvetica Neue Bold and
  "By Alex Bradley" in Helvetica Neue Light under it.

## What's new in version 11

- **Your account stays put.** The account you make during setup is now a real Smart Cart account on the server (not just on
  one phone), so you stay signed in, and signing in on another phone, the Home Screen app or after reinstalling brings
  everything back. Sign-ins last a year and renew every time you open the app.
- **Log food three ways:** *What I had* (dishes like "chicken parm with pasta", plus every food, brand and restaurant
  item), *Scan it* (opens the barcode camera), and *I cooked it* (the recipes on your plan first, then pick ¼, ½, ¾, 1,
  1½ or 2 plates). Photo, describe-it and "Again" are still there.
- **Looks:** Light, Black (gradient black) and Spatial (a 3D Smart Cart logo on gradient black, lit by a green light, that
  tilts as you tilt your phone), in Account → Appearance, right under your account.
- Account says plainly when accounts aren't switched on on the server yet (and makes yours by itself once they are).
- Clearer messages when something can't be reached, and AI, data server and store logos tucked into Account → Advanced.

## What's new in version 10

- **smart-cart-app.com.** A landing page with the big lime S drawing itself, the App Store and Google Play buttons (Coming soon until the store links are added) and **Log in** at the top right. Logging in shows your Smart Cart on any computer: today's calories and macros, your list and the cheapest way to shop it, your next grocery run, your budget, recent runs and this week's meals, updated from the app every minute.
- **The app moved to /app/**, and the data server is reached at **smart-cart-app.com/api** (the site passes it on), so everything is on one address. New installs use it by themselves.
- **Opening animation.** Each time the app opens: the S drawn in the green peel, a C in white, the rest of the white, then the wedges from the middle out, up the top lime and down the bottom one. Tap to skip.
- **The initial in your profile picture is centred** (the profile card and Today).

## What's new in version 9

- **Smart Cart.** New name and the lime S logo everywhere: the welcome screen, Today, Account, share cards, the browser tab and desktop (transparent S), and the phone icon (the S on the black gradient). Your saved data carries over untouched.
- **Automation (Account → Automation).** Smart Cart learns how often you buy each item from your grocery runs and predicts when you'll run out ("Running low soon" on Today and on your list, one tap to add). Turn on **Add them by itself** to have it fill your list, or **Weekly autopilot** to get a fresh meal plan and a list built from it every week on the day you pick.
- **The best way to shop your list.** Shop → List shows the cheapest single store for your list, or a two-store split when it saves at least $5 (you set the amount), with which items to buy where.
- **Price watch.** Remembers the usual price of what you buy and tells you when it drops 10% or more at your stores.
- **Smarter notifications.** New: Running low (with an **Add to list** button right on the notification), Price drops & sales, Budget check before a grocery run, Protein left in the evening, Keep your streak. All can be switched on or off in Reminder settings and respect your quiet hours.
- **Quick add.** The + on Today (or "Type a whole list at once" on your list): type "2 milk, eggs, chicken breast and bananas" and it all goes on your list, matched to real products.
- **Undo** when you remove something from your list, a small tap feel when you tick items off (in the app), and an offline banner.
- **Home Screen widgets** (in the App Store / Google Play app): Today (calories and protein left), Shopping list, Deals & running low, Next up and Grocery budget, plus Lock Screen widgets. Account → Home Screen widgets shows how each looks with your data. Android Home Screen shortcuts: Shopping list, Scan, Snap a meal, Quick add.
- **App Store ready icons and native setup.** `native/` holds the iPhone icon (light, dark and tinted for iOS 18), the Android adaptive and themed icons, the white notification icon, the widget code for iPhone and Android, and `native/README.md` with step-by-step setup. `tools/build_icons.py` rebuilds every icon from one drawing of the S.

## What's new in version 8

- **Store cards that really scan.** Shop → Cards holds your loyalty and membership cards (Hannaford, Price Chopper, Stop & Shop, Kroger, ShopRite, Wegmans, CVS and more) as the same barcode printed on the plastic card. Add one by scanning the card with the camera or typing the number; tap it for a full-screen, bright version to hold under the register's scanner. Cards for stores that use your phone number show the number instead. ALDI and Walmart have no loyalty card, and the app says so.
- **Checkout mode (replaces the draft QR).** For the store you're in: your store card on top, digital coupons to load to your card before you pay, this week's ad prices on your list, your list sorted by aisle to tick off as it goes in the cart with a running total, then snap the receipt to log the trip. The old Smart Cart checkout QR and fee are gone, because no register can read an app's own QR code.
- **Accounts and backup.** Create a Smart Cart account (Account → Account & backup) to back up everything and restore it on any phone. Your password never leaves the phone (only a PBKDF2-derived key is sent). Password reset by email, sign out, and delete account are built in.
- **Smart Cart Pro (income).** Unlimited AI meal photos, AI fridge scans and AI recipes, and starting a family. Payments by Stripe Checkout, cancel anytime in the Stripe billing portal. Free accounts keep everything else and a few AI scans a day; limits only switch on once you add your Stripe keys. Every new account gets 7 days of Pro; invite codes give both people 14 more days.
- **Share cards.** Share a meal (from Snap a meal) or "my week" (Progress) as an Instagram/TikTok-sized picture with your invite code on it.
- **Kitchen gear links** go to Amazon with your Associates tag (`APP.amazonTag` in `js/core.js`), with the required disclosure.
- **Profile photo fixed.** Photos are read in a way that works on every phone, and app updates now show up on the next open (the app always asks the server for changed files).
- **Launch kit.** `docs/LAUNCH.md` (step by step: Stripe, growing an audience, the App Store and Google Play), draft `privacy.html` and `terms.html`, and `capacitor.config.json` + `package.json` to wrap this app for the stores.

## What's new in version 7

- **Snap a meal (like Cal AI).** Today → Snap your meal (also in Log food and Scan → Meal). Take a photo of your plate, or type what you ate ("2 scrambled eggs, toast with butter, black coffee"). The AI names each food and estimates its weight; the calories, protein, carbs and fat are then counted from USDA FoodData Central wherever the food matches (each item says "USDA" or "AI estimate"). You get a 1–10 health score, how much of today's budget it leaves, +/- and gram boxes for every food, and a "Fix it" box that takes plain words ("it was brown rice", "no cheese", "add a Coke"). Logged meals show their photo on Today.
- **AI fridge scan.** With AI on, the fridge scan looks at the whole photo like a person would (reading "Hershey's ... Syrup" as chocolate syrup, a gallon jug as milk), and the phone's own label reading runs alongside it. Unsure items become "What's this?" questions with the AI's guess first.
- **Fridge scan fixes (with or without AI).** Recipe ideas now use only what's in your photos plus the staples you said you always have; tick "Also use what's already in my kitchen" to include saved items. Each idea says which ingredients come from the photo and which from your kitchen. What you named before is offered as a guess but never applied by itself (that's how milk was being called BBQ sauce). Short words must match exactly, so "jelly" can't become "belly". Grape jelly counts as jam, American slices as cheddar, and so on.
- **AI recipes from what you have.** In the fridge results: "Invent recipes with AI" writes three recipes from exactly what you have, following your restrictions, goal and kitchen tools, and can add anything missing to your list.
- **Profile photo.** Account → tap your initial (or "Add a profile photo"). It's cropped square and shows on Today.

### Turning on AI (free)
1. On dash.cloudflare.com open your worker → **Settings → Bindings → Add → Workers AI**, name it `AI`, and save.
2. Click **Edit code**, paste the new `server/worker.js`, and click **Deploy**.
3. In the app: Account → AI → **Check again**. It says "on · workers-ai".

Workers AI (Llama 4 Scout) has a free daily allowance. For the most accurate meal photos, add a secret `OPENAI_API_KEY` to the worker instead (it then uses gpt-4.1-mini, a fraction of a cent per photo); `GROQ_API_KEY` also works. Keys live only on Cloudflare. Anyone with your worker's address could use your AI allowance, so keep the address to yourself.

## What's new in version 6

- **This week's ad for every store near you.** Shop → Coupons now reads each store's real weekly circular from Flipp (the service that publishes ads for ALDI, Walmart, Hannaford, Price Chopper, Stop & Shop, Target, Kroger, Publix, ShopRite and about 2,500 more), using your ZIP code. Every deal shows its real price and the dates the ad runs, and ended ads never show. Stores with an ad this week get a red dot; stores the app didn't list before (like Restaurant Depot) appear when they have an ad near you. Non-food items (soap, storage bins, gift wrap) are left out. Digital coupons Flipp attaches to a store's ad show too, with how to load them. A **Your list on sale this week** card checks every item on your list against all the ads near you, and list items on sale at your stores get a green "ad $3.99 at Hannaford" tag. Flipp's endpoints are public but unofficial; if they ever change, the app falls back to ALDI's shelf, Kroger and your own coupons.
- **Barcode and QR scanner, rebuilt.** It now uses ZXing-C++ compiled to WebAssembly (vendored, works offline): much faster, reads upside down, tilted and inverted codes, sharpens blurry frames before reading, and looks at the middle of the frame at full resolution for small or far-away barcodes. Android's built-in detector and the old reader still run every few frames as backups. Where the camera supports it there's a zoom slider (phones with several lenses can't focus up close, so zoom in and hold the phone farther away). **Use a photo instead** reads a barcode from a photo taken with your phone's own camera app. QR links get an Open button.
- **Fridge scan, much better at reading labels.** After the first look, it cuts out every unnamed outline and every patch of small text, enlarges and sharpens it, and reads it again. Reading is fuzzy (OCR's "KETCHIP" still means ketchup), and 120+ brands that tell you what's inside are known (Sweet Baby Ray's → BBQ sauce, Oscar Mayer wieners and Ball Park → hot dogs, Heinz, French's, Hidden Valley, Jif, Smucker's, Tropicana and more). Text it still can't place is looked up on Open Food Facts. You can add several photos (each shelf, the door, the pantry) and everything merges. **What you can make** always appears: recipes you can make right now, recipes one or two items away (with a button that adds the missing items to your list), and quick ideas, counting what you scanned plus what's already in your kitchen.

## What's new in version 5

- **Families.** Start a family in Account → Family and share its 6-letter code; others join from their own Smart Cart on their own phones. A switch on Today, Shop and Account flips between **Just me** (the app plans and shops only for you, as before) and **Family** (recipes must suit everyone's restrictions, portions cover everyone, and everyone's shopping needs appear on your list marked "for Mom"; tick one off and it's ticked on their phone too). Each phone shares only a first name, calorie and protein targets, restrictions, dislikes and its shopping list, never weight, body details or logs. Families need the data server with the `CC_KV` binding (see "Families and push reminders" below).
- **Fridge scan, rebuilt.** Every find is outlined on your photo as it works: green when it knows what it is, amber "What's this?" for bottles, jars, cups and bowls it can see but not read, and dashed "maybe food" for anything colorful that stands out from the fridge walls. Tap any outline to name it: best guesses from its color and shape first, or type anything (catalog, everyday foods, all 7,793 USDA foods, or exactly what you typed, like "apple cider"). Drag on the photo to outline something it missed. Everything you name is remembered by color and shape, so the next scan of your own fridge guesses better. When it's done it suggests what you can make right now (or with one more item), including new classics like PB&J, grilled cheese, BLT and quesadillas, plus quick ideas for things like BBQ sauce, hot sauce and ranch.
- **Coupons you can trust.** Every deal shows where it came from and when it was checked. ALDI's sale prices run Wednesday to Tuesday, so a snapshot's sales are hidden (and list prices go back to regular) after the Tuesday following the read. Kroger promos older than a day are hidden until refreshed. Your own coupons need an end date and disappear when they end. "Not right at the store?" removes a deal that's wrong.
- **Foods database, Bradley Analytics style.** Shop → Foods now has four views: **Ranked** (the leaderboard), **Table** (sortable columns per 100 g, per 100 calories or per dollar, with the best value in each column in gold), **Finder** (stack rules like "protein ≥ 15 g per 100 g" and "cost of 30 g protein ≤ $1.50", or start from presets such as Lean & cheap protein, Keto-friendly, Bulking on a budget), and **Chart** (any two measures against each other). Tap any food for its profile: stat tiles with its rank at the market, percentiles, and better swaps in the same aisle. New measures include calories per gram of protein, % of calories from protein, cost of 30 g of protein, net carbs and fiber per dollar.
- **Body tests: more accurate, and six new ones.** Heart rate now needs three methods to agree (autocorrelation, spectrum and beat-by-beat timing), drops any stretch where the phone moved, and offers "count it yourself" as a fallback. New: **heart rate variability** (RMSSD from 60 s of timed beats), **heart rate recovery** (the drop 1 minute after hard exercise), the **Queens College 3-minute step test** with a metronome (estimates VO₂max), the **6-minute walk** (GPS or steps, compared with the Enright reference for your age, height and weight), **balance** (single-leg sway, each leg), and **tapping speed**. Breathing rate now runs 60 s with two counting methods; reaction time is timed from the frame that shows green and reports the median. A trends card shows each test over time.
- **Drinks.** Scanning wine, beer or spirits (including wines with no category in Open Food Facts) now asks how much you drank, not ate; wine vinegar, mustard and Sour Patch Kids are no longer mistaken for drinks.
- **Kitchen.** The 3D kitchen is now an evening scene, so tools you turn on light up the room.

## What's new in version 4

- **Foods database (Shop → Foods).** Every food at a market, ranked: leanest protein (protein per 100 calories), protein per dollar, cheapest calories, most fiber, most nutritious, most filling for the fewest calories. Filter by aisle, your diet, and ultra-processed; compare foods side by side; see them on a chart. Markets: ALDI's shelf (real prices), your stores (receipt and Kroger prices), and all 7,793 USDA foods.
- **Coupons (Shop → Coupons), market by market.** Real sale prices (ALDI's shelf, Kroger promos), coupons you add (snap a paper coupon or type a digital one), and manufacturer coupons good anywhere. Each is checked against your diet, goal, list and plan; clipped coupons come off your list total and checkout. Each market says how its coupons work and links to its site. No store offers a public coupon feed, so the app can't pull every store's coupons by itself.
- **Reminders.** Smart Cart works out your week from when you can shop and cook (Setup → "When can you cook and shop?"): a heads-up before each grocery run, the morning-of "you're meal prepping tonight", "start cooking in 30 minutes" with anything missing, thaw reminders the night before, food about to go bad, coupons about to expire, a weekly weigh-in. Delivered three ways: on screen and as notifications while the app is open; push notifications when it's closed (needs the data server, below); and a calendar file with alarms you can add to your phone (always works).
- **Better amounts.** Log in pieces, cookies, chips, servings, cups or grams, worked out from the package's serving size, or tick "I finished the whole bag". Drinks use cups, cans, fl oz and mL; alcohol uses glasses, beers or shots, with an Alcohol facts panel (ABV, calories, standard drinks) instead of a food label.
- **Heart rate.** Two independent estimators (autocorrelation and spectrum) must agree, a looser fingertip check that works under a bright flash, exposure locking where the phone allows it, and on iPhone (where the browser can't turn on the flash) a front-camera mode that lights your fingertip with the screen.
- **Accounts with a password.** Creating an account asks for a password (with a strength meter and show/hide). Only a salted PBKDF2-SHA-256 hash (210,000 rounds) is stored, never the password. Signing out locks the app until it's entered again; Account → Security changes it. Until the app has a server, the account lives on the phone, so a forgotten password can only be reset (which deletes the phone's data).
- **3D kitchen.** A full-screen U-shaped kitchen with an island, real reflections and shadows, bigger appliances, a green outline and "on" effects when you tap one, and a list below to pick by name.

### Families and push reminders (optional)
Both use the same storage on your worker. On your Cloudflare worker (see "Turn on live Kroger prices"): **Settings → Bindings → Add → KV namespace**, name it `CC_KV` (create a namespace called smart-cart). Then **Settings → Triggers → Cron Triggers → Add** `*/5 * * * *`. Paste the updated `server/worker.js` and deploy. In the app: Account → Reminder settings → turn on, and Account → Family to start or join one. On iPhone, push only works after you add the site to your Home Screen (Share → Add to Home Screen) and open it from there.

## What's new in version 3

- **Your plan in plain numbers.** Pick a goal (lose weight, build muscle, maintain, eat healthier), enter your weight, goal weight and pace, and the app sets your daily calories, protein, carbs and fat (Mifflin-St Jeor plus activity, about 500 calories a day per pound a week, 1.8–2.0 g protein per kg). Today shows calories left, protein left, a coaching tip, your goal date and a getting-started checklist.
- **No emojis.** Lucide icons (ISC license) for the interface and our own drawn illustrations for every grocery item; recipes show a plate of their main ingredients. Brand products show their real package photo from Open Food Facts.
- **Store logos.** Stores show as color badges. With a free Brandfetch Logo API client ID (Account → Store logos), official logos load from Brandfetch under its terms. We don't copy logos into the app.
- **Camera scanner rebuilt.** Reads UPC/EAN barcodes and QR codes with the phone's own barcode reader where it has one (Android Chrome), otherwise ZXing (iPhone Safari), with a flashlight button.
- **3D kitchen.** Pick your tools in a 3D kitchen (three.js, MIT): tap an appliance and it's outlined in green and turns on (oven glows, microwave plate turns, burners heat, blades spin, steam rises). Tools you don't have stay faded.
- **117 recipes**, sorted into: cook now with what you have, from your last grocery run, best for your goal, ready in 15 minutes, meal prep, snacks; plus filters by meal and type and a step-by-step cooking mode with timers.
- **Fridge & pantry photo.** One photo: an on-phone object detector (TensorFlow.js COCO-SSD, Apache 2.0) spots produce, Tesseract reads package labels, and barcodes in the photo are looked up. You confirm the list and it goes into My kitchen, with use-by dates.
- **Log a grocery run.** Pick the store, snap the receipt, check the items. The app saves what you spent and bought, updates that store's prices, stocks your kitchen and checks items off your list. Spending shows weeks against your budget, aisles, stores, price changes and what you buy most.
- **Progress.** Food, weight (trend chart and goal date), body tests and Apple Health / run imports.

## What's in version 2

Every number now comes from a real source. Nothing is estimated: an item with no real price at a store says "no price yet".

| Part | What it does | Where the data comes from |
|---|---|---|
| Nutrition for groceries | Every everyday item (108 of them: produce, meat, dairy, panko, hummus, spices…) has its full label: calories, fat, saturated and trans fat, cholesterol, sodium, carbs, fiber, sugars, added sugars, protein, vitamin D, calcium, iron, potassium, plus real household servings (1 large egg = 50 g, 1 tbsp hummus = 15 g) | **USDA FoodData Central**, SR Legacy (public domain) |
| All 7,793 USDA foods | Search any whole food, ingredient, restaurant or fast-food item (Big Mac, McFlurry, Taco Bell…) and see its label | USDA FoodData Central, bundled in `data/usda-sr.json` |
| Brand-name labels | 77 popular brands (Oreo, Coca-Cola, Doritos, Cheerios, Chobani, Rao's, Kikkoman panko…) with their real package Nutrition Facts, ingredients, allergens, Nutri-Score and NOVA; plus live search of 3 million+ packaged foods | **Open Food Facts** (ODbL) |
| Digital Nutrition Facts label | Drawn to the FDA's 2016 format with its rounding rules and % Daily Values; switch servings | FDA 21 CFR 101.9 |
| ALDI prices | Real shelf prices and sale prices for the ALDI items in `data/aldi.json`, matched to the catalog and brands | **aldi.us** online shelf, one store (Rensselaer, NY, store TUL 180), read Dec 24, 2026. ALDI notes online prices can differ from in-store. |
| Kroger-family prices | Live prices and sales at your nearest Kroger, Smith's, Fred Meyer or Harris Teeter | **Kroger's official API**, through your data server (below) |
| Every other store | Scan a receipt: it's read on the phone (no upload), each line is matched to an item, and those prices become your price book for that store | Your receipts (Tesseract OCR, Apache 2.0) |
| Stores near you | Enter your ZIP in setup; every grocery store within 12 miles shows with its distance | **OpenStreetMap** (Overpass API) and Zippopotam.us |
| Deals | Real sales only: ALDI's sale prices and Kroger's promo prices | aldi.us, Kroger API |
| Plan, Home, Shop | Meal costs, store totals and budget math use only real prices and show how many items are priced ("29 of 49 priced") | All of the above |

The rest from version 1 is still here: the 11-step setup, meal plans, recipes, checkout QR, barcode scanner, food log, phone-sensor body tests, Apple Health and run imports, kitchen gear.

## Turn on live Kroger prices (optional, free)

Kroger's API needs a secret key, which can't live in a public website, so it runs on a tiny free server (a Cloudflare Worker). The code is in `server/worker.js`.

1. **Get Kroger keys.** Go to developer.kroger.com, sign in, and click **Create App**. Name it Smart Cart, choose **Production**, and tick the **Products** and **Locations** APIs. Click **Create**. Copy the **Client ID** and **Client Secret** somewhere safe. Done with this step.
2. **Make the server.** Go to dash.cloudflare.com (free account). Click **Workers & Pages → Create → Create Worker**. Name it `smart-cart-data`, click **Deploy**, then **Edit code**. Delete what's there, paste everything from `server/worker.js`, and click **Deploy**. Done with this step.
3. **Add the keys.** In the worker, open **Settings → Variables and Secrets**. Click **Add**, choose type **Secret**, name `KROGER_CLIENT_ID`, paste the Client ID, and save. Do the same for `KROGER_CLIENT_SECRET`. (Optional: a free key from api.data.gov as `FDC_KEY` turns on USDA's full Branded Foods search.) Done with this step.
4. **Connect the app.** Copy the worker's address (like `https://smart-cart-data.yourname.workers.dev`). In the app, tap your avatar → **Data server**, paste it, and tap **Save**. It says "Connected: Kroger on". Done.

The keys stay on Cloudflare; they are never in this folder or on GitHub.

## Updating the data

`tools/build_data.py` rebuilds `data/aldi.json`, `js/data/catalog.js` and `js/data/brands.js` from fresh reads of aldi.us and Open Food Facts. `tools/catalog_def.py` lists each grocery item with its USDA food and the pattern that finds it on the ALDI shelf.

## What still needs real services before launch

- **Prices at Walmart, Target, Costco and the rest without receipts**: these chains have no public price API. It takes a data partner (for example Instacart's developer platform) or store agreements.
- **Checkout QR that stores accept, and the fee**: a payments partner and store/POS integrations. Wallet passes need a server that signs them.
- **Accounts and sync**: a backend (Firebase or Supabase are the quickest).
- **Smartwatch and live Apple Health sync**: only in the native app (HealthKit / Health Connect).

## Getting to the app stores

When the draft is right, wrap this same code with **Capacitor** (free): it turns the web app into real iOS and Android projects, and adds native plugins (HealthKit, camera, Apple/Google Wallet, push notifications). You'll need an Apple Developer account ($99/year, plus a Mac for building) and a Google Play developer account ($25 once).

## Files

- `index.html`: the page. `css/app.css`: all styles (colors at the top).
- `js/app.js`: the tabs. `js/onboarding.js`: welcome and setup. `js/core.js`: saved data, prices, nutrition, meal planning.
- `js/screens/`: Home, Plan, Shop, Scan, Health, Account.
- `js/data/`: the grocery catalog and brands (generated), stores, recipes and kitchen tools, gear. `data/`: the USDA foods and the ALDI price snapshot.
- `js/screens/`: Today, Cook, Scan, Shop, Progress, Account. `js/art.js`: food drawings and store badges. `js/icons.js`: icons. `js/kitchen3d.js`: the 3D kitchen. `js/scanner.js`: camera scanner. `js/vision.js`: fridge photo. `js/charts.js`: charts. `js/data/recipes2.js`: more recipes.
- `js/food.js`: search and the food page. `js/label.js`: the Nutrition Facts label. `js/receipt.js`: receipt scanning. `js/geo.js`: stores near you.
- `server/worker.js`: the optional data server. `tools/`: the data build scripts.
- `js/cards.js`: store cards. `js/cloud.js`: accounts, backup, Pro. `js/screens/pro.js`: paywall and account sheets. `js/share.js`: share cards. `docs/LAUNCH.md`: launch steps.
- `js/ai.js`: AI vision and text through your server, USDA matching, health score. `js/screens/meal.js`: Snap a meal. `js/flipp.js`: weekly ads and deals near you. `js/family.js`: families (shared through the data server). `js/ppg.js`: heart, breathing and step signal math. `js/auth.js`: passwords. `js/notify.js`, `js/remind.js`: reminders. `js/portion.js`: amounts and drinks.
- `assets/`: the lime S logo (`logo.svg`, `favicon.svg`) and app icons. `native/`: iPhone and Android icons, widgets and setup steps. `js/smart.js`: automation (running low, best way to shop, price watch, autopilot). `js/screens/smartui.js`: its screens and Quick add. `js/widgets.js`: widget data and previews. `js/native.js`: the bridge to the phone in the store app. `vendor/`: the QR code maker (MIT), ZXing barcode reader (Apache 2.0), zxing-wasm (ZXing-C++ in WebAssembly, MIT and Apache 2.0), JsBarcode (MIT), Tesseract OCR (Apache 2.0), three.js (MIT), TensorFlow.js and the COCO-SSD model (Apache 2.0). Icons: Lucide (ISC), see `vendor/LUCIDE-LICENSE`.
- To rename the app: change `APP` in `js/core.js`, the `<title>` and app-title lines in `index.html`, and `manifest.webmanifest`.
