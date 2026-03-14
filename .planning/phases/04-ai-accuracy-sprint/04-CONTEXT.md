# Phase 4: AI Accuracy Sprint - Context

**Gathered:** 2026-03-12
**Updated:** 2026-03-14
**Status:** Ready for planning (plans 03 + 04)

<domain>
## Phase Boundary

Achieve analysis precision comparable to a human auditor — the AI must correctly classify each criterion (conforme/não conforme) and explain WHY with specific evidence. Plans 01-02 delivered the pipeline foundation (full orientacao, no regex, parecer). Plans 03-04 deliver deep crawling for complete content capture and an autoresearch loop (adapted from Karpathy's autoresearch) for iterative prompt optimization against PMQ ground truth.

**Primary goal:** Binary accuracy per criterion (conforme vs não conforme) with quality explanations — NOT score percentages.
**Secondary goal:** Score percentages fall naturally when binary classification is correct.

</domain>

<decisions>
## Implementation Decisions (Plans 01-02) — COMPLETED

### AI Failure Handling
- Retry once on failure, then mark criterion as `revisao_pendente`
- `revisao_pendente` criteria appear with warning badge, score counts as 0 until reviewed
- Circuit breaker and retry strategy: Claude's discretion

### Parecer Format
- 3-5 sentence paragraph per criterion (finding, what's missing, recommendation)
- Generated in same AI call as sub-item verification
- Stored in `parecer` TEXT column on `analysis_criteria_results`
- Only non-conforme/revisao_pendente get personalized parecer

### Auto-Pass Logic
- `gravacao_de_relatorio` added to auto-pass set
- Unavailable cascade still applies

### Token Budget
- Token cap removed — all criteria get AI verification
- Full orientacao_verificacao text (no truncation)
- DIMENSION_INSTRUCTIONS kept as supplementary context (CONTEXTO ADICIONAL)

## Implementation Decisions (Plan 03) — Deep Crawling

### Navigation Depth
- Scraper must navigate **sub-links** within portal pages (e.g., "Visualizar" buttons for individual secretários/parlamentares)
- Each sub-page scraped individually to verify content completeness
- **PDF download and analysis** — extract text from PDFs linked on portal pages
- **Cross-reference** site content with PDF content (PDFs may have more info than site)
- **SCPIWEB JS tables** — ensure tables render with data rows visible
- Goal: Capture ALL content a human auditor would see, not just the main page

### Analysis Like an Auditor
- Per-entity verification: for organizational structure, check each official's page individually
- Analysis is slower but thorough — matches what a human TCE/Atricon evaluator would do
- Depth over speed: complete content is more important than fast scraping

### Scraping Ground Truth (shared with Plan 04)
- User prepares a **manual table of expected sub-links** per criterion (all links a human auditor would follow)
- User takes **manual screenshots** of each page/sub-page
- Deep crawler compares found sub-links vs expected sub-links → **scraping completude metric**
- This same dataset (expected links + screenshots) is reused in Plan 04 (autoresearch) as visual evidence
- **Prepare once, use twice**: manual prep serves both scraping validation AND AI accuracy validation

## Implementation Decisions (Plan 04) — Autoresearch

### Approach (adapted from github.com/karpathy/autoresearch)
- **Autoresearch loop**: agent modifies prompts → runs AI on cached HTML → compares to PMQ → keep/discard → repeat
- **Two sequential phases**: Deep crawling FIRST (get perfect input), THEN autoresearch (optimize interpretation)
- **Isolation principle** (Karpathy): one variable changes at a time — scraping is fixed during autoresearch

### Ground Truth
- **PMQ reports** (`relatorios_transparencia_merged.json`) as criterion-level ground truth
- PMQ lists non-conforme sub-items per criterion; rest is conforme by exclusion
- PMQ was done this week (2026-03-10) — portals haven't changed significantly
- Comparison: PMQ `true/false` per sub-item vs AI `score: 1/0` — direct mapping
- Script maps PMQ criterion codes (2.6, 5.1, etc.) to engine criterion IDs

### Screenshots (Evidence Bank)
- User takes **manual screenshots** of each portal URL
- Organized by municipality/criterion
- Used by autoresearch agent to **visually understand errors** — when AI gets a criterion wrong, agent looks at screenshot to see what the page actually shows
- Multimodal feedback: agent sees screenshot (human view) + reads HTML (AI view) → adjusts prompt to close the gap

### Metric
- **Primary**: % of sub-items correct vs PMQ (disponibilidade, atualidade, série histórica, etc.)
- **Secondary**: % of criteria where ALL sub-items match PMQ
- Focus on binary accuracy (conforme/não conforme), NOT score percentages

### Agent Scope (Progressive)
- **Level 1 (start here)**: Only prompts — DIMENSION_INSTRUCTIONS, system prompt in verifyWithAI, JSON schema instructions
- **Level 2 (if Level 1 plateaus)**: Analysis logic — scoring thresholds, auto-pass rules, context extraction
- **Level 3 (if Level 2 plateaus)**: Pipeline — HTML preprocessing, what gets sent to AI
- **NEVER modify**: Function signatures, data flow, scoring weights (PNTP rules), cartilha orientacao text
- Cartilha orientacao is the "official answer key" — agent improves how the AI uses it, not the content itself

### Execution
- **Environment**: Claude Code (here) — agent iterates interactively
- **Budget**: $5 initial (~50-100 iterations at ~$0.05-0.10 per run with Haiku)
- **Scope per iteration**: 1 municipality (Alto Alegre — 13 dimensions, most signal)
- **Validation**: After accuracy ≥ 90% on Alto Alegre, test on Bacuri + Godofredo to check generalization
- **Model**: Start with Haiku. If accuracy plateaus, test Sonnet as experiment.
- **HTML caching**: Scrape once (Fase A cost), reuse HTML in all autoresearch iterations (zero Firecrawl in Fase B)
- **Preparation first**: Build comparator script + organize ground truth + create program.md BEFORE running loop

### program.md Structure
- What the agent CAN modify (prompts, DIMENSION_INSTRUCTIONS)
- What the agent CANNOT modify (pipeline, scoring, cartilha)
- Metric definition and measurement command
- How to interpret comparison results
- When to escalate (change model, expand scope)
- When to stop (accuracy target met OR N iterations with no improvement)

### Claude's Discretion
- Comparator script implementation details
- program.md exact content (based on decisions above)
- Cache storage format (filesystem vs DB)
- How to present autoresearch results to user

</decisions>

<specifics>
## Specific Ideas

- Adapted from Karpathy's autoresearch (github.com/karpathy/autoresearch): AI agent iterates autonomously on prompts, measuring a fixed metric each time
- "Eu quero que seja perfeito no sentido de ele saber analisar, entender o porquê tá certo e entender porque tá errado" — binary accuracy + quality explanation is the goal, not score numbers
- For organizational structure criteria: must click "Visualizar" for each official and scrape their individual page
- PDFs may contain more information than the website — cross-referencing is important
- PMQ already has criterion-level detail: sub-items marked true/false/null with observacoes explaining why
- The autoresearch agent acts as a "multimodal supervisor" — sees screenshots (human view), reads HTML (AI input), reads PMQ (expected output), adjusts prompts to close gaps

</specifics>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ai-verifier.ts`: `verifyWithAI()` — main AI verification function (already has full orientacao + parecer)
- `ai-verifier.ts`: `DIMENSION_INSTRUCTIONS` — 26 dimension-level instruction strings (autoresearch agent modifies these)
- `ai-verifier.ts`: `buildStructuredContext()` — extracts tables/dates/downloads for AI context
- `scraper.ts`: `scoreVerificationItems()` — AI-only verification (regex removed in 04-01)
- `ai-analyzer.ts`: `callClaude()` — shared API caller with circuit breaker, temperature=0
- `evals/run_evals.ts` — existing eval framework (can be adapted for autoresearch comparator)
- `evals/ground_truth.json` — dimension-level ranges (autoresearch needs criterion-level from PMQ)

### Established Patterns
- AI verification returns `VerificationResult[]` with `itemName`, `score`, `evidence`, `parecer`
- `analysis_criteria_results` table stores per-criterion results with all fields
- Engine caches pages in `cached_pages` table (HTML already stored)
- PMQ data in `relatorios_transparencia_merged.json` has sub-item level ground truth

### Integration Points
- Existing eval framework (`npm run eval`) can be extended for autoresearch metric
- `cached_pages` table already stores HTML — can be used to avoid re-scraping
- PMQ JSON needs criterion code → engine criterion ID mapping
- Deep crawling requires changes to crawler.ts and/or firecrawl-fetcher.ts for sub-link navigation

</code_context>

<deferred>
## Deferred Ideas

- **Automated screenshot capture** — Playwright script to take screenshots of all URLs automatically (for now: manual)
- **Sonnet/Opus for complex criteria** — test after Haiku accuracy is characterized
- **Expand ground truth** — add more municipalities beyond the current 3
- **Integrate screenshots in production pipeline** — save screenshots during every analysis run (Phase 5 roadmap item SCRN-01)

</deferred>

---

*Phase: 04-ai-accuracy-sprint*
*Context gathered: 2026-03-12*
*Updated: 2026-03-14*
