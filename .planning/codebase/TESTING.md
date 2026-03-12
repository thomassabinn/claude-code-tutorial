# Testing Patterns

**Analysis Date:** 2026-03-12

## Test Framework

**Runner:**
- Vitest 4.x
- Config: `assesi-pntp/vitest.config.ts`
- Environment: `node`
- Globals: enabled (describe, it, expect available without import, though files import them explicitly)

**Assertion Library:**
- Vitest built-in (expect, toBe, toBeCloseTo, toBeDefined, toHaveLength, etc.)

**Run Commands:**

    npm run test               # Run all tests (vitest run)
    npm run test:watch         # Watch mode (vitest)
    npm run eval               # Run full engine eval against ground truth
    npm run eval:skip          # Reuse latest analysis results + compare
    npm run eval:baseline      # Save current results as baseline

## Test File Organization

**Location:**
- Unit tests in `__tests__/` directories co-located with source modules
- Currently only `src/lib/analysis/__tests__/` exists with 4 test files

**Naming:**
- `{module-name}.test.ts` matching the source file name

**Structure:**

    src/lib/analysis/
    +-- __tests__/
    |   +-- browser-fetcher.test.ts
    |   +-- crawler.test.ts
    |   +-- scorer.test.ts
    |   +-- scraper.test.ts
    +-- ai-analyzer.ts
    +-- ai-verifier.ts
    +-- browser-fetcher.ts
    +-- crawler.ts
    +-- engine.ts
    +-- scorer.ts
    +-- scraper.ts
    +-- types.ts

**Vitest include pattern:** `src/**/*.test.ts` (configured in `vitest.config.ts`)

## Test Structure

**Suite Organization:**

    // Pattern from src/lib/analysis/__tests__/scorer.test.ts
    import { describe, it, expect } from 'vitest'
    import { calculateCriterionScore } from '../scorer'
    import type { VerificationResult } from '../types'

    // Helper factory at top of file
    function makeResult(name, weight, score): VerificationResult {
      return { itemName: name, itemWeight: weight, score, weightedScore: score * weight, evidence: 'test' }
    }

    describe('calculateCriterionScore', () => {
      it('returns 0 for empty results', () => {
        expect(calculateCriterionScore([])).toBe(0)
      })
      it('calculates weighted partial score', () => {
        // (0.3 + 0.2 + 0.1) / 1.0 = 0.6
        expect(calculateCriterionScore(results)).toBeCloseTo(0.6)
      })
    })

**Patterns:**
- One `describe` block per exported function
- `it` descriptions use plain English: 'returns 0 for empty results', 'detects PDF download links'
- No setup/teardown (beforeEach/afterEach) -- each test is self-contained
- Factory functions at file top for creating test data (makeResult, makePage)
- Inline math comments to explain expected values

## Mocking

**Framework:** None used currently

**Patterns:**
- Tests are pure unit tests -- no mocking of external dependencies
- Functions under test are pure (take inputs, return outputs)
- No Supabase, network, or filesystem mocking
- AI-dependent code (`ai-verifier.ts`, `ai-analyzer.ts`) is NOT unit tested -- validated via eval system instead

**What to Mock (guidance for new tests):**
- Supabase client calls when testing server actions or API routes
- fetch for HTTP-based fetchers
- callClaude for AI verification tests

**What NOT to Mock:**
- Pure scoring/calculation functions (test with real inputs)
- Type definitions and constants
- HTML parsing functions (use inline HTML strings)

## Fixtures and Factories

**Test Data:**

    // Factory pattern from src/lib/analysis/__tests__/scraper.test.ts
    function makePage(html: string, status = 200): PageFetchResult {
      return { url: 'https://example.com/test', status, html, contentLength: html.length, fetchedAt: new Date().toISOString() }
    }

**Location:**
- Factory functions defined at the top of each test file (not shared)
- No dedicated fixtures directory
- Ground truth data for eval system: `evals/ground_truth.json`
- Baseline data: `evals/baseline.json`

## Coverage

**Requirements:** None enforced. No coverage thresholds configured.

**View Coverage:**

    npx vitest run --coverage    # Not configured but available via vitest

## Test Types

**Unit Tests (4 files):**
- `scorer.test.ts`: Criterion scoring, dimension scoring, overall score, seal determination
- `scraper.test.ts`: HTML content verification (availability, recency, historical series, download, search)
- `crawler.test.ts`: Link extraction, section matching, URL suggestion, fallback generation
- `browser-fetcher.test.ts`: Browser fetch necessity detection (URL patterns, content thresholds)
- Scope: Pure functions only. No side effects, no async, no external calls.

**Integration/Eval Tests (separate system):**
- Location: `evals/` directory (outside `src/`)
- Runner: `evals/run_evals.ts` (invoked via `npm run eval`)
- Compares engine output against human expert ground truth (`evals/ground_truth.json`)
- Tests the full pipeline: criteria loading, URL discovery, page fetching, AI verification, scoring
- Reports dimension-level accuracy, seal matching, and known issue resolution
- Supports regression detection via baseline comparison (`npm run eval:skip --compare`)
- Key files:
  - `evals/run_evals.ts`: CLI runner with --skip-analysis, --baseline, --compare, --municipality flags
  - `evals/lib/comparator.ts`: Comparison logic, types (GroundTruth, ActualResults, ComparisonResult)
  - `evals/lib/reporter.ts`: Report building, console output, JSON persistence
  - `evals/lib/supabase.ts`: Supabase client for eval environment
  - `evals/ground_truth.json`: 3 municipalities with expected ranges and criteria expectations
  - `evals/baseline.json`: Saved baseline for regression detection
  - `evals/reports/`: Timestamped JSON eval reports

**E2E Tests:**
- Not implemented. No Playwright test suite or Cypress configuration.

## Common Patterns

**Numeric Precision Testing:**

    expect(calculateCriterionScore(results)).toBeCloseTo(0.6)
    expect(scores['Receita'].score).toBeCloseTo(70)

**Boundary Testing:**

    it('threshold is 8000 chars', () => {
      expect(needsBrowserFetch('http://177.136.250.170:5656/page', 7999)).toBe(true)
      expect(needsBrowserFetch('http://177.136.250.170:5656/page', 8001)).toBe(false)
    })

**Coverage Map Testing:**

    describe('CRITERION_PATHS coverage', () => {
      it('has paths for all major criterion codes', () => {
        const criticalCodes = ['5.1', '5.2', '6.5', '7.1', '9.3']
        for (const code of criticalCodes) {
          expect(CRITERION_PATHS[code]).toBeDefined()
        }
      })
    })

## Testing Gaps

**Not tested (unit):**
- `engine.ts` (main orchestrator -- too many side effects, tested via eval)
- `ai-verifier.ts` (requires AI calls -- tested via eval)
- `ai-analyzer.ts` (requires AI calls -- tested via eval)
- `apify-fetcher.ts` (requires external API)
- `firecrawl-fetcher.ts` (requires external API)
- All API routes (`src/app/api/...`)
- All server actions (`actions.ts`)
- All React components
- Custom hooks (`use-realtime.ts`)
- Utility modules (`notifications.ts`, `seals.ts`, `sort-utils.ts`)

**Strategy:** The eval system serves as an integration test for the engine pipeline. Unit tests cover pure scoring and parsing logic. There is no testing for UI components or API routes.

---

*Testing analysis: 2026-03-12*
