# Smart Cart – Startup

Everything you need to set Smart Cart up from scratch, and to update it afterwards. Each part is numbered and ends with
"That's the end of this part". Do the parts in order the first time; after that you only need **Part 7**.

## Where everything lives

| What | Address |
|---|---|
| Website (landing page) | https://smart-cart-app.com |
| Your data on any computer | https://smart-cart-app.com/account.html |
| The app | https://smart-cart-app.com/app/ |
| Data server (through the site) | https://smart-cart-app.com/api |
| Code | GitHub repository **Smart-Cart-App** (updated with GitHub Desktop) |
| Hosting | Cloudflare: Worker **smart-cart** (the site) and your data server Worker |

| Folder / file | What it is |
|---|---|
| `app/` | The app (also what the App Store and Google Play versions are built from) |
| `index.html`, `account.html`, `404.html`, `site/` | The website |
| `server/worker.js` | The data server (prices, AI, accounts, backup, reminders, Pro) |
| `wrangler.jsonc`, `.assetsignore` | How Cloudflare publishes the site |
| `native/` | iPhone and Android icons, widgets and setup (`native/README.md`) |
| `tools/` | Rebuild the icons (`build_icons.py`) and the opening animation (`build_splash.py`) |
| `docs/` | This file, `WEBSITE.md`, `LAUNCH.md` |

Secret keys (Kroger, AI, Stripe, email) only ever go into Cloudflare's **Variables and Secrets**. Never into these files or GitHub.

---

## Part 1: The code on GitHub (once)

1. Start on **github.com**. Click **New repository**, name it `Smart-Cart-App`, leave it empty, and click **Create repository**.
2. Open **GitHub Desktop**. Click **File → Clone repository**, pick **Smart-Cart-App**, and choose where to keep it on your computer. Click **Clone**.
3. Unzip the latest **Smart-Cart-App.zip**, open the `Smart-Cart-App` folder inside it, and copy everything into the folder GitHub Desktop just made.
4. In GitHub Desktop, type a summary (for example `Smart Cart v10`), click **Commit to main**, then **Publish branch** (or **Push origin**).

That's the end of this part.

## Part 2: Buy smart-cart-app.com (once)

1. Start at **dash.cloudflare.com** and sign in (the same account as bradley-analytics.com).
2. In the left menu, click **Domain Registration → Register Domains**.
3. Search `smart-cart-app.com`. If it's available, click **Purchase**.
4. Choose **1 year**, leave **Auto-renew** on, fill in your contact details (kept private for free), and pay. A .com costs about $10–11 a year at cost.
5. Wait until the domain shows as **Active** on your account home page (usually a few minutes).

That's the end of this part.

## Part 3: The data server Worker (once, then whenever `server/worker.js` changes)

If you already have this Worker from before (often named `cartchart-data`), skip to step 4.

1. On dash.cloudflare.com, click **Workers & Pages → Create → Create Worker**.
2. Name it `smart-cart-data` and click **Deploy**.
3. Write down its exact name. If it isn't `cartchart-data`, open `wrangler.jsonc` in your Smart-Cart-App folder and change `cartchart-data` on the `"services"` line to this name. Save, commit and push.
4. Open the Worker, click **Edit code**, delete everything in the editor, paste all of `server/worker.js`, and click **Deploy**.
5. Click **Settings → Bindings → Add**:
   - **KV namespace**: variable name `CC_KV`, namespace: create one called `smart-cart`. (Accounts, backup, families and reminders.)
   - **Workers AI**: variable name `AI`. (Meal photos, fridge photos, AI recipes. Free daily allowance.)
6. Click **Settings → Triggers → Cron Triggers → Add**, enter `*/5 * * * *`, and save. (Push reminders.)
7. Click **Settings → Variables and Secrets → Add** and add these as type **Secret** (each one optional; leave out what you don't use):
   - `KROGER_CLIENT_ID` and `KROGER_CLIENT_SECRET`: from developer.kroger.com (**Create App**, Production, Products + Locations APIs). Live Kroger-family prices.
   - `FDC_KEY`: from api.data.gov/signup. USDA's full branded food search.
   - `OPENAI_API_KEY` or `GROQ_API_KEY`: only if you want a different AI than Workers AI.
   - `RESEND_API_KEY` and `MAIL_FROM`: from resend.com, for password-reset emails.
8. Also add `APP_URL` (type **Text**) = `https://smart-cart-app.com/app/`.

That's the end of this part.

## Part 4: The website on Cloudflare (once)

1. On dash.cloudflare.com, click **Workers & Pages → Create**.
2. On the **Workers** tab, click **Import a repository**.
3. Click **Connect GitHub** (first time only), allow it to see **Smart-Cart-App**, then pick **Smart-Cart-App**.
4. Settings:
   - **Project name**: `smart-cart`
   - **Build command**: leave empty
   - **Deploy command**: `npx wrangler deploy`
   - **Root directory**: `/`
5. Click **Create and deploy** and wait for the green check (about a minute).
6. Open **smart-cart-app.com**: the lime S draws itself. (A brand-new address can take about 5 minutes to start working.)
7. Check the data server: open **smart-cart-app.com/api/health**. It should show `"ok":true` and which features are on.

That's the end of this part. From now on Cloudflare republishes the site by itself every time you push.

## Part 5: Smart Cart Pro payments (optional, once)

1. On **stripe.com**, make an account, go to **Products → Add product**, name it **Smart Cart Pro**, and add two recurring prices (for example $4.99 a month and $29.99 a year). Copy both price IDs (`price_…`).
2. In Stripe, go to **Developers → API keys** and copy the **Secret key**.
3. Go to **Developers → Webhooks → Add endpoint**. Endpoint URL: `https://smart-cart-app.com/api/stripe/webhook`. Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Save, then copy the **Signing secret** (`whsec_…`).
4. In Cloudflare, open your data server Worker → **Settings → Variables and Secrets**, and add as **Secret**: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `STRIPE_WEBHOOK_SECRET`.
5. Test with Stripe's **test mode** keys first (card 4242 4242 4242 4242), then swap in the live keys.

That's the end of this part.

## Part 6: On your phone (once per phone)

1. Open **smart-cart-app.com/app/** in Safari (iPhone) or Chrome (Android).
2. Tap **Share → Add to Home Screen** (Android: the ⋮ menu → **Add to Home screen**). The icon is the lime S on black.
3. Open it from the Home Screen and go through the setup questions.
4. To back up and see your data on smart-cart-app.com: in the app, open **Account → Account & backup** and create an account (or sign in).
5. To get reminders: **Account → Reminder settings → turn on**, and allow notifications.

That's the end of this part.

---

## Part 7: Every update (the usual routine)

1. Unzip the new **Smart-Cart-App.zip**.
2. Open your Smart-Cart-App folder (the one GitHub Desktop uses) and delete everything in it **except** the hidden `.git` folder.
3. Copy everything from the `Smart-Cart-App` folder inside the zip into your folder.
4. In GitHub Desktop, type a summary (for example `v11`), click **Commit to main**, then **Push origin**.
5. Wait about a minute (Cloudflare → **Workers & Pages → smart-cart → Deployments** shows it finishing).
6. On your phone, close the app and open it again. The new version loads by itself.
7. **Only if the update notes say the server changed:** do Part 3, step 4 (paste the new `server/worker.js` and **Deploy**).

That's the end of this part.

---

## The App Store and Google Play

`native/README.md` has the steps (a Mac with Xcode for iPhone, Android Studio for Android): making the native projects, the app icon (light, dark and tinted on iPhone), notifications, the widgets and the links that open the right screen. `docs/LAUNCH.md` covers growing an audience and the store submissions.

When the app is live in a store, open `index.html`, find `var STORE = { ios: "", android: "" };` near the bottom, and paste the store links between the quotes. The **Coming soon** tag disappears from that button by itself.

## Rebuilding the logo files (only if the logo changes)

1. Install the tools once: `pip install playwright pillow`, then `playwright install chromium`.
2. In your Smart-Cart-App folder, run `python3 tools/build_icons.py` (every icon) and `python3 tools/build_splash.py` (the opening animation and the landing page logo).
3. Commit and push (Part 7, steps 4 to 6).

## If something isn't working

| What you see | What to do |
|---|---|
| smart-cart-app.com doesn't open | Wait 5 minutes after Part 4. Then check **Workers & Pages → smart-cart → Settings → Domains & Routes** lists `smart-cart-app.com`. |
| The Cloudflare deploy fails mentioning a "service", or smart-cart-app.com/api/health says "data server isn't connected" | The name on the `"services"` line of `wrangler.jsonc` doesn't match your data server Worker's name. Fix it (Part 3, step 3), then commit and push. |
| Signing in or making an account says "Accounts aren't switched on", Account says "coming soon" or "not backed up", or smart-cart-app.com/api/health shows `"accounts":false` | The data server has no account storage. Open **Workers & Pages → cartchart-data → Bindings → Add binding → KV namespace**, variable name `CC_KV`, create or pick a namespace (for example `smart-cart`), and click **Add binding** (it redeploys). `/api/health` then shows `"accounts":true`. |
| Log in on the website says the email and password don't match | Make the account in the app first (Account → Account & backup). The website uses the same one. |
| The website shows "Nothing backed up yet" | In the app, turn on Account → Account & backup, then change anything so it backs up. |
| Prices from Kroger, AI, or reminders say "off" | Check the matching key or binding in Part 3 (steps 5 to 7), then open smart-cart-app.com/api/health again. |
| The phone still shows the old version | Close the app fully and open it again, or pull down to refresh in the browser. |
