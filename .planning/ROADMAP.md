# Roadmap: Assesi PNTP

## Overview

This roadmap delivers Engine v3.1 -- a surgical accuracy upgrade that replaces the fragile 3-way fetcher with Firecrawl-only scraping, fixes all 5 diagnosed accuracy root causes, and adds post-analysis review, tutorials, and an AI chatbot. The journey goes from data pipeline normalization through fetcher simplification, JS rendering configuration, AI accuracy tuning, a human review interface, and finally user-facing guidance features. Each phase has an eval checkpoint to measure accuracy delta.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Data Pipeline Foundation** - Replace non-enumerable property hacks with typed StructuredPageData interface
- [ ] **Phase 2: Fetcher Simplification** - Remove Apify, Playwright, and Chromium; simplify to Firecrawl + HTTP fallback
- [x] **Phase 3: Firecrawl JS Rendering** - Configure Firecrawl for JS-heavy portals with actions, geolocation, and split-fetch (completed 2026-03-12)
- [ ] **Phase 4: AI Accuracy Sprint** - Fix all 5 root causes at the verification layer with reformed prompts and auto-pass logic
- [ ] **Phase 5: Review and Evidence** - Post-analysis review interface with manual overrides and screenshot architecture
- [ ] **Phase 6: Tutorials and Chatbot** - YouTube tutorial links per pendency type and Assesinho RAG chatbot

## Phase Details

### Phase 1: Data Pipeline Foundation
**Goal**: Structured data flows cleanly through the entire pipeline without silent loss at serialization boundaries
**Depends on**: Nothing (first phase)
**Requirements**: SCRP-01
**Success Criteria** (what must be TRUE):
  1. PageFetchResult carries an enumerable `structuredData` field that survives JSON.stringify, DB caching, and object spread
  2. AI verifier receives structured data (tables, metadata) from cached pages identically to fresh fetches
  3. Running `npm run eval` produces results at least equal to current baseline (no regression from data migration)
**Plans**: 1 plan

Plans:
- [ ] 01-01-PLAN.md -- Define StructuredPageData interface, migrate fetchers/engine/verifier, add DB JSONB column, validate no eval regression

### Phase 2: Fetcher Simplification
**Goal**: The engine uses only Firecrawl (cloud) or HTTP (fallback) to fetch pages, with no Apify/Playwright code remaining
**Depends on**: Phase 1
**Requirements**: SCRP-02
**Success Criteria** (what must be TRUE):
  1. `apify-fetcher.ts` is deleted and `apify-client`, `playwright-core`, `@sparticuz/chromium` are removed from package.json
  2. Engine runs a complete analysis without any Apify or Playwright imports or references
  3. `npm run eval` produces results at least equal to baseline (Firecrawl + HTTP covers what Apify provided)
**Plans**: 1 plan

Plans:
- [ ] 02-01-PLAN.md -- Delete Apify/Playwright/Chromium files and deps, rewire engine to Firecrawl + HTTP only, update settings UI, validate build and tests

### Phase 3: Firecrawl JS Rendering
**Goal**: JS-heavy portals (SCPIWEB, e-Cidade, Betha) are fetched reliably with proper wait times, actions, and Brazilian geolocation
**Depends on**: Phase 2
**Requirements**: SCRP-03, SCRP-04, SCRP-05
**Success Criteria** (what must be TRUE):
  1. SCPIWEB URLs return fully rendered content (tables with data rows visible) instead of empty/partial HTML
  2. Engine classifies URLs into standard (batch) vs JS-heavy (individual with actions) and fetches each group appropriately
  3. Firecrawl requests include BR geolocation for portal access that requires Brazilian IP
  4. `npm run eval` shows improvement on dimensions previously failing due to SCPIWEB fetch failures
**Plans**: 2 plans

Plans:
- [ ] 03-01-PLAN.md -- Add JS-heavy URL classification, content validation, fetchJsHeavyPage with actions, BR geolocation, and unit tests
- [ ] 03-02-PLAN.md -- Wire split-fetch into engine orchestration, credit tracking with DB persistence, integration validation

### Phase 4: AI Accuracy Sprint
**Goal**: AI verification matches human expert analysis at 85%+ accuracy across all ground truth municipalities
**Depends on**: Phase 3
**Requirements**: AIVF-01, AIVF-02, AIVF-03, AIVF-04
**Success Criteria** (what must be TRUE):
  1. AI verifier uses full orientacao_verificacao text (3000+ chars) from cartilha for each criterion
  2. All 176 criteria are verified by AI without token cap or regex fallback (regex removed as co-equal path)
  3. Auto-pass for gravacao_de_relatorio and downloadable_format is unconditional (no availability check needed)
  4. Each criterion result includes a personalized parecer describing the specific finding, not a generic template
  5. `npm run eval` shows 85%+ dimension accuracy across all 3 ground truth municipalities
**Plans**: 4 plans

Plans:
- [x] 04-01-PLAN.md -- Update types/schemas/DB for revisao_pendente + parecer, remove token cap and regex fallback from pipeline
- [x] 04-02-PLAN.md -- Expand AI verifier with full orientacao text and parecer generation, wire parecer through to DB storage
- [ ] 04-03-PLAN.md -- Deep crawling: sub-link navigation, PDF extraction, per-entity verification, content merging for AI verifier
- [ ] 04-04-PLAN.md -- Autoresearch infrastructure: comparator, runner, cache-builder, program.md for iterative prompt optimization

### Phase 5: Review and Evidence
**Goal**: Assesi team can review and correct AI analysis results before publishing reports to municipalities
**Depends on**: Phase 4
**Requirements**: REVW-01, REVW-02, REVW-03, REVW-04, SCRN-01
**Success Criteria** (what must be TRUE):
  1. Admin/employee can open a completed analysis and see all criteria results organized by dimension
  2. Admin can edit the mapped URL for any criterion and toggle conformidade on/off via checkbox
  3. Admin can select and group dimensions/topics in the review view (Avalia Atricon-style navigation)
  4. Database has a screenshot_url column on analysis_criteria_results ready for future screenshot storage
**Plans**: TBD

Plans:
- [ ] 05-01: TBD

### Phase 6: Tutorials and Chatbot
**Goal**: Municipal managers receive guidance on fixing pendencies through tutorial videos and an AI chatbot that knows the PNTP cartilha
**Depends on**: Phase 4
**Requirements**: TUTR-01, TUTR-02, CHAT-01, CHAT-02, CHAT-03, CHAT-04
**Success Criteria** (what must be TRUE):
  1. Admin can register YouTube tutorial links associated with specific pendency types
  2. Municipal manager sees the relevant tutorial link when viewing each pendency in their report
  3. Assesinho chatbot answers questions about PNTP 2025 criteria using RAG over the cartilha JSON
  4. Assesinho guides users through system features and explains how to resolve specific pendencies
  5. Admin can add new content to Assesinho's knowledge base beyond the cartilha
**Plans**: TBD

Plans:
- [ ] 06-01: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 / 6 (5 and 6 can run in parallel after 4)

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Data Pipeline Foundation | 0/1 | Planning complete | - |
| 2. Fetcher Simplification | 0/1 | Planning complete | - |
| 3. Firecrawl JS Rendering | 2/2 | Complete   | 2026-03-12 |
| 4. AI Accuracy Sprint | 2/4 | In progress | - |
| 5. Review and Evidence | 0/0 | Not started | - |
| 6. Tutorials and Chatbot | 0/0 | Not started | - |
