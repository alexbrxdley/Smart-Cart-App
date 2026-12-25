# smart-cart-app.com on Cloudflare

How the site is laid out:

- **smart-cart-app.com**: one page, with the big animated lime S, the App Store and Google Play buttons, and **Log in** at the top right (`index.html`).
- **smart-cart-app.com/account.html**: after logging in, your Smart Cart: today's calories and protein, your shopping list and the cheapest way to shop it, your next grocery run, your budget, recent runs and this week's meals. It shows what the app last backed up and checks again every minute (`account.html`, `site/`).
- **smart-cart-app.com/app/**: the Smart Cart app itself (everything in `app/`).
- **smart-cart-app.com/api/...**: Smart Cart's data server (your existing Worker, made from `server/worker.js`). The site hands `/api/` on to it, so everything lives on one address.

You do Part 1 once, Part 2 once, and Part 3 once. After that, every push from GitHub Desktop updates the site by itself.

## Part 1: Buy the domain (Cloudflare Registrar)

1. Start at **dash.cloudflare.com** and sign in with the same account you use for bradley-analytics.com.
2. In the left menu, click **Domain Registration → Register Domains**.
3. Type `smart-cart-app.com` in the search box and press Enter.
4. If it says available, click **Purchase**. If it's taken, pick another name and tell me, so I can change the site's settings to match.
5. Choose **1 year** and leave **Auto-renew** on. Cloudflare charges what the registry charges, about $10–11 a year for a .com (the checkout shows the exact price).
6. Fill in your contact details. Cloudflare keeps them private (WHOIS redaction) for free.
7. Pay. The domain then shows on your account home page, usually as **Active** within a few minutes. That's the end of Part 1.

## Part 2: Check your data server's name

1. Still on dash.cloudflare.com, click **Workers & Pages** in the left menu.
2. Find the Worker you made for Smart Cart's data (Kroger prices, AI, accounts). Note its exact name, for example `cartchart-data`.
3. If it's **not** `cartchart-data`, open `wrangler.jsonc` in this folder and replace `cartchart-data` on the `"services"` line with your Worker's name. Save, then commit and push in GitHub Desktop. That's the end of Part 2.

## Part 3: Put the site on Cloudflare (from the GitHub repository)

1. On dash.cloudflare.com, click **Workers & Pages**, then **Create**.
2. On the **Workers** tab, click **Import a repository**.
3. Click **Connect GitHub** (only the first time), let Cloudflare see your **Smart-Cart-App** repository, then pick **Smart-Cart-App**.
4. Fill in the settings:
   - **Project name**: `smart-cart`
   - **Build command**: leave it empty
   - **Deploy command**: `npx wrangler deploy`
   - **Root directory**: leave it as `/`
5. Click **Create and deploy**. Wait about a minute for the green check.
6. Open **smart-cart-app.com**. You should see the lime S drawing itself. If the address doesn't open yet, wait 5 minutes (new addresses take a moment), then try again. That's the end of Part 3.

From now on: commit and **Push origin** in GitHub Desktop, and Cloudflare publishes it by itself in about a minute (you can watch it under **Workers & Pages → smart-cart → Deployments**).

## Part 4: Point Pro payments at the new address (only if you set up Stripe)

1. On dash.cloudflare.com, open **Workers & Pages → your data server Worker → Settings → Variables and Secrets**.
2. Find **APP_URL** and click **Edit**. Set it to `https://smart-cart-app.com/app/`, then click **Deploy**. That's the end.

## On your phone

1. Open **smart-cart-app.com/app/** in Safari (iPhone) or Chrome (Android).
2. Tap **Share → Add to Home Screen**. The icon is the lime S on black, named Smart Cart.
3. The app starts empty at its new address. If you have a Smart Cart account, open **Account → Account & backup** and sign in to bring your data back. New installs talk to `https://smart-cart-app.com/api` by themselves; if yours shows another server under **Account → Data server**, you can leave it or change it to that.

## The store buttons

Once the app is live in a store, open `index.html`, find `var STORE = { ios: "", android: "" };` near the bottom, and paste the store links between the quotes. The **Coming soon** tag disappears from that button by itself.
Apple and Google each publish official badge artwork ("Download on the App Store", "Get it on Google Play") for developers to use. If you'd rather use those than the plain buttons, download them from Apple's and Google's marketing pages and I'll swap them in.
