# Codebase Concerns

**Analysis Date:** 2026-03-12

## Tech Debt

**Triplicated HTML Stripping Logic:**
- Issue: Three separate implementations of HTML-to-text stripping exist across the analysis pipeline.
- Files: assesi-pntp/src/lib/analysis/scraper.ts (stripHtml line 185), assesi-pntp/src/lib/analysis/ai-verifier.ts (stripForAI line 31), assesi-pntp/src/lib/analysis/browser-fetcher.ts (stripHtmlTextLength line 67)
- Impact: Inconsistent text extraction. scraper.ts handles HTML entities, ai-verifier.ts does not.
- Fix approach: Extract single stripHtml utility into assesi-pntp/src/lib/analysis/html-utils.ts.

**Duplicated Fetcher Code Between Firecrawl and Apify:**
- Issue: apify-fetcher.ts and firecrawl-fetcher.ts share identical patterns: batch URL dedup, result mapping, non-enumerable property attachment. About 40 percent of each file is boilerplate.
- Files: assesi-pntp/src/lib/analysis/apify-fetcher.ts, assesi-pntp/src/lib/analysis/firecrawl-fetcher.ts
- Fix approach: Extract shared helper for URL dedup, result mapping, structured data attachment.

**Duplicated DB Cache Write Logic in engine.ts:**
- Issue: Same cached_pages upsert block copy-pasted three times (lines 300-308, 344-352, 400-408).
- Files: assesi-pntp/src/lib/analysis/engine.ts
- Fix approach: Extract cachePageResult() helper function.

**Monolithic Engine Orchestrator (866 lines):**
- Issue: engine.ts runAnalysis handles URL discovery, fetching, analysis, scoring, DB writes, Kanban cards, notifications.
- Files: assesi-pntp/src/lib/analysis/engine.ts
- Impact: 10+ sequential DB operations with no transaction guarantees. Difficult to test.
- Fix approach: Break into stages: discoverUrls(), fetchPages(), analyzeCriteria(), saveResults(), updateKanbanCards(), notifyUser().

**SealThresholds Type Mismatch:**
- Issue: SealThresholds interface in types.ts (line 69-74) defines different thresholds than scorer.ts implements. Dead code.
- Files: assesi-pntp/src/lib/analysis/types.ts (lines 69-74), assesi-pntp/src/lib/analysis/scorer.ts (lines 83-93)

**Hardcoded Verification Items in scraper.ts:**
- Issue: CRITERION_VERIFICATION_ITEMS (70 lines) duplicates DB data (pntp_criteria.verification_items).
- Files: assesi-pntp/src/lib/analysis/scraper.ts (lines 19-69)
- Fix approach: Trust DB as single source of truth. Default to _ALL_5 when empty.

## Known Bugs

**Contratos Dimension Still Inflated (+65pp vs Expert):**
- Symptoms: Engine scores Contratos (dim 9) about 65pp higher than human expert.
- Files: assesi-pntp/src/lib/analysis/ai-verifier.ts (dim 9, line 92-96), assesi-pntp/src/lib/analysis/scraper.ts
- Trigger: Municipality with contracts page missing sub-criteria (9.3=fiscal officers, 9.4=chronological payments).
- Workaround: Known issue in CLAUDE.md. Hybrid prompt added for dim 9 but only dim 5 improved.

**Race Condition in Analysis Start:**
- Symptoms: Two simultaneous requests can both create analysis records.
- Files: assesi-pntp/src/app/api/analysis/start/route.ts (lines 78-160)
- Workaround: Second check (line 146-160) deletes loser. No DB unique constraint.

## Security Considerations

**Access Token Passed in Request Body:**
- Risk: /api/analysis/start returns access_token in response, sent to /api/analysis/run/[id]. Bearer JWT.
- Files: assesi-pntp/src/app/api/analysis/start/route.ts (line 167), assesi-pntp/src/app/api/analysis/run/[id]/route.ts (line 23-33)
- Mitigation: Short-lived token. When SUPABASE_SERVICE_ROLE_KEY configured, token is ignored.
- Recommendations: Stop returning token when service role key available.

**No Rate Limiting on Analysis API:**
- Risk: Unlimited analyses per user, consuming API credits (USD 0.10-0.50 per analysis).
- Files: assesi-pntp/src/app/api/analysis/start/route.ts, assesi-pntp/src/app/api/analysis/run/[id]/route.ts
- Recommendations: Add per-user rate limiting (max 10/hour). Enforce daily budget.

**Prompt Injection Mitigation is Partial:**
- Risk: Scraped page content injected into AI prompts. sanitizeForPrompt() uses blocklist approach.
- Files: assesi-pntp/src/lib/analysis/ai-schemas.ts (lines 47-66), assesi-pntp/src/lib/analysis/ai-verifier.ts (line 358)
- Recommendations: Use Claude tool_use mode for structured output.

**Minimum Password Length is 6 Characters:**
- Files: assesi-pntp/src/app/dashboard/settings/actions.ts (line 39)
- Recommendations: Increase to 8+ characters with complexity requirements.

**Service Role Key Bypasses All RLS:**
- Risk: SUPABASE_SERVICE_ROLE_KEY bypasses all Row Level Security.
- Files: assesi-pntp/src/lib/supabase/admin.ts (lines 16-19)
- Recommendations: Create dedicated Supabase role with limited table permissions.

## Performance Bottlenecks

**Sequential Criterion Analysis:**
- Problem: About 103 criteria analyzed one-by-one with sequential AI calls (2-5s each).
- Files: assesi-pntp/src/lib/analysis/engine.ts (line 429)
- Improvement path: Process 3-5 criteria concurrently. Batch DB writes every 10 criteria.

**HTML Snapshot Stored as Text (500KB Limit):**
- Problem: Up to 500KB raw HTML per page in cached_pages.html_snapshot. About 40MB per municipality.
- Files: assesi-pntp/src/lib/analysis/engine.ts (line 304)
- Improvement path: Compress HTML or store only stripped text.

**Full Analysis Takes 3-5 Minutes:**
- Problem: Hits Vercel 5-minute limit. Single biggest deployment constraint.
- Files: assesi-pntp/src/app/api/analysis/run/[id]/route.ts (line 13: maxDuration = 300)
- Improvement path: Move to background job queue (Inngest, Trigger.dev, or standalone Node.js worker).

## Fragile Areas

**AI Verifier JSON Parsing:**
- Files: assesi-pntp/src/lib/analysis/ai-verifier.ts (lines 391-403), assesi-pntp/src/lib/analysis/ai-schemas.ts (line 76)
- Why fragile: Claude may return invalid JSON. parseAiJson extracts first JSON object match. If parsing fails, criterion falls back to regex.
- Test coverage: No tests.

**Token Tracking via Non-Enumerable Property Mutation:**
- Files: assesi-pntp/src/lib/analysis/ai-verifier.ts (lines 446-448)
- Why fragile: Token usage smuggled via hidden properties on first VerificationResult. Silently breaks if array empty.

**Apify/Firecrawl Structured Data via Non-Enumerable Properties:**
- Files: assesi-pntp/src/lib/analysis/apify-fetcher.ts (line 181), assesi-pntp/src/lib/analysis/firecrawl-fetcher.ts (line 180)
- Why fragile: Structured data invisible to JSON.stringify() and TypeScript. Requires unsafe casts.
- Fix: Extend PageFetchResult type with optional structuredData field.

**Engine URL Override Logic:**
- Files: assesi-pntp/src/lib/analysis/engine.ts (lines 178-233)
- Why fragile: Silently swallows URL parse errors. No tests.

## Scaling Limits

**Vercel Serverless 5-Minute Timeout:**
- Current: About 103 criteria within 5 minutes (barely fits). maxDuration = 300 at Vercel Pro max.
- Scaling path: Move to background job processing (Inngest/Trigger.dev).

**Single Concurrent Analysis Per Municipality:**
- Current: One at a time per municipality, no global limit. 50 simultaneous = 50 serverless functions.
- Scaling path: Add global queue with configurable concurrency.

## Dependencies at Risk

**@sparticuz/chromium (Browser Fallback):**
- Risk: Only works on Linux/Lambda. Fails silently on Windows. Deprecated but still used.
- Files: assesi-pntp/src/lib/analysis/browser-fetcher.ts
- Migration plan: Remove if Apify/Firecrawl handles all JS-heavy pages.

**Apify web-scraper Actor:**
- Risk: Hardcoded actor ID. pageFunction is untested string literal (lines 69-134 of apify-fetcher.ts).
- Migration plan: Create custom Apify actor or move page function to separate tested file.

## Test Coverage Gaps

**AI Verification Pipeline (CRITICAL):**
- Not tested: ai-verifier.ts (484 lines), ai-analyzer.ts (236 lines), ai-schemas.ts (91 lines) have zero tests.
- Files: assesi-pntp/src/lib/analysis/ai-verifier.ts, assesi-pntp/src/lib/analysis/ai-analyzer.ts, assesi-pntp/src/lib/analysis/ai-schemas.ts
- Priority: High -- add tests with mocked Claude responses.

**Engine Orchestrator:**
- Not tested: engine.ts (866 lines) has no tests.
- Files: assesi-pntp/src/lib/analysis/engine.ts
- Priority: High -- test pure functions: filterApplicableCriteria, filterByScope, groupByUrl, generateRecommendation.

**Fetcher Modules:**
- Not tested: apify-fetcher.ts (251 lines) and firecrawl-fetcher.ts (254 lines).
- Files: assesi-pntp/src/lib/analysis/apify-fetcher.ts, assesi-pntp/src/lib/analysis/firecrawl-fetcher.ts
- Priority: Medium -- test extractTablesFromMarkdown, extractDownloadLinksFromMarkdown, extractDatesFromMarkdown.

**Existing Tests Are Minimal (384 total lines):**
- Only scorer.ts, scraper.ts, crawler.ts, browser-fetcher.ts have tests. About 92 percent of analysis pipeline uncovered.
- Files: assesi-pntp/src/lib/analysis/__tests__/
- Priority: High.

**No Frontend Tests:**
- All 18+ client components (about 8000 lines TSX) have zero tests.
- Files: All *-client.tsx files in assesi-pntp/src/app/dashboard/
- Priority: Low for MVP.

---

*Concerns audit: 2026-03-12*
