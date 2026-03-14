# CLAUDE.md — Assesi PNTP

> Single source of truth for new sessions. Detailed docs in `agent_docs/`.

## Project Overview

**Assesi Brasil** — web SaaS auditing Brazilian municipal transparency portals against PNTP 2025 criteria (Atricon). Generates compliance reports, enables communication between Assesi team and municipal managers.

- **Language:** pt-BR (all UI text)
- **User email:** thomassabinn@gmail.com
- **Supabase project ID:** `wrdouwtegtkegwawqnsf` (sa-east-1)
- **Phase:** MVP Phase 1 — Engine v3.0 (Apify + Prompt Matador)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16.1.6 (App Router, Turbopack), React 19.2, TypeScript, `src/` |
| UI | shadcn/ui + Tailwind CSS 4 (dark only), Lucide React, **Oswald** font |
| Auth/DB | Supabase (Auth PKCE + PostgreSQL 21 tables, RLS, Realtime) |
| Charts | Custom SVG sparklines + Recharts |
| PDF/Excel | @react-pdf/renderer 4.3 + ExcelJS 4.4 |
| AI | Claude Haiku (`claude-haiku-4-5-20251001`) — verification + URL discovery, **temperature=0** |
| Scraping | Apify (`apify-client` SDK — cloud scraping via `apify/web-scraper` actor) |
| Browser | playwright-core + @sparticuz/chromium (local fallback when APIFY_TOKEN not set) |

## Engine v3.0 Pipeline

**Clean auto-URLs → Crawl → AI URL Discovery → Apify Batch Fetch (cloud) → Unavailable check (cascade 0) → AI Verify ("Prompt Matador") → Regex fallback → Conditional auto-pass → Score → DB**

Key files: `src/lib/analysis/{engine,apify-fetcher,ai-verifier,ai-analyzer,crawler,scraper,scorer,types}.ts`
API routes: `src/app/api/analysis/{start,run/[id],status/[id],cancel/[id]}/route.ts`

### v3.0 Key Changes
- **Apify cloud scraping** replaces local Playwright — cleaner HTML, Vercel-compatible, batch URL fetching
- **"Prompt Matador"** AI verifier — 25k char limit (up from 10k), dimension-specific instructions, structured data context
- **Conditional auto-pass** for `downloadable_format` + `search_filter` — only when `disponibilidade=true`
- **Unavailable cascade** — if `disponibilidade=false`, ALL sub-items = 0 (no further checks)
- **PNTP standard weights** — disponibilidade 30%, atualidade 30%, série histórica 20%, gravação 10%, filtro 10%
- **Graceful fallback** — if APIFY_TOKEN is missing, falls back to HTTP + Playwright

> Full pipeline details in `agent_docs/analysis_engine.md`

## Eval Results — Pre-v3.0 Baseline (2026-03-11)

| Municipality | Engine | PMQ | Delta | Seal | Dims in range |
|---|---|---|---|---|---|
| Câmara Alto Alegre (legislative) | 73.4% | 72.03% | +1.37 | Bronze | 9/13 |
| Prefeitura Bacuri (executive) | 70.6% | 66.54% | +4.06 | Prata | 7/8 |
| Prefeitura Godofredo Viana (executive) | 52.6% | 38.78% | +13.82 | Prata | 11/11 |

Ground truth: `evals/ground_truth.json` v1.3 | Baseline: `evals/baseline.json` | Reference PMQ data: `PDFS/relatorios_transparencia_merged.json`

> These results are from Engine v2.0. Re-run `npm run eval` after v3.0 to update.

### Completed Tasks

- [x] Engine v3.0 — Apify cloud scraping + "Prompt Matador" AI verifier + global auto-pass
- [x] SCPIWEB JS rendering — DB cache (24h TTL) + content stabilization loop + best-of-N fetch
- [x] Multi-municipality eval — 3 municipalities, cross-municipality pattern detection
- [x] All 4 known issues RESOLVED (scpiweb-js-rendering, wrong-url-mapping, zero-declaration-scoring, planejamento-false-negatives)

## Next Session — PRIORITY Tasks

### Task 1: Run v3.0 Eval + Validate Accuracy
Run `npm run eval` with Engine v3.0 (Apify + Prompt Matador). Compare against ground truth. Target: 90%+ accuracy vs human expert analysis. Update baseline.json with new results.

### Task 2: Fix Remaining Accuracy Gaps
Based on eval results, tune dimension-specific instructions in `ai-verifier.ts` for any dimensions still out of range.

### Task 3: Remaining Dashboard Pages
- `/dashboard/settings` — user preferences, API key management
- `/dashboard/reports` — historical reports view
- `/dashboard/kanban` — global kanban across all municipalities

### Task 4: Vercel Deployment
Configure env vars (APIFY_TOKEN, Supabase keys). `maxDuration=300` requires Pro plan (free tier = 60s). Apify replaces Playwright — no serverless Chromium issues.

## Key Debugging Notes

- **Model ID:** `claude-haiku-4-5-20251001` (hyphens, NOT dots)
- **Dev server:** `http://127.0.0.1:3000` (Radmin VPN intercepts `localhost`)
- **AI temperature:** Set to 0 in `callClaude()` — critical for consistent results
- **Server logs:** `[Engine v3.0.0]`, `[AI-Verifier]`, `[Crawler] AI URL discovery`, `[Apify]`
- **APIFY_TOKEN:** Required in `.env.local` for cloud scraping (falls back to HTTP if missing)
- **Eval:** `npm run eval` in `assesi-pntp/` — runs full analysis + compares against ground truth
- **Engine cleans auto-URLs:** Each analysis deletes old `mapped_by='engine'` rows before re-discovering

## Reference Files

| File | Contents |
|------|----------|
| `agent_docs/analysis_engine.md` | Engine pipeline, AI verifier, scoring model investigation |
| `agent_docs/scoring_rules.md` | Weights, sub-items, seals, known discrepancies |
| `agent_docs/database_schema.md` | 21 tables, RLS, Realtime |
| `agent_docs/project_structure.md` | File tree, features, architecture |
| `agent_docs/rbac_and_auth.md` | Auth flow, roles, RLS policies |
| `agent_docs/design_system.md` | Colors, Oswald, CSS, UI patterns |
| `agent_docs/pntp_criteria.md` | 176 criteria structure, fields |
| `cartilha_pntp_2025_completa.json` | **Authoritative source** — 176 criteria, 26 dimensions, methodology, base legal, orientacao_verificacao |

## PNTP Scoring Rules (Atricon)

- **Sub-item weights:** disponibilidade 30%, atualidade 30%, série histórica 20%, gravação 10%, filtro 10%
- **Unavailable cascade:** If `disponibilidade = false` → ALL other sub-items = 0 automatically. No AI/regex check needed.
- **Conditional auto-pass:** `downloadable_format` + `search_filter` auto-pass ONLY when `disponibilidade = true`. Implemented in `scraper.ts` via `ASSESI_AUTO_PASS_ITEMS`.
- **Criterion weights:** essential=2, mandatory=1.5, recommended=1
- **Seal levels (8):** Diamante (≥95%), Ouro (≥85%), Prata (≥75%), Elevado (≥75% sem essenciais), Intermediário (≥50%), Básico (≥30%), Inicial (≥1%), Inexistente (0%)
- **Dimension weights (26 dims):** Prioritárias=2, Institucionais=2, Receita=4, Despesa=4, Convênios=1, RH=3, Diárias=1, Licitações=3, Contratos=3, Obras=2, Planejamento=4, SIC=2, Acessibilidade=1, Ouvidoria=1, LGPD=1, Renúncia=1, Emendas=1, Saúde=1, Educação=1, Atividades Finalísticas=3
- **N/A redistribution:** When sub-items are N/A, scorer normalizes by totalWeight (proportional)

> Full scoring details in `agent_docs/scoring_rules.md`

## Assesi Global Rules

- **Apify preferred fetcher** — When `APIFY_TOKEN` is set, engine uses Apify cloud scraping (batch). Falls back to HTTP + Playwright if unavailable. Implemented in `apify-fetcher.ts`.
