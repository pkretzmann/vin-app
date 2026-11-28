# Vinlager

Privat vinlager-app (PWA) til iPhone og iPad. Scan en etiket → Claude genkender vinen → læg flasker på lager med placering og kostpris. Udtag udlignes FIFO. Smagsnoter med halve stjerner, statistik over forbrug og værdi.

**Stack:** Vite + Svelte 5 + TypeScript · Cloudflare Pages + Pages Functions · D1 · R2 · Cloudflare Access · Claude API.

## Struktur

```
src/                 Svelte-frontend (dansk UI)
  views/             Lager, Scan, WineForm, WineDetail, Stats
  components/        StarRating, Sheet, WineCard, PurchaseFields
  lib/               api-klient, hash-router, billedskalering, formatering
functions/api/       Pages Functions (REST-API)
  _middleware.ts     bruger fra Cloudflare Access-header
  scan.ts            foto → R2 + Claude vision → felter + match mod lager
  wines/…            liste, opret, ret, slet, køb, udtag (FIFO)
  stats.ts, placements.ts, photo/[[key]].ts, me.ts
shared/              typer + serverhjælpere + FIFO-logik (stock.ts)
schema.sql           D1-skema
```

## Lokal udvikling

```bash
npm install
cp .dev.vars.example .dev.vars        # sæt din ANTHROPIC_API_KEY
npm run db:init:local                 # opretter tabeller i lokal D1
npm run pages:dev                     # bygger og starter på http://localhost:8788
```

`DEV_USER` i `.dev.vars` erstatter Cloudflare Access lokalt. Til hurtig UI-udvikling kan `npm run dev` (Vite) bruges i ét vindue og `npx wrangler pages dev --port 8788` i et andet – se proxy i `vite.config.ts`.

## Egen kopi til andre (fx familie)
Se **[OPSAETNING.md](OPSAETNING.md)** – hver installation har sin egen Cloudflare-konto, database og API-nøgle.
`wrangler.toml` indeholder pladsholdere; dit eget projektnavn og database-id sættes lokalt med
`./scripts/setup-local.sh <projektnavn> <database-id>` (git ignorerer derefter ændringerne).

## Deploy til Cloudflare (første gang)

```bash
npx wrangler login
npx wrangler d1 create vin-app
./scripts/setup-local.sh vin-app <database_id>
npx wrangler r2 bucket create vin-app-photos
npm run db:init:remote
npx wrangler pages project create vin-app --production-branch main
npx wrangler pages secret put ANTHROPIC_API_KEY --project-name vin-app
npm run deploy
```

### Cloudflare Access (vigtigt – før appen bruges)
Zero Trust → Access → Applications → **Add application** → Self-hosted:
- Domæner: `vin-app.pages.dev` **og** `*.vin-app.pages.dev` (preview-deployments)
- Policy: *Allow* – Emails: din og Sussis e-mail
- Login-metode: One-time PIN
- Session duration: fx 1 måned (færre genlogins i hjemmeskærms-appen)

Uden Access afviser API'et alle kald (401), fordi brugeren læses fra `Cf-Access-Authenticated-User-Email`. Sæt **aldrig** `DEV_USER` i produktion.

## Installér på iPhone/iPad
Åbn `https://vin-app.pages.dev` i Safari → log ind → Del → **Føj til hjemmeskærm**.

## Model og pris
Modellen sættes i `wrangler.toml` (`CLAUDE_MODEL`, standard `claude-sonnet-5-5`). Billeder skaleres til maks. 1568 px før upload. Tjek aktuelle priser på docs.claude.com.

## Offline og splash
- `public/sw.js` cacher app-skallen, hashede assets, etiketfotos og senest hentede lister/statistik. Offline vises et banner, og ændringer/scan er blokeret.
- Ved ændringer i sw.js: bump `VERSION` øverst i filen.
- iOS splash-billeder genereres med `python3 scripts/splash.py` (kræver Pillow + rsvg-convert); links ligger i `index.html`.

## Kendte begrænsninger / næste skridt
- Etiketfotos fra afbrudte scanninger bliver liggende i R2 (oprydning kan tilføjes).
- Access-login i iOS hjemmeskærms-PWA bør testes tidligt (separat cookie-lager).
