---
phase: 02-fetcher-simplification
plan: 01
subsystem: analysis-engine
tags: [firecrawl, scraping, cleanup, dead-code-removal, apify, playwright, chromium]

# Dependency graph
requires:
  - phase: 01-data-pipeline-foundation
    provides: structuredData field on PageFetchResult, firecrawl-fetcher.ts
provides:
  - Clean 2-way fetch chain (Firecrawl > HTTP) with no Apify/Playwright code
  - Reduced bundle size (~15MB removed from node_modules)
  - Settings UI showing Firecrawl status instead of Apify
affects: [03-firecrawl-js-actions, 04-ai-accuracy, 06-vercel-deployment]

# Tech tracking
tech-stack:
  added: []
  removed: [apify-client, playwright-core, @sparticuz/chromium]
  patterns: [2-way-fetch-chain]

key-files:
  created: []
  modified:
    - assesi-pntp/src/lib/analysis/engine.ts
    - assesi-pntp/src/lib/analysis/scraper.ts
    - assesi-pntp/src/lib/analysis/ai-verifier.ts
    - assesi-pntp/src/lib/analysis/firecrawl-fetcher.ts
    - assesi-pntp/src/app/dashboard/settings/system/page.tsx
    - assesi-pntp/src/app/dashboard/settings/system/system-client.tsx
    - assesi-pntp/src/app/dashboard/settings/api-keys/api-keys-client.tsx
    - assesi-pntp/src/app/dashboard/settings/settings-nav.tsx
    - assesi-pntp/next.config.ts
    - assesi-pntp/src/lib/CLAUDE.md
    - assesi-pntp/package.json
    - assesi-pntp/package-lock.json
  deleted:
    - assesi-pntp/src/lib/analysis/apify-fetcher.ts
    - assesi-pntp/src/lib/analysis/browser-fetcher.ts
    - assesi-pntp/src/lib/analysis/__tests__/browser-fetcher.test.ts

key-decisions:
  - "Kept fetchPageWithFallback as thin wrapper around fetchPage for API stability"
  - "Set serverExternalPackages to empty array rather than removing the field"
  - "ENGINE_VERSION unchanged at 3.0.0 -- semantic decision left to user"

patterns-established:
  - "Firecrawl-first fetch: engine checks isFirecrawlAvailable() before falling back to HTTP"
  - "Settings UI references Firecrawl API key (firecrawl_api_key) instead of Apify token"

requirements-completed: [SCRP-02]

# Metrics
duration: 6min
completed: 2026-03-12
---

# Phase 02 Plan 01: Fetcher Simplification Summary

**Removed Apify/Playwright/Chromium dead code (3 files, 3 deps, ~15MB), simplified engine to 2-way Firecrawl > HTTP fetch chain**

## Performance

- **Duration:** 6 min
- **Started:** 2026-03-12T08:01:16Z
- **Completed:** 2026-03-12T08:07:44Z
- **Tasks:** 2
- **Files modified:** 15 (3 deleted, 12 modified)

## Accomplishments
- Deleted apify-fetcher.ts (225 lines), browser-fetcher.ts (306 lines), browser-fetcher.test.ts
- Removed 3 npm dependencies (apify-client, playwright-core, @sparticuz/chromium) saving ~15MB
- Rewired engine.ts to clean 2-way fetch: Firecrawl batch (preferred) > sequential HTTP fallback
- Simplified scraper.ts fetchPageWithFallback to HTTP-only (browser rendering removed)
- Updated all 4 settings UI files from Apify references to Firecrawl
- Build passes with zero TypeScript errors, zero dead references in src/

## Task Commits

Each task was committed atomically:

1. **Task 1: Delete fetcher files, remove deps, rewire engine and all references** - `9b46262` (feat)
2. **Task 2: Validate no regression -- tests pass and dead references eliminated** - validation only, no code changes

## Files Created/Modified

### Deleted
- `src/lib/analysis/apify-fetcher.ts` - Apify cloud scraping module (225 lines)
- `src/lib/analysis/browser-fetcher.ts` - Playwright + Chromium browser fetching (306 lines)
- `src/lib/analysis/__tests__/browser-fetcher.test.ts` - Tests for deleted module

### Modified (Core Engine)
- `src/lib/analysis/engine.ts` - Removed Apify/browser imports, deleted useApify block, cleaned HTTP fallback
- `src/lib/analysis/scraper.ts` - Removed browser-fetcher import, simplified fetchPageWithFallback
- `src/lib/analysis/ai-verifier.ts` - Updated comments (Apify -> Firecrawl)
- `src/lib/analysis/firecrawl-fetcher.ts` - Updated header comment (Alternative to Apify -> Primary cloud scraper)

### Modified (Settings UI)
- `src/app/dashboard/settings/api-keys/api-keys-client.tsx` - Apify Token -> Firecrawl API Key
- `src/app/dashboard/settings/settings-nav.tsx` - Apify e Anthropic -> Firecrawl e Anthropic
- `src/app/dashboard/settings/system/page.tsx` - apifyConfigured -> firecrawlConfigured
- `src/app/dashboard/settings/system/system-client.tsx` - apify field -> firecrawl field

### Modified (Config)
- `next.config.ts` - Cleared serverExternalPackages (was playwright-core, @sparticuz/chromium)
- `src/lib/CLAUDE.md` - Updated module descriptions for v3.0
- `package.json` - Removed 3 dependencies
- `package-lock.json` - Regenerated without removed packages

## Decisions Made
- Kept `fetchPageWithFallback` as a thin wrapper around `fetchPage` rather than inlining -- preserves API stability for engine.ts call sites
- Set `serverExternalPackages` to empty array `[]` rather than removing the field entirely -- explicit is better
- Did NOT change ENGINE_VERSION (stays at '3.0.0') -- semantic versioning decision left to user
- Pre-existing scorer.test.ts failures (6 determineSeal tests) are out of scope -- unrelated to this cleanup

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered
- Pre-existing scorer.test.ts has 6 failing determineSeal tests (seal thresholds were updated in a previous session but tests were not updated). These failures are unrelated to the fetcher simplification and are out of scope for this plan.

## User Setup Required

None - no external service configuration required. FIRECRAWL_API_KEY was already configured in previous sessions.

## Next Phase Readiness
- Codebase is clean: zero dead references to Apify/Playwright/Chromium
- Firecrawl is the sole cloud scraper, ready for Phase 3 (Firecrawl JS actions)
- HTTP fallback works when FIRECRAWL_API_KEY is not set
- Vercel deployment (Phase 6) no longer needs Playwright/Chromium serverless workarounds

## Self-Check: PASSED

- [x] 02-01-SUMMARY.md exists
- [x] apify-fetcher.ts deleted
- [x] browser-fetcher.ts deleted
- [x] browser-fetcher.test.ts deleted
- [x] Commit 9b46262 exists
- [x] Zero dead references in src/

---
*Phase: 02-fetcher-simplification*
*Completed: 2026-03-12*
