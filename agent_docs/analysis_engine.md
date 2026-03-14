# Analysis Engine v3.0

## Architecture

In-process Next.js API route (maxDuration=300s). No standalone worker or queue. Source: `src/lib/analysis/`.

### Pipeline (v3.0)

**Clean auto-URLs → Crawl → AI URL Discovery → Apify Batch Fetch (cloud) → Unavailable check (cascade 0) → AI Verify ("Prompt Matador") → Regex fallback → Conditional auto-pass → Score → DB → Kanban cards**

| File | Role |
|------|------|
| `types.ts` | TypeScript interfaces for analysis pipeline |
| `apify-fetcher.ts` | **NEW v3.0** — Apify cloud scraping via `apify/web-scraper` actor (batch) |
| `scraper.ts` | HTTP fetch with retry, `fetchPageWithFallback()`, regex checkers (fallback), global auto-pass |
| `browser-fetcher.ts` | **DEPRECATED** — Playwright fallback when APIFY_TOKEN not set |
| `crawler.ts` | crawlPortal(), `suggestMappingsWithAI()`, keyword fallback, `CRITERION_PATHS` |
| `ai-verifier.ts` | **REWRITTEN v3.0** — "Prompt Matador" with dimension-specific rules, 25k char limit |
| `ai-analyzer.ts` | Shared `callClaude()` + PDF content analyzer |
| `scorer.ts` | Score calculation: criterion → dimension → overall → seal |
| `engine.ts` | `runAnalysis()` orchestrator v3.0.0 |

## Two-Step API Flow

1. **POST `/api/analysis/start`** — creates analysis record, returns `analysis_id`; auto-deletes prior failed analyses
2. **POST `/api/analysis/run/[id]`** — executes engine (fire-and-forget, client doesn't await)
3. **GET `/api/analysis/status/[id]`** — client polls every 2–2.5s for progress
4. **POST `/api/analysis/cancel/[id]`** — marks running analysis as failed

## v3.0 Changes (from v2.0)

### Apify Cloud Scraping (`apify-fetcher.ts`)

- **Replaces Playwright** for JS-rendered pages — runs in Apify cloud, no local Chromium needed
- Uses `apify/web-scraper` actor with custom `pageFunction`
- **Batch fetching** — all unique URLs in a single actor run (1 API call, not N)
- Extracts structured data: cleanText, tables, downloadLinks, datesFound
- Structured data attached as non-enumerable `_apifyData` on PageFetchResult (backward-compatible)
- Helper: `getApifyData(result)` returns typed structured data or null
- Fallback: if APIFY_TOKEN missing or Apify fails, falls back to HTTP + Playwright
- Config: `APIFY_TOKEN` env var, timeout 120s per page, maxConcurrency=5

### "Prompt Matador" AI Verifier (`ai-verifier.ts`)

- **Complete rewrite** of the AI verification prompt for precision
- Content limit: **25k chars** (up from 10k) — Apify gives cleaner text so more can be sent
- Max tokens: **800** (up from 600)
- **Dimension-specific instructions** (`DIMENSION_INSTRUCTIONS`) — each of the 20 dimensions has tailored rules:
  - Dim 2 (Institucional): static info counts as available
  - Dims 5, 9 (Convenios, Contratos): strict rules requiring REAL data records
  - Dim 8 (Licitacoes): each sub-criterion requires specific data type
  - Dim 11 (Planejamento): 365-day recency for annual documents
- **Structured data context** from Apify (table count, download links, dates found)
- Uses Apify cleanText if available, falls back to HTML stripping
- Evidence-based: requires specific text excerpts as proof

### Unavailable Cascade + Conditional Auto-Pass (`scraper.ts`)

- **Cascade rule:** If `disponibilidade = false` → ALL other sub-items = 0 (no further checks)
- **Pre-check:** Pages with status=0, error, 4xx+, or <200 chars → instant 0 for ALL items (no AI call)
- **Conditional auto-pass:** `downloadable_format` + `search_filter` auto-pass ONLY when `disponibilidade = true`
- Implemented via `ASSESI_AUTO_PASS_ITEMS` Set in `scoreVerificationItems()`
- **PNTP standard weights:** disponibilidade 30%, atualidade 30%, série histórica 20%, gravação 10%, filtro 10%

### AI URL Discovery (`crawler.ts`) — Unchanged from v2.0

- `suggestMappingsWithAI(links, criteria)` — sends up to 150 crawled links + criteria to Claude
- Falls back to keyword-based `suggestMappings()` if AI returns 0 results
- `CRITERION_PATHS` — per-criterion fallback URL paths
- `generateFallbackUrls()` — tries criterion-specific paths first, then dimension-level

### Auto-cleanup of Old Mappings — Unchanged

Engine deletes old auto-discovered URLs (`mapped_by='engine', mapped_method='auto'`) from `url_dictionaries` before each analysis.

## Scraper Details (`scraper.ts`)

- Adaptive timeout: 15s normal, 25s for slow systems (IP:port, SCPIWEB, etc.)
- Auto-retry on failure
- Iframe/frameset detection: follows wrapper frames
- `scoreVerificationItems()` — async, tries AI first (`verifyWithAI`), falls back to `scoreVerificationItemsRegex()`
- Accent-normalized keyword matching in regex mode
- 30-day recency rule
- Real Chrome User-Agent

## AI Analyzer (`ai-analyzer.ts`)

- **Model:** `claude-haiku-4-5-20251001` (IMPORTANT: hyphens not dots)
- **Temperature: 0** — critical for deterministic results (added 2026-03-10)
- Shared `callClaude(prompt, maxTokens, systemPrompt)` used by ai-verifier, crawler, and analyzeWithAI
- `analyzeWithAI()` for `requires_pdf` criteria — extra compliance check
- JSON parsing, token/cost tracking
- Circuit breaker: opens after 5 failures, resets after 60s
- Retry: up to 2 retries with exponential backoff on 429/5xx

## DB Insert Strategy

- Every insert checks for errors, logs with `[Engine]` prefix
- Retries 1× on failure with 500ms delay
- Uses admin client (service role) to bypass RLS

## Other API Routes

- `POST /api/analysis/crawl-urls` — standalone auto-crawl for URL Dictionary page
- `GET /api/analysis/export/pdf/[id]` — PDF report via @react-pdf/renderer
- `GET /api/analysis/export/excel/[id]` — Excel export via ExcelJS

## Known Issues (v3.0)

### SCPIWEB Pages (MITIGATED by Apify)
- IP:port URLs (e.g., `177.136.250.170:5656/SCPIWEB_*`) are JS-rendered
- v3.0: Apify handles JS rendering in cloud — should produce cleaner results
- Fallback: DB cache (24h TTL) + best-of-N fetch still available if Apify misses

### Scoring Model Discrepancies (OPEN — awaiting v3.0 eval)
- Engine uses partial credit (e.g., 80% for 4/5 sub-items) — see `agent_docs/scoring_rules.md`
- v3.0 "Prompt Matador" should reduce AI overcrediting on thin-content pages
- Need to re-run eval to assess impact

### RESOLVED Issues
- **AI Verifier Consistency** — Fixed via temperature=0 in `callClaude()`
- **URL Discovery** — Fixed via expanded `CRITERION_PATHS` in crawler.ts
- **SCPIWEB JS Rendering** — Fixed via DB cache + content stabilization + best-of-N fetch
- **Convenios Inflation** — Reduced ~60% via hybrid AI prompt (now further improved in v3.0)

## Portal Fetch Challenges

- Brazilian portals often use IP:port URLs — slow and may block non-browser requests
- SCPIWEB, e-Cidade, Betha, Fiorilli, IPM are JS-heavy systems requiring browser rendering
- Many portals use iframe/frameset wrappers — scraper follows automatically
- Some content behind login walls or dynamic filters

## Phase 4 — Visual Screenshot Analysis (Planned)

- 20 criteria flagged as `is_screenshottable` with CSS selectors
- Fail-only: screenshots captured only for failing criteria
- Hybrid annotation: Rule-based + Claude Vision
