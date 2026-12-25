# Launching Smart Cart: what's built, what you set up, in order

## Already built into the app
- Accounts with cloud backup and restore on any phone, password reset by email, and in-app account deletion (Apple requires deletion when an app has sign-up).
- Smart Cart Pro subscriptions with Stripe Checkout, the Stripe billing portal to manage or cancel, and a webhook that keeps Pro on or off.
- Free tier limits that only switch on once Pro is for sale: AI scans a day (`FREE_AI_PER_DAY`, default 5); starting a family needs Pro (joining one is free).
- Invite codes: a new account with a friend's code gives both people 14 days of Pro. Every new account starts with 7 days of Pro.
- Share cards (meal and "my week") sized for Instagram and TikTok, with your invite code on them.
- Amazon affiliate links in Kitchen gear (set `APP.amazonTag` in `js/core.js`).
- Store cards (loyalty barcodes the register scans) and checkout mode.
- Draft privacy policy (`privacy.html`) and terms (`terms.html`), linked from sign-up. Fill in the brackets and have them reviewed.

## 1. Turn on accounts and Pro on your worker (about 30 minutes)
1. Worker → Settings → Bindings: make sure KV `CC_KV` and Workers AI `AI` are bound.
2. stripe.com → create an account → Products → add "Smart Cart Pro" with two recurring prices (for example $4.99/month and $29.99/year). Copy both price IDs (`price_...`).
3. Stripe → Developers → API keys: copy the secret key. Developers → Webhooks → Add endpoint: `https://YOUR-WORKER.workers.dev/stripe/webhook`, events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy its signing secret (`whsec_...`).
4. Worker → Settings → Variables and Secrets, add: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `STRIPE_WEBHOOK_SECRET` (secrets), and `APP_URL` = your site address (for example `https://yourname.github.io/Smart-Cart-App`).
5. Optional password-reset emails: resend.com → API key → add `RESEND_API_KEY` and `MAIL_FROM` (an address on a domain you verified there).
6. Paste the new `server/worker.js`, Deploy. Test with Stripe's test mode keys first (card 4242 4242 4242 4242), then switch to live keys.

## 2. Get a following before the stores (free)
- Post short videos of real features: snapping a meal, the fridge scan suggesting dinner, "my list is $11 cheaper at Hannaford this week", the 3D kitchen. Share cards make this one tap.
- Give your invite code in every post; both sides get Pro time, so people share it.
- A custom domain (about $12/year) looks more trustworthy than github.io for the web version.

## 3. The App Store and Google Play
1. Accounts: Apple Developer Program ($99/year, needs a Mac with Xcode for building), Google Play Console ($25 once).
2. On the Mac: install Node, then in this folder run `npm install`, `npx cap add ios`, `npx cap add android`, then `npm run ios` (or `npm run android`). This wraps this exact app.
3. Point the app at your worker: it remembers the server address you enter in Account; for the store build, set it once in `js/core.js` (the `server` default) so new users don't have to.
4. Payments inside the iOS app: Apple's rules for digital subscriptions change; check the current App Store Review Guidelines (section 3.1) when you submit. The always-allowed route is Apple's in-app purchase (RevenueCat's Capacitor plugin makes it simple and can unlock the same Pro). Google Play has similar rules for Android.
5. App privacy answers: you collect email (account), health and fitness data (food log, weight, body tests; stored on device and in the optional backup), photos (sent to AI, not kept), coarse location (ZIP code). No tracking, no ads.
6. Screenshots: Today, Snap a meal result, Fridge scan with outlines, Coupons with weekly ads, Foods database, 3D kitchen.
7. Body tests: describe them as wellness estimates, not medical measurements (they already say so in the app).

## What still can't be done by an app alone
- QR codes or coupons that store registers accept: that needs each chain's own system. ALDI has no coupons or loyalty program at all. What works today: store-card barcodes, digital coupons loaded in the store's own app, and paper manufacturer coupons.
- Live prices at every chain: only Kroger has an open API; Flipp's weekly ads cover sale prices; receipts cover the rest.

## App icon, widgets and notifications in the store app

Follow `native/README.md`: it puts the Smart Cart icon in place (light, dark and tinted on iPhone; adaptive and themed on Android), adds the Home Screen widgets and the notification icon, and sets up the links that open the right screen.
