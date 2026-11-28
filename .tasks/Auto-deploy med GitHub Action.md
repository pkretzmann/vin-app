# Auto-deploy til Cloudflare Pages med GitHub Action

## Context

Pages-projektet `vin-app` er oprettet ved direct upload ("Git Provider: No"), så en push til GitHub
deployer ikke noget – det sker kun med `npm run deploy`. Projektet kan ikke kobles til Git bagefter,
så i stedet deployer en GitHub Action med `wrangler pages deploy`.

Workflowen er skrevet: `.github/workflows/deploy.yml`. Ved push til `main` (eller manuel kørsel)
kører den `npm ci` → `npm run check` → indsætter projektnavn og database-id i `wrangler.toml` →
`npm run build` → `wrangler d1 migrations apply --remote` → `wrangler pages deploy --branch main`. Mangler secrets, springes deploy over med
en advarsel i stedet for at fejle.

Database-id'et står kun i den lokale `wrangler.toml` (skip-worktree), så CI får det som secret.

Mangler kun secrets på GitHub – kan sættes fra Claude Code-prompten:

```
! gh secret set CLOUDFLARE_API_TOKEN
! gh secret set CLOUDFLARE_ACCOUNT_ID --body 4e094a03f8738763a47403230f6f43c2
! gh secret set D1_DATABASE_ID --body 487557c5-9f22-4307-aed3-cd578dd32921
```

API-tokenet oprettes i Cloudflare: My Profile → API Tokens → Create Token → Custom token med
**Account · Cloudflare Pages · Edit** og **Account · D1 · Edit** (Edit – ikke Read – fordi workflowet kører databasemigreringer).

## Definition of done

- [ ] API-token oprettet i Cloudflare med Pages Edit + D1 Edit
- [ ] Secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` og `D1_DATABASE_ID` sat på GitHub-repoet
- [ ] `.github/workflows/deploy.yml` committet og pushet til `main`
- [ ] Første workflow-kørsel er grøn, og deployet står som Production i `wrangler pages deployment list`
- [ ] Appen virker på https://vin-app.pages.dev efter auto-deploy (inkl. D1-data og scanning)
- [ ] README/OPSAETNING.md nævner, at push til `main` deployer automatisk
