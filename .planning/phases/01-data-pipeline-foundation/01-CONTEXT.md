# Phase 1: Data Pipeline Foundation - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Replace non-enumerable property hacks (`Object.defineProperty` with `enumerable: false`) with a typed `StructuredPageData` interface on `PageFetchResult`. Structured data (tables, dates, download links, clean text) must survive JSON.stringify, DB caching in `cached_pages`, and object spread — so the AI verifier receives identical structured context from cached pages as from fresh fetches.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion

User delegated all decisions for this infrastructure phase. Claude has full flexibility on:

- **StructuredPageData interface design** — field names, optional vs required, shape of tables/dates/links
- **DB cache schema** — whether to add a `structured_data` JSONB column to `cached_pages` or re-extract from HTML/markdown on cache load. Tradeoff: JSONB column = faster loads + data fidelity; re-extract = no migration but slower and lossy
- **Backward compatibility** — how to handle existing cached pages without structured data (graceful degradation vs cache invalidation)
- **Apify coexistence** — whether the unified `structuredData` field works for both Firecrawl and Apify during Phase 1, or only Firecrawl (knowing Apify is removed in Phase 2). Simplest: unified interface that both fetchers populate, since the accessor functions `getFirecrawlData()`/`getApifyData()` already return the same shape
- **Migration strategy** — how to transition from `_firecrawlData`/`_apifyData` non-enumerable props to the new enumerable `structuredData` field
- **Test approach** — what to test to satisfy success criterion 3 (no eval regression)

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches. User wants this done as clean infrastructure.

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `getFirecrawlData()` / `getApifyData()` in fetcher files: already return the same shape (`tables`, `downloadLinks`, `datesFound`, `cleanText`, `markdown`, `screenshotUrl`) — natural basis for the unified interface
- `buildStructuredContext()` in `ai-verifier.ts:271`: consumes structured data to build AI prompt context — primary downstream consumer
- `extractTablesFromMarkdown()`, `extractDownloadLinksFromMarkdown()`, `extractDatesFromMarkdown()` in `firecrawl-fetcher.ts`: extraction functions that populate structured data

### Established Patterns
- `PageFetchResult` is the universal page data type used by engine, scraper, AI verifier, and all fetchers
- Engine uses `Map<string, PageFetchResult>` as `pageCache` — in-memory during analysis
- DB cache (`cached_pages`) stores `html_snapshot` (up to 500k chars) with 24h TTL
- `loadCachedPage()` in `engine.ts:828` reconstructs `PageFetchResult` from DB — currently loses all structured data

### Integration Points
- `firecrawl-fetcher.ts:180` — where `_firecrawlData` is attached (change to enumerable field)
- `apify-fetcher.ts:181` — where `_apifyData` is attached (change to enumerable field)
- `engine.ts:300-306` — where pages are cached to DB (must include structured data)
- `engine.ts:852-858` — where pages are loaded from DB cache (must restore structured data)
- `ai-verifier.ts:272-307` — where structured data is consumed (update to use new field)

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 01-data-pipeline-foundation*
*Context gathered: 2026-03-12*
