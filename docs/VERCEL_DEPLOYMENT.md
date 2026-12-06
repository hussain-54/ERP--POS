# Vercel deployment guide (ERP POS)

Repository: `https://github.com/hussain-54/ERP--POS`  
Branch: `main`  
This guide reflects the **audited** monorepo (Build Output API). Do not follow older “web-only / `build:web` / Node 20” notes elsewhere without checking this file first.

**Constraint:** configure the Vercel project yourself via the GitHub integration. This repo does not require or use Vercel CLI login for readiness.

---

## Architecture

| Layer | Technology |
|-------|------------|
| Frontend | React 18 + Vite 6 + TanStack Query + React Router (`apps/web`) |
| API | Express (`apps/api`) bundled as one serverless function |
| Data | Supabase Postgres + Auth + RLS (`supabase/migrations`) |
| Deploy | **Vercel Build Output API v3** (`.vercel/output`) — not Next.js |

Co-hosted model: SPA static files + `/api/*` and `/health` → Express function on the **same** Vercel project (same-origin browser calls).

```text
npm ci
  → npm run build:vercel
      → build packages
      → Vite build (VITE_API_URL forced empty)
      → scripts/emit-vercel-output.cjs
          → .vercel/output/static          (SPA)
          → .vercel/output/functions/api.func  (Express, nodejs24.x)
          → .vercel/output/config.json     (routes + SPA fallback)
```

Auth model: Bearer JWT in `localStorage` (not HTTP-only cookies). Browser uses Supabase anon key; API uses user JWT and service role where needed.

---

## Vercel project settings (GitHub import)

| Setting | Value |
|---------|--------|
| Framework preset | **Other** / None (`vercel.json` has `"framework": null`) |
| Root directory | Repository root |
| Install command | `npm ci` |
| Build command | `npm run build:vercel` |
| Output directory | **Leave empty** — build writes `.vercel/output`. Do **not** set `apps/web/dist` |
| Node.js version | **24.x** (`.nvmrc`, `engines.node`) |

Never run Electron packaging on Vercel. `.npmrc` must not set `script-shell=cmd.exe`.

Express is exported as `export default createApp()` with `shouldAddHelpers: true` in `.vc-config.json` (no `serverless-http` wrapper in source).

---

## Required environment variables

Set in **Vercel → Project → Settings → Environment Variables** for Production (and Preview if using the same Supabase project).

### Build-time (public / Vite — baked into the browser bundle)

| Variable | Required | Notes |
|----------|----------|--------|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Anon / publishable key only |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | No | Alias for anon key |
| `VITE_API_URL` | **No** (leave empty) | Empty = same-origin `/api`. Never set `localhost` on Vercel |

### Runtime (server / serverless — never use `VITE_` for secrets)

| Variable | Required | Notes |
|----------|----------|--------|
| `SUPABASE_URL` | Yes | Prefer explicit; API can fall back to `VITE_SUPABASE_URL` |
| `SUPABASE_ANON_KEY` | Yes | Prefer explicit |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Server only** — never in Vite |
| `APP_ENV` | Yes | `production` |
| `NODE_ENV` | Yes | `production` |
| `LOG_LEVEL` | No | Default `info` |
| `API_CORS_ORIGIN` | Custom domain: **Yes** | Exact web origin; also used for password-reset `redirectTo`. Optional on `*.vercel.app` |

Optional integrations (`PAYMENT_GATEWAY_SECRET`, `ENCRYPTION_KEY`, `SMTP_PASSWORD`, `OAUTH_CLIENT_SECRET`) are documented in `.env.example` but are **not** hard boot dependencies.

Templates: `.env.example`, `.env.production.example`.

---

## Database prerequisites (Supabase)

1. Create a dedicated production Supabase project.
2. Apply **all** migrations in `supabase/migrations/` (`npx supabase db push` or equivalent).
3. Optionally run `supabase/seed.sql` (demo only).
4. Bootstrap first owner if needed (`supabase/bootstrap_first_owner.sql`) and **change the demo password immediately**.
5. Confirm Auth users have matching `user_profiles` / org membership.

`npm run db:verify` only checks migration files / RLS patterns locally — it does **not** connect to your live project.

---

## Deployment steps (GitHub → Vercel)

1. Push `main` to `https://github.com/hussain-54/ERP--POS`.
2. In Vercel: **Add New Project** → Import that GitHub repo (you perform this; agents must not use your Vercel account).
3. Confirm settings match the table above (framework Other, build `npm run build:vercel`, no output directory).
4. Add all required env vars (build + runtime).
5. Deploy. Wait for build success.
6. Apply Supabase migrations before expecting login/POS to work.

---

## Production verification checklist

After deploy (run yourself against the live URL):

1. `GET https://<host>/health` → `{ ok: true, ... }`
2. `GET https://<host>/health/supabase` → configured / ok (not 503)
3. Open `/login` → sign in with a real owner/cashier
4. POS: products → cart → payment → COMPLETE SALE (stock + invoice)
5. Soft refresh on a deep route (SPA fallback) still loads the app
6. Optional: `SMOKE_API_URL=https://<host> SMOKE_WEB_URL=https://<host> npm run smoke:online`

Local pre-deploy (no Vercel account needed):

```bash
npm ci
npm run typecheck
npm run test:foundation
npm run build:vercel
# confirm .vercel/output/functions/api.func/.vc-config.json → "runtime": "nodejs24.x"
```

`npm run lint` is an alias of `typecheck` (no ESLint). There is no GitHub Actions workflow in this repo.

---

## Common deployment errors

| Symptom | Cause | Fix |
|---------|--------|-----|
| Invalid / disabled Node runtime | `nodejs20.x` | Repo emits `nodejs24.x`; ensure latest `main` and no dashboard override to 20 |
| Build hangs ~45 minutes | Vite/esbuild open handles | Use `build:vercel` (sets `VERCEL`/`CI` + force exit). Do not replace with bare `vite build` |
| `ENOENT spawn cmd.exe` | Bad `.npmrc` `script-shell` | Keep repo `.npmrc` (no cmd.exe) |
| Login fails / API unreachable | `VITE_API_URL=http://localhost:4000` | Clear `VITE_API_URL` and redeploy |
| Only SPA works, `/api` 404 | Output dir set to `apps/web/dist` | Clear output directory so Build Output API is used |
| Cold start / 503 config error | Missing `SUPABASE_*` / service role | Set runtime env; `assertProductionConfig` fails fast on serverless entry |
| Password reset wrong host | Custom domain without `API_CORS_ORIGIN` | Set `API_CORS_ORIGIN=https://your-domain` |
| Function timeout | Heavy report/import > 30s | `maxDuration: 30` on `api.func`; split work or raise plan limits |
| Catalog export hits localhost | Old bundle | Use `env.apiUrl` (fixed on current `main`) |

---

## Operational limits (not build blockers)

- Single Express bundle ~3MB → colder starts on serverless.
- `maxDuration: 30` seconds per invocation.
- Outbound WebSocket to Supabase Realtime only (no inbound WS server on Vercel).
- Physical USB printers remain a desktop/Electron concern.
- Bootstrap / E2E demo credentials in-repo are for setup — change before production use.

---

## Related docs

- `.env.production.example` — production env template
- `docs/VERCEL_READINESS_REPORT.md` — GO/NO-GO audit report
- `docs/GITHUB_DEPLOYMENT.md` — general GitHub / multi-host notes
- `docs/VERCEL_LOGIN_FIX.md` — same-origin login history
- `docs/PRODUCTION_READINESS.md` — store-floor POS / Electron CRITICAL items
