# Phase 2: Fetcher Simplification - Context

**Gathered:** 2026-03-12
**Status:** Ready for planning

<domain>
## Phase Boundary

Remove all Apify, Playwright, and Chromium code from the engine. After this phase, the fetch chain is: Firecrawl (cloud, when FIRECRAWL_API_KEY set) → HTTP (fallback). No browser-based rendering exists until Phase 3 adds Firecrawl JS actions.

</domain>

<decisions>
## Implementation Decisions

### Claude's Discretion

User delegated all decisions for this infrastructure/cleanup phase. Claude has full flexibility on:

- **Full deletion scope** — Remove `apify-fetcher.ts`, `browser-fetcher.ts`, and npm deps (`apify-client`, `playwright-core`, `@sparticuz/chromium`). Clean break, no dead code kept for reference.
- **Engine rewiring** — Replace Apify fetch path in `engine.ts` with Firecrawl-only. Remove `isApifyAvailable()` checks, `fetchPagesWithApify()` calls, `needsBrowserFetch()` references. Firecrawl is the primary fetcher; HTTP is the only fallback.
- **Regression tolerance** — Accept that JS-heavy sites (SCPIWEB, e-Cidade) may regress temporarily. Phase 3 fixes this with Firecrawl actions/waitFor. Eval gate: non-JS dimensions must not regress; JS-heavy dimension regression is documented, not blocked.
- **Eval validation** — Run all 3 ground truth municipalities. Baseline comparison against current `evals/baseline.json`. If regression is limited to known JS-heavy dimensions, phase passes.
- **Import cleanup** — Remove all import statements referencing apify-fetcher, browser-fetcher, playwright-core, @sparticuz/chromium across the entire `src/` tree.
- **Env var cleanup** — Remove APIFY_TOKEN references from code (keep in .env.local for now since Firecrawl has its own key). Update any documentation referencing Apify.

</decisions>

<specifics>
## Specific Ideas

No specific requirements — user wants this done as clean infrastructure removal.

</specifics>

<code_context>
## Existing Code Insights

### Files to Delete
- `apify-fetcher.ts` — Apify cloud scraping via `apify-client` SDK
- `browser-fetcher.ts` — Playwright + @sparticuz/chromium local fallback

### Dependencies to Remove (package.json)
- `apify-client` (^2.22.2)
- `playwright-core` (^1.58.2)
- `@sparticuz/chromium` (^143.0.4)

### Engine Integration Points (engine.ts)
- Line 15: `import { fetchPagesWithApify, isApifyAvailable } from './apify-fetcher'`
- Line 14: `import { needsBrowserFetch } from './browser-fetcher'`
- Line 333: `const apifyResults = await fetchPagesWithApify(uniqueUrls)` — main Apify fetch path
- Lines 335-336: Apify result processing loop

### Other References
- `ai-verifier.ts` — references Apify in comments/structured data context
- `firecrawl-fetcher.ts` — already the primary fetcher, stays as-is

### Established Patterns
- Firecrawl fetch with `structuredData` field (from Phase 1) is the clean path forward
- HTTP fallback in engine already works independently of Apify/Playwright
- `pageCache` Map pattern unchanged — just fewer sources feeding into it

</code_context>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 02-fetcher-simplification*
*Context gathered: 2026-03-12*
