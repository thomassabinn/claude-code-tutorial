# Domain Pitfalls

**Domain:** Engine Accuracy v3.1 -- Firecrawl-only scraping + precision AI verification for Brazilian municipal transparency auditing
**Researched:** 2026-03-12

## Critical Pitfalls

Mistakes that cause rewrites, data corruption, or fundamental accuracy degradation.

### Pitfall 1: Non-Enumerable Properties Silently Lost on Serialization Boundaries

**What goes wrong:** Both `_firecrawlData` and `_apifyData` are attached via `Object.defineProperty` with `enumerable: false`. This means `JSON.stringify()`, `structuredClone()`, Supabase DB caching, and any serialization/deserialization boundary silently drops this data. When the engine reads from `cached_pages`, the structured data (tables, dates, download links) is gone -- the AI verifier falls back to raw HTML stripping, producing worse results.

**Why it happens:** The non-enumerable pattern was chosen to avoid breaking existing code that iterates over `PageFetchResult` properties. But it creates an invisible data loss path that is extremely hard to debug because no error is thrown.

**Consequences:** AI verifier receives degraded content (stripped HTML instead of clean markdown/structured data). Cached page results are strictly worse than fresh fetches. The `buildStructuredContext()` function returns empty string for cached pages, removing tables/dates/downloads context from AI prompts. This silently degrades accuracy with no warning in logs.

**Prevention:**
1. Store structured data in a separate, enumerable field (e.g., `structuredData?: FirecrawlPageData`) on `PageFetchResult` instead of using `defineProperty`.
2. If the non-enumerable pattern must stay, serialize structured data separately into `cached_pages` (add a `structured_data_json` column).
3. Add a log warning when `buildStructuredContext()` returns empty for a URL that was fetched via Firecrawl/Apify: `[AI-Verifier] WARNING: No structured data for ${url} — falling back to HTML strip`.

**Detection:** Compare AI verifier accuracy on fresh-fetched vs. cached pages. If cached pages score significantly worse, this pitfall is active. Check for `DADOS ESTRUTURADOS:` section presence in AI prompts during eval runs.

---

### Pitfall 2: Firecrawl Batch Scrape Shares /crawl Rate Limits (Not /scrape)

**What goes wrong:** Firecrawl's batch scrape endpoint shares rate limits with the `/crawl` endpoint, NOT the `/scrape` endpoint. On the Hobby plan ($16/mo), the `/crawl` limit is only **15 requests/minute** vs. `/scrape` at 100 req/min. A single municipality analysis dispatches 50-80 URLs in one batch call, but the rate limit applies to the *initiation* of batch jobs, not individual URLs within them. Running two analyses in quick succession (or a re-run after fixing URLs) will hit the 15 req/min crawl limit.

**Why it happens:** Developers assume batch scrape has its own generous limits because it is designed for bulk operations. The Firecrawl docs explicitly state batch scrape shares crawl limits, but this is easy to miss.

**Consequences:** Second analysis within the same minute fails silently or returns partial results. The engine's catch block returns an empty Map, triggering HTTP fallback for ALL URLs (losing markdown quality, structured data, screenshots). No clear error message distinguishes rate limiting from other failures.

**Prevention:**
1. Add rate-limit-aware retry with exponential backoff in `fetchPagesWithFirecrawl()`. Check HTTP 429 response codes specifically.
2. Track last batch scrape timestamp and enforce minimum 60s gap between batch calls.
3. On Hobby plan: never run two analyses concurrently. Add a queue or mutex at the API route level.
4. Log the specific error code/message from Firecrawl SDK so rate limit errors are distinguishable from network errors.

**Detection:** Monitor for patterns where `[Firecrawl] Batch fetch error:` appears followed by `[Engine] Firecrawl missed N URLs -- fetching via HTTP fallback` where N equals total URLs. This means the entire batch failed.

---

### Pitfall 3: Auto-Pass Inflation -- Conditional Auto-Pass Fires Before Availability Is Verified

**What goes wrong:** `downloadable_format` and `search_filter` are auto-passed when `disponibilidade=true` (via `ASSESI_AUTO_PASS_ITEMS` in `scraper.ts`). But the auto-pass decision happens during the scoring pipeline, and if the AI verifier incorrectly marks `availability=true` (false positive), both auto-pass items also become true -- inflating the criterion score from what should be 0% to 50-60%.

**Why it happens:** The auto-pass logic is correct in isolation (PNTP methodology says if data is available, download/filter features are presumed present). The problem is upstream: when AI gives a false positive on availability, the auto-pass amplifies the error across multiple sub-items.

**Consequences:** A single AI false positive on availability cascades into 3 inflated sub-items (availability + downloadable_format + search_filter), turning a 0% criterion into a 50%+ criterion. This is the root cause of the +15pp overshoot on Alto Alegre and the Contratos dimension being +65pp inflated.

**Prevention:**
1. Auto-pass items should only fire when availability is confirmed by BOTH AI AND regex (dual confirmation).
2. For dimensions with known inflation (5-Convenios, 9-Contratos), require structured evidence (tables with >0 rows, specific monetary values) before granting availability.
3. Add a "confidence gate": if AI confidence is below a threshold, do not trigger auto-pass -- instead, verify each sub-item independently.

**Detection:** In eval results, look for criteria where `downloadable_format` and `search_filter` are `pass=true` but `availability` evidence is weak (e.g., "page mentions the subject" rather than "found N records/values").

---

### Pitfall 4: Firecrawl waitFor=3000ms Insufficient for SCPIWEB Dynamic Loading

**What goes wrong:** The current `firecrawl-fetcher.ts` uses `waitFor: 3000` (3 seconds). Brazilian municipal systems like SCPIWEB, e-Cidade, Betha, and Fiorilli use heavy JavaScript frameworks that load data via AJAX calls after initial page render. 3 seconds is often not enough -- these systems can take 5-15 seconds to populate tables and data.

**Why it happens:** Firecrawl's `waitFor` is *additional* wait on top of its smart-wait detection. But smart-wait looks for network idle, not DOM content population. SCPIWEB in particular loads a shell page, then makes multiple sequential API calls to populate different sections. The smart-wait sees network idle between API calls and considers the page loaded.

**Consequences:** Firecrawl returns the shell/skeleton page without actual data. The AI verifier sees an empty table structure and correctly marks `availability=false`. But the data IS there -- just not yet loaded. This is the #1 root cause of SCPIWEB fetch failures identified in the v3.0 eval.

**Prevention:**
1. Use Firecrawl's `actions` parameter to wait for specific elements: `[{ type: "wait", selector: "table tbody tr", timeout: 15000 }]` for data-heavy pages.
2. Create a URL-pattern-to-waitConfig map: SCPIWEB URLs get `waitFor: 10000` + wait-for-selector action; standard municipal sites get `waitFor: 3000`.
3. Firecrawl allows up to 50 actions per request with 60s max combined wait -- use this budget for problematic systems.
4. Implement a "content stabilization" check: if first fetch returns <500 chars of visible text, retry with longer wait.

**Detection:** In eval results, SCPIWEB URLs with `status=200` but `contentLength < 2000` indicate the shell was returned without data. Log `[Firecrawl] Short content for SCPIWEB URL: ${url} (${contentLength} chars)`.

---

### Pitfall 5: Removing Apify Eliminates DOM-Level Structured Data Extraction

**What goes wrong:** Apify's `pageFunction` runs IN the browser context with full DOM access -- it can `querySelectorAll('table')`, access `innerText`, follow `<a href>` elements natively. Firecrawl returns markdown, and the current code parses markdown regex patterns to reconstruct tables. Markdown table parsing is lossy: merged cells, nested tables, tables-within-tabs, and dynamically-generated tables (common in municipal finance portals) are often mangled or lost in markdown conversion.

**Why it happens:** Firecrawl converts HTML to markdown as its primary output format. This works well for article-style content but poorly for complex data layouts common in Brazilian government transparency portals (multi-level tables, accordion panels, tabbed interfaces).

**Consequences:** Structured data quality degrades: fewer tables detected, fewer download links found, dates embedded in complex layouts missed. The `DADOS ESTRUTURADOS` section of AI prompts becomes less informative. The AI verifier must rely more on raw text analysis, which is less precise for determining data presence.

**Prevention:**
1. Request BOTH `markdown` AND `html` formats from Firecrawl (already done in current code -- good).
2. Parse tables from HTML (not markdown) using a proper HTML parser. Port the Apify `pageFunction` table extraction logic to run server-side on the returned HTML.
3. Use Firecrawl's `actions` with `executeJavascript` to run table extraction code in-browser before returning results.
4. For the Firecrawl migration, keep the `extractTablesFromMarkdown` function but add `extractTablesFromHtml` as primary, with markdown extraction as fallback.

**Detection:** Compare table counts between Apify and Firecrawl for the same URLs. If Firecrawl consistently finds fewer tables, the markdown parsing is losing data.

## Moderate Pitfalls

### Pitfall 6: Firecrawl Credit Burn on Screenshots

**What goes wrong:** The current code requests `{ type: 'screenshot', fullPage: true }` for every page in the batch. Full-page screenshots consume additional credits (browser-time based: 2 credits per browser-minute). A batch of 80 pages with screenshots can consume 160+ credits beyond the base 80, burning through the Hobby plan's 3,000 monthly credits in ~12 analyses.

**Prevention:**
1. Only request screenshots for criteria marked `is_screenshottable=true` in the database.
2. Split batch into two: one batch with screenshots (small, ~10-15 URLs), one without (bulk, ~60-70 URLs).
3. Make screenshots opt-in per analysis via `config.includeScreenshots` (already in `AnalysisConfig` but not wired to Firecrawl).

### Pitfall 7: AI Prompt Overcorrection -- Making Prompts Too Strict Creates False Negatives

**What goes wrong:** After seeing +65pp inflation on Contratos, the natural instinct is to make the AI verifier prompt much stricter (e.g., "MUST show contract numbers AND values AND dates AND parties"). This overcorrects: many legitimate municipal portals show partial contract data (e.g., list of contracts without explicit values on the list page, but values accessible via detail links). Strict prompts reject these as unavailable.

**Why it happens:** The AI verifier sees one page at a time. It cannot follow links to detail pages. If the list page shows contract titles but not values, a strict prompt says "no monetary values found = false". But a human auditor would click through and find the values.

**Consequences:** Engine score drops BELOW the expert baseline, creating false negatives. Municipalities that actually comply get marked as non-compliant. This is worse than inflation because it undermines trust in the tool.

**Prevention:**
1. Use a "presence-first, depth-second" approach: if the page shows a LIST of items (contracts, agreements, etc.) with any identifying data, mark availability as true. Strict data validation (values, dates) should affect sub-items like recency and historical_series, not availability.
2. Implement a graduated confidence scale for availability: `{present: true, richness: "partial"}` rather than binary pass/fail.
3. For list pages, count the number of items/rows as evidence. A list with 10+ items is strong evidence even if individual fields are sparse.
4. Test prompt changes against ALL 3 ground truth municipalities, not just the one that triggered the change. Fix for Contratos must not break Receita.

### Pitfall 8: Firecrawl URL Normalization Mismatches

**What goes wrong:** Firecrawl may normalize, redirect, or canonicalize URLs differently than the input. The `sourceURL` in response metadata may differ from the requested URL (trailing slashes, www vs. non-www, HTTP vs. HTTPS, URL encoding differences). The `results.set(docUrl, pageResult)` lookup in `fetchPagesWithFirecrawl` then fails to match the original URL, causing the URL to be reported as "not returned" and an error entry created.

**Prevention:**
1. Normalize all URLs before sending to Firecrawl AND when processing results: lowercase hostname, strip trailing slash, force HTTPS, decode percent-encoded characters.
2. Build a URL alias map: for each batch URL, also store common variants. When looking up results, check aliases.
3. In the current code, the fallback `results.set(url, errorResult)` for missing URLs masks this issue -- add logging to detect when a URL was returned under a different key.

### Pitfall 9: Firecrawl Timeout of 30s Default vs. Municipal Portal Reality

**What goes wrong:** Firecrawl's default timeout is 30 seconds per page. Many Brazilian municipal portals hosted on shared infrastructure (especially smaller cities in Maranhao) have response times of 15-45 seconds. A 30s timeout will catch some but miss the slowest ones.

**Prevention:**
1. Set `timeout: 60000` for batch scrape operations targeting municipal portals.
2. The `waitFor: 3000` compounds with this -- ensure total time budget per page is adequate.
3. Monitor timeout rates per municipality domain. If a domain consistently times out, flag it for manual URL review rather than retry-flooding.

### Pitfall 10: Regex Fallback Asymmetry After Firecrawl Migration

**What goes wrong:** When AI verification fails (returns null), the engine falls back to regex checkers. These regex patterns were designed to work on raw HTML. But Firecrawl primarily returns markdown as `cleanText`. The regex patterns for detecting tables, dates, and download links use HTML-specific patterns (`<table`, `<a href=`, `<input`) that will never match in markdown content.

**Prevention:**
1. Audit ALL regex patterns in `scraper.ts` and ensure they work on both HTML and markdown input.
2. When Firecrawl is the source, pass `html` (not `cleanText`) to regex fallback functions.
3. Consider making the regex fallback format-aware: detect if content is markdown or HTML and apply appropriate patterns.

### Pitfall 11: Firecrawl Batch Partial Failure Handling

**What goes wrong:** When a batch scrape job partially fails (e.g., 60/80 URLs succeed, 20 timeout), the current code falls back to HTTP fetch for missing URLs. But the HTTP fallback does NOT have JS rendering capability -- it is a plain `fetch()`. For SCPIWEB and other JS-heavy sites, the fallback will also fail, but differently (returns HTML shell without data instead of an error).

**Prevention:**
1. For URLs that fail in Firecrawl batch, retry them with individual Firecrawl `/scrape` calls with extended `waitFor` and specific `actions`, not with HTTP fallback.
2. Distinguish between "Firecrawl timeout" (page too slow) and "Firecrawl error" (URL invalid/blocked). Only use HTTP fallback for the latter.
3. Track which URLs consistently fail across analyses and maintain a "problem URLs" list per municipality.

## Minor Pitfalls

### Pitfall 12: Markdown Content Truncation at 50,000 Characters

**What goes wrong:** `firecrawl-fetcher.ts` stores `cleanText: markdown.substring(0, 50000)`. Some municipal transparency portals (especially budget/expenditure pages) can generate 100,000+ characters of table data. Truncation may cut off the most recent data (at the bottom of chronologically-ordered tables), causing the AI to incorrectly report "no recent dates found".

**Prevention:** Truncate from both ends: first 25k + last 25k characters, with a marker in between. Or better: extract dates and table summaries before truncation, ensuring the structured context captures data from the entire page.

### Pitfall 13: Firecrawl Enhanced Mode Cost Surprise

**What goes wrong:** As of May 2025, Firecrawl's Enhanced Mode (for anti-bot protection) costs 5 credits per request instead of 1. Some municipal portals use Cloudflare or similar protections. If Firecrawl auto-escalates to Enhanced Mode, credit consumption jumps 5x without warning.

**Prevention:** Monitor credit consumption per analysis. Set up Firecrawl's auto-recharge with a reasonable cap. Alert when per-analysis cost exceeds expected threshold (e.g., >100 credits for 80 URLs suggests Enhanced Mode was triggered).

### Pitfall 14: Report Generation Using Stale AI Evidence Text

**What goes wrong:** When generating personalized audit reports, the evidence text from AI verification (e.g., "[IA] Pagina mostra organograma e enderecos") is stored verbatim in `analysis_verification_scores.evidence`. If the report generator naively uses this text, reports contain technical jargon and internal markers like `[IA]` that are meaningless to municipal managers.

**Prevention:** Strip internal markers (`[IA]`, `[Regex]`) before rendering in reports. Transform evidence into actionable language for the target audience. Store raw evidence for debugging but render cleaned evidence for reports.

### Pitfall 15: Concurrent Analysis Token Budget Collision

**What goes wrong:** `MAX_AI_TOKENS_PER_ANALYSIS = 100_000` is tracked per analysis run via `tokensUsedSoFar`. But if two analyses run concurrently against different municipalities, they share the same Claude API key and may hit Anthropic's rate limits (tokens per minute), even though each individual analysis is within its own budget.

**Prevention:** Implement a global token rate limiter across all concurrent analyses. Or use Anthropic's batch API for non-urgent verifications. Or serialize analysis runs (queue system).

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| Firecrawl migration (remove Apify) | Pitfall 2 (rate limits), Pitfall 5 (DOM extraction loss), Pitfall 4 (SCPIWEB wait) | Migrate incrementally: run both in parallel, compare results before removing Apify. Build URL-pattern-to-config map for wait times. |
| AI verification precision tuning | Pitfall 7 (overcorrection false negatives), Pitfall 3 (auto-pass amplification) | Always test against ALL 3 ground truth municipalities. Implement dual-confirmation for auto-pass. Use graduated confidence. |
| Personalized report generation | Pitfall 14 (stale evidence text) | Build a report-specific evidence formatter. Separate internal evidence from user-facing text at the data model level. |
| Screenshot architecture | Pitfall 6 (credit burn) | Only screenshot `is_screenshottable=true` criteria. Budget screenshots separately from scraping. |
| Scaling to more municipalities | Pitfall 2 (rate limits at scale), Pitfall 15 (token budget collision) | Upgrade Firecrawl plan before scaling. Implement analysis queue with rate limiting. |

## Sources

- [Firecrawl Rate Limits Documentation](https://docs.firecrawl.dev/rate-limits) -- HIGH confidence, official docs
- [Firecrawl Advanced Scraping Guide](https://docs.firecrawl.dev/advanced-scraping-guide) -- HIGH confidence, official docs
- [Firecrawl Pricing](https://www.firecrawl.dev/pricing) -- HIGH confidence, official page
- [Firecrawl JS Rendering Timeout Issues](https://webscraping.ai/faq/firecrawl/how-do-i-handle-timeouts-when-using-firecrawl) -- MEDIUM confidence
- [Firecrawl GitHub Issues #2185, #2280](https://github.com/firecrawl/firecrawl/issues/2185) -- MEDIUM confidence, community reports
- Codebase analysis: `firecrawl-fetcher.ts`, `apify-fetcher.ts`, `ai-verifier.ts`, `engine.ts`, `scraper.ts` -- HIGH confidence, direct code review
- Eval results from MEMORY.md (v3.0 baseline, 5 root causes) -- HIGH confidence, project history
