# Vercel readiness report — ERP POS

**Date:** 2026-12-06  
**Repo:** https://github.com/hussain-54/ERP--POS  
**Baseline commit before this work:** `0c2e782`  
**Constraint:** No Vercel account/CLI/dashboard access used.

---

## 1. Architecture

| Layer | Stack |
|-------|--------|
| Frontend | React 18 + Vite 6 + TanStack Query + React Router (`apps/web`) |
| API | Express (`apps/api`) → single serverless function |
| Data | Supabase Postgres + Auth + RLS |
| Deploy | **Build Output API v3** (`.vercel/output`), `framework: null`, Node **24.x** |

Not Next.js. Co-hosted SPA + `/api` + `/health` on one Vercel project.

---

## 2. Issues discovered

| # | Issue | Root cause |
|---|--------|------------|
| 1 | Stale docs (Node 20, `build:web`, web-only) | Docs not updated after Build Output API migration |
| 2 | Catalog export/templates used `localhost:4000` | Bypassed `env.apiUrl` |
| 3 | Missing secrets → opaque 503s on Vercel | `vercel-entry` skipped `assertProductionConfig` |
| 4 | Dirty `api/index.js` on every emit | Emit rewrote tracked stub |
| 5 | Placeholder env values may not fail assert | Detectors missed `your-prod-*` |
| 6 | Localhost could remain in prod bundle | Dev fallback reachable; root `.env` `VITE_API_URL` / `NODE_ENV` |
| 7 | **Malware appended to `apps/web/postcss.config.js`** | Obfuscated payload after legitimate export (already on `main`) — **removed** |
| 8 | Env/docs incomplete for Vercel co-host | No `VERCEL_DEPLOYMENT.md`; conflicting `VITE_API_URL` guidance |

---

## 3. Files modified

- `apps/web/src/features/product-management/catalog-api.ts` — use `env.apiUrl`
- `apps/web/src/lib/env.ts` — localhost only under `import.meta.env.DEV`
- `apps/web/postcss.config.js` — **cleaned malware**; restore clean Tailwind/PostCSS config
- `apps/api/src/vercel-entry.ts` — `assertProductionConfig()`
- `apps/api/src/config.ts` / `config.test.ts` — `isEnvPlaceholder` widened
- `apps/api/src/lib/node-websocket.ts` — Node 24 comment
- `scripts/emit-vercel-output.cjs` — stop rewriting tracked `api/index.js`
- `scripts/build-vercel.cjs` — force empty `VITE_API_URL` + `NODE_ENV=production`
- `api/index.js` — stable stub documenting Build Output path
- `.env.example`, `.env.production.example`, `.env.staging.example`
- `docs/VERCEL_DEPLOYMENT.md` (**new**), `docs/VERCEL_READINESS_REPORT.md` (**new**)
- `docs/GITHUB_DEPLOYMENT.md`, `ONLINE_DEPLOYMENT_REPORT.md`, `VERCEL_LOGIN_FIX.md`, `VERCEL_BUILD_FIX_REPORT.md`, `README.md`

---

## 4. Fixes implemented

- Same-origin-safe catalog CSV export / template URLs
- Fail-fast production config on serverless cold start
- Stable API stub; emit writes only `.vercel/output` + gitignored `handler.cjs`
- Env templates labeled public vs server, build vs runtime, Vercel-required
- Authoritative Vercel deploy guide (Node 24, `build:vercel`, no `apps/web/dist` output dir)
- PostCSS config sanitized
- Production bundles do not embed `localhost:4000`

---

## 5. Tests executed

| Check | Result |
|-------|--------|
| `npm run typecheck` | PASS |
| `npm run test` (contracts + domain + api) | PASS (12 + 297 + 39) |
| `apps/web` vitest (via cmd to avoid PS stderr abort) | PASS |
| `npm run build:vercel` (`VERCEL=1` `CI=1`) | PASS |
| `.vc-config.json` runtime | `nodejs24.x` |
| `config.json` routes | `/health`, `/api`, SPA fallback |
| Prod JS `localhost:4000` | **0 hits** |
| `npm run db:verify` | PASS (18 migrations + seed; no live DB) |
| ESLint | N/A (`lint` ≡ typecheck) |
| Live Vercel deploy / smoke | **Not run** (no Vercel access) |

---

## 6. Production build status

**PASS locally.** Output layout ready for GitHub → Vercel import.

---

## 7. Remaining external configuration (you must do)

1. Import/link `hussain-54/ERP--POS` in your Vercel project (Framework: Other).
2. Set Production env vars per `docs/VERCEL_DEPLOYMENT.md` (do not set `VITE_API_URL` to localhost).
3. Apply all `supabase/migrations` to the production project; rotate bootstrap/demo passwords.
4. Redeploy and smoke `/health`, `/login`, POS COMPLETE SALE.

---

## 8. Cannot verify without Vercel access

- Express `shouldAddHelpers` runtime adapter on the platform
- Cold-start latency of ~3MB function
- Preview vs Production env parity
- Custom domain + password-reset redirect behaviour
- Live GitHub auto-deploy webhook success

---

## Verdict

### GO — for GitHub → Vercel import (repo-side)

Repository is production-build capable, Node 24 serverless emit aligned, same-origin API hardened, docs/env corrected, malware removed from `postcss.config.js`.

### NO-GO — until you complete the external checklist above

Live production traffic still depends on your Vercel project link, env vars, and Supabase migrations.
