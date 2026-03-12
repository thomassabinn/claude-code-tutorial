# Phase 3: Firecrawl JS Rendering - Research

**Researched:** 2026-03-12
**Domain:** Firecrawl SDK (JS rendering, actions, geolocation) + engine split-fetch architecture
**Confidence:** HIGH

## Summary

Phase 3 implements split-fetch architecture in the analysis engine: standard URLs go through Firecrawl batch scrape (existing), while JS-heavy URLs (SCPIWEB, e-Cidade, Betha, Fiorilli, IPM) go through individual `scrapeUrl` calls with browser actions. Both paths use BR geolocation. Credit usage is tracked in the database.

The key technical finding is that the installed `@mendable/firecrawl-js` v4.15.4 SDK supports all required features through its `scrapeUrl` method: actions (wait, click, scroll, executeJavascript), location (country + languages), and configurable timeout/waitFor. The `batchScrape` method accepts `ScrapeOptions` which includes `location`, confirming BR geolocation can be added to batch requests as well. However, **actions are only meaningful for individual `scrapeUrl` calls** -- batch scrape applies the same options uniformly to all URLs, so per-URL action scripts are not possible in batch mode.

**Primary recommendation:** Use `scrapeUrl` with actions for JS-heavy URLs (1 credit each) and `batchScrape` with `location: { country: 'BR', languages: ['pt-BR'] }` for standard URLs. Do NOT use the browser API (5 credits per session) -- `scrapeUrl` with actions covers all identified needs at 1 credit per page.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- Static regex to classify URLs as JS-heavy -- expand existing pattern in `scraper.ts:84` (`/scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i`)
- Hardcoded patterns in code, not configurable via env var -- these are well-known Brazilian portal systems that change rarely
- JS-heavy URLs are **excluded from batch scrape entirely** -- they go straight to individual fetch with actions, no batch-first-then-retry
- Validate JS-heavy fetch success using **table/data detection** -- check if extracted markdown contains tables or key data patterns (not just content length)
- If JS-heavy fetch fails validation (no tables/data found), **mark page as unavailable** -- don't retry with a different strategy
- No retry escalation: one attempt per JS-heavy URL
- Apply **BR geolocation to ALL Firecrawl requests** (both batch and individual) -- hardcoded `location: 'br'`, not configurable
- **Soft cap with logging** -- log estimated credit cost per analysis, warn in console if over threshold
- Store credit usage in **database + console** -- analyses table gets credit columns for dashboard visibility
- No hard cap -- don't block execution, just monitor

### Claude's Discretion
- **Classification function location** -- where `isJsHeavyUrl()` lives (shared utility, engine-level, or fetcher-level)
- **Firecrawl API choice for JS-heavy** -- scrapeUrl with actions (1 credit) vs browser API (5 credits) vs tiered approach
- **Per-system action scripts vs generic wait strategy** -- whether to define SCPIWEB-specific click sequences or use a generic navigate+wait+extract approach
- **Credit warning threshold** -- Claude picks a reasonable number based on typical analysis size (~40 standard + ~5 JS-heavy URLs)
- **DB schema for credits** -- simple total vs breakdown columns on analyses table

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| SCRP-03 | Firecrawl com waitFor dinamico e actions para sites JS-heavy (SCPIWEB) | SDK `scrapeUrl` supports `actions` array (wait, click, scroll, executeJavascript) + `waitFor` parameter. Verified in installed SDK v4.15.4 type definitions. |
| SCRP-04 | Geolocalizacao BR no Firecrawl para acesso a portais municipais | SDK supports `location: { country: 'BR', languages: ['pt-BR'] }` on both `scrapeUrl` and `batchScrape` options. Verified in SDK types. |
| SCRP-05 | Split-fetch: batch para URLs normais, individual com actions para JS-heavy | Engine.ts line 266-322 is the fetch orchestration point. URLs classified via regex, routed to batch or individual paths. SDK supports both methods on same client instance. |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @mendable/firecrawl-js | 4.15.4 | Cloud scraping (batch + individual with actions) | Already installed, sole scraper per Phase 2 decision |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none needed) | - | - | All dependencies already in project |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `scrapeUrl` with actions (1 credit) | `browser` API (5 credits) | Browser API gives full Playwright-like control but costs 5x. scrapeUrl with actions handles wait+click+scroll which covers SCPIWEB needs. |
| Static regex classification | ML/heuristic classification | Overkill for ~5 known systems. Regex is maintainable and deterministic. |

**Installation:**
```bash
# No new packages needed -- @mendable/firecrawl-js 4.15.4 already installed
```

## Architecture Patterns

### Recommended Project Structure
```
src/lib/analysis/
  firecrawl-fetcher.ts    # MODIFY: add fetchJsHeavyPage(), add location to batch, add isJsHeavyUrl()
  engine.ts               # MODIFY: split fetch into standard batch + JS-heavy individual paths
  types.ts                # MODIFY: add credit tracking fields to types
```

### Pattern 1: Split-Fetch Architecture
**What:** Engine classifies URLs before fetching, routes each group through the appropriate Firecrawl API method.
**When to use:** When URLs have fundamentally different rendering requirements.
**Implementation flow:**
```typescript
// In engine.ts fetch section (currently lines 266-322)
const { standardUrls, jsHeavyUrls } = classifyUrls(uniqueUrls)

// 1. Batch fetch standard URLs (existing path, add location)
const batchResults = await fetchPagesWithFirecrawl(standardUrls) // updated with location

// 2. Individual fetch JS-heavy URLs with actions
for (const url of jsHeavyUrls) {
  const result = await fetchJsHeavyPage(url)
  pageCache.set(url, result)
}
```

### Pattern 2: JS-Heavy URL Classification (Regex)
**What:** Static function that checks URL against known JS-heavy portal patterns.
**Location recommendation:** In `firecrawl-fetcher.ts` -- keeps scraping logic colocated with the fetcher.
**Example:**
```typescript
// Source: existing pattern in scraper.ts:84
const JS_HEAVY_PATTERNS = /scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i

export function isJsHeavyUrl(url: string): boolean {
  return JS_HEAVY_PATTERNS.test(url)
}
```

### Pattern 3: Firecrawl scrapeUrl with Actions
**What:** Individual page fetch with browser actions for JS-rendered content.
**Source:** @mendable/firecrawl-js v4.15.4 SDK type definitions (verified locally)
**Example:**
```typescript
// Source: SDK index.d.ts lines 93-120, 1065-1092
const result = await client.scrapeUrl(url, {
  formats: ['markdown', 'html'],
  waitFor: 5000,
  timeout: 60000,
  location: { country: 'BR', languages: ['pt-BR'] },
  actions: [
    { type: 'wait', milliseconds: 5000 },         // Wait for JS to render
    { type: 'scroll', direction: 'down' },          // Trigger lazy-loaded content
    { type: 'wait', milliseconds: 2000 },           // Wait after scroll
  ],
})
```

### Pattern 4: Content Validation for JS-Heavy Pages
**What:** After fetching a JS-heavy page, validate that real content was rendered (not just empty boilerplate).
**Example:**
```typescript
function validateJsHeavyContent(markdown: string): boolean {
  // SCPIWEB pages without JS rendering have HTML boilerplate but zero data tables
  const tables = extractTablesFromMarkdown(markdown)
  if (tables.length > 0 && tables.some(t => t.rows.length > 0)) return true

  // Also check for data patterns common in transparency portals
  const hasDataPatterns = /\d{2}\/\d{2}\/\d{4}|R\$\s*[\d.,]+|\d+\.\d{3}[.,]\d{2}/i.test(markdown)
  if (hasDataPatterns && markdown.length > 500) return true

  return false
}
```

### Pattern 5: BR Geolocation on All Requests
**What:** Add `location` parameter to both batch and individual Firecrawl calls.
**Source:** Firecrawl launch blog + SDK types (LocationConfig interface, lines 44-47)
**Example:**
```typescript
// Batch scrape (existing, add location to options)
const batchJob = await client.batchScrape(uniqueUrls, {
  options: {
    formats: ['markdown', 'html', { type: 'screenshot', fullPage: true }],
    waitFor: 3000,
    location: { country: 'BR', languages: ['pt-BR'] },
  },
})
```

### Anti-Patterns to Avoid
- **Batch-then-retry for JS-heavy:** Do NOT send JS-heavy URLs through batch first and retry with actions on failure. Per user decision, JS-heavy URLs go directly to individual fetch. This saves credits and time.
- **Browser API for simple JS wait:** Do NOT use `firecrawl_browser` (5 credits/session) when `scrapeUrl` with actions (1 credit) handles the same wait/scroll needs. Browser API is only justified for complex multi-step flows like login forms.
- **Hard-coded waitFor per system:** Do NOT create per-system timing profiles (e.g., "SCPIWEB needs 8000ms, Betha needs 5000ms"). Use a single generous wait strategy that works across all JS-heavy portals. The 60-second total action limit is generous enough.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JS rendering | Custom Playwright/Puppeteer | Firecrawl `scrapeUrl` with actions | Cloud-based, no Chromium binary, Vercel-compatible |
| Brazilian IP proxy | Custom proxy rotation | Firecrawl `location: { country: 'BR' }` | Handles proxy selection automatically |
| Table extraction from markdown | Custom parser | Existing `extractTablesFromMarkdown()` in firecrawl-fetcher.ts | Already built and tested |
| Date extraction from markdown | Custom parser | Existing `extractDatesFromMarkdown()` in firecrawl-fetcher.ts | Already built and tested |
| Content hash for cache | Custom hash | Existing `hashContent()` in scraper.ts | Already used by engine for DB cache |

**Key insight:** The existing firecrawl-fetcher.ts already has all the markdown extraction utilities (tables, dates, download links). The JS-heavy fetch function should reuse these exact same functions to populate `structuredData`.

## Common Pitfalls

### Pitfall 1: Actions Total Wait Exceeds 60 Seconds
**What goes wrong:** Firecrawl enforces a 60-second combined limit across all wait actions + waitFor. If you set waitFor: 10000 and then add 3 wait actions of 20000ms each, the request fails.
**Why it happens:** Each SCPIWEB page has slightly different load times, so it is tempting to add many long waits.
**How to avoid:** Keep total wait under 30 seconds. Use `waitFor: 5000` + one `wait` action of 5000ms + optional scroll. That is 10s total, well under the 60s limit.
**Warning signs:** Firecrawl returns timeout errors on individual scrape calls.

### Pitfall 2: batchScrape URL Matching on Response
**What goes wrong:** Firecrawl may return URLs with different formatting than the input (trailing slashes, redirects, URL encoding differences). The current code uses `doc.metadata.sourceURL` to match results to input URLs.
**Why it happens:** Firecrawl normalizes URLs internally and follows redirects.
**How to avoid:** The existing code in `fetchPagesWithFirecrawl` already handles this with `sourceURL || url` fallback. Ensure the JS-heavy individual fetch follows the same pattern.
**Warning signs:** `[Firecrawl] No result for URL:` log messages for URLs that were actually fetched.

### Pitfall 3: Empty Markdown from JS-Heavy Pages
**What goes wrong:** Firecrawl returns a 200 status with non-empty HTML but empty/minimal markdown because JS rendering did not complete in time.
**Why it happens:** SCPIWEB pages load data via AJAX after initial page load. The default 3000ms waitFor is insufficient.
**How to avoid:** Use `waitFor: 5000` + explicit wait actions. Validate using `validateJsHeavyContent()` rather than checking `status === 200`.
**Warning signs:** `contentLength > 0` but `extractTablesFromMarkdown()` returns 0 tables.

### Pitfall 4: Credit Overshoot Without Awareness
**What goes wrong:** An analysis with many unmapped criteria auto-discovers 40+ URLs, some JS-heavy, consuming unexpected credits.
**Why it happens:** No visibility into credit consumption during analysis.
**How to avoid:** Add credit tracking columns to the `analyses` table. Log estimated credits before each fetch batch. Console warning if over threshold.
**Warning signs:** Firecrawl API returns 402 (payment required) or credit balance depletes unexpectedly.

### Pitfall 5: Location Parameter Ignored on Hobby Plan
**What goes wrong:** Firecrawl `location` parameter requires proxy support, which may have limited availability on the Hobby ($16/mo) plan.
**Why it happens:** Proxy-based geolocation depends on the plan tier. The request still succeeds but may not use a Brazilian IP.
**How to avoid:** Log the actual response to verify geolocation is working. If portals block non-BR IPs, this will surface as fetch failures. Consider upgrading to Standard plan if BR geolocation is critical.
**Warning signs:** Portal responses return "Acesso negado" or redirect to a Brazilian-only page while development works fine from localhost.

## Code Examples

### Example 1: isJsHeavyUrl Classification
```typescript
// Place in firecrawl-fetcher.ts
const JS_HEAVY_PATTERNS = /scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i

export function isJsHeavyUrl(url: string): boolean {
  try {
    // Also check for IP:port patterns (common for SCPIWEB)
    const parsed = new URL(url)
    if (/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname) && parsed.port) return true
  } catch { /* ignore parse errors */ }
  return JS_HEAVY_PATTERNS.test(url)
}
```

### Example 2: fetchJsHeavyPage with Actions
```typescript
// Source: SDK index.d.ts ScrapeOptions (lines 93-120) + Action type (lines 1065-1092)
export async function fetchJsHeavyPage(url: string): Promise<PageFetchResult> {
  const client = getFirecrawlClient()
  if (!client) return { url, status: 0, html: '', contentLength: 0, error: 'Firecrawl not configured', fetchedAt: new Date().toISOString() }

  const fetchedAt = new Date().toISOString()
  try {
    const result = await client.scrapeUrl(url, {
      formats: ['markdown', 'html'],
      waitFor: 5000,
      timeout: 60000,
      location: { country: 'BR', languages: ['pt-BR'] },
      actions: [
        { type: 'wait', milliseconds: 5000 },
        { type: 'scroll', direction: 'down' },
        { type: 'wait', milliseconds: 3000 },
      ],
    })

    if (!result.success) {
      return { url, status: 0, html: '', contentLength: 0, error: `Firecrawl JS fetch failed: ${result.error}`, fetchedAt }
    }

    const markdown = result.markdown || ''
    const html = result.html || markdown

    // Validate: did we actually get rendered content?
    const tables = extractTablesFromMarkdown(markdown)
    const hasRealContent = tables.some(t => t.rows.length > 0)
      || /\d{2}\/\d{2}\/\d{4}|R\$\s*[\d.,]+/.test(markdown)

    if (!hasRealContent && markdown.length < 500) {
      console.warn(`[Firecrawl] JS-heavy page validation FAILED: ${url} (no tables/data found)`)
      return { url, status: 0, html: '', contentLength: 0, error: 'JS-heavy: conteudo nao renderizado (sem tabelas/dados)', fetchedAt }
    }

    const downloadLinks = extractDownloadLinksFromMarkdown(markdown)
    const datesFound = extractDatesFromMarkdown(markdown)

    return {
      url,
      status: 200,
      html: html || markdown,
      contentLength: (html || markdown).length,
      fetchedAt,
      screenshotUrl: result.screenshot || undefined,
      sourceFormat: 'markdown',
      structuredData: {
        markdown,
        cleanText: markdown.substring(0, 50000),
        tables,
        downloadLinks,
        datesFound,
        screenshotUrl: result.screenshot || undefined,
      },
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown Firecrawl error'
    console.error(`[Firecrawl] JS-heavy fetch error for ${url}:`, message)
    return { url, status: 0, html: '', contentLength: 0, error: `Firecrawl JS: ${message}`, fetchedAt }
  }
}
```

### Example 3: Updated batchScrape with Location
```typescript
// Source: SDK BatchScrapeOptions (line 416), ScrapeOptions (lines 93-120)
const batchJob = await client.batchScrape(uniqueUrls, {
  options: {
    formats: ['markdown', 'html', { type: 'screenshot' as const, fullPage: true }],
    waitFor: 3000,
    location: { country: 'BR', languages: ['pt-BR'] },
  },
})
```

### Example 4: Engine Split-Fetch Orchestration
```typescript
// In engine.ts, replacing the current single-path fetch (lines 266-322)
const standardUrls = uniqueUrls.filter(u => !isJsHeavyUrl(u))
const jsHeavyUrls = uniqueUrls.filter(u => isJsHeavyUrl(u))

console.log(`[Engine] URL classification: ${standardUrls.length} standard, ${jsHeavyUrls.length} JS-heavy`)

let firecrawlCreditsUsed = 0

// Standard batch fetch
if (standardUrls.length > 0) {
  const batchResults = await fetchPagesWithFirecrawl(standardUrls) // with location
  firecrawlCreditsUsed += standardUrls.length // 1 credit per URL
  for (const [url, result] of batchResults) {
    pageCache.set(url, result)
  }
}

// JS-heavy individual fetch
for (const url of jsHeavyUrls) {
  const result = await fetchJsHeavyPage(url)
  firecrawlCreditsUsed += 1 // 1 credit per scrapeUrl call
  pageCache.set(url, result)
  await sleep(1000) // Respect rate limits
}

// Credit logging
const CREDIT_WARNING_THRESHOLD = 60 // ~40 standard + 5 JS-heavy + margin
console.log(`[Engine] Firecrawl credits used: ~${firecrawlCreditsUsed}`)
if (firecrawlCreditsUsed > CREDIT_WARNING_THRESHOLD) {
  console.warn(`[Engine] WARNING: Firecrawl credit usage (${firecrawlCreditsUsed}) exceeds threshold (${CREDIT_WARNING_THRESHOLD})`)
}
```

### Example 5: DB Migration for Credit Tracking
```sql
-- Add credit tracking columns to analyses table
ALTER TABLE analyses
  ADD COLUMN IF NOT EXISTS firecrawl_credits_used integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS firecrawl_credits_breakdown jsonb DEFAULT '{}';
-- breakdown: { "batch": 40, "js_heavy": 5, "http_fallback": 3 }
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Apify cloud scraping | Firecrawl batch + individual | Phase 1-2 (2026-03-12) | Simpler API, predictable pricing |
| Playwright local Chromium | Firecrawl `scrapeUrl` with actions | Phase 2-3 (current) | No binary deps, Vercel-compatible |
| No geolocation | `location: { country: 'BR' }` | Phase 3 (current) | Better access to BR-only portals |
| Single fetch path | Split-fetch (batch + JS-heavy) | Phase 3 (current) | Reliability for JS-heavy portals |

**Deprecated/outdated:**
- `apify-fetcher.ts` -- removed in Phase 2
- `browser-fetcher.ts` -- removed in Phase 2 (Playwright/Chromium)
- `fetchPageWithFallback()` -- now thin HTTP-only wrapper (Phase 2), still used as fallback

## Firecrawl SDK API Reference (Verified from Installed v4.15.4)

### ScrapeOptions (batch scrape options object)
```typescript
interface ScrapeOptions {
  formats?: FormatOption[]
  headers?: Record<string, string>
  includeTags?: string[]
  excludeTags?: string[]
  onlyMainContent?: boolean
  timeout?: number           // Max request duration, default 30000ms
  waitFor?: number           // Extra wait before scraping, on top of smart-wait
  mobile?: boolean
  actions?: ActionOption[]   // Browser actions before scraping
  location?: {
    country?: string         // ISO 3166-1 alpha-2 (e.g., 'BR')
    languages?: string[]     // e.g., ['pt-BR']
  }
  skipTlsVerification?: boolean
  removeBase64Images?: boolean
  fastMode?: boolean
  blockAds?: boolean
  proxy?: 'basic' | 'stealth' | 'enhanced' | 'auto' | string
  maxAge?: number
  storeInCache?: boolean
}
```

### Action Types
```typescript
type ActionOption =
  | { type: 'wait'; milliseconds?: number; selector?: string }
  | { type: 'click'; selector: string; all?: boolean }
  | { type: 'write'; text: string }
  | { type: 'press'; key: string }
  | { type: 'scroll'; direction?: 'up' | 'down'; selector?: string }
  | { type: 'screenshot'; fullPage?: boolean; quality?: number }
  | { type: 'scrape' }
  | { type: 'executeJavascript'; script: string }
```

### Key Constraints
- Max 50 actions per request
- Combined wait time (all wait actions + waitFor) must not exceed 60 seconds
- Actions only work with `scrapeUrl`, NOT with `batchScrape` (batch applies same options uniformly)
- Default timeout: 30000ms (configurable)
- `location` works with BOTH `scrapeUrl` and `batchScrape`

### Credit Costs
| Operation | Credits |
|-----------|---------|
| scrapeUrl (standard) | 1 |
| scrapeUrl with screenshot | ~1.5 |
| scrapeUrl with actions | 1 (actions do not add credits) |
| batchScrape per URL | 1 |
| browser API per session | 5 |

## Discretion Recommendations

Based on research, here are recommendations for the areas left to Claude's discretion:

### 1. Classification Function Location
**Recommendation:** Place `isJsHeavyUrl()` in `firecrawl-fetcher.ts`.
**Rationale:** The function is only used by fetcher logic. Keeping it colocated avoids imports and maintains the pattern that all Firecrawl-related code lives in one file.

### 2. Firecrawl API Choice for JS-Heavy
**Recommendation:** Use `scrapeUrl` with actions (1 credit per page).
**Rationale:** The browser API costs 5x (5 credits per session) and provides no advantage for the identified use case. SCPIWEB pages need wait+scroll, which `scrapeUrl` actions handle. The browser API's session persistence is unnecessary since each URL is independent.

### 3. Per-System Action Scripts vs Generic Wait Strategy
**Recommendation:** Use a **generic wait strategy** for all JS-heavy URLs, not per-system scripts.
**Rationale:** All identified JS-heavy systems (SCPIWEB, e-Cidade, Betha, Fiorilli, IPM) share the same fundamental problem: JS renders content after initial page load. A generic strategy of `wait(5000) -> scroll(down) -> wait(3000)` handles this consistently. Per-system click sequences are fragile (selectors change with portal updates), require maintenance, and add complexity with minimal accuracy gain. If a specific system needs special treatment, it can be added later as an exception.

### 4. Credit Warning Threshold
**Recommendation:** **60 credits per analysis**.
**Rationale:** A typical analysis discovers ~40 standard URLs + ~5 JS-heavy URLs = 45 credits. Adding 15 credits margin (33%) accounts for HTTP fallback retries and URL discovery variations. This threshold is conservative enough to catch anomalies without triggering false warnings.

### 5. DB Schema for Credits
**Recommendation:** Two columns on `analyses` table:
- `firecrawl_credits_used INTEGER DEFAULT 0` -- simple total
- `firecrawl_credits_breakdown JSONB DEFAULT '{}'` -- breakdown by fetch type (`{ "batch": 40, "js_heavy": 5, "http_fallback": 3 }`)

**Rationale:** The total is easy to query for dashboards. The JSONB breakdown allows debugging without adding many columns. Matches the existing pattern of `tokens_input`/`tokens_output` on the same table.

## Open Questions

1. **Firecrawl location on Hobby plan**
   - What we know: The `location` parameter is documented and the SDK accepts it. Firecrawl uses "an appropriate proxy if available."
   - What's unclear: Whether the Hobby ($16/mo) plan actually routes through Brazilian proxies, or if proxy-based geolocation requires a higher tier.
   - Recommendation: Add `location` to all requests. If portals return errors suggesting IP blocking, investigate plan upgrade. Log response status to detect this early.

2. **SCPIWEB specific content structure**
   - What we know: SCPIWEB pages render tables with financial data (empenhos, contratos, etc.) via JS. Without rendering, the page has menu HTML but zero data rows.
   - What's unclear: Whether `wait(5000) + scroll + wait(3000)` is sufficient for all SCPIWEB variations, or if some require clicking specific tabs.
   - Recommendation: Start with generic wait strategy. If `npm run eval` shows SCPIWEB dimensions still failing, investigate specific SCPIWEB pages and add targeted actions later.

3. **Firecrawl rate limits on Hobby plan**
   - What we know: Batch scrape has built-in rate limiting. The STATE.md notes "15 req/min Hobby plan" as a concern.
   - What's unclear: Whether individual `scrapeUrl` calls count against the same rate limit as batch.
   - Recommendation: Add 1-second delay between individual JS-heavy fetch calls (`await sleep(1000)`). This naturally limits to ~60 calls/minute which should be safe for any plan.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest (configured in vitest.config.ts) |
| Config file | assesi-pntp/vitest.config.ts |
| Quick run command | `cd assesi-pntp && npx vitest run --reporter=verbose` |
| Full suite command | `cd assesi-pntp && npx vitest run` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCRP-03 | JS-heavy URLs fetched with actions + dynamic waitFor | unit | `cd assesi-pntp && npx vitest run src/lib/analysis/firecrawl-fetcher.test.ts -t "js-heavy" --reporter=verbose` | No -- Wave 0 |
| SCRP-04 | All Firecrawl requests include BR geolocation | unit | `cd assesi-pntp && npx vitest run src/lib/analysis/firecrawl-fetcher.test.ts -t "location" --reporter=verbose` | No -- Wave 0 |
| SCRP-05 | URLs classified into standard vs JS-heavy and routed correctly | unit | `cd assesi-pntp && npx vitest run src/lib/analysis/firecrawl-fetcher.test.ts -t "classify" --reporter=verbose` | No -- Wave 0 |
| SCRP-03 | SCPIWEB URLs return rendered content (eval) | e2e (manual) | `cd assesi-pntp && npm run eval` | Exists (evals/) |

### Sampling Rate
- **Per task commit:** `cd assesi-pntp && npx vitest run --reporter=verbose`
- **Per wave merge:** `cd assesi-pntp && npx vitest run && npm run eval`
- **Phase gate:** Full suite green + eval improvement before `/gsd:verify-work`

### Wave 0 Gaps
- [ ] `src/lib/analysis/firecrawl-fetcher.test.ts` -- covers SCRP-03, SCRP-04, SCRP-05 (URL classification, action parameters, location config)
- [ ] Framework already installed (vitest in vitest.config.ts) -- no additional setup needed

## Sources

### Primary (HIGH confidence)
- `@mendable/firecrawl-js` v4.15.4 installed SDK type definitions (`node_modules/@mendable/firecrawl-js/dist/index.d.ts`) -- verified ScrapeOptions, BatchScrapeOptions, Action types, LocationConfig interfaces
- Existing codebase: `firecrawl-fetcher.ts`, `engine.ts`, `scraper.ts`, `types.ts` -- verified integration points and existing patterns

### Secondary (MEDIUM confidence)
- [Firecrawl Advanced Scraping Guide](https://docs.firecrawl.dev/advanced-scraping-guide) -- actions parameter documentation, 50 action limit, 60s combined wait limit
- [Firecrawl Location & Language Settings blog](https://www.firecrawl.dev/blog/launch-week-ii-day-2-introducing-location-language-settings) -- location parameter format, proxy behavior
- [Firecrawl Scrape endpoint docs](https://docs.firecrawl.dev/features/scrape) -- location and actions support confirmed for scrape endpoint
- [Firecrawl Batch Scrape docs](https://docs.firecrawl.dev/features/batch-scrape) -- "supports all scrape options" but actions not explicitly listed

### Tertiary (LOW confidence)
- [Firecrawl pricing page](https://www.firecrawl.dev/pricing) -- credit costs (1 per scrape, 5 per browser session). Specific pricing for actions not explicitly documented.
- [Firecrawl Hobby plan rate limits](https://docs.firecrawl.dev/rate-limits) -- existence confirmed but exact limits per plan not verified

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- SDK already installed and types verified locally
- Architecture: HIGH -- split-fetch pattern clear from CONTEXT.md decisions + existing code analysis
- Pitfalls: MEDIUM -- most based on SDK constraints documentation; actual SCPIWEB behavior needs empirical validation via `npm run eval`
- Credit costs: MEDIUM -- 1 credit per scrape verified in docs; actions not adding extra credits is from docs but could change

**Research date:** 2026-03-12
**Valid until:** 2026-04-12 (SDK stable, Firecrawl API unlikely to break within 30 days)
