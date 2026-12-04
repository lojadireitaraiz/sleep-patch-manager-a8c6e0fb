<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The public X/Twitter CSV catalog derives standalone products and prices from the shared cart KITS; keep catalog JPEG copies beside their source photos and omit conditional checkout offers. Why: scheduled imports must match purchasable products without duplicating pricing rules.

- Store pages are the original HTML files in `src/site/`, served raw by route server handlers via `src/lib/static-page.ts`; their CSS/JS/images/fonts/media live in `public/` at the same paths the HTML references. Why: the site is a verbatim copy of an existing store and must render identically.
- Store images stay as real files in `public/images/`, never `/__l5e/` CDN asset pointers. Why: the site is also deployed outside Lovable (Vercel), where `/__l5e/` URLs do not exist.
- The splat route `$.tsx` returns the home page for unknown paths. Why: mirrors the original server's catch-all fallback.
- The cart is our own drawer (`public/cart/`), injected into every page by `injectCart` in `src/lib/static-page.ts`; it intercepts the original store's buy/cart clicks in the capture phase and stores the cart in localStorage. Pricing/coupon/shipping rules live in `public/cart/cart-core.js` and are tested in `src/test/cart-rules.test.ts`. Why: the original store's cart and checkout backend is not available here.
- Checkout is our own React page `/checkout` (3 steps + order summary, styled with the store's tokens in `src/styles.css`); the drawer's "Finalizar compra" navigates there, and it shares the drawer's localStorage cart through `src/lib/cart.ts`. Form masks/validation live in `src/lib/checkout-form.ts` (tested). Why: the whole purchase happens on our site, with no external checkout.
- Payments go through our server route `src/routes/api/public/payment.ts`, which validates the order and recomputes prices with `buildOrder` from `cart-core.js` (cents), then creates the Pix (`/gateway/pix/receive`) or card (`/gateway/card/receive`) charge on VizzionPay (bodies built by `src/lib/vizzionpay.ts`, tested; `x-public-key`/`x-secret-key` headers from the `VIZZIONPAY_PUBLIC_KEY` and `VIZZIONPAY_SECRET_KEY` secrets, read only on the server). The Pix QR image is drawn server-side from the copy-and-paste code. The Pix/card screens poll `src/routes/api/public/payment-status.ts` (VizzionPay GET /transactions?id=) gently, because VizzionPay blocks aggressive polling; it returns only the status. The webhook `vizzionpay-webhook.ts` only acknowledges. The order bump is `BUMP` in `cart-core.js` (cart item `bump-1`, max 1, needs a kit), so the server prices it too. Why: the browser must never set prices or see the secret key.
- Card fields (number, holder, expiry, CVV) are typed on `/checkout`, validated by `validateCard` and shaped by `cardForGateway` in `src/lib/checkout-form.ts`, then passed through `payment.ts` to VizzionPay in the same request. Never store, log or echo card data. When VizzionPay answers `needThreeDs`, `CardScreens.tsx` runs VizzionPay's browser 3DS SDK (pinned version + SRI in `VIZZIONPAY_3DS_SDK`) with the public key and card data still in memory (no CVV), then confirms the final status through the server. `CARD_LIVE` in `src/routes/checkout.tsx` can pause card charging (the option stays visible and only asks for Pix, sending nothing). Why: limits handling of raw card data (PCI) and the sale is only approved by the server.
- The checkout imports icons from `src/components/checkout/icons.tsx` (inline lucide copies), shows order-summary photos from `public/images/thumbs/`, and renders its form on the server with a placeholder summary until the saved cart is read. Why: keeps `/checkout` fast to open; don't import `lucide-react` or full-size photos there.
- The account screens `/criar-conta` and `/entrar` are React pages built from the checkout's header, footer and field blocks (`src/components/account/parts.tsx`); the store's account links point to them, and their form rules live in `src/lib/account-form.ts` (tested). They don't save or send anything yet. Why: reuses the store's look, and the owner wanted the screens before real accounts.
- The site also deploys on Vercel from the connected Git repo. Keep `vite.config.ts` free of a pinned nitro `preset` (the Lovable sandbox always builds for Cloudflare and ignores `NITRO_PRESET`); pin the Vercel target with the `NITRO_PRESET=vercel` env var in Vercel's own build settings instead. Why: the Vercel build output (`.vercel/output`) only appears when the build runs outside the Lovable sandbox.
- Google Analytics 4 is loaded directly with gtag.js (measurement id in `src/lib/google-tag.ts`), added to the store pages by `injectGoogleTag` in `src/lib/static-page.ts` and to the React pages in `src/routes/__root.tsx`; no Google Tag Manager container, and never paste Google snippets into `src/site/*.html`. Why: one copy, loaded once per page; the owner removed Tag Manager.
