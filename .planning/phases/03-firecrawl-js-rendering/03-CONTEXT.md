# Phase 3: Firecrawl JS Rendering - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Configure Firecrawl to reliably fetch JS-heavy portals (SCPIWEB, e-Cidade, Betha, Fiorilli, IPM) with appropriate wait times, browser actions, and Brazilian geolocation. Implement split-fetch: classify URLs into standard (batch) vs JS-heavy (individual with actions), route each group through the appropriate Firecrawl API.

</domain>

<decisions>
## Implementation Decisions

### URL Classification
- Static regex to classify URLs as JS-heavy — expand existing pattern in `scraper.ts:84` (`/scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i`)
- Hardcoded patterns in code, not configurable via env var — these are well-known Brazilian portal systems that change rarely
- JS-heavy URLs are **excluded from batch scrape entirely** — they go straight to individual fetch with actions, no batch-first-then-retry

### JS Fetch Strategy
- Validate JS-heavy fetch success using **table/data detection** — check if extracted markdown contains tables or key data patterns (not just content length). An empty SCPIWEB page has HTML boilerplate but zero data rows.
- If JS-heavy fetch fails validation (no tables/data found), **mark page as unavailable** — don't retry with a different strategy. The human reviewer can check manually in Phase 5.
- No retry escalation: one attempt per JS-heavy URL. This keeps credit costs predictable.

### Geolocation
- Apply **BR geolocation to ALL Firecrawl requests** (both batch and individual) — hardcoded `location: 'br'`, not configurable
- Browser API geolocation (if browser API is used for JS-heavy) — handle during implementation, researcher determines exact parameters

### Credit Budget
- **Soft cap with logging** — log estimated credit cost per analysis, warn in console if over threshold
- Store credit usage in **database + console** — analyses table gets credit columns for dashboard visibility
- No hard cap — don't block execution, just monitor

### Claude's Discretion
- **Classification function location** — where `isJsHeavyUrl()` lives (shared utility, engine-level, or fetcher-level)
- **Firecrawl API choice for JS-heavy** — scrapeUrl with actions (1 credit) vs browser API (5 credits) vs tiered approach. Claude picks based on Firecrawl docs and what SCPIWEB actually needs.
- **Per-system action scripts vs generic wait strategy** — whether to define SCPIWEB-specific click sequences or use a generic navigate+wait+extract approach
- **Credit warning threshold** — Claude picks a reasonable number based on typical analysis size (~40 standard + ~5 JS-heavy URLs)
- **DB schema for credits** — simple total vs breakdown columns on analyses table

</decisions>

<specifics>
## Specific Ideas

- SCPIWEB portals often require clicking tabs or pagination to reveal data tables — the fetch strategy must account for this
- The existing `scraper.ts:84` regex (`/scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i`) is the starting point for JS-heavy classification
- Firecrawl MCP cheatsheet documents browser API: navigate, click, type, wait, screenshot actions
- Current batch scrape uses `waitFor: 3000` for all URLs — JS-heavy sites typically need much longer

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `scraper.ts:84` — existing JS-heavy URL detection regex for timeout selection
- `firecrawl-fetcher.ts` — `fetchPagesWithFirecrawl()` batch function, `fetchSinglePageWithFirecrawl()` individual function
- `extractTablesFromMarkdown()`, `extractDownloadLinksFromMarkdown()`, `extractDatesFromMarkdown()` — markdown extraction functions in firecrawl-fetcher.ts
- `structuredData` field on `PageFetchResult` — from Phase 1, all fetched pages populate this

### Established Patterns
- Engine dispatches to fetcher layer: `isFirecrawlAvailable()` check → `fetchPagesWithFirecrawl()` → HTTP fallback for missed URLs
- Firecrawl batch uses `batchScrape()` with `formats: ['markdown', 'html', screenshot]` and `waitFor: 3000`
- DB caching: engine upserts to `cached_pages` with `structured_data` JSONB column
- Error pages get `status: 0` and an error message, not thrown exceptions

### Integration Points
- `engine.ts:266-322` — fetch orchestration, needs split into standard batch + JS-heavy individual paths
- `firecrawl-fetcher.ts:139-144` — batch scrape options, needs BR geolocation added
- `firecrawl-fetcher.ts:123` — `fetchPagesWithFirecrawl()` signature may need new function for JS-heavy individual fetch
- `analyses` table — needs new credit tracking columns

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 03-firecrawl-js-rendering*
*Context gathered: 2026-03-12*
