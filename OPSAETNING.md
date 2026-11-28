# Opsætning af dit eget vinlager

Denne guide sætter din **egen** kopi af Vinlager op – med din egen database, dit eget login og din egen Claude-nøgle. Intet deles med andre lagre.

Regn med ca. 30–45 minutter første gang.

## Det skal du bruge

| Hvad | Hvorfor | Pris |
|---|---|---|
| En computer med **Node.js 20+** og **Git** | Til at bygge og uploade appen | Gratis |
| En **GitHub-konto** | Til at hente koden og opdateringer | Gratis |
| En **Cloudflare-konto** (dash.cloudflare.com) | Hosting, database, fotos, login | Gratis plan rækker |
| *Valgfrit:* en **Anthropic API-nøgle** (console.anthropic.com) | Bedre genkendelse af svære etiketter | Betaling pr. scanning – sæt et lavt forbrugsloft |

Genkendelsen kører som standard **gratis** på Cloudflare Workers AI (inden for en daglig gratis kvote, der rækker til langt flere scanninger end du får brug for). Claude-nøglen er kun et tilvalg.

Priser kan ændre sig – tjek selv de aktuelle vilkår hos Cloudflare og Anthropic.

## 1. Hent koden

Du får adgang til repoet fra Peter. Lav en **fork** til din egen GitHub-konto (knappen *Fork* på GitHub), og klon den:

```bash
git clone https://github.com/<dit-brugernavn>/vin-app.git
cd vin-app
git remote add upstream https://github.com/pkretzmann/vin-app.git
npm install
```

## 2. Opret ressourcer i Cloudflare

```bash
npx wrangler login                          # åbner browseren – log ind på din Cloudflare-konto
npx wrangler d1 create vin-app              # notér "database_id" i outputtet
npx wrangler r2 bucket create vin-app-photos
```

Vælg et projektnavn, der er dit eget (det bliver din adresse: `<navn>.pages.dev`), fx `vin-app-jonas`. Kør så:

```bash
./scripts/setup-local.sh vin-app-jonas <database_id fra ovenfor>
```

Scriptet skriver navn og database-id ind i `wrangler.toml` og sørger for, at git ignorerer det – så dine indstillinger aldrig blandes med andres.

## 3. Opret tabeller og deploy

```bash
npm run db:init:remote
npx wrangler pages project create vin-app-jonas --production-branch main
npx wrangler pages secret put ANTHROPIC_API_KEY --project-name vin-app-jonas   # VALGFRIT – spring over for gratis drift
npm run deploy
```

Når deploy er færdig, står adressen i terminalen, fx `https://vin-app-jonas.pages.dev`.

## 4. Lås appen med login (vigtigt)

Appen virker først, når den er beskyttet af Cloudflare Access – ellers afviser den alle kald.

1. Cloudflare-dashboard → **Zero Trust** (første gang skal du vælge et teamnavn og gratis-planen).
2. **Access → Applications → Add an application → Self-hosted**.
3. Tilføj to domæner: `vin-app-jonas.pages.dev` og `*.vin-app-jonas.pages.dev`.
4. Session duration: fx **1 måned**.
5. Policy: *Allow* → *Include* → **Emails** → din e-mail (og evt. kærestes/samboers).
6. Login-metode: **One-time PIN**.

Åbn adressen – du får en kode på mail, og så er du inde.

## 5. Installér på telefon eller tablet

**iPhone / iPad:** åbn adressen i **Safari** → log ind → **Del-knappen** (nederst på iPhone, øverst til højre på iPad) → **Føj til hjemmeskærm** → **Tilføj**.

**Android:** åbn adressen i **Chrome** → log ind → **⋮** øverst til højre → **Installér app** (eller *Føj til startskærm*) → **Installér**.

Nu åbner den som en app med eget ikon. Se også den illustrerede manual: `https://<dit-projektnavn>.pages.dev/manual.html`.

## Hent opdateringer senere

Når Peter har forbedret appen:

```bash
./scripts/update.sh
npm run db:migrate:remote
npm run deploy
```

Scriptet henter den nye version og sætter automatisk dit eget projektnavn og database-id tilbage i `wrangler.toml`.

`db:migrate:remote` kører kun de databaseændringer, der ikke allerede er kørt – den er sikker at køre hver gang.

## Lokal udvikling (valgfrit)

```bash
cp .dev.vars.example .dev.vars     # ANTHROPIC_API_KEY er valgfri
npm run db:init:local
npm run pages:dev                  # http://localhost:8788
```

## Hvis noget driller

- **"Ikke logget ind" / 401** → Access-applikationen mangler eller dækker ikke domænet (husk `*.`-domænet til preview-adresser).
- **Scan fejler med "Workers AI … neurons"** → dagens gratis kvote er brugt; den nulstilles kl. 01:00 dansk tid (00:00 UTC).
- **Scan fejler med "Claude API 401"** → forkert eller manglende `ANTHROPIC_API_KEY`. Sæt den igen og kør `npm run deploy`.
- **Scan fejler med "Claude API 400" om model** → modellen i `wrangler.toml` (`CLAUDE_MODEL`) findes ikke længere; skift til en aktuel model fra docs.claude.com.
- **Database-fejl om manglende tabel eller kolonne** → kør `npm run db:migrate:remote`.
