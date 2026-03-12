# Architecture Patterns

**Domain:** Engine Accuracy v3.1 -- Firecrawl-only, Precision AI, Personalized Reports
**Researched:** 2026-03-12
**Confidence:** HIGH (based on direct codebase analysis)

## Current Architecture (v3.0)

```
engine.ts (orchestrator, 866 lines)
  |
  +-- crawler.ts (URL discovery: crawl + AI + keyword + fallback paths)
  |
  +-- Fetcher cascade (priority order):
  |     firecrawl-fetcher.ts  [FIRECRAWL_API_KEY]
  |     apify-fetcher.ts      [APIFY_TOKEN]
  |     scraper.ts HTTP       [always available]
  |     browser-fetcher.ts    [Playwright, deprecated]
  |
  +-- scraper.ts (scoreVerificationItems: AI-first, regex fallback)
  |     +-- ai-verifier.ts (Prompt Matador: page content + dimension instructions + cartilha)
  |     +-- regex checkers (availability, recency, historical_series, downloadable_format, search_filter)
  |
  +-- scorer.ts (criterion -> dimension -> overall -> seal)
  |
  +-- ai-analyzer.ts (PDF compliance analyzer + shared callClaude utility)
```

### Data Flow (current)

```
Load criteria (DB) -> Load URL dictionary (DB) -> Clean old auto-mappings
-> Crawl portal (AI URL discovery) -> Validate against CRITERION_PATHS
-> Fallback URLs for unmapped criteria
-> Group by URL -> Batch fetch (Firecrawl > Apify > HTTP)
-> Cache in DB (cached_pages, 500k char limit)
-> For each criterion: scoreVerificationItems (AI > regex)
-> Unavailability cascade (if disponibilidade=false, all sub-items=0)
-> Auto-pass (downloadable_format, search_filter when disponibilidade=true)
-> Calculate scores -> Determine seal -> Store results -> Kanban cards -> Notify
```

## Recommended Architecture (v3.1)

### Overview of Changes

The v3.1 changes are **surgical modifications** to the existing pipeline, not a rewrite. Four areas need work:

1. **Fetcher simplification** -- remove Apify, make Firecrawl the sole cloud fetcher
2. **Structured data normalization** -- replace non-enumerable properties with a proper interface
3. **AI verifier precision** -- inject full `orientacao_verificacao` from cartilha, refine dimension instructions
4. **Report personalization** -- municipality-specific branding and recommendations in PDF export

### Component Boundaries

| Component | Responsibility | Change Type | Communicates With |
|-----------|---------------|-------------|-------------------|
| `engine.ts` | Pipeline orchestrator | **MODIFY** -- remove Apify branch, simplify fetch logic | All components |
| `firecrawl-fetcher.ts` | Cloud page fetching | **MODIFY** -- add JS rendering config, screenshot options | engine.ts, types.ts |
| `apify-fetcher.ts` | Apify cloud scraping | **DELETE** -- remove entirely | (none after removal) |
| `browser-fetcher.ts` | Local Playwright fallback | **KEEP AS-IS** -- remains as offline fallback | scraper.ts |
| `scraper.ts` | Verification orchestration | **MODIFY** -- use normalized structured data | ai-verifier.ts, types.ts |
| `ai-verifier.ts` | AI-powered verification | **MODIFY** -- precision prompts, longer orientacao | scraper.ts |
| `scorer.ts` | Score calculation | **NO CHANGE** | engine.ts |
| `types.ts` | Type definitions | **MODIFY** -- add StructuredPageData interface | All components |
| `pdf-report.tsx` | PDF report generation | **MODIFY** -- personalized reports | export route |
| `crawler.ts` | URL discovery | **NO CHANGE** | engine.ts |
| `ai-analyzer.ts` | Claude API utility + PDF analysis | **NO CHANGE** | ai-verifier.ts |

## Integration Plan: Component by Component

### 1. Types Normalization (types.ts) -- Foundation

**Problem:** Structured data from fetchers is attached via `Object.defineProperty` as non-enumerable properties (`_firecrawlData`, `_apifyData`). This is fragile -- data is invisible to serialization, breaks with spread/clone, and requires unsafe type casting to access.

**Solution:** Add a proper `structuredData` field to `PageFetchResult`.

```typescript
// NEW: Normalized structured data interface
export interface StructuredPageData {
  markdown: string
  cleanText: string
  tables: { headers: string[]; rows: string[][] }[]
  downloadLinks: { href: string; format: string }[]
  datesFound: string[]
  screenshotUrl?: string
  sourceEngine: 'firecrawl' | 'apify' | 'http' | 'browser'
}

export interface PageFetchResult {
  url: string
  status: number
  html: string
  contentLength: number
  redirectUrl?: string
  error?: string
  fetchedAt: string
  screenshotUrl?: string
  sourceFormat?: 'html' | 'markdown'
  structuredData?: StructuredPageData  // NEW: replaces non-enumerable hacks
}
```

**Migration path:** Keep `getFirecrawlData()` and `getApifyData()` functions temporarily but have them check `structuredData` first, then fall back to `_firecrawlData`/`_apifyData`. Remove the old accessors once all consumers are updated.

### 2. Apify Removal (engine.ts, apify-fetcher.ts)

**What to remove from engine.ts:**

Lines 15-16: Remove `import { fetchPagesWithApify, isApifyAvailable } from './apify-fetcher'`

Lines 276-277: Remove `const useApify = ...` condition

Lines 325-370: Remove entire `else if (useApify)` block (Apify batch fetch + fallback)

Line 373: Update log to remove Apify availability mention

**What to simplify:**

```typescript
// BEFORE (3 branches):
const useFirecrawl = isFirecrawlAvailable() && !config.forceRefreshPages
const useApify = !useFirecrawl && isApifyAvailable() && !config.forceRefreshPages

if (useFirecrawl) { ... }
else if (useApify) { ... }
else { /* HTTP fallback */ }

// AFTER (2 branches):
const useFirecrawl = isFirecrawlAvailable() && !config.forceRefreshPages

if (useFirecrawl) { ... }
else { /* HTTP + browser fallback */ }
```

**File deletion:** `apify-fetcher.ts` can be deleted entirely. Remove its import from `ai-verifier.ts` (line 5: `import { getApifyData } from './apify-fetcher'`).

### 3. Firecrawl Enhancements (firecrawl-fetcher.ts)

**Current issues:**
- `waitFor: 3000` is hardcoded -- some SCPIWEB pages need 5-10s
- No per-URL JS rendering configuration
- Screenshot is requested for ALL pages (wasteful for non-screenshottable criteria)
- Batch size capped at 80 (fine, but should be configurable)

**Proposed changes:**

```typescript
export interface FirecrawlFetchOptions {
  waitForMs?: number          // Default 3000, override for JS-heavy URLs
  includeScreenshot?: boolean // Default false, true only for screenshottable criteria
  formats?: ('markdown' | 'html' | 'screenshot')[]
}

export async function fetchPagesWithFirecrawl(
  urls: string[],
  options?: FirecrawlFetchOptions
): Promise<Map<string, PageFetchResult>> {
  // ... use options.waitForMs, options.includeScreenshot
}
```

**Engine integration:** The engine already knows which criteria are `is_screenshottable` (from DB). Group URLs into two batches:
- Standard fetch (markdown + html, waitFor=3000)
- Screenshot fetch (markdown + html + screenshot, waitFor=5000 for JS-heavy)

**Structured data migration:** Replace `Object.defineProperty` with direct assignment:

```typescript
// BEFORE:
Object.defineProperty(pageResult, '_firecrawlData', {
  value: { markdown, cleanText, tables, downloadLinks, datesFound, screenshotUrl },
  enumerable: false,
  writable: false,
})

// AFTER:
pageResult.structuredData = {
  markdown,
  cleanText: markdown.substring(0, 50000),
  tables,
  downloadLinks,
  datesFound,
  screenshotUrl,
  sourceEngine: 'firecrawl',
}
```

### 4. AI Verifier Precision (ai-verifier.ts)

**Current state:** The verifier already injects `orientacao_verificacao` from the cartilha, but truncates it to 1500 chars (line 362). The dimension instructions in `DIMENSION_INSTRUCTIONS` are hand-written and sometimes too generic.

**Changes needed:**

**a) Increase orientacao_verificacao limit:**
```typescript
// BEFORE:
const orientacao = orientacaoVerificacao
  ? sanitizeForPrompt(orientacaoVerificacao.substring(0, 1500))
  : ''

// AFTER: Use 3000 chars -- Haiku can handle 200k context, 3k is negligible
const orientacao = orientacaoVerificacao
  ? sanitizeForPrompt(orientacaoVerificacao.substring(0, 3000))
  : ''
```

**b) Use structured data directly in prompts:**
Replace `buildStructuredContext()` to read from `structuredData` instead of calling `getFirecrawlData()`/`getApifyData()`:

```typescript
function buildStructuredContext(fetchResult: PageFetchResult): string {
  const data = fetchResult.structuredData
  if (!data) return ''
  // ... same logic, no need for getFirecrawlData/getApifyData accessors
}
```

**c) Refine dimension instructions for accuracy-critical dimensions:**
Based on eval results, dimensions 5 (Convenios) and 9 (Contratos) are still inflated. The existing hybrid prompts need tightening -- this is prompt tuning, not architectural change.

**d) Content preference chain in verifyWithAI:**
```typescript
// BEFORE: checks firecrawlData, then apifyData, then strips HTML
// AFTER: checks structuredData.cleanText, then strips HTML
let content: string
if (fetchResult.structuredData?.cleanText && fetchResult.structuredData.cleanText.length > 100) {
  content = fetchResult.structuredData.cleanText
} else {
  content = stripForAI(pageHtml)
}
```

### 5. Screenshot Architecture

**Current state:** `PNTPCriterion` already has `is_screenshottable`, `screenshot_selector`, and `screenshot_target` fields in the DB schema. Firecrawl already requests full-page screenshots. But screenshots are not stored or used in reports.

**Proposed architecture:**

```
Engine groups screenshottable criteria URLs
-> Firecrawl batch with screenshot=true
-> Screenshot URL returned in PageFetchResult.screenshotUrl
-> Store screenshot URL in analysis_criteria_results (NEW column: screenshot_url)
-> PDF report embeds screenshot images for criteria that have them
```

**DB change needed:** Add `screenshot_url TEXT` column to `analysis_criteria_results` table.

**Engine change:** After fetching, if criterion has `is_screenshottable=true` and `pageResult.screenshotUrl` exists, include it in the insert payload:

```typescript
const insertPayload = {
  // ... existing fields ...
  screenshot_url: criterion.is_screenshottable
    ? (pageCache.get(mapping.url)?.screenshotUrl || null)
    : null,
}
```

**Report change:** `pdf-report.tsx` already uses `@react-pdf/renderer`. Add conditional `<Image>` component for criteria with screenshot URLs.

### 6. Personalized Reports (pdf-report.tsx + export route)

**Current state:** Reports are generic -- same format for every municipality. They show scores, dimensions, and criteria results.

**Personalization approach:**

1. **Municipality branding:** Include municipality coat of arms (if available) in header. Add a new `coat_of_arms_url` field to the `municipalities` table.

2. **Comparative context:** Add dimension-level comparison against state/national averages. Requires a new `dimension_benchmarks` table or computed at query time from existing analyses.

3. **Priority recommendations:** Sort failed criteria by impact (criterion_weight * dimension_weight) and show top-10 "quick wins" (failed criteria with low complexity).

4. **Timeline tracking:** If municipality has multiple analyses, show score trend chart.

**Changes to export route:**
```typescript
// Fetch additional data for personalization
const { data: previousAnalyses } = await supabase
  .from('analyses')
  .select('overall_score, seal, completed_at')
  .eq('municipality_id', analysis.municipality_id)
  .eq('status', 'completed')
  .order('completed_at', { ascending: true })
  .limit(10)
```

**Changes to pdf-report.tsx:** Add new sections:
- `ScoreHistorySection` -- sparkline of past scores
- `PriorityFixesSection` -- top-10 highest-impact failed criteria
- `ScreenshotEvidenceSection` -- embedded screenshots for screenshottable criteria

## Patterns to Follow

### Pattern 1: Structured Data Over Non-Enumerable Properties
**What:** Always use explicit typed fields instead of `Object.defineProperty` hacks.
**When:** Attaching metadata to objects that flow through the pipeline.
**Why:** Non-enumerable properties are invisible to JSON.stringify, spread operator, and Object.keys. They require unsafe type casting to access. The current pattern (`(result as unknown as Record<string, unknown>)._apifyData`) is a code smell.

### Pattern 2: Feature-Flag Fetcher Selection
**What:** Use environment variables for fetcher selection, not multi-branch conditionals.
**When:** Choosing between cloud and local fetching.
**Why:** After removing Apify, the engine should have exactly two paths: Firecrawl (cloud) or HTTP+browser (local). No more 3-way branching.

### Pattern 3: Batch Grouping by Fetch Requirements
**What:** Group URLs by their fetch requirements (needs screenshot? needs JS rendering? timeout override?) before sending to Firecrawl.
**When:** Building the fetch batch in engine.ts.
**Why:** Avoids requesting screenshots for 150+ URLs when only 30 are screenshottable. Saves Firecrawl credits and reduces response payload.

## Anti-Patterns to Avoid

### Anti-Pattern 1: Non-Enumerable Property Attachment
**What:** Using `Object.defineProperty` with `enumerable: false` to smuggle data through interfaces.
**Why bad:** Data disappears during serialization, spread, or logging. Requires `as unknown as Record<string, unknown>` casting to access. Two separate accessor functions (`getFirecrawlData`, `getApifyData`) for what should be one field.
**Instead:** Add an optional `structuredData` field to `PageFetchResult` with a union type.

### Anti-Pattern 2: Duplicate Extraction Logic
**What:** Both `firecrawl-fetcher.ts` and `apify-fetcher.ts` independently extract tables, dates, and download links with nearly identical code.
**Why bad:** Bug fixes need to be applied in two places. After removing Apify, the Firecrawl extraction code remains, but if a new fetcher is added later, the duplication would return.
**Instead:** Extract shared parsing logic into a `content-parser.ts` utility that both fetchers (and future fetchers) can use.

### Anti-Pattern 3: Hardcoded Verification Weights in scraper.ts
**What:** `CRITERION_VERIFICATION_ITEMS` maps are hardcoded in scraper.ts alongside the DB-loaded `verification_items` from criteria.
**Why bad:** The DB already has `verification_items` per criterion (loaded from cartilha). The hardcoded map is a fallback that can diverge from the DB.
**Instead:** Trust the DB as source of truth. Only use hardcoded map for criteria that have no `verification_items` in DB (edge case during migration).

## Suggested Build Order

Dependencies flow top-to-bottom. Each phase builds on the previous.

### Phase 1: Foundation (types + structured data normalization)
1. Add `StructuredPageData` interface to `types.ts`
2. Add `structuredData?: StructuredPageData` to `PageFetchResult`
3. Update `firecrawl-fetcher.ts` to populate `structuredData` instead of `_firecrawlData`
4. Update `ai-verifier.ts` `buildStructuredContext()` to read from `structuredData`
5. Update `ai-verifier.ts` `verifyWithAI()` content selection to use `structuredData.cleanText`
6. Keep backward-compatible `getFirecrawlData()` that checks `structuredData` first

**Why first:** Every other change depends on clean data flow.

### Phase 2: Apify Removal
1. Remove Apify imports from `engine.ts` and `ai-verifier.ts`
2. Remove Apify branch from engine fetch logic (lines 325-370)
3. Simplify fetch condition to 2-way (Firecrawl or HTTP)
4. Delete `apify-fetcher.ts`
5. Remove `apify-client` from `package.json`
6. Remove `APIFY_TOKEN` references from documentation

**Why second:** Simplifies the codebase before adding new features.

### Phase 3: AI Verifier Precision
1. Increase `orientacao_verificacao` char limit from 1500 to 3000
2. Refine dimension instructions for dims 5 (Convenios) and 9 (Contratos)
3. Run eval (`npm run eval`) -- compare against v3.0 baseline
4. Tune prompts based on results (iterative)

**Why third:** Accuracy improvements are the primary goal. With cleaner data flow (Phase 1) and simpler fetcher (Phase 2), debugging is easier.

### Phase 4: Firecrawl JS Rendering Config
1. Add `FirecrawlFetchOptions` interface
2. Implement URL grouping by fetch requirements in engine.ts
3. Add per-URL `waitFor` configuration (SCPIWEB patterns get 5000ms)
4. Split screenshot vs non-screenshot batches
5. Run eval to confirm no regression

**Why fourth:** This is an optimization that requires the simplified fetcher (Phase 2) to be in place.

### Phase 5: Screenshot Storage
1. Add `screenshot_url` column to `analysis_criteria_results` table (migration)
2. Update engine.ts to store screenshot URLs from fetch results
3. Update `CriterionAnalysisResult` type with `screenshotUrl` field
4. Verify screenshots are captured via Firecrawl for screenshottable criteria

**Why fifth:** Depends on Firecrawl screenshot configuration from Phase 4.

### Phase 6: Personalized Reports
1. Add score history query to PDF export route
2. Add `PriorityFixesSection` to pdf-report.tsx
3. Add screenshot embedding in report (uses Phase 5 data)
4. Add municipality branding support (optional coat of arms)
5. Add comparative benchmarks (if sufficient data exists)

**Why last:** Reports consume data produced by all previous phases.

## Scalability Considerations

| Concern | Current (100 municipalities) | At 1K municipalities | At 10K municipalities |
|---------|------------------------------|---------------------|----------------------|
| Firecrawl cost | ~$16/mo (1 credit/page) | ~$160/mo | Need Firecrawl Enterprise or self-hosted |
| AI tokens | ~$0.05/analysis | ~$0.50/batch | Consider caching AI results per URL hash |
| DB storage | cached_pages 500k/URL | ~500MB | Implement TTL cleanup, move to S3 |
| Screenshots | URLs stored, hosted by Firecrawl | Same | Download and store in Supabase Storage |
| Concurrent analyses | Sequential per municipality | Queue-based | Bull/BullMQ job queue |

## Sources

- Direct codebase analysis of `assesi-pntp/src/lib/analysis/` (all files)
- `CLAUDE.md` project instructions and architecture notes
- `agent_docs/analysis_engine.md` engine pipeline documentation
- Firecrawl SDK usage patterns from `firecrawl-fetcher.ts`
- Eval baseline data from `CLAUDE.md` session memory
