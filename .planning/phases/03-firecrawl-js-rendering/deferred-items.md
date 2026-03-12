# Deferred Items - Phase 03

## Out-of-Scope Pre-existing Issues

### scorer.test.ts - 6 failing determineSeal tests
- **Found during:** 03-01 Task 2 verification (full test suite run)
- **Issue:** `scorer.test.ts` has 6 failing tests for `determineSeal()` function. The tests use old seal thresholds (diamante >= 90, ouro >= 70, etc.) but the actual scorer implementation uses updated PNTP 2025 thresholds (diamante >= 95, ouro >= 85, etc.).
- **Impact:** None on firecrawl-fetcher work. These tests were failing before this phase.
- **Recommendation:** Update `scorer.test.ts` to match current PNTP 2025 seal thresholds.
