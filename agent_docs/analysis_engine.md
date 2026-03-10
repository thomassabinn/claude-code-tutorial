# Analysis Engine v2.0

## Architecture

In-process Next.js API route (maxDuration=300s). No standalone worker or queue. Source: `src/lib/analysis/`.

### Pipeline (v2.0)

**Clean auto-URLs → Crawl → AI URL Discovery → Fallback paths → Fetch (HTTP+Browser) → AI Verify → Regex fallback → Score → DB → Kanban cards**

| File | Role |
|------|------|
| `types.ts` | TypeScript interfaces for analysis pipeline |
| `scraper.ts` | HTTP fetch with retry, `fetchPageWithFallback()`, regex checkers (fallback) |
| `browser-fetcher.ts` | **NEW v2.0** — Playwright + @sparticuz/chromium for JS-rendered pages |
| `crawler.ts` | crawlPortal(), `suggestMappingsWithAI()`, keyword fallback, `CRITERION_PATHS` |
| `ai-verifier.ts` | **NEW v2.0** — Claude AI evaluates each sub-item like a human auditor |
| `ai-analyzer.ts` | Shared `callClaude()` + PDF content analyzer |
| `scorer.ts` | Score calculation: criterion → dimension → overall → seal |
| `engine.ts` | `runAnalysis()` orchestrator v2.0.0 |

## Two-Step API Flow

1. **POST `/api/analysis/start`** — creates analysis record, returns `analysis_id`; auto-deletes prior failed analyses
2. **POST `/api/analysis/run/[id]`** — executes engine (fire-and-forget, client doesn't await)
3. **GET `/api/analysis/status/[id]`** — client polls every 2–2.5s for progress
4. **POST `/api/analysis/cancel/[id]`** — marks running analysis as failed

## v2.0 New Features

### Phase 1: AI-First Verification (`ai-verifier.ts`)

- Replaces regex keyword checkers with Claude Haiku evaluation
- Each sub-item (availability, recency, historical_series, downloadable_format, search_filter) evaluated by AI
- AI reads stripped page text (max 10,000 chars), responds in JSON
- Evidence prefixed with `[IA]` in results
- Falls back to regex if AI call fails (timeout, API error, malformed response)
- Token tracking per criterion for cost estimation

### Phase 2: Browser Fetch (`browser-fetcher.ts`)

- `needsBrowserFetch(url, contentLength)` — checks URL patterns (IPs, non-standard ports, SCPIWEB, e-Cidade, Betha, etc.)
- `fetchPageWithBrowser(url)` — launches headless Chromium via Playwright, waits for `networkidle`
- Gracefully fails if Playwright not installed (logs warning, returns empty)
- Integrated via `fetchPageWithFallback()` in scraper.ts: HTTP first, browser if content < 1000 chars + JS-heavy pattern

### Phase 3: AI URL Discovery (`crawler.ts`)

- `suggestMappingsWithAI(links, criteria)` — sends up to 150 crawled links + criteria to Claude in one API call
- AI maps links to criteria codes with high confidence
- Falls back to keyword-based `suggestMappings()` if AI returns 0 results
- `CRITERION_PATHS` — per-criterion fallback URL paths (e.g., 5.1→`convenios_recebidos`)
- `generateFallbackUrls()` — tries criterion-specific paths first, then dimension-level

### Auto-cleanup of Old Mappings

Engine v2.0 deletes old auto-discovered URLs (`mapped_by='engine', mapped_method='auto'`) from `url_dictionaries` before each analysis, forcing AI to re-discover fresh mappings.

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
- Shared `callClaude(prompt, maxTokens, systemPrompt)` used by ai-verifier, crawler, and analyzeWithAI
- `analyzeWithAI()` for `requires_pdf` criteria — extra compliance check
- JSON parsing, token/cost tracking

## DB Insert Strategy

- Every insert checks for errors, logs with `[Engine]` prefix
- Retries 1× on failure with 500ms delay
- Uses admin client (service role) to bypass RLS

## Other API Routes

- `POST /api/analysis/crawl-urls` — standalone auto-crawl for URL Dictionary page
- `GET /api/analysis/export/pdf/[id]` — PDF report via @react-pdf/renderer
- `GET /api/analysis/export/excel/[id]` — Excel export via ExcelJS

## Known Issues (v2.0)

### SCPIWEB Pages Not Rendering (OPEN)
- IP:port URLs (e.g., `177.136.250.170:5656/SCPIWEB_*`) return only nav menus
- Content is JS-rendered; HTTP fetch gets skeleton HTML
- Playwright exists but may not be rendering properly — needs debugging
- AI correctly detects "apenas menu de navegação" but can't score content that isn't there

### URL Discovery Mismatches (OPEN)
- Some criteria map to wrong sites entirely (e.g., 5.1-5.3 → atricon.org.br)
- `CRITERION_PATHS` in crawler.ts needs expansion with ALL known portal paths
- Manual PMQ shows correct URLs that the auto-discovery misses

### Scoring Model May Differ from Manual PMQ
- Auto gives partial scores (80% for 4/5 sub-items passing)
- Manual PMQ may use binary (Conforme only if ALL pass)
- Need to verify against PNTP 2025 official scoring rules

## Portal Fetch Challenges

- Brazilian portals often use IP:port URLs — slow and may block non-browser requests
- SCPIWEB, e-Cidade, Betha, Fiorilli, IPM are JS-heavy systems requiring browser rendering
- Many portals use iframe/frameset wrappers — scraper follows automatically
- Some content behind login walls or dynamic filters

## Phase 4 — Visual Screenshot Analysis (Planned)

- 20 criteria flagged as `is_screenshottable` with CSS selectors
- Fail-only: screenshots captured only for failing criteria
- Hybrid annotation: Rule-based + Claude Vision
