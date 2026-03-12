# Project Research Summary

**Project:** Assesi PNTP -- Engine v3.1 Accuracy Milestone
**Domain:** Precision web scraping and AI verification for Brazilian municipal transparency auditing (PNTP 2025/Atricon)
**Researched:** 2026-03-12
**Confidence:** MEDIUM-HIGH

## Executive Summary

Assesi PNTP is a SaaS platform that audits Brazilian municipal transparency portals against 176 PNTP 2025 criteria across 26 dimensions. The v3.0 engine achieves roughly 50-70% accuracy compared to human expert analysis, with five identified root causes: SCPIWEB fetch failures, auto-pass score inflation, overly permissive regex, overly restrictive regex, and social media link detection gaps. The v3.1 milestone is a surgical accuracy sprint -- not a rewrite -- focused on fixing these root causes through Firecrawl-only scraping (removing Apify/Playwright), precision AI verification, and structured data pipeline improvements.

The recommended approach is a six-phase incremental upgrade. Phase 1 normalizes the data pipeline (replacing fragile non-enumerable property hacks with typed interfaces), Phase 2 removes Apify to simplify the fetcher to a clean two-branch model (Firecrawl cloud or HTTP fallback), Phase 3 tunes AI verifier prompts for accuracy, Phase 4 configures Firecrawl for JS-heavy portals (SCPIWEB, e-Cidade), Phase 5 adds screenshot storage, and Phase 6 delivers personalized reports. No new packages are needed -- the existing Firecrawl SDK (v4.15.4) already supports all required features (actions API, geolocation proxy, screenshots).

The top risks are: (1) non-enumerable structured data silently lost at serialization boundaries, degrading AI accuracy on cached pages; (2) Firecrawl batch scrape sharing /crawl rate limits (15 req/min on Hobby plan), causing silent failures on back-to-back analyses; (3) auto-pass inflation amplifying single AI false positives into 3 inflated sub-items; and (4) prompt overcorrection creating false negatives worse than the inflation it tries to fix. Mitigation requires dual-confirmation for auto-pass, rate-limit-aware retry logic, and always testing prompt changes against all ground truth municipalities.

## Key Findings

### Recommended Stack

No new packages required. The stack change is subtractive: remove `apify-client`, `playwright-core`, and `@sparticuz/chromium` (~15MB+ bundle savings). The existing `@mendable/firecrawl-js` v4.15.4 already supports actions (wait, click, scroll for JS-heavy sites), geolocation proxy (`location.country: "BR"` for reaching IP-based SCPIWEB servers), and screenshots.

**Core technologies (unchanged):**
- **Firecrawl SDK** (`@mendable/firecrawl-js`): sole cloud fetcher -- batch scrape for standard URLs, individual `scrapeUrl()` with actions for JS-heavy URLs
- **Claude Haiku** (`claude-haiku-4-5-20251001`): AI verification at temperature=0 -- already integrated, no reason to switch
- **Existing stack** (Next.js 16, Supabase, shadcn/ui): no changes needed for accuracy milestone

**Critical constraint:** Firecrawl batch scrape does NOT support actions. JS-heavy URLs (SCPIWEB, e-Cidade) must use individual `scrapeUrl()` calls with actions, not `batchScrape()`. The engine must split URLs into two groups.

### Expected Features

**Must have (v3.1 -- table stakes for trustworthy audit results):**
- SCPIWEB/JS-heavy site fetching via Firecrawl actions + BR geolocation (root cause #1 fix)
- AI-first availability detection replacing regex co-equal path (root causes #3 and #4)
- Auto-pass reform -- default to 0, not 1, when AI is unavailable (root cause #2)
- Remove AI token cap (176 criteria at Haiku pricing = ~$0.50/analysis, cheap enough)
- Social media link detection for criteria 2.8 and 20.9 (root cause #5)

**Should have (v3.x -- after v3.1 baseline established):**
- Criterion-specific AI rubrics using `orientacao_verificacao` from cartilha (already in DB)
- Personalized remediation recommendations (AI-generated, not template)
- Screenshot-based visual verification for 20 screenshottable criteria
- Ground truth expansion to 10+ municipalities across portal platforms

**Defer (v4+):**
- Multi-page criterion verification (requires schema change, 1:N URL mapping)
- Confusion-aware prompt calibration (requires 50+ municipality ground truth)
- User feedback loop for AI corrections
- Historical accuracy dashboard

### Architecture Approach

The v3.1 architecture is a set of surgical modifications to the existing pipeline, not a rewrite. The core change is replacing fragile non-enumerable property attachment (`Object.defineProperty` with `enumerable: false`) with a proper `StructuredPageData` interface on `PageFetchResult`. This fixes silent data loss at serialization boundaries (DB caching, JSON.stringify) that degrades AI verification on cached pages. The fetcher simplifies from 3-way branching (Firecrawl > Apify > HTTP) to 2-way (Firecrawl > HTTP). The AI verifier gets longer `orientacao_verificacao` context (1500 to 3000 chars) and refined dimension instructions.

**Major components and changes:**
1. **types.ts** -- add `StructuredPageData` interface (foundation for all other changes)
2. **engine.ts** -- remove Apify branch, simplify to 2-way fetch logic
3. **firecrawl-fetcher.ts** -- add configurable waitFor, URL grouping by fetch requirements, BR geolocation
4. **ai-verifier.ts** -- increase orientacao limit, read from `structuredData`, refine dimension prompts
5. **scraper.ts** -- reform auto-pass logic, use normalized structured data
6. **pdf-report.tsx** -- personalized reports with priority fixes and screenshot evidence

### Critical Pitfalls

1. **Non-enumerable property data loss** -- `_firecrawlData` and `_apifyData` silently vanish on serialization (JSON, DB cache, spread). Fix: replace with enumerable `structuredData` field on `PageFetchResult`. This is the highest-priority code change.

2. **Firecrawl batch rate limits** -- batch scrape shares /crawl limits at 15 req/min on Hobby plan. Two analyses within 60 seconds = silent failure + full HTTP fallback. Fix: enforce minimum 60s gap between batch calls, add 429 retry logic.

3. **Auto-pass inflation cascade** -- a single AI false positive on availability triggers auto-pass for `downloadable_format` + `search_filter`, inflating a 0% criterion to 50%+. Root cause of Contratos +65pp overshoot. Fix: require dual confirmation (AI + regex) for auto-pass, or require structured evidence.

4. **SCPIWEB insufficient wait time** -- 3 seconds is not enough for SCPIWEB's sequential AJAX loading. Smart-wait sees network idle between calls. Fix: use Firecrawl actions with `wait-for-selector` targeting `table tbody tr` with 15s timeout.

5. **Prompt overcorrection** -- making prompts too strict to fix inflation creates worse false negatives. Fix: use "presence-first" approach for availability, test all changes against ALL ground truth municipalities, never optimize for one dimension in isolation.

## Implications for Roadmap

Based on research, suggested phase structure:

### Phase 1: Data Pipeline Foundation
**Rationale:** Every other change depends on structured data flowing cleanly through the pipeline. Non-enumerable property loss (Pitfall 1) is the most insidious bug -- it silently degrades AI accuracy with no error.
**Delivers:** `StructuredPageData` interface, enumerable `structuredData` field on `PageFetchResult`, backward-compatible migration from `_firecrawlData` accessors.
**Addresses:** Foundation for all accuracy improvements; fixes cached page degradation.
**Avoids:** Pitfall 1 (non-enumerable data loss), Pitfall 10 (regex fallback format mismatch).
**Effort:** Low -- interface addition + refactor of data attachment in firecrawl-fetcher.ts.

### Phase 2: Fetcher Simplification (Remove Apify)
**Rationale:** Simplifies codebase before adding new features. Removes 3-way branching, deletes ~400 lines across 3 files, saves ~15MB bundle size.
**Delivers:** Clean 2-way fetch model (Firecrawl or HTTP), `apify-fetcher.ts` deleted, `playwright-core` + `@sparticuz/chromium` removed.
**Addresses:** Code simplification, bundle size, Vercel deployment readiness.
**Avoids:** Pitfall 5 (DOM extraction loss) -- mitigate by parsing tables from HTML, not just markdown. Keep requesting both formats.
**Effort:** Low-Medium -- mostly deletion, but must verify HTML table extraction covers what Apify's pageFunction provided.

### Phase 3: AI Verifier Accuracy Sprint
**Rationale:** This is the core accuracy milestone. With clean data flow (Phase 1) and simpler fetcher (Phase 2), debugging prompt issues is easier.
**Delivers:** Reformed auto-pass logic, increased `orientacao_verificacao` context, refined dimension instructions for Convenios/Contratos, removed AI token cap, social media link detection.
**Addresses:** All 5 v3.0 root causes at the verification layer. Table-stakes features from FEATURES.md.
**Avoids:** Pitfall 3 (auto-pass inflation), Pitfall 7 (overcorrection false negatives).
**Effort:** Medium -- prompt tuning is iterative, requires multiple eval runs.

### Phase 4: Firecrawl JS Rendering Configuration
**Rationale:** SCPIWEB fetch failure is the #1 root cause. Requires Phase 2 (simplified fetcher) to be in place. Firecrawl actions API for individual scrape calls + BR geolocation.
**Delivers:** URL classification (standard vs JS-heavy), per-pattern wait configs, BR geolocation proxy, split batch/individual fetch strategy.
**Addresses:** SCPIWEB/e-Cidade/Betha portal fetching (table stakes from FEATURES.md).
**Avoids:** Pitfall 4 (insufficient SCPIWEB wait), Pitfall 2 (rate limits -- individual calls for JS-heavy URLs avoid batch rate limit).
**Effort:** Medium -- URL pattern detection exists in browser-fetcher.ts, needs porting. Rate limit handling needs care.

### Phase 5: Screenshot Storage and Evidence
**Rationale:** Depends on Firecrawl screenshot configuration from Phase 4. Low effort but enables Phase 6 report personalization.
**Delivers:** `screenshot_url` column in `analysis_criteria_results`, selective screenshot capture for `is_screenshottable` criteria only, stored URLs.
**Addresses:** Screenshot verification feature (differentiator from FEATURES.md).
**Avoids:** Pitfall 6 (credit burn on screenshots) -- only capture for ~20 screenshottable criteria, not all 176.
**Effort:** Low -- DB migration + conditional logic in engine.

### Phase 6: Personalized Reports
**Rationale:** Consumes data from all previous phases (structured data, screenshots, improved scores). Last because it is a presentation layer, not an accuracy layer.
**Delivers:** Priority fixes section in PDF, screenshot evidence embedding, score history trends, cleaned evidence text (no `[IA]`/`[Regex]` markers).
**Addresses:** Personalized recommendations (differentiator from FEATURES.md).
**Avoids:** Pitfall 14 (stale/technical evidence text in reports).
**Effort:** Medium -- PDF rendering changes, new data queries, evidence text formatting.

### Phase Ordering Rationale

- **Phases 1-2 are prerequisites:** structured data normalization and fetcher simplification create a clean foundation. All subsequent phases depend on data flowing correctly.
- **Phase 3 before Phase 4:** AI accuracy tuning can happen with the current fetcher (HTTP fallback still works). SCPIWEB-specific fixes in Phase 4 add more accuracy gains but are not blockers for prompt tuning.
- **Phase 4 before Phase 5:** screenshot storage needs the Firecrawl configuration to be finalized first.
- **Phase 6 is terminal:** reports consume everything upstream. No other phase depends on it.
- **Each phase has a clear eval checkpoint:** run `npm run eval` after each phase to measure accuracy delta and catch regressions.

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 3 (AI Accuracy Sprint):** Prompt tuning is inherently iterative. The "right" prompt for Convenios/Contratos may interact with other dimensions. Requires multiple eval cycles, not a single implementation pass.
- **Phase 4 (Firecrawl JS Rendering):** Firecrawl actions cost (credits-per-action vs credits-per-page) has LOW confidence. Test with a few SCPIWEB URLs before committing to the approach. Also, batch scrape rate limits need empirical validation on Hobby plan.

Phases with standard patterns (skip research-phase):
- **Phase 1 (Data Pipeline):** Straightforward TypeScript interface work. Well-understood pattern.
- **Phase 2 (Remove Apify):** Pure deletion and simplification. No unknowns.
- **Phase 5 (Screenshot Storage):** Standard DB migration + conditional logic. No research needed.
- **Phase 6 (Personalized Reports):** Existing `@react-pdf/renderer` patterns. Standard report generation.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Firecrawl SDK docs verified directly. No new packages needed. Removal list is clear. |
| Features | MEDIUM-HIGH | Feature priorities derived from 5 diagnosed root causes with eval data. Ground truth is limited (3 municipalities). |
| Architecture | HIGH | Based on direct codebase analysis. Changes are surgical, not speculative. |
| Pitfalls | MEDIUM-HIGH | Critical pitfalls verified via code review and Firecrawl docs. Rate limit specifics and credit costs have MEDIUM confidence. |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **Firecrawl actions credit cost:** Official pricing says 1 credit/page for scrape, but one third-party source claims 5x for JS rendering. Test empirically before scaling.
- **Ground truth coverage:** Only 3 municipalities with dimension-level ranges. Criterion-level ground truth needed for precise calibration. Expand to 10+ municipalities before major prompt changes.
- **Rate limit behavior at scale:** Hobby plan limits are documented, but real-world behavior of batch scrape under concurrent load needs empirical validation.
- **Markdown table parsing fidelity:** After removing Apify's in-browser DOM extraction, verify that Firecrawl's markdown + HTML return provides equivalent structured data quality. Compare table counts for the same URLs.
- **Prompt interaction effects:** Tightening prompts for one dimension (Contratos) may loosen accuracy in another. Requires cross-dimension regression testing after every prompt change.

## Sources

### Primary (HIGH confidence)
- [Firecrawl Advanced Scraping Guide](https://docs.firecrawl.dev/advanced-scraping-guide) -- actions API, constraints, wait-for-selector
- [Firecrawl Scrape Features](https://docs.firecrawl.dev/features/scrape) -- screenshot format, batch limitations
- [Firecrawl Rate Limits](https://docs.firecrawl.dev/rate-limits) -- batch shares /crawl limits
- [Firecrawl Pricing](https://www.firecrawl.dev/pricing) -- credit costs, plan limits
- Direct codebase analysis -- `src/lib/analysis/` (engine, fetchers, verifier, scraper, scorer, types)
- Eval baseline data (v3.0, 3 municipalities, 5 root causes diagnosed)

### Secondary (MEDIUM confidence)
- [LLM-Rubric: Multidimensional Calibrated Evaluation](https://arxiv.org/abs/2501.00274) -- criterion-specific rubrics methodology
- [CARO: Confusion-Aware Rubric Optimization](https://arxiv.org/html/2603.00451) -- error clustering for prompt calibration
- [Promptfoo LLM Rubric](https://www.promptfoo.dev/docs/configuration/expected-outputs/model-graded/llm-rubric/) -- practical LLM grading
- [Firecrawl GitHub Issues](https://github.com/firecrawl/firecrawl/issues/2185) -- community reports on JS rendering

### Tertiary (LOW confidence)
- Third-party claim of 5x credit multiplier for JS rendering -- not confirmed by official docs, needs empirical testing
- Sharp for server-side screenshot annotation -- known pattern but not verified for this specific use case

---
*Research completed: 2026-03-12*
*Ready for roadmap: yes*
