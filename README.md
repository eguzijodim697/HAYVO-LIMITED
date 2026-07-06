# HAYVO LIMITED — Ecommerce Site

Static HTML/CSS/JS storefront for HAYVO LIMITED, wired to Stripe via Netlify Functions.
Add or edit products directly in the Stripe Dashboard — nothing on the site is hardcoded,
so new products appear automatically.

## Stack
- Plain HTML + CSS + vanilla JS (no framework, no build step)
- Netlify Functions (Node) for all Stripe calls
- Stripe Checkout (Hosted) for payment — the whole basket is paid in one transaction

## 1. Set your Stripe keys
In the Netlify site dashboard: **Site settings → Environment variables**, add:

| Key | Value |
|---|---|
| `STRIPE_SECRET_KEY` | your Stripe secret key (starts with `sk_live_` or `sk_test_`) |

Never put the secret key in any file that gets deployed to the browser. The functions
in `netlify/functions/` read it from `process.env.STRIPE_SECRET_KEY` on the server side only.

Optionally, if you later add Stripe.js elements directly in a page, put your
**publishable** key (`pk_...`, safe to expose) in `assets/js/config.js`.

## 2. Add products in Stripe
For each product in **Stripe Dashboard → Product catalogue**:
- Set a **Name**, **Description**, and upload at least one **image**.
- Set a **default price** (one-time, not recurring).
- Optional metadata fields the site reads automatically:
  - `category` — e.g. `Cleansers`, `Serums`, `Moisturisers` (used for the filter pills)
  - `skin_type` — e.g. `All skin types`, `Oily / combination`
  - `volume` — e.g. `50ml`
  - `ingredients` — key ingredients shown on the product page

As soon as a product is **Active** with a **default price**, it will appear on
`products.html`, in the homepage "Popular right now" section, and on its own
`product.html?id=...` page — no code changes needed.

## 3. Deploy
1. Push this folder to a Git repository (GitHub/GitLab/Bitbucket) or drag-and-drop
   the folder into Netlify's manual deploy.
2. In Netlify: **New site from Git**, select the repo. Build settings are already
   defined in `netlify.toml` (publish directory `.`, functions in `netlify/functions`).
3. Add the `STRIPE_SECRET_KEY` environment variable (step 1) and deploy.
4. Once live, test a full checkout in Stripe **test mode** before switching to live keys.

## File structure
```
index.html        Homepage
products.html      Full catalogue with category filters
product.html       Single product page (?id=prod_XXXX)
about.html         Company story, values, audiences
contact.html       Contact info + enquiry form
faq.html           FAQ accordion
success.html       Post-checkout confirmation (clears basket)
cancel.html        Checkout cancelled
privacy.html        Privacy Policy
terms.html          Terms of Service
refund.html         Refund Policy
netlify.toml        Netlify build/redirect config
package.json         Node dependency (stripe)
assets/css/style.css  All site styling (design tokens at the top)
assets/js/config.js   Public config (API paths, publishable key placeholder)
assets/js/main.js     Cart, product rendering, checkout, UI interactions
netlify/functions/
  get-products.js    Lists all active Stripe products + prices
  get-product.js     Fetches one product by id
  create-checkout.js Creates a Stripe Hosted Checkout session for the whole basket
```

## Notes
- The basket is stored in the browser (`localStorage`), so it survives a page refresh
  until checkout succeeds (cleared automatically on `success.html`).
- All products are cosmetic-only; product and legal copy avoids any medical claims.
- Shipping countries for Checkout are pre-set to the UK + 12 EU markets in
  `create-checkout.js` — edit the `allowed_countries` array to adjust.
