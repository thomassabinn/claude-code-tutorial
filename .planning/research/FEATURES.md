# Feature Research: Engine Accuracy v3.1

**Domain:** Precision-grade web scraping verification for Brazilian municipal transparency portal auditing (PNTP 2025/Atricon)
**Researched:** 2026-03-12
**Confidence:** MEDIUM-HIGH (Firecrawl docs verified, AI verification patterns well-studied, domain-specific patterns from codebase analysis)

## Feature Landscape

### Table Stakes (Users Expect These)

Features the system must have to produce trustworthy audit results. Without these, the engine's output cannot be used for official PNTP compliance assessments.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| **SCPIWEB/JS-heavy site fetching** | 5 root causes identified; SCPIWEB fetch failure is #1, causing Despesa 0% vs 64% PMQ. Auditors expect all portal types to work. | MEDIUM | Firecrawl `actions` API + `waitFor` selector + `location.country: "BR"` for IP:port URLs. Fallback chain: Firecrawl w/ actions > Apify > Playwright local > DB cache. |
| **AI-first availability detection** | Root causes #3 (regex too permissive) and #4 (regex too restrictive) both stem from keyword matching. AI verifier already exists but regex fallback fires too often. | MEDIUM | Ensure AI verifier handles ALL 176 criteria. Regex should be last resort, not co-equal. Current code already has this path but AI failures trigger regex fallback silently. |
| **Conditional auto-pass reform** | Root cause #2: auto-pass for `search_filter` + `downloadable_format` inflates scores by 20% on thin-content pages. Contratos: +52pp inflation. | LOW | Remove unconditional auto-pass. AI verifier already checks these sub-items; use AI result when available, default to 0 (not 1) when unavailable. |
| **Ground truth expansion** | Only 3 municipalities with 7 criterion-level expectations. Dimension-level ranges are wide (+/-10pp). Insufficient to catch regressions. | MEDIUM | Target 10+ municipalities across different portal platforms (e-Cidade, Betha, Fiorilli, Fly Publica, gov.br). Need criterion-level ground truth, not just dimension ranges. |
| **Firecrawl Brazil geolocation** | Default US proxy cannot reach IP:port SCPIWEB servers on private Brazilian networks. Currently returns empty pages. | LOW | Set `location: { country: "BR" }` in all Firecrawl requests. Already supported by Firecrawl API. |

### Differentiators (Competitive Advantage)

Features that push accuracy from "good enough" (~70%) toward human-expert parity (90%+) and make Assesi reports uniquely valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| **Criterion-specific AI rubrics** | LLM-Rubric research shows question-specific rubrics outperform generic prompts. Current `DIMENSION_INSTRUCTIONS` are dimension-level (26 entries). Moving to 176 criterion-specific rubrics using `orientacao_verificacao` from cartilha would match human grader precision. | HIGH | Cartilha already has `orientacao_verificacao` per criterion. Currently truncated to 1500 chars. Full integration = each criterion gets its own grading rubric, not shared dimension-level instructions. |
| **Personalized remediation recommendations** | Current `generateRecommendation()` returns generic tips ("Verificar se a pagina contem o conteudo exigido"). Auditors and municipal managers need specific, actionable guidance tied to what was actually found/missing on their portal. | MEDIUM | Use AI to generate recommendations based on actual page content + criterion requirements + what specifically failed. Store per criterion_result, not generic template. |
| **Confusion-aware prompt calibration** | Research (CARO framework) shows AI grading errors cluster in structured patterns. Track where AI disagrees with human experts, identify error patterns, adjust prompts for those specific confusion clusters. | HIGH | Requires feedback data. Build disagreement tracking first, then cluster analysis, then targeted prompt fixes. |
| **Screenshot-based visual verification** | 20 criteria already flagged as `is_screenshottable` with CSS selectors. Firecrawl returns screenshots. Claude Vision can verify visual elements (VLibras widget, accessibility toolbar, search bars) that text-only analysis misses. | MEDIUM | Firecrawl already captures screenshots (`screenshot` format). Need to pass screenshot to Claude Vision for specific criteria. Already planned as "Phase 4" in engine docs. |
| **Multi-page criterion verification** | Some criteria require checking multiple pages (e.g., 8.4 = dispensa/inexigibilidade, separate from 8.1 = lista geral). Current engine maps 1 URL per criterion. | HIGH | Requires URL dictionary schema change (1:N mapping), engine pipeline change to aggregate results across pages, AI verifier to synthesize multi-page evidence. |
| **Firecrawl actions for dynamic content** | SCPIWEB and e-Cidade require clicking tabs, selecting year dropdowns, and waiting for AJAX loads. Firecrawl `actions` API supports click, wait-for-selector, scroll, and executeJavascript -- up to 50 actions per request. | HIGH | Define per-platform action sequences (SCPIWEB: wait for `.conteudo`, click year tabs; Betha: navigate sidebar). Store as platform-specific configs. |
| **Historical accuracy tracking** | Track engine accuracy over time per municipality, per dimension, per criterion. Show accuracy trends, identify which changes improved/regressed specific areas. | LOW | Store eval results in DB, build comparison dashboard. Already have eval framework with JSON reports. |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| **Real-time scraping during analysis** | "Always get fresh data" | Government portals are slow (15-25s timeout), rate-limited, some block rapid requests. Real-time scraping 60+ URLs takes 5-10 min. Adds unreliability. | Batch fetch with 24h cache. Allow manual "force refresh" for specific URLs. |
| **Full-page content to AI** | "Send everything to Claude for maximum accuracy" | 25k char limit exists for cost/latency reasons. Full SCPIWEB pages are 200k+. Claude Haiku has 200k context but cost scales linearly. At 176 criteria x 200k chars = $50+ per analysis. | Keep 25k limit. Use structured data extraction (tables, dates, downloads) as context supplement. |
| **Binary scoring (pass/fail only)** | "Partial credit is confusing, just say if it passes" | PNTP methodology explicitly uses 5 sub-items with weighted partial credit. Binary would disagree with official methodology. | Keep partial credit per PNTP standard. Improve AI accuracy on each sub-item individually. |
| **Scraping social media content** | "Check if Instagram/YouTube has the required info" | Instagram and YouTube block scrapers. Content is behind auth walls. | Check if the portal PAGE contains links to social media profiles (don't scrape the social media itself). Root cause #5 from eval diagnostic. |
| **Platform-specific scraper per portal vendor** | "Build dedicated scrapers for SCPIWEB, e-Cidade, Betha, etc." | Too many platforms (~10), each with different versions. Maintenance nightmare. | Use Firecrawl actions API with platform-detected action configs. 3-5 action sequences cover 80% of cases. |
| **Automated prompt tuning via LLM** | "Let AI optimize its own prompts" | Uncontrolled prompt drift, hard to audit, can introduce subtle biases. Research shows human-guided rubric design outperforms auto-tuning. | Manual prompt calibration guided by disagreement data. Human expert reviews all prompt changes. |

## Feature Dependencies

```
[Firecrawl BR Geolocation]
    +-- enables --> [SCPIWEB Fetch Fix]
                       +-- enables --> [Accurate Despesa/Receita scores]

[AI-First Availability]
    +-- enables --> [Auto-pass Reform]
                       +-- enables --> [Accurate Contratos/Licitacoes scores]

[Ground Truth Expansion]
    +-- enables --> [Confusion-Aware Calibration]
                       +-- enables --> [Criterion-Specific Rubrics tuning]

[Criterion-Specific AI Rubrics]
    +-- enhances --> [AI-First Availability]
    +-- requires --> [orientacao_verificacao in DB] (DONE -- cartilha integrated)

[Screenshot Verification]
    +-- requires --> [Firecrawl screenshot data] (DONE -- already captured)
    +-- requires --> [Claude Vision API call]

[Personalized Recommendations]
    +-- requires --> [AI Verifier evidence data] (DONE -- evidence field exists)
    +-- enhances --> [PDF Report Generation] (DONE -- report pipeline exists)

[Multi-Page Verification]
    +-- requires --> [URL Dictionary schema change]
    +-- conflicts with --> [1:1 criterion:URL assumption in engine]
```

### Dependency Notes

- **Firecrawl BR Geolocation enables SCPIWEB Fix:** Without Brazilian proxy, IP:port servers return nothing. This is a prerequisite, not just a nice-to-have.
- **AI-First Availability enables Auto-pass Reform:** Auto-pass only makes sense to remove once AI reliably detects availability. Otherwise, removing auto-pass without better AI = more false negatives.
- **Ground Truth Expansion enables Calibration:** Cannot calibrate prompts without knowing what the right answer is. More ground truth = better signal for prompt improvement.
- **Criterion-Specific Rubrics require orientacao_verificacao:** Already in DB from cartilha integration. Currently passed to AI but truncated and secondary to dimension-level instructions.

## MVP Definition (v3.1 Accuracy Sprint)

### Launch With (v3.1)

Minimum changes to move from 50% dimension accuracy to 80%+.

- [ ] **Firecrawl BR geolocation** -- Set `location.country: "BR"` in all requests. 1 line change. Unblocks SCPIWEB.
- [ ] **Firecrawl waitFor with selector** -- Replace `waitFor: 3000` (fixed delay) with `actions: [{ type: 'wait', selector: '.conteudo' }]` for SCPIWEB-pattern URLs. Detects when content actually loads.
- [ ] **Auto-pass reform** -- Change default for `downloadable_format` + `search_filter` from auto-pass (score=1) to auto-fail (score=0) when AI verifier is unavailable. Keep auto-pass only when AI explicitly confirms.
- [ ] **AI-first for all criteria** -- Remove the `tokensUsedSoFar < MAX_AI_TOKENS_PER_ANALYSIS` cap (currently 100k tokens). At Haiku pricing ($0.25/MTok input), full 176-criteria analysis costs ~$0.50. Cheap enough to always use AI.
- [ ] **Social media link detection** -- For criteria 2.8 and 20.9: check if portal page HTML contains links to Instagram/YouTube domains. Don't scrape the social platforms.

### Add After Validation (v3.x)

Features to add once v3.1 baseline is established and accuracy measured.

- [ ] **Criterion-specific rubrics** -- Promote `orientacao_verificacao` from secondary context to primary grading rubric. Restructure AI prompt to use criterion-specific instructions over dimension-level. Trigger: v3.1 eval shows AI is primary accuracy bottleneck.
- [ ] **Personalized recommendations** -- Generate AI-powered remediation text per failing criterion using actual page content and specific gaps found. Trigger: users report generic recommendations are unhelpful.
- [ ] **Screenshot verification** -- Pass Firecrawl screenshots to Claude Vision for `is_screenshottable` criteria (accessibility widgets, search bars). Trigger: accessibility dimension (13.x) accuracy below 80%.
- [ ] **Ground truth expansion to 10 municipalities** -- Add municipalities using e-Cidade, Betha, Fiorilli, Fly Publica platforms. Trigger: before any major prompt changes.
- [ ] **Firecrawl actions for platform-specific interaction** -- Define click/wait/scroll sequences for SCPIWEB year selectors, Betha sidebar navigation. Trigger: SCPIWEB pages load but content requires interaction.

### Future Consideration (v4+)

- [ ] **Multi-page criterion verification** -- Allow multiple URLs per criterion. Trigger: eval shows 1:1 mapping is a hard accuracy ceiling.
- [ ] **Confusion-aware prompt calibration** -- Track AI vs human disagreements, cluster error patterns, adjust prompts systematically. Trigger: 50+ municipality ground truth dataset available.
- [ ] **Historical accuracy dashboard** -- Show accuracy trends over time per dimension/criterion. Trigger: product used by paying customers who want to see improvement trajectory.
- [ ] **User feedback loop for AI corrections** -- Auditors mark AI results as correct/incorrect, feed back into prompt calibration. Trigger: active user base providing regular feedback.

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Accuracy Impact | Priority |
|---------|------------|---------------------|-----------------|----------|
| Firecrawl BR geolocation | HIGH | LOW (1 line) | HIGH (+15-20pp for SCPIWEB municipalities) | P1 |
| Firecrawl waitFor selector | HIGH | LOW (5-10 lines) | HIGH (complements geolocation) | P1 |
| Auto-pass reform | HIGH | LOW (10 lines) | HIGH (-20pp inflation on thin pages) | P1 |
| Remove AI token cap | HIGH | LOW (1 line) | MEDIUM (more criteria get AI vs regex) | P1 |
| Social media link detection | MEDIUM | LOW (20 lines) | LOW (affects 2 criteria) | P1 |
| Criterion-specific rubrics | HIGH | MEDIUM (refactor AI prompt) | HIGH (matches human grader methodology) | P2 |
| Personalized recommendations | HIGH | MEDIUM (AI generation per criterion) | N/A (report quality, not accuracy) | P2 |
| Ground truth expansion | HIGH | HIGH (manual expert work) | HIGH (enables all calibration) | P2 |
| Screenshot verification | MEDIUM | MEDIUM (Vision API integration) | MEDIUM (affects ~20 criteria) | P2 |
| Firecrawl platform actions | MEDIUM | HIGH (per-platform configs) | MEDIUM (helps JS-heavy portals) | P3 |
| Multi-page verification | MEDIUM | HIGH (schema + pipeline change) | MEDIUM (some criteria need it) | P3 |
| Confusion-aware calibration | HIGH | HIGH (requires data + analysis) | HIGH (but needs ground truth first) | P3 |
| User feedback loop | HIGH | HIGH (UI + data pipeline) | HIGH (long-term accuracy) | P3 |

## Competitor/Reference Feature Analysis

| Feature | Human Expert (PMQ) | Radar da Transparencia | Assesi v3.0 | Assesi v3.1 Target |
|---------|-------------------|----------------------|-------------|-------------------|
| Portal coverage | All platforms | Unknown | Fails on SCPIWEB (IP:port) | All major platforms via Firecrawl BR proxy + actions |
| Evaluation method | Manual inspection | Automated (unknown method) | AI + regex hybrid | AI-first with regex fallback only |
| Per-criterion accuracy | 100% (by definition) | Unknown | ~70% dimension, 50% dimension pass | 85%+ dimension, 80%+ dimension pass |
| Report personalization | Fully manual | Generic template | Generic tips per sub-item failure | AI-generated specific remediation |
| Sub-item verification | 5 items per PNTP spec | Unknown | 5 items, partial credit | 5 items, AI-verified partial credit |
| Visual verification | Yes (screenshot review) | Unknown | Not yet (planned) | Phase 2: screenshot-based for 20 criteria |
| Feedback integration | N/A | Unknown | None | Phase 3: auditor corrections feed prompt calibration |

## Technical Details for Key Features

### Firecrawl Advanced Configuration (for SCPIWEB/JS-heavy sites)

Based on verified Firecrawl documentation:

```typescript
// Current (basic, insufficient for SCPIWEB):
const batchJob = await client.batchScrape(urls, {
  options: {
    formats: ['markdown', 'html', { type: 'screenshot', fullPage: true }],
    waitFor: 3000,
  },
});

// Improved (v3.1 target):
const batchJob = await client.batchScrape(urls, {
  options: {
    formats: ['markdown', 'html', { type: 'screenshot', fullPage: true }],
    waitFor: 5000,
    timeout: 30000,
    location: { country: 'BR' },  // Brazilian proxy for IP:port servers
    actions: isScpiwebUrl(url) ? [
      { type: 'wait', selector: '.conteudo', timeout: 10000 },
      { type: 'wait', milliseconds: 2000 },
    ] : undefined,
  },
});
```

Key Firecrawl capabilities relevant to this project:
- **Actions API:** Up to 50 actions per request. Combined wait time max 60s. Supports click, wait (by ms or selector), scroll, executeJavascript, screenshot, scrape.
- **Location/Proxy:** `location: { country: "BR" }` routes through Brazilian proxy. Critical for reaching IP:port SCPIWEB servers.
- **Mobile emulation:** `mobile: true` -- potentially useful for responsive government portals, but not a priority.
- **Timeout:** Default 30s, configurable. SCPIWEB needs at least 25s.

### AI Verification Prompt Improvement Strategy

Based on LLM-Rubric and CARO research:

1. **Criterion-specific rubrics** beat dimension-level instructions. The `orientacao_verificacao` field from cartilha already provides per-criterion guidance. Promote it from supplementary context to the primary evaluation rubric.

2. **Structured output with evidence** is more reliable than yes/no. Current prompt already requires evidence strings -- keep this pattern.

3. **Error clustering** (CARO framework): Track which criteria the AI consistently gets wrong, group errors by pattern (e.g., "confuses navigation menu with data content"), then add targeted counter-instructions for those patterns.

4. **Calibration against gold standard**: Use ground truth municipalities to run A/B tests on prompt changes. Never deploy a prompt change without eval comparison.

### Personalized Recommendation Generation

Current state: `generateRecommendation()` returns static text based on which sub-items failed.

Target state: AI generates specific, actionable recommendations using:
- What the criterion requires (from cartilha `orientacao_verificacao`)
- What was actually found on the page (from AI verifier `evidence`)
- What specific gap needs to be addressed
- Reference to the specific PNTP article/requirement (from `base_legal`)

```typescript
// Current (generic):
'Verificar se a pagina contem o conteudo exigido'

// Target (personalized):
'O portal possui uma pagina de licitacoes em /licitacoes mas nao apresenta os resultados
dos processos (criterio 8.3). Para atender ao PNTP 2025, publique o resultado de cada
licitacao incluindo vencedor, valor contratado e data de homologacao. A pagina atual
mostra apenas a lista de editais sem os resultados.'
```

## Sources

- [Firecrawl Advanced Scraping Guide](https://docs.firecrawl.dev/advanced-scraping-guide) -- Actions API, waitFor, timeout (verified via WebFetch)
- [Firecrawl Mobile Scraping](https://www.firecrawl.dev/blog/launch-week-ii-day-6-introducing-mobile-scraping) -- Mobile emulation feature (verified via WebFetch)
- [Firecrawl Location/Proxy](https://www.firecrawl.dev/blog/launch-week-ii-day-2-introducing-location-language-settings) -- Geolocation proxy settings
- [Firecrawl Proxies Docs](https://docs.firecrawl.dev/features/proxies) -- Proxy configuration
- [Firecrawl Batch Scrape](https://www.firecrawl.dev/blog/launch-week-ii-day-1-introducing-batch-scrape-endpoint) -- Batch scrape endpoint
- [LLM-Rubric: Multidimensional Calibrated Evaluation](https://arxiv.org/abs/2501.00274) -- Criterion-specific rubrics outperform generic (MEDIUM confidence, academic research)
- [CARO: Confusion-Aware Rubric Optimization](https://arxiv.org/html/2603.00451) -- Error clustering for prompt calibration (MEDIUM confidence, academic research)
- [Promptfoo LLM Rubric](https://www.promptfoo.dev/docs/configuration/expected-outputs/model-graded/llm-rubric/) -- Practical LLM grading rubric implementation
- Codebase analysis: `ai-verifier.ts`, `engine.ts`, `firecrawl-fetcher.ts`, `scraper.ts`, eval baseline and session notes

---
*Feature research for: Engine Accuracy v3.1 -- Precision-grade web scraping verification for PNTP 2025 compliance auditing*
*Researched: 2026-03-12*
