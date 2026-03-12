# Phase 2: Fetcher Simplification - Research

**Researched:** 2026-03-12
**Domain:** Code removal / dependency cleanup (Apify, Playwright, Chromium)
**Confidence:** HIGH

## Summary

Phase 2 is a surgical code-removal phase. The goal is to delete `apify-fetcher.ts`, `browser-fetcher.ts`, and all their npm dependencies (`apify-client`, `playwright-core`, `@sparticuz/chromium`), then rewire the engine to use only Firecrawl (cloud) with HTTP as the sole fallback. No new features are being added.

The codebase analysis reveals a well-contained blast radius. There are exactly 8 files that contain Apify/Playwright/browser-fetcher references (beyond the two files being deleted), plus `package.json`, `next.config.ts`, and `package-lock.json`. The engine's 3-way fetch branching (Firecrawl > Apify > HTTP) simplifies to 2-way (Firecrawl > HTTP), and the `fetchPageWithFallback` function in `scraper.ts` loses its browser-fetch enhancement.

**Primary recommendation:** Delete the two fetcher files, remove the 3 npm deps, then methodically clean each of the 8 files that reference them. The engine's Firecrawl path already handles everything Apify did (batch fetch, structured data, caching). Run `npm run build` + `npm run eval` to validate.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
None -- user delegated all decisions for this phase.

### Claude's Discretion
User delegated all decisions for this infrastructure/cleanup phase. Claude has full flexibility on:
- **Full deletion scope** -- Remove `apify-fetcher.ts`, `browser-fetcher.ts`, and npm deps (`apify-client`, `playwright-core`, `@sparticuz/chromium`). Clean break, no dead code kept for reference.
- **Engine rewiring** -- Replace Apify fetch path in `engine.ts` with Firecrawl-only. Remove `isApifyAvailable()` checks, `fetchPagesWithApify()` calls, `needsBrowserFetch()` references. Firecrawl is the primary fetcher; HTTP is the only fallback.
- **Regression tolerance** -- Accept that JS-heavy sites (SCPIWEB, e-Cidade) may regress temporarily. Phase 3 fixes this with Firecrawl actions/waitFor. Eval gate: non-JS dimensions must not regress; JS-heavy dimension regression is documented, not blocked.
- **Eval validation** -- Run all 3 ground truth municipalities. Baseline comparison against current `evals/baseline.json`. If regression is limited to known JS-heavy dimensions, phase passes.
- **Import cleanup** -- Remove all import statements referencing apify-fetcher, browser-fetcher, playwright-core, @sparticuz/chromium across the entire `src/` tree.
- **Env var cleanup** -- Remove APIFY_TOKEN references from code (keep in .env.local for now since Firecrawl has its own key). Update any documentation referencing Apify.

### Deferred Ideas (OUT OF SCOPE)
None -- discussion stayed within phase scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| SCRP-02 | Remover Apify + Playwright + Chromium do projeto (~15MB de dependencias) | Complete file-by-file impact analysis below; every reference catalogued with exact line numbers and required change |
</phase_requirements>

## Standard Stack

### Core (unchanged -- this phase only removes)
| Library | Version | Purpose | Status |
|---------|---------|---------|--------|
| `@mendable/firecrawl-js` | ^4.15.4 | Cloud scraping (stays as primary fetcher) | KEEP |
| Native `fetch` | Node built-in | HTTP fallback in `scraper.ts` | KEEP |

### Removed by this phase
| Library | Version | Purpose | Why Remove |
|---------|---------|---------|------------|
| `apify-client` | ^2.22.2 | Apify cloud scraping SDK | Replaced by Firecrawl |
| `playwright-core` | ^1.58.2 | Browser automation for JS-heavy sites | Firecrawl handles JS rendering |
| `@sparticuz/chromium` | ^143.0.4 | Serverless Chromium binary (~15MB) | Only used by Playwright |

### Uninstall command
```bash
cd assesi-pntp && npm uninstall apify-client playwright-core @sparticuz/chromium
```

## Architecture Patterns

### Current fetch flow (before this phase)
```
engine.ts:
  if (isFirecrawlAvailable())  --> fetchPagesWithFirecrawl()  --> HTTP fallback for misses
  else if (isApifyAvailable()) --> fetchPagesWithApify()       --> HTTP fallback for misses
  else                         --> sequential HTTP + needsBrowserFetch() -> fetchPageWithBrowser()
```

### Target fetch flow (after this phase)
```
engine.ts:
  if (isFirecrawlAvailable())  --> fetchPagesWithFirecrawl()  --> HTTP fallback for misses
  else                         --> sequential HTTP (fetchPageWithFallback, now just fetchPage)
```

### scraper.ts fetchPageWithFallback change
```
BEFORE: fetchPage() -> if thin content + JS pattern -> fetchPageWithBrowser() -> compare
AFTER:  fetchPage() only (browser fallback removed; rename to keep function name or inline)
```

### Pattern: Keep function signatures stable
The `fetchPageWithFallback` function is called from engine.ts (line 319, 389). It should remain as a function but lose its browser enhancement. This avoids changes rippling beyond the analysis module.

### Anti-Patterns to Avoid
- **Leaving dead imports:** Do not leave `import { needsBrowserFetch } from './browser-fetcher'` anywhere -- TypeScript will fail to build.
- **Partial removal:** Do not keep `browser-fetcher.ts` "just in case." Phase 3 uses Firecrawl actions, not Playwright.
- **Forgetting UI references:** Settings pages reference Apify in UI text and status checks -- these must be updated or removed.

## Complete Impact Analysis

### Files to DELETE (2 files)
| File | Lines | Contents |
|------|-------|----------|
| `src/lib/analysis/apify-fetcher.ts` | 225 | `fetchPagesWithApify`, `isApifyAvailable`, `ApifyPageData` interface |
| `src/lib/analysis/browser-fetcher.ts` | 306 | `needsBrowserFetch`, `fetchPageWithBrowser`, `JS_HEAVY_PATTERNS`, `CONTENT_SELECTORS` |

### Files to MODIFY (8 files + 3 config files)

#### 1. `src/lib/analysis/engine.ts` (HIGH impact -- core rewiring)
| Line | Current | Change |
|------|---------|--------|
| 14 | `import { needsBrowserFetch } from './browser-fetcher'` | DELETE line |
| 15 | `import { fetchPagesWithApify, isApifyAvailable } from './apify-fetcher'` | DELETE line |
| 268 | Comment: `Apify batch (preferred)` | Update comment |
| 277 | `const useApify = !useFirecrawl && isApifyAvailable() && ...` | DELETE line |
| 326-371 | Entire `else if (useApify)` block (~45 lines) | DELETE block |
| 373-418 | `else` HTTP fallback block uses `needsBrowserFetch` (line 386) | Remove `needsBrowserFetch` check, simplify to direct `fetchPageWithFallback` |
| 375 | Log message references Apify | Remove Apify from log string |

**Resulting engine fetch logic:**
```typescript
const useFirecrawl = isFirecrawlAvailable() && !config.forceRefreshPages

if (useFirecrawl) {
  // Firecrawl batch fetch (unchanged from current code lines 279-325)
} else {
  // Sequential HTTP fallback (simplified -- no needsBrowserFetch check)
  for (const url of uniqueUrls) {
    const result = await fetchPageWithFallback(url)
    pageCache.set(url, result)
    // ... caching logic unchanged
  }
}
```

#### 2. `src/lib/analysis/scraper.ts` (MEDIUM impact)
| Line | Current | Change |
|------|---------|--------|
| 7 | `import { needsBrowserFetch, fetchPageWithBrowser } from './browser-fetcher'` | DELETE line |
| 660-685 | `fetchPageWithFallback` function -- browser enhancement logic | Simplify: just return `fetchPage(url)` result, no browser fallback |

**New `fetchPageWithFallback`:**
```typescript
export async function fetchPageWithFallback(url: string): Promise<PageFetchResult> {
  return fetchPage(url)
}
```
Or inline the call in engine.ts and remove the wrapper entirely. Keeping the wrapper is simpler (fewer engine.ts changes).

#### 3. `src/lib/analysis/ai-verifier.ts` (LOW impact -- comments only)
| Line | Current | Change |
|------|---------|--------|
| 16 | Comment: `cleaner text from Apify` | Update comment to `cleaner text from Firecrawl` |
| 266 | Comment: `Firecrawl or Apify` | Update comment to `Firecrawl` |

#### 4. `src/app/dashboard/settings/api-keys/api-keys-client.tsx` (MEDIUM impact -- UI text)
| Line | Current | Change |
|------|---------|--------|
| 23 | `{ value: 'apify_token', label: 'Apify Token', ... }` in KEY_OPTIONS | Replace with `{ value: 'firecrawl_api_key', label: 'Firecrawl API Key', description: 'Chave para scraping cloud via Firecrawl' }` |
| 207 | Text: `scraping (Apify)` | Update to `scraping (Firecrawl)` |

#### 5. `src/app/dashboard/settings/settings-nav.tsx` (LOW impact -- description text)
| Line | Current | Change |
|------|---------|--------|
| 41 | `description: 'Apify e Anthropic'` | Update to `description: 'Firecrawl e Anthropic'` |

#### 6. `src/app/dashboard/settings/system/page.tsx` (MEDIUM impact -- status check)
| Line | Current | Change |
|------|---------|--------|
| 40 | `apifyConfigured` checks for `apify_token` key and `APIFY_TOKEN` env | Replace with `firecrawlConfigured` checking `firecrawl_api_key` and `FIRECRAWL_API_KEY` |
| 52 | `apify: apifyConfigured` | `firecrawl: firecrawlConfigured` |

#### 7. `src/app/dashboard/settings/system/system-client.tsx` (MEDIUM impact -- interface + UI)
| Line | Current | Change |
|------|---------|--------|
| 18 | `apify: boolean` in apiStatus interface | `firecrawl: boolean` |
| 84 | `{ label: 'Apify', description: 'Cloud scraping...' }` | `{ label: 'Firecrawl', description: 'Cloud scraping para analises' }` |

#### 8. `src/lib/CLAUDE.md` (LOW impact -- internal docs)
| Line | Current | Change |
|------|---------|--------|
| 18 | References Playwright fallback | Update description |
| 21 | Lists `browser-fetcher.ts` | Remove line |
| 24 | References `HTTP+Browser` in engine description | Update to `Firecrawl + HTTP` |

#### 9. `next.config.ts` (LOW impact -- config cleanup)
| Line | Current | Change |
|------|---------|--------|
| 9 | `serverExternalPackages: ['playwright-core', '@sparticuz/chromium']` | Remove entire `serverExternalPackages` line (or set to empty array) |

#### 10. `package.json` (handled by npm uninstall)
Lines 26, 29, 35: Remove the three dependencies.

#### 11. `src/lib/analysis/__tests__/browser-fetcher.test.ts` (DELETE)
Entire test file tests `needsBrowserFetch` from deleted module. Delete it.

#### 12. `src/lib/analysis/firecrawl-fetcher.ts` (LOW impact -- comment only)
| Line | Current | Change |
|------|---------|--------|
| 4 | Comment: `Alternative to Apify` | Update to `Primary cloud scraper` |

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Structured data extraction | Custom DOM scraping (what Apify pageFunction did) | Firecrawl's built-in markdown + HTML extraction | Firecrawl already provides tables, links, dates via `firecrawl-fetcher.ts` markdown parsers |
| JS rendering | Local Playwright + Chromium | Firecrawl `waitFor` + `actions` (Phase 3) | 15MB dependency vs cloud API. Phase 3 handles JS-heavy sites |

**Key insight:** The Firecrawl fetcher already extracts the same structured data (tables, download links, dates) that Apify extracted via its pageFunction. The `firecrawl-fetcher.ts` markdown parsing functions (`extractTablesFromMarkdown`, `extractDownloadLinksFromMarkdown`, `extractDatesFromMarkdown`) are direct equivalents. No data loss from removing Apify.

## Common Pitfalls

### Pitfall 1: Circular import after deletion
**What goes wrong:** Deleting `browser-fetcher.ts` while `scraper.ts` still imports from it causes TypeScript compilation failure.
**Why it happens:** Import cleanup must happen before or simultaneously with file deletion.
**How to avoid:** Modify `scraper.ts` FIRST (remove import + simplify `fetchPageWithFallback`), THEN delete `browser-fetcher.ts`.
**Warning signs:** `npm run build` fails with "Cannot find module" errors.

### Pitfall 2: Forgetting the test file
**What goes wrong:** `npm run test` fails because `browser-fetcher.test.ts` imports from the deleted `browser-fetcher.ts`.
**Why it happens:** Test files are easy to miss in impact analysis.
**How to avoid:** Delete `src/lib/analysis/__tests__/browser-fetcher.test.ts` alongside the source file.
**Warning signs:** `vitest run` fails immediately.

### Pitfall 3: Settings UI type mismatch
**What goes wrong:** Renaming `apify` to `firecrawl` in the system page props but forgetting one side of the interface causes TypeScript error.
**Why it happens:** The prop flows through 3 files: `page.tsx` (server) -> `system-client.tsx` (client component) -> `apiStatus` interface.
**How to avoid:** Update all 3 files atomically. The interface in `system-client.tsx` must match the object shape from `page.tsx`.
**Warning signs:** Type error on `apiStatus.apify` or `apiStatus.firecrawl`.

### Pitfall 4: package-lock.json drift
**What goes wrong:** Running `npm uninstall` modifies `package-lock.json` with potentially large diffs. If done at wrong time, merge conflicts arise.
**Why it happens:** `npm uninstall` regenerates the lockfile tree.
**How to avoid:** Run `npm uninstall` as the first step, then do code changes. This way all code changes happen after the lockfile is settled.
**Warning signs:** Large unexpected diff in `package-lock.json`.

### Pitfall 5: Eval regression misattribution
**What goes wrong:** Eval results regress for JS-heavy dimensions (SCPIWEB sites) and developer thinks the removal broke something fixable.
**Why it happens:** Playwright was the only way to render these pages. Firecrawl's static 3s `waitFor` may not be enough. Phase 3 addresses this.
**How to avoid:** Before running eval, document which dimensions use JS-heavy URLs in ground truth. Accept regression in those specific dimensions. CONTEXT.md already sets this expectation.
**Warning signs:** Dimensions like "Receita", "Despesa" for Alto Alegre (SCPIWEB portal) may show zero scores.

## Code Examples

### Engine fetch logic after cleanup (verified from current codebase)
```typescript
// engine.ts — fetch section after Phase 2
// Source: current engine.ts lines 276-418, simplified

const useFirecrawl = isFirecrawlAvailable() && !config.forceRefreshPages

if (useFirecrawl) {
  // Firecrawl batch fetch (cloud) -- primary path
  await updateProgress(supabase, analysisId, {
    pct: 5, step: `Buscando ${uniqueUrls.length} paginas via Firecrawl (cloud)...`,
    total: totalCriteria, completed: 0, errors: 0
  })

  console.log(`[Engine] Using Firecrawl cloud scraping for ${uniqueUrls.length} URLs`)
  const firecrawlResults = await fetchPagesWithFirecrawl(uniqueUrls)

  // ... existing Firecrawl result processing (lines 288-311, unchanged)

  // HTTP fallback for URLs Firecrawl missed
  const missingUrls = uniqueUrls.filter(u => !pageCache.has(u) || (pageCache.get(u)!.status === 0))
  if (missingUrls.length > 0) {
    console.log(`[Engine] Firecrawl missed ${missingUrls.length} URLs -- fetching via HTTP fallback`)
    for (const url of missingUrls) {
      const result = await fetchPageWithFallback(url)
      pageCache.set(url, result)
      // ... count tracking
      await sleep(DELAY_BETWEEN_FETCHES_MS)
    }
  }
} else {
  // Sequential HTTP fallback (no Firecrawl, no Apify, no browser)
  console.log(`[Engine] Using HTTP fetch (Firecrawl: not configured)`)

  for (let i = 0; i < uniqueUrls.length; i++) {
    const url = uniqueUrls[i]
    const pct = 5 + Math.round((i / uniqueUrls.length) * 30)
    await updateProgress(supabase, analysisId, {
      pct, step: `Buscando pagina ${i + 1}/${uniqueUrls.length}...`,
      total: totalCriteria, completed: 0, errors: 0
    })

    const result = await fetchPageWithFallback(url)
    pageCache.set(url, result)
    // ... count tracking + DB caching (same as current)

    if (i < uniqueUrls.length - 1) {
      await sleep(DELAY_BETWEEN_FETCHES_MS)
    }
  }
}
```

### Simplified fetchPageWithFallback (verified from current scraper.ts)
```typescript
// scraper.ts -- after removing browser-fetcher dependency
// Source: current scraper.ts lines 662-685, simplified

export async function fetchPageWithFallback(url: string): Promise<PageFetchResult> {
  // HTTP fetch only -- browser rendering removed (Phase 3 adds Firecrawl JS actions)
  return fetchPage(url)
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Apify cloud scraping | Firecrawl cloud scraping | Phase 1 (2026-03-12) | Firecrawl = simpler API, predictable pricing, markdown native |
| Playwright + Chromium local | Firecrawl waitFor/actions | Phase 3 (planned) | JS rendering moves to cloud |
| 3-way fetch chain | 2-way fetch chain | This phase | Simpler, fewer failure modes |

**Deprecated/outdated by this phase:**
- `apify-fetcher.ts`: Entire module -- Firecrawl replaces all its functionality
- `browser-fetcher.ts`: Entire module -- Phase 3 adds Firecrawl JS actions for the same use case
- `APIFY_TOKEN` env var: No longer needed in application code
- `needsBrowserFetch()` pattern detection: Logic moves to Firecrawl `actions` config in Phase 3

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 4.0.18 |
| Config file | `package.json` scripts (`test`, `test:watch`) |
| Quick run command | `cd assesi-pntp && npx vitest run` |
| Full suite command | `cd assesi-pntp && npx vitest run` |
| Eval command | `cd assesi-pntp && npm run eval` |

### Phase Requirements -> Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| SCRP-02a | apify-fetcher.ts deleted | smoke | `test ! -f src/lib/analysis/apify-fetcher.ts` | N/A (file check) |
| SCRP-02b | browser-fetcher.ts deleted | smoke | `test ! -f src/lib/analysis/browser-fetcher.ts` | N/A (file check) |
| SCRP-02c | No Apify/Playwright imports in src/ | smoke | `grep -r "apify-client\|playwright-core\|@sparticuz/chromium\|browser-fetcher\|apify-fetcher" src/ --include="*.ts" --include="*.tsx" ; test $? -ne 0` | N/A (grep check) |
| SCRP-02d | Dependencies removed from package.json | smoke | `! grep -q "apify-client\|playwright-core\|@sparticuz/chromium" package.json` | N/A (grep check) |
| SCRP-02e | Build succeeds | build | `cd assesi-pntp && npm run build` | N/A |
| SCRP-02f | Existing tests pass | unit | `cd assesi-pntp && npx vitest run` | Existing (minus deleted test) |
| SCRP-02g | Eval produces results | integration | `cd assesi-pntp && npm run eval` | Existing eval system |

### Sampling Rate
- **Per task commit:** `cd assesi-pntp && npx vitest run` (quick, < 30s)
- **Per wave merge:** `cd assesi-pntp && npm run build` (full build validation)
- **Phase gate:** `npm run build` + `npm run eval` (3 municipalities) + grep verification

### Wave 0 Gaps
- [x] `src/lib/analysis/__tests__/browser-fetcher.test.ts` -- must be DELETED (tests deleted code)

No new test files needed. This is a deletion phase. Validation is build success + eval parity.

## Open Questions

1. **SCPIWEB dimension regression magnitude**
   - What we know: SCPIWEB sites (IP:port) return only navigation HTML via HTTP. Playwright was the only way to render them. Firecrawl's 3s `waitFor` may or may not render them.
   - What's unclear: Exactly which dimensions in which municipalities will regress. Ground truth notes some SCPIWEB URLs.
   - Recommendation: Accept regression per CONTEXT.md guidance. Document regressed dimensions in eval output. Phase 3 fixes this.

2. **API keys table has `apify_token` rows**
   - What we know: The `api_keys` DB table may have existing rows with `key_name = 'apify_token'`.
   - What's unclear: Whether we should migrate/delete those rows or just leave them as orphans.
   - Recommendation: Leave existing DB rows untouched (harmless). Update UI to show Firecrawl instead. Old Apify rows will be invisible in the new UI but won't cause errors.

## Sources

### Primary (HIGH confidence)
- Direct codebase analysis: `engine.ts`, `apify-fetcher.ts`, `browser-fetcher.ts`, `scraper.ts`, `firecrawl-fetcher.ts`, `ai-verifier.ts`, `next.config.ts`, `package.json`
- Settings UI files: `api-keys-client.tsx`, `settings-nav.tsx`, `system/page.tsx`, `system-client.tsx`
- Test files: `__tests__/browser-fetcher.test.ts`
- Internal docs: `src/lib/CLAUDE.md`

### Secondary (MEDIUM confidence)
- CONTEXT.md decisions on regression tolerance and cleanup scope

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH -- direct codebase reading, no external library research needed
- Architecture: HIGH -- all integration points identified by grep + manual code reading
- Pitfalls: HIGH -- based on actual code dependencies and common refactoring errors

**Research date:** 2026-03-12
**Valid until:** Indefinite (internal codebase analysis, not dependent on external library versions)
