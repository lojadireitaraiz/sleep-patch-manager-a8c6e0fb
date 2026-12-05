# Roadmap

- [ ] Install Meta Pixel 2106672070072170 with consent-gated PageView and verified Purchase via browser + Conversions API
- [x] Create a public CSV catalog for X/Twitter with every standalone kit, current prices, images and purchase links
- [ ] Deploy the new catalog URL on patchsleep.shop through Vercel — waiting on the external deployment

- [x] Remove the search (magnifying glass) icon from the header on every page
- [x] Remove the "Cabelo, Pele e Unha" category block the user marked on the home page
- [x] Remove the three promo banners from the mobile menu drawer
- [x] Free shipping threshold changed from R$199 to R$97 (pages, cart rules, tests)
- [ ] Confirm with the user whether the coral "2 Pacotes" card outline should also become blue
- [x] Vega Pix checkout built in the cart (form, CEP autofill, QR code screen, tests)
- [x] Vega key and domain (patchsleep.shop) saved; orders go through checkout.patchsleep.shop and pass Vega's domain check
- [x] Vega integration removed (API route, secrets, card redirect); checkout runs fully on the site
- [x] Card fields (number, name, expiry, CVV, installments) on the checkout payment step
- [x] Payment gateway switched from CrazyPay to VizzionPay (Pix + card + 3DS SDK), keys saved
- [x] Gateway switched VizzionPay -> LiberPay (Pix), keys saved
- [x] Gateway switched back LiberPay -> VizzionPay (Pix + card live); test Pix created
- [x] Project is on GitHub, public: https://github.com/projetoslovable2027-web/sleep-patch-manager (262 files, contents verified identical to the project)
- [x] Own checkout page /checkout (Identificação → Entrega → Pagamento Pix + resumo) in the store's design, replacing the Vega-link idea
- [x] All work committed locally (HEAD 686e667); Vercel build verified: `NITRO_PRESET=vercel` emits `.vercel/output`
- [ ] Vercel deploy: connect Git sync (Project settings → Git), then point Vercel at the new repo with `NITRO_PRESET=vercel` + VizzionPay/X keys as env vars
- [ ] Card on VizzionPay — account has no card acquirer enabled ("Nenhuma adquirente disponível"); waiting on the user/VizzionPay to enable card
