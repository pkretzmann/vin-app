# Vinlager

Privat vinlager-app (PWA) til iPhone, iPad og Android. Scan en etiket → Claude genkender vinen → læg flasker på lager med placering og kostpris. Udtag udlignes FIFO. Smagsnoter med halve stjerner, statistik over forbrug og værdi.

**Stack:** Vite + Svelte 5 + TypeScript · Cloudflare Pages + Pages Functions · D1 · R2 · Cloudflare Access · Workers AI (gratis) / Claude API (valgfri).

## Struktur

```
src/                 Svelte-frontend (dansk UI)
  views/             Lager, Scan, WineForm, WineDetail, Stats
  components/        StarRating, Sheet, WineCard, PurchaseFields
  lib/               api-klient, hash-router, billedskalering, formatering
functions/api/       Pages Functions (REST-API)
  _middleware.ts     bruger fra Cloudflare Access-header
  scan.ts            foto → R2 + genkendelse → felter + match mod lager
  wines/…            liste, opret, ret, slet, køb, udtag (FIFO)
  stats.ts, placements.ts, photo/[[key]].ts, me.ts
shared/              typer, serverhjælpere, FIFO-logik (stock.ts), genkendelse (recognize.ts)
migrations/          D1-migreringer (0001 = grundskema, 0002 = stil/alder/aftappet …)
```

## Lokal udvikling

```bash
npm install
cp .dev.vars.example .dev.vars        # sæt din ANTHROPIC_API_KEY
npm run db:init:local                 # kører migreringer mod lokal D1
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
npx wrangler pages secret put ANTHROPIC_API_KEY --project-name vin-app   # valgfri – se "Genkendelse"
npm run deploy
```

### Cloudflare Access (vigtigt – før appen bruges)
Zero Trust → Access → Applications → **Add application** → Self-hosted:
- Domæner: `vin-app.pages.dev` **og** `*.vin-app.pages.dev` (preview-deployments)
- Policy: *Allow* – Emails: din og Sussis e-mail
- Login-metode: One-time PIN
- Session duration: fx 1 måned (færre genlogins i hjemmeskærms-appen)

Uden Access afviser API'et alle kald (401), fordi brugeren læses fra `Cf-Access-Authenticated-User-Email`. Sæt **aldrig** `DEV_USER` i produktion.

## Installér på telefon/tablet
Åbn `https://vin-app.pages.dev` i Safari → log ind → Del → **Føj til hjemmeskærm**.

## Genkendelse (gratis eller Claude)
Styres af `SCAN_PROVIDER` i `wrangler.toml`:
- `auto` (standard): **Workers AI** (`WORKERS_AI_MODEL`, standard Gemma 4 26B) inden for Cloudflares gratis dagskvote. Fejler den (fx brugt kvote) og der er en `ANTHROPIC_API_KEY`, bruges Claude automatisk.
- `workers-ai`: kun gratis.
- `claude`: altid Claude (`CLAUDE_MODEL`).

Uden `ANTHROPIC_API_KEY` kører appen helt gratis. Med nøglen vises knappen "Genkend igen med Claude" ved svære etiketter (fotoet hentes fra R2, så der uploades ikke igen).
Billeder skaleres til maks. 1568 px før upload. Tjek aktuelle priser og kvoter hos Cloudflare og Anthropic.

Bemærk: AI-bindingen kalder altid Cloudflare – også under `wrangler pages dev` – så lokal udvikling kræver `npx wrangler login`.

## Hent opdateringer
```bash
./scripts/update.sh        # henter seneste version og bevarer dit projektnavn + database-id
npm run db:migrate:remote  # kører evt. nye databaseændringer (sikkert at køre hver gang)
npm run deploy
```

## Offline og splash
- `public/sw.js` cacher app-skallen, hashede assets, etiketfotos og senest hentede lister/statistik. Offline vises et banner, og ændringer/scan er blokeret.
- Ved ændringer i sw.js: bump `VERSION` øverst i filen.
- iOS splash-billeder genereres med `python3 scripts/splash.py` (kræver Pillow + rsvg-convert); links ligger i `index.html`.

## Kendte begrænsninger / næste skridt
- Etiketfotos fra afbrudte scanninger bliver liggende i R2 (oprydning kan tilføjes).
- Access-login i iOS hjemmeskærms-PWA bør testes tidligt (separat cookie-lager).
