# CLAUDE.md — Assesi PNTP

> Single source of truth for new sessions. Detailed docs in `agent_docs/`.

## Project Overview

**Assesi Brasil** — web SaaS that audits Brazilian municipal transparency portals against PNTP 2025 criteria (Atricon), generates compliance reports, and enables communication between Assesi team and municipal managers.

- **Language:** pt-BR (all UI text)
- **User email:** thomassabinn@gmail.com
- **Supabase project ID:** `wrdouwtegtkegwawqnsf` (sa-east-1)
- **Phase:** MVP Phase 1 — Engine v2.0 implemented, accuracy tuning in progress

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16.1.6 (App Router, Turbopack), React 19.2, TypeScript, `src/` |
| UI | shadcn/ui + Tailwind CSS 4 (dark only), Lucide React, **Oswald** font |
| Auth | Supabase Auth (email/password, PKCE) |
| Database | Supabase PostgreSQL (21 tables, RLS, Realtime) |
| Charts | Custom SVG sparklines (dashboard) + Recharts (analysis pages) |
| PDF/Excel | @react-pdf/renderer 4.3 + ExcelJS 4.4 |
| AI | Anthropic Claude Haiku (`claude-haiku-4-5-20251001`) — AI verification + AI URL discovery |
| Browser | playwright-core + @sparticuz/chromium (for JS-rendered pages) |
| Deploy | Vercel (planned, needs Pro for maxDuration=300) |

## Environment Variables

```
NEXT_PUBLIC_SUPABASE_URL=https://wrdouwtegtkegwawqnsf.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
ANTHROPIC_API_KEY=...
ANTHROPIC_MODEL_HAIKU=claude-haiku-4-5-20251001
```

## Engine v2.0 Architecture

### Pipeline: AI URL Discovery → Fetch (HTTP+Browser) → AI Verify → Score → DB

1. **Clean old auto-mappings** — deletes `url_dictionaries` rows where `mapped_by='engine'`
2. **Crawl portal** — extracts all links from municipality portal
3. **AI URL Discovery** — Claude maps crawled links to PNTP criteria in one API call (`suggestMappingsWithAI`)
4. **Fallback paths** — per-criterion common paths (`CRITERION_PATHS` in crawler.ts)
5. **Fetch pages** — HTTP first; if thin content + JS-heavy URL pattern → Playwright browser fetch
6. **AI Verification** — Claude evaluates each sub-item (availability, recency, etc.) reading page content
7. **Regex fallback** — if AI fails, falls back to keyword-matching regex checkers
8. **Score + seal** — weighted dimension scoring → overall score → seal assignment

### Key Engine Files

| File | Role |
|------|------|
| `src/lib/analysis/engine.ts` | Main orchestrator, v2.0.0 |
| `src/lib/analysis/ai-verifier.ts` | AI-powered sub-item verification (Phase 1) |
| `src/lib/analysis/browser-fetcher.ts` | Playwright + Chromium for JS pages (Phase 2) |
| `src/lib/analysis/crawler.ts` | Portal crawler + AI URL discovery + fallback paths (Phase 3) |
| `src/lib/analysis/ai-analyzer.ts` | Shared `callClaude()` + PDF content analyzer |
| `src/lib/analysis/scraper.ts` | HTTP fetch, regex checkers, `fetchPageWithFallback()` |
| `src/lib/analysis/scorer.ts` | Score calculation, seal determination |
| `src/lib/analysis/types.ts` | Shared TypeScript interfaces |
| `src/app/api/analysis/start/route.ts` | Step 1: create analysis record |
| `src/app/api/analysis/run/[id]/route.ts` | Step 2: execute engine (fire-and-forget) |

## Latest Test Results (2026-03-10)

**Câmara de Alto Alegre do Maranhão** — municipality ID: `8c35dcab-ece1-4283-ba1a-6aaa0e028151`

| Metric | Auto v2.0 | Manual PMQ |
|--------|-----------|------------|
| Score | 71.50% | 72.03% |
| Seal | Bronze | Intermediário |
| Duration | 3m 21s | — |
| AI Cost | $0.0412 | — |
| Essenciais | 4/8 | — |
| Obrigatórios | 22/60 | — |
| Recomendados | 5/17 | — |

### Dimension Comparison (Auto vs Manual)

| Dimension | Auto | Manual | Gap | Root Cause |
|-----------|------|--------|-----|------------|
| Informações Inst. | 84.58% | 87.50% | -2.9 | Minor sub-item eval differences |
| Receita | 71.43% | 0.00% | +71.4 | **SCPIWEB JS pages show only menus** — auto gives partial, manual gives 0 |
| Despesa | 66.00% | 63.64% | +2.4 | SCPIWEB + wrong URL for 4.3 |
| Convênios | 52.50% | 0.00% | +52.5 | **WRONG URLs** (atricon.org.br instead of municipio/convenios_*) |
| Recursos Humanos | 79.17% | 81.25% | -2.1 | 6.5→planoscargos, 6.6→servidores (wrong) |
| Diárias | 55.00% | 0.00% | +55.0 | Auto sees "no diárias" declaration as partial; manual = 0 |
| Licitações | 80.00% | 31.58% | +48.4 | Scoring model difference |
| Contratos | 75.00% | 25.00% | +50.0 | Different URLs + scoring |
| Obras | 63.64% | 81.82% | -18.2 | Recency detection differences |
| Planejamento | 44.74% | 86.67% | -41.9 | Many criteria incorrectly failing |
| LGPD | 85.71% | 82.35% | +3.4 | Close |
| Atividades PL | 81.72% | 72.41% | +9.3 | Auto more generous |

## Next Session — PRIORITY Tasks

### Task 1: Fix URL Discovery (CRITICAL)

The #1 accuracy problem. Many criteria map to WRONG URLs:

| Criterion | Auto URL (wrong) | Manual URL (correct) |
|-----------|-----------------|---------------------|
| 5.1 | radardatransparencia.atricon.org.br | cmaltoalegredomaranhao.ma.gov.br/convenios_recebidos |
| 5.2 | radardatransparencia.atricon.org.br | cmaltoalegredomaranhao.ma.gov.br/convenios_realizados |
| 5.3 | radardatransparencia.atricon.org.br | cmaltoalegredomaranhao.ma.gov.br/convenios_acordos |
| 4.3 | recursoshumanos | empenhos page (SCPIWEB) |
| 6.5 | planoscargos | concursos page |
| 6.6 | servidores_nominal | processoseletivo |
| 7.1 | diariasvalor.php | diariaslista |

**Fix approach:** Expand `CRITERION_PATHS` in `crawler.ts` with ALL known portal paths from the manual PMQ. The AI URL discovery mismatches because the crawled links don't always match criteria names well.

### Task 2: Fix SCPIWEB JS Rendering

SCPIWEB URLs (IP:port like `177.136.250.170:5656`) return only navigation menus via HTTP — the actual data is JS-rendered. Playwright integration exists (`browser-fetcher.ts`) but isn't rendering these pages properly. AI correctly detects "apenas menu de navegação".

**Fix approach:** Debug `fetchPageWithBrowser()` — verify Playwright is actually installed and working. Test with a SCPIWEB URL directly. May need `waitForSelector` instead of just `networkidle`.

### Task 3: Scoring Model Alignment

The PNTP scoring appears to work differently than our partial-score model:
- **Manual PMQ:** If "Atualidade" (recency) fails, the criterion may still show other sub-items passing but the DIMENSION score treats it differently
- **Auto engine:** Gives partial scores (e.g., 80% for 4/5 sub-items)
- **Need to verify:** Read `agent_docs/scoring_rules.md` and compare with manual PMQ behavior

Key question: Should a criterion where only "recency" fails get score=0 or a partial score?

### Task 4: Remaining Pages (No page yet, nav links exist)

- `/dashboard/settings` — user preferences, API key management
- `/dashboard/reports` — historical reports view
- `/dashboard/kanban` — global kanban across all municipalities

### Task 5: Vercel Deployment

- Configure env vars on Vercel
- `maxDuration=300` requires Pro plan (free tier = 60s max, analysis takes 3+ min)

## Implemented Features

1. **Dashboard** — overview cards, sparkline charts, municipality list
2. **Municipality CRUD** — create, edit, view municipalities
3. **Analysis Engine v2.0** — AI-first verification, browser fetch, AI URL discovery
4. **Analysis Results** — detailed view with per-criterion breakdown, dimension charts
5. **PDF/Excel Export** — full transparency report generation
6. **URL Dictionary** — per-municipality URL mappings for criteria
7. **Kanban Board** — per-municipality fix cards for failed criteria
8. **Notifications** — real-time analysis completion/failure alerts
9. **Messaging** — per-municipality chat between team and managers
10. **Charts** — radar chart (dimensions), bar chart (classification), horizontal bars (dimension status)

## Reference Files

| File | Contents | Status |
|------|----------|--------|
| `agent_docs/project_structure.md` | File tree, features, architecture | v1.1 (needs update) |
| `agent_docs/database_schema.md` | 21 tables, RLS, Realtime | Current |
| `agent_docs/analysis_engine.md` | Engine pipeline, API routes | v1.1 (needs v2.0 update) |
| `agent_docs/scoring_rules.md` | Weights, sub-items, seals, formula | Current |
| `agent_docs/rbac_and_auth.md` | Auth flow, roles, RLS policies | Current |
| `agent_docs/design_system.md` | Colors, Oswald, CSS, UI patterns | Current |
| `agent_docs/pntp_criteria.md` | 103 criteria structure, fields | Current |

> Before starting any task, read only the reference files relevant to that task.

## Key Debugging Notes

- **Model ID must use hyphens:** `claude-haiku-4-5-20251001` (NOT dots like `claude-haiku-4.5-20251016`)
- **Dev server:** Use `http://127.0.0.1:3000` (Radmin VPN on this machine intercepts `localhost` sometimes)
- **Server logs:** Look for `[Engine v2.0.0]` banner, `[AI-Verifier]` with token counts, `[Crawler] AI URL discovery`
- **Engine cleans auto-URLs:** Each analysis deletes old `mapped_by='engine'` rows before re-discovering
- **`url_dictionaries` table:** May not have `mapped_by`/`mapped_method` columns — check and add via migration if needed
