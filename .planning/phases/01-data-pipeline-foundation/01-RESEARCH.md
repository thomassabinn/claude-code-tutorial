# Phase 1: Data Pipeline Foundation - Research

**Researched:** 2026-03-12
**Domain:** TypeScript interface design, Supabase JSONB caching, serialization boundaries
**Confidence:** HIGH

## Summary

This phase addresses a single, well-scoped problem: structured data (tables, dates, download links, clean text) attached to `PageFetchResult` objects via `Object.defineProperty` with `enumerable: false` is silently lost at two serialization boundaries: (1) `JSON.stringify` when caching to Supabase `cached_pages`, and (2) object spread/destructuring in general usage. The fix is straightforward -- add a typed `structuredData` field directly on the `PageFetchResult` interface and persist it in the DB cache.

The codebase is small and well-understood. Both fetchers (Firecrawl and Apify) already produce identical data shapes. The AI verifier already has a unified consumer (`buildStructuredContext`). The change is mechanical: replace non-enumerable property hacks with a typed, enumerable field, add a JSONB column to `cached_pages`, and update the cache read/write paths.

**Primary recommendation:** Add `structuredData?: StructuredPageData` to `PageFetchResult`, add `structured_data JSONB` column to `cached_pages`, update all 3 cache-write sites + 1 cache-read site in `engine.ts`, update both fetchers to populate the new field, and update `buildStructuredContext` to read from the new field.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- all decisions delegated to Claude's discretion.

### Claude's Discretion
User delegated all decisions for this infrastructure phase. Claude has full flexibility on:
- **StructuredPageData interface design** -- field names, optional vs required, shape of tables/dates/links
- **DB cache schema** -- whether to add a `structured_data` JSONB column to `cached_pages` or re-extract from HTML/markdown on cache load
- **Backward compatibility** -- how to handle existing cached pages without structured data
- **Apify coexistence** -- whether the unified `structuredData` field works for both Firecrawl and Apify during Phase 1
- **Migration strategy** -- how to transition from `_firecrawlData`/`_apifyData` non-enumerable props to the new enumerable `structuredData` field
- **Test approach** -- what to test to satisfy success criterion 3 (no eval regression)

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| SCRP-01 | Firecrawl como scraper unico com typed StructuredPageData (substituir non-enumerable properties) | Core deliverable -- new `StructuredPageData` interface, enumerable field on `PageFetchResult`, DB JSONB column, cache round-trip |
</phase_requirements>

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| TypeScript | 5.x (project default) | Type-safe interface definition | Already in project |
| Supabase JS | 2.x (project default) | JSONB column read/write | Already in project |
| Next.js | 16.1.6 | App framework (no changes needed) | Already in project |

### Supporting
No new libraries needed. This is a pure refactoring task using existing dependencies.

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| JSONB column in `cached_pages` | Re-extract from HTML/markdown on cache load | Re-extraction is lossy (HTML != markdown, different extraction logic) and slower. JSONB column preserves exact data. **Use JSONB column.** |
| Single `structuredData` field | Keep separate `_firecrawlData`/`_apifyData` but make enumerable | Two separate fields adds complexity for zero benefit since both have the same shape. **Use single unified field.** |
| Supabase migration file | Direct ALTER TABLE via Supabase dashboard/SQL editor | Migration file is better for reproducibility but project uses direct SQL. Either works. |

## Architecture Patterns

### Recommended Changes

```
src/lib/analysis/
├── types.ts              # ADD: StructuredPageData interface, ADD field to PageFetchResult
├── firecrawl-fetcher.ts  # CHANGE: populate structuredData instead of Object.defineProperty
├── apify-fetcher.ts      # CHANGE: populate structuredData instead of Object.defineProperty
├── engine.ts             # CHANGE: cache write (3 sites) + cache read (1 site) include structuredData
├── ai-verifier.ts        # CHANGE: buildStructuredContext reads from structuredData field
└── scraper.ts            # NO CHANGE (doesn't touch structured data)
```

### Pattern 1: StructuredPageData Interface

**What:** A typed, JSON-serializable interface that replaces the non-enumerable property pattern.

**When to use:** Always -- this is the new standard for structured page data.

**Design:**

```typescript
// In types.ts

export interface StructuredPageData {
  /** Markdown representation of the page (Firecrawl native, extracted for Apify) */
  markdown?: string
  /** Visible text content, truncated to 50k chars */
  cleanText?: string
  /** Extracted tables from the page */
  tables: { headers: string[]; rows: string[][] }[]
  /** Links to downloadable files (PDF, CSV, XLS, etc.) */
  downloadLinks: { href: string; format: string }[]
  /** Dates found in page content (BR dd/mm/yyyy and ISO yyyy-mm-dd) */
  datesFound: string[]
  /** Screenshot URL if captured */
  screenshotUrl?: string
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
  /** Structured data extracted from page -- survives JSON.stringify and DB caching */
  structuredData?: StructuredPageData
}
```

**Key decisions:**
- `structuredData` is optional (`?`) for backward compatibility -- pages fetched via plain HTTP won't have it
- `tables`, `downloadLinks`, `datesFound` are required within the interface (use empty arrays as default)
- `markdown` and `cleanText` are optional since HTTP-fetched pages don't produce them
- Shape matches existing `FirecrawlPageData` and `getApifyData()` return types exactly

### Pattern 2: DB Cache Round-Trip

**What:** Store `structuredData` as JSONB in `cached_pages`, restore on cache load.

**SQL migration:**

```sql
ALTER TABLE cached_pages
ADD COLUMN structured_data JSONB DEFAULT NULL;
```

**Cache write (engine.ts, 3 sites):**

```typescript
await supabase.from('cached_pages').upsert({
  municipality_id: config.municipalityId,
  url,
  content_hash: hashContent(result.html),
  html_snapshot: result.html.substring(0, 500000),
  structured_data: result.structuredData || null,  // NEW
  cached_at: new Date().toISOString(),
}, { onConflict: 'municipality_id,url' })
```

**Cache read (engine.ts, loadCachedPage):**

```typescript
const { data, error } = await supabase
  .from('cached_pages')
  .select('html_snapshot, cached_at, structured_data')  // ADD structured_data
  .eq('municipality_id', municipalityId)
  .eq('url', url)
  .single()

// ...

return {
  url,
  status: 200,
  html: data.html_snapshot,
  contentLength: data.html_snapshot.length,
  fetchedAt: data.cached_at,
  structuredData: data.structured_data || undefined,  // NEW
}
```

### Pattern 3: Fetcher Migration

**What:** Replace `Object.defineProperty` with direct field assignment in both fetchers.

**Firecrawl (firecrawl-fetcher.ts:169-191):**

```typescript
const pageResult: PageFetchResult = {
  url: docUrl,
  status: statusCode,
  html: html || markdown,
  contentLength: (html || markdown).length,
  fetchedAt,
  screenshotUrl,
  sourceFormat: 'markdown',
  structuredData: {           // NEW -- replaces Object.defineProperty block
    markdown,
    cleanText: markdown.substring(0, 50000),
    tables,
    downloadLinks,
    datesFound,
    screenshotUrl,
  },
}
// DELETE: Object.defineProperty(pageResult, '_firecrawlData', ...)
```

**Apify (apify-fetcher.ts:170-191):**

```typescript
const pageResult: PageFetchResult = {
  url: data.url,
  status: data.status || 200,
  html: data.html || '',
  contentLength: (data.html || '').length,
  fetchedAt,
  error: data.error,
  structuredData: {           // NEW -- replaces Object.defineProperty block
    cleanText: data.cleanText || '',
    tables: data.tables || [],
    downloadLinks: data.downloadLinks || [],
    datesFound: data.datesFound || [],
  },
}
// DELETE: Object.defineProperty(pageResult, '_apifyData', ...)
```

### Pattern 4: AI Verifier Consumer Update

**What:** Update `buildStructuredContext` to read from the unified field.

```typescript
function buildStructuredContext(fetchResult: PageFetchResult): string {
  const data = fetchResult.structuredData
  if (!data) return ''

  // ... rest of function unchanged (already works with this shape)
}
```

**Also update imports:** Remove `getFirecrawlData` and `getApifyData` imports from `ai-verifier.ts`.

### Anti-Patterns to Avoid
- **Keeping `getFirecrawlData()`/`getApifyData()` accessor functions:** These exist only because of the non-enumerable hack. With an enumerable field, direct access is cleaner. Remove these functions or deprecate them with a passthrough to `result.structuredData`.
- **Storing `cleanText` in `html_snapshot`:** The DB already stores HTML in `html_snapshot`. Don't conflate the two. `cleanText` belongs in `structuredData`.
- **Adding `markdown` to `html_snapshot`:** Firecrawl pages store markdown in `html` field (with `sourceFormat: 'markdown'`). Keep this pattern. The `structuredData.markdown` is for the AI verifier's context building, not for the main HTML field.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| JSON serialization of structured data | Custom serializer/deserializer | Native JSON.stringify via enumerable fields | TypeScript interfaces + Supabase JSONB handle this natively |
| Schema migration | Manual column tracking | Single ALTER TABLE statement | `cached_pages` has no RLS, simple schema, one column addition |
| Backward compat for old cache entries | Complex migration script | Graceful null check (`data.structured_data \|\| undefined`) | Old rows return NULL for new column, treated as "no structured data" |

## Common Pitfalls

### Pitfall 1: Forgetting One of the 3 Cache-Write Sites
**What goes wrong:** Engine has 3 separate `supabase.from('cached_pages').upsert(...)` calls (Firecrawl path line 300, Apify path line 346, HTTP fallback path line 402). Missing one means some pages cache without structured data.
**Why it happens:** Copy-paste across fetch strategies.
**How to avoid:** Update all 3 sites. Search for `from('cached_pages').upsert` to find them all.
**Warning signs:** Structured data present on fresh fetch but missing after cache load for certain URLs.

### Pitfall 2: JSONB Size Limits
**What goes wrong:** `structured_data` JSONB could be large if `cleanText` is 50k chars plus tables.
**Why it happens:** No size cap on the JSONB field.
**How to avoid:** Keep the existing 50k char cap on `cleanText`. Tables are already capped at 10 tables x 50 rows. Total JSONB size should be well under 1MB. Supabase/Postgres handles this fine.
**Warning signs:** Upsert failures on large pages.

### Pitfall 3: Breaking `getFirecrawlData()`/`getApifyData()` Without Updating All Callers
**What goes wrong:** Other code may call these accessor functions.
**Why it happens:** Forgetting to search for all usage sites.
**How to avoid:** Search codebase for all imports/calls before removing. Only `ai-verifier.ts` imports them. The functions themselves are in the fetcher files.
**Warning signs:** TypeScript compilation errors (good -- they catch this).

### Pitfall 4: Eval Regression From Data Shape Change
**What goes wrong:** `npm run eval` produces worse results after refactoring.
**Why it happens:** If `buildStructuredContext` receives subtly different data, AI verification may produce different scores.
**How to avoid:** The data shape is identical -- just moved from non-enumerable property to enumerable field. Run `npm run eval` before and after to compare.
**Warning signs:** Dimension scores change by more than 1-2 points.

### Pitfall 5: Non-JSON-Serializable Values in StructuredPageData
**What goes wrong:** If any field contains undefined, functions, or circular references, JSONB insert fails.
**Why it happens:** TypeScript allows undefined in optional fields, but JSONB doesn't store undefined.
**How to avoid:** Use `null` instead of `undefined` for missing optional fields, or omit the key entirely. Current extraction functions return clean primitives (strings, arrays), so this is low risk.
**Warning signs:** Supabase upsert errors in logs.

## Code Examples

### Complete StructuredPageData Type (ready to copy)

```typescript
// Source: Derived from existing FirecrawlPageData and getApifyData() return type
export interface StructuredPageData {
  markdown?: string
  cleanText?: string
  tables: { headers: string[]; rows: string[][] }[]
  downloadLinks: { href: string; format: string }[]
  datesFound: string[]
  screenshotUrl?: string
}
```

### Backward-Compatible Cache Load

```typescript
// Source: Pattern for handling old cache entries without structured_data
async function loadCachedPage(
  supabase: SupabaseClient,
  municipalityId: string,
  url: string,
  maxAgeHours: number = 24
): Promise<PageFetchResult | null> {
  const { data, error } = await supabase
    .from('cached_pages')
    .select('html_snapshot, cached_at, structured_data')
    .eq('municipality_id', municipalityId)
    .eq('url', url)
    .single()

  if (error || !data?.html_snapshot) return null

  const cachedAt = new Date(data.cached_at)
  const ageHours = (Date.now() - cachedAt.getTime()) / (1000 * 60 * 60)
  if (ageHours > maxAgeHours) return null

  return {
    url,
    status: 200,
    html: data.html_snapshot,
    contentLength: data.html_snapshot.length,
    fetchedAt: data.cached_at,
    // Graceful: old rows have NULL here, treated as undefined
    structuredData: data.structured_data ?? undefined,
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `Object.defineProperty` with `enumerable: false` | Typed enumerable field on interface | This phase | Data survives serialization boundaries |
| Separate `_firecrawlData` / `_apifyData` properties | Single `structuredData` field | This phase | Unified consumer, no accessor functions needed |
| No structured data in DB cache | JSONB column in `cached_pages` | This phase | Cache loads restore full structured context |

## Open Questions

1. **Should we invalidate existing cache entries?**
   - What we know: Old cache rows will have `structured_data = NULL`. They still work for HTML-based analysis but the AI verifier won't get structured context.
   - What's unclear: Whether this matters for accuracy.
   - Recommendation: Do NOT invalidate. Let them expire naturally (24h TTL). Next analysis run will re-fetch and populate structured data. This is the safest approach -- no data loss, no manual intervention.

2. **Should `getFirecrawlData()` and `getApifyData()` be removed or kept as deprecated wrappers?**
   - What we know: Only `ai-verifier.ts` imports these. They exist solely because of the non-enumerable hack.
   - Recommendation: Remove them and update `ai-verifier.ts` to use `fetchResult.structuredData` directly. Clean break, no dead code. If any other file imports them (verify with grep), update those too.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Custom eval harness (`npm run eval`) |
| Config file | `assesi-pntp/package.json` (eval script) |
| Quick run command | `npm run eval` (in assesi-pntp/) |
| Full suite command | `npm run eval` (same -- runs full 3-municipality eval) |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCRP-01 | structuredData survives JSON.stringify | unit | Manual verification: `JSON.stringify(pageResult)` includes structuredData | No -- Wave 0 |
| SCRP-01 | structuredData survives DB cache round-trip | integration | `npm run eval` (exercises full pipeline including cache) | Yes (eval harness) |
| SCRP-01 | AI verifier receives structured data from cached pages | integration | `npm run eval` + check logs for "DADOS ESTRUTURADOS" in verifier output | Yes (eval harness) |
| SCRP-01 | No eval regression | integration | `npm run eval` -- compare against baseline.json | Yes (eval harness) |

### Sampling Rate
- **Per task commit:** TypeScript compilation (`npx tsc --noEmit`)
- **Per wave merge:** `npm run eval` in `assesi-pntp/`
- **Phase gate:** Full eval green, scores >= baseline

### Wave 0 Gaps
- [ ] No unit tests for serialization round-trip -- but `npm run eval` covers this end-to-end
- [ ] SQL migration must be run on Supabase before testing: `ALTER TABLE cached_pages ADD COLUMN structured_data JSONB DEFAULT NULL;`

## Sources

### Primary (HIGH confidence)
- **Codebase analysis** -- direct reading of `types.ts`, `firecrawl-fetcher.ts`, `apify-fetcher.ts`, `engine.ts`, `ai-verifier.ts`
- **CONTEXT.md** -- user decisions and existing code insights
- **database_schema.md** -- `cached_pages` table structure

### Secondary (MEDIUM confidence)
- **Supabase JSONB** -- standard PostgreSQL JSONB column behavior, well-documented

### Tertiary (LOW confidence)
- None -- all findings are from direct codebase analysis

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- no new dependencies, pure refactoring
- Architecture: HIGH -- direct codebase analysis, all integration points identified and verified
- Pitfalls: HIGH -- all based on actual code paths found in the codebase

**Research date:** 2026-03-12
**Valid until:** Indefinite (codebase-specific refactoring, not dependent on external library changes)
