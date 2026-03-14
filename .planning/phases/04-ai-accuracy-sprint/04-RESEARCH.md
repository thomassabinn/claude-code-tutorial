# Phase 4: AI Accuracy Sprint - Research (Plans 03 + 04)

**Researched:** 2026-03-14
**Domain:** Deep crawling (sub-link navigation, PDF extraction), autoresearch (iterative prompt optimization against PMQ ground truth)
**Confidence:** HIGH

## Summary

Plans 01-02 (COMPLETED) delivered the AI verification foundation: full orientacao_verificacao text, regex removal, revisao_pendente fallback, and personalized parecer. Plans 03 and 04 are the accuracy validation and optimization layer that sits on top of this foundation.

**Plan 03 (Deep Crawling)** addresses content completeness -- the AI verifier can only be as good as the content it sees. Current scraping fetches only the main page for each criterion URL. A human auditor clicks sub-links (e.g., "Visualizar" buttons for individual officials), downloads and reads PDFs, and cross-references data across sources. The deep crawler must replicate this behavior, giving the AI verifier the same comprehensive view a human would have.

**Plan 04 (Autoresearch)** addresses interpretation accuracy -- with complete content captured, the iterative prompt optimization loop (adapted from Karpathy's autoresearch pattern) systematically tunes DIMENSION_INSTRUCTIONS and system prompts by comparing AI outputs to PMQ criterion-level ground truth. The loop runs autonomously: modify prompt -> run AI on cached HTML -> compare to PMQ -> keep/discard -> repeat. Budget: $5 for ~50-100 iterations with Haiku.

**Primary recommendation:** Build deep crawling first (prerequisite -- fixes input quality), then autoresearch (optimizes interpretation). Both share the scraping ground truth dataset (manual sub-link table + screenshots).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Plan 03 -- Deep Crawling:**
- Scraper must navigate sub-links within portal pages (e.g., "Visualizar" buttons)
- Each sub-page scraped individually to verify content completeness
- PDF download and text extraction from linked PDFs
- Cross-reference site content with PDF content
- SCPIWEB JS tables with full data rendering
- Per-entity verification (check each official's page individually)
- Scraping ground truth: manual table of expected sub-links + screenshots (shared with Plan 04)
- Deep crawler measures completude vs expected sub-links

**Plan 04 -- Autoresearch:**
- Adapted from karpathy/autoresearch: agent modifies prompts -> runs AI on cached HTML -> compares to PMQ -> keep/discard -> repeat
- Deep crawling FIRST, then autoresearch (isolation principle: one variable at a time)
- PMQ reports (relatorios_transparencia_merged.json) as criterion-level ground truth
- Screenshots as multimodal evidence bank for error diagnosis
- Primary metric: % of sub-items correct vs PMQ (disponibilidade, atualidade, etc.)
- Progressive scope: Level 1 (prompts only) -> Level 2 (analysis logic) -> Level 3 (pipeline)
- NEVER modify: function signatures, data flow, scoring weights, cartilha orientacao text
- Start with Alto Alegre (13 dims), validate on Bacuri + Godofredo
- Budget: $5 initial (~50-100 iterations with Haiku)
- HTML caching: scrape once, reuse in all iterations
- program.md defines what agent CAN/CANNOT modify
- Preparation first: build comparator script + organize ground truth + create program.md BEFORE running loop

### Claude's Discretion
- Comparator script implementation details
- program.md exact content (based on decisions above)
- Cache storage format (filesystem vs DB)
- How to present autoresearch results to user

### Deferred Ideas (OUT OF SCOPE)
- Automated screenshot capture (for now: manual)
- Sonnet/Opus for complex criteria (test after Haiku accuracy characterized)
- Expand ground truth beyond current 3 municipalities
- Integrate screenshots in production pipeline (Phase 5 SCRN-01)
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| AIVF-01 | Full orientacao_verificacao (3000+ chars) | COMPLETED in Plan 02. Deep crawling provides more content for AI to verify against orientacao. |
| AIVF-02 | All 176 criteria AI-verified, no regex fallback | COMPLETED in Plan 01. Autoresearch validates accuracy of AI-only pipeline. |
| AIVF-03 | Unconditional auto-pass for gravacao/downloadable_format | COMPLETED in Plan 01. No changes needed. |
| AIVF-04 | Personalized parecer per criterion | COMPLETED in Plan 02. Autoresearch may improve parecer quality via prompt tuning. |

Plans 03-04 are accuracy validation/optimization work. All AIVF requirements are already satisfied by Plans 01-02. Plans 03-04 pursue the 85%+ dimension accuracy target in the Phase 4 success criteria.
</phase_requirements>

## Standard Stack

### Core (Already in Project)
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| @mendable/firecrawl-js | ^4.15.4 | Cloud scraping with actions, links format, PDF parsing | Already primary scraper; has crawl endpoint, link extraction, PDF OCR |
| Claude Haiku | claude-haiku-4-5-20251001 | AI verification (temperature=0) | Already in pipeline; cheapest Claude model for high-volume iteration |

### Supporting (New for Plans 03-04)
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| pdf-parse | ^2.4.5 | Local PDF text extraction from downloaded buffers | When Firecrawl PDF extraction is unavailable or for cross-referencing |
| unpdf | latest | Modern alternative to pdf-parse with better TypeScript support | If pdf-parse has issues; better type definitions |
| fs/path (Node built-in) | - | HTML cache storage on filesystem | Autoresearch iteration cache -- faster than DB for rapid reads |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Firecrawl crawl endpoint | Manual link extraction + individual scrape calls | Crawl endpoint is simpler but may over-fetch; manual extraction gives precise control over which sub-links to follow |
| pdf-parse | Firecrawl PDF parsing | Firecrawl handles PDFs natively on scrape -- try Firecrawl first, pdf-parse as fallback for downloaded files |
| Filesystem cache | Supabase cached_pages table | Filesystem is faster for autoresearch iteration (no network); DB better for production persistence |

## Architecture Patterns

### Plan 03: Deep Crawling Architecture

#### Current Crawl Flow (Shallow)
```
Portal URL -> crawlPortal() -> extractLinks() -> suggestMappingsWithAI() -> one URL per criterion
             [crawler.ts]     [regex on <a>]    [Claude maps links]         [single page fetch]
```

#### Target Deep Crawl Flow
```
Criterion URL -> fetchMainPage -> extractSubLinks -> filterRelevantLinks -> fetchSubPages -> mergContent -> verifyWithAI
                 [firecrawl]     [links format]     [criterion-aware]       [firecrawl]     [combined text]  [enhanced context]
```

#### Deep Crawling: What Needs to Change

**1. Sub-link extraction per criterion page:**
- After fetching the main page for a criterion, extract all links from it using Firecrawl's `links` format
- Filter links to those relevant to the criterion (same domain, relevant path patterns)
- Follow "Visualizar", "Detalhes", "Ver mais" buttons that lead to entity-specific pages
- Limit depth: main page + 1 level of sub-links (prevent infinite crawl)

**2. PDF download and text extraction:**
- Firecrawl natively handles PDF URLs -- pass PDF URL to `scrape()` endpoint
- Returns markdown text extracted from PDF (supports OCR for scanned docs)
- For cross-referencing: extract text from PDF, append to criterion's content before AI verification
- Fallback: download PDF via HTTP, extract text with pdf-parse locally

**3. SCPIWEB JS table navigation:**
- Already handled by `fetchJsHeavyPage()` with actions (wait + scroll)
- Deep crawling extends this: after initial render, look for pagination / "next page" controls
- JS-heavy sub-pages get individual Firecrawl scrape with actions

**4. Per-entity verification:**
- For organizational structure (dim 2): the main page lists officials, each has a "Visualizar" link
- Deep crawler follows each "Visualizar" link, scrapes individual page
- Combined content from all entity pages = comprehensive verification input

#### Key Integration Point: engine.ts analyzeCriterion()

The deep crawler should run BETWEEN page fetching and AI verification:

```typescript
// Current flow in engine.ts analyzeCriterion():
const fetchResult = pageCache.get(mapping.url)
// ... directly pass to scoreVerificationItems()

// New flow with deep crawling:
const fetchResult = pageCache.get(mapping.url)
const enrichedResult = await deepCrawl(fetchResult, criterionCode, criterionDescription)
// ... pass enrichedResult to scoreVerificationItems()
```

The `deepCrawl()` function:
1. Extracts sub-links from fetchResult
2. Filters to relevant links (criterion-aware)
3. Fetches sub-pages (Firecrawl scrape or HTTP)
4. Downloads and extracts text from linked PDFs
5. Merges all content into an enriched PageFetchResult
6. Updates structuredData with combined tables, dates, downloads

#### Recommended File Structure for Plan 03
```
src/lib/analysis/
  deep-crawler.ts        # NEW: deepCrawl(), extractSubLinks(), fetchSubPages(), extractPdfText()
  firecrawl-fetcher.ts   # EXTEND: add fetchLinksFromPage(), fetchPdfContent()
  engine.ts              # MODIFY: call deepCrawl() before scoreVerificationItems()
  types.ts               # EXTEND: add DeepCrawlResult, SubLink types
```

### Plan 04: Autoresearch Architecture

#### Karpathy Autoresearch — Actual Implementation (github.com/karpathy/autoresearch)

**Core Philosophy (from README):** "You're not touching any of the Python files like you normally would as a researcher. Instead, you are programming the `program.md` Markdown files that provide context to the AI agents and set up your autonomous research org."

**Three files that matter:**
- `prepare.py` — FIXED. Data prep, evaluation function, constants. Never modified.
- `train.py` — MODIFIABLE. The single file the agent edits. Everything fair game.
- `program.md` — HUMAN-EDITED. Instructions for the agent (scope, metric, loop rules).

**The experiment loop (from program.md):**
```
LOOP FOREVER:
1. Look at git state (current branch/commit)
2. Tune train.py with an experimental idea
3. git commit
4. Run experiment: `uv run train.py > run.log 2>&1`
5. Read results: `grep "^val_bpb:" run.log`
6. If empty → crashed. `tail -n 50 run.log` for stack trace
7. Record in results.tsv (tab-separated)
8. If improved → KEEP (advance branch)
9. If equal/worse → git reset back to start
```

**Critical rules from Karpathy's program.md:**
- **NEVER STOP**: "Do NOT pause to ask the human if you should continue. The human might be asleep."
- **Crash handling**: If easy fix (typo, import) → fix and re-run. If fundamentally broken → skip, log crash, move on.
- **Timeout**: >10 min → kill, treat as failure, revert.
- **results.tsv format**: `commit | val_bpb | memory_gb | status | description` (tab-separated, NOT comma)
- **Git isolation**: All work on dedicated `autoresearch/<tag>` branch
- **Simplicity criterion**: "A small improvement that adds ugly complexity is not worth it. Removing something and getting equal/better results is a great outcome."

**Design choices:**
- Single file to modify (scope manageable, diffs reviewable)
- Fixed time budget (experiments comparable regardless of changes)
- Self-contained (one GPU, one file, one metric)

#### Karpathy Pattern Applied to PNTP

| Karpathy Original | PNTP Adaptation |
|-------------------|-----------------|
| `train.py` (single modifiable file) | `DIMENSION_INSTRUCTIONS` + system prompt in verifyWithAI() |
| `prepare.py` (fixed evaluation) | Pipeline, scoring, cartilha orientacao, comparator (immutable) |
| `program.md` (agent instructions) | program.md defining scope, metric, keep/revert rules |
| `val_bpb` (lower = better) | % sub-items matching PMQ (higher = better) |
| 5-min GPU training budget | ~$0.05-0.10 per full municipality AI run (~2-3 min) |
| `results.tsv` (keep/discard log) | `results.tsv` with accuracy%, changed dims, status |
| git branch `autoresearch/<tag>` | git branch `autoresearch/<tag>` for isolation |
| `git reset` on failure | `git reset` on failure (same pattern) |
| NEVER STOP, autonomous loop | Autonomous loop with $5 budget cap |
| Redirect output to `run.log` | Runner script outputs JSON comparison |

**Key adaptation differences:**
1. Karpathy modifies Python code (train.py). We modify TypeScript prompt strings (DIMENSION_INSTRUCTIONS). Simpler — just string edits, no compilation risk.
2. Karpathy uses GPU compute. We use API credits (Haiku). Different budget model but same isolation idea.
3. Karpathy's metric is a single float (val_bpb). Ours is sub-item-level accuracy — richer, can diagnose which dimensions need work.
4. Karpathy runs `train.py` directly. We need a runner script that: loads cached HTML → runs verifyWithAI() → compares to PMQ → outputs metric.

#### Autoresearch Loop

```
                    +------------------+
                    |   program.md     |  (defines what agent can modify)
                    +--------+---------+
                             |
                    +--------v---------+
            +------>|  Read prompts    |  (DIMENSION_INSTRUCTIONS, system prompt)
            |       +--------+---------+
            |                |
            |       +--------v---------+
            |       | Form hypothesis  |  ("dim 5 needs stricter empty-page check")
            |       +--------+---------+
            |                |
            |       +--------v---------+
            |       | Modify prompt    |  (edit DIMENSION_INSTRUCTIONS['5'])
            |       +--------+---------+
            |                |
            |       +--------v---------+
            |       | Run AI on cache  |  (cached HTML -> verifyWithAI -> results)
            |       +--------+---------+
            |                |
            |       +--------v---------+
            |       | Compare to PMQ   |  (comparator: AI results vs PMQ sub-items)
            |       +--------+---------+
            |                |
            |       +--------v---------+
         improve    | Accuracy better? |--- no ---> revert prompt
            |       +--------+---------+
            |                |
            |               yes
            |                |
            |       +--------v---------+
            +-------| Keep change,     |
                    | log result,      |
                    | next iteration   |
                    +------------------+
```

#### Comparator Script Design

The comparator maps AI results to PMQ ground truth at the sub-item level:

```typescript
// Input: AI verification results for one municipality
// Output: accuracy metrics vs PMQ

interface ComparisonResult {
  totalSubItems: number          // total sub-items compared
  correctSubItems: number        // matching PMQ
  accuracyPct: number            // correctSubItems / totalSubItems * 100
  perCriterion: Map<string, {
    code: string
    subItems: {
      name: string               // disponibilidade, atualidade, etc.
      ai: boolean                // AI said true/false
      pmq: boolean | null        // PMQ said true/false/null(not applicable)
      match: boolean
    }[]
    allMatch: boolean            // all sub-items correct
  }>
  perDimension: Map<string, {
    dimension: string
    totalSubItems: number
    correctSubItems: number
    accuracyPct: number
  }>
}
```

**PMQ data mapping:**
- PMQ field `disponibilidade` -> AI item `availability`
- PMQ field `atualidade` -> AI item `recency`
- PMQ field `serie_historica` -> AI item `historical_series`
- PMQ field `gravacao_de_relatorio` -> AI item `downloadable_format`
- PMQ field `filtro_de_pesquisa` -> AI item `search_filter`
- PMQ field value `null` -> skip comparison (not applicable for this criterion)

**PMQ criterion codes** (e.g., "2.6", "5.1") map directly to engine criterion codes.

#### HTML Cache Strategy

```
assesi-pntp/evals/
  cache/
    alto-alegre/           # One directory per municipality
      urls.json            # { criterionCode: url } mapping
      pages/
        2.6.html           # Cached HTML per criterion code
        2.6.md             # Cached markdown per criterion code
        5.1.html
        5.1.md
        ...
    bacuri/
      ...
  autoresearch/
    program.md             # Agent scope definition
    comparator.ts          # PMQ vs AI comparison script
    runner.ts              # Iteration runner (modify -> run -> compare -> keep/revert)
    log/
      iteration-001.json   # { hypothesis, changes, metric_before, metric_after, kept }
      iteration-002.json
      ...
    prompts/
      baseline.json        # Snapshot of DIMENSION_INSTRUCTIONS before autoresearch
      current.json         # Current best version
```

**Cache once, reuse always:** First run scrapes all criterion URLs for Alto Alegre and saves HTML+markdown to filesystem. All subsequent autoresearch iterations read from cache -- zero Firecrawl credits during optimization.

#### Recommended File Structure for Plan 04
```
assesi-pntp/evals/
  autoresearch/
    program.md           # NEW: agent scope definition
    comparator.ts        # NEW: PMQ vs AI sub-item comparison
    runner.ts            # NEW: iteration loop (extends run_evals.ts patterns)
    cache-builder.ts     # NEW: scrape + cache all criterion pages
    log/                 # NEW: iteration logs
    prompts/             # NEW: prompt snapshots
```

### Anti-Patterns to Avoid

- **Deep crawl without depth limits:** Brazilian municipal portals can have thousands of pages. Always limit to main page + 1 level of sub-links per criterion, with a hard cap (e.g., 10 sub-pages per criterion).
- **Modifying pipeline during autoresearch:** Karpathy's isolation principle -- fix one variable at a time. During autoresearch, ONLY prompts change. Never modify scoring weights, auto-pass logic, or data flow simultaneously.
- **Re-scraping during autoresearch:** Each iteration should read from cached HTML. Re-scraping wastes Firecrawl credits and introduces content variability (portal pages can change between scrapes).
- **Optimizing for score percentages:** The goal is binary accuracy (conforme/nao conforme per sub-item). Score percentages are a side effect. Optimizing for score % leads to prompt hacks that inflate numbers without improving classification accuracy.
- **Global prompt changes:** Autoresearch should modify dimension-specific instructions, not the global system prompt. Each dimension has unique semantics. A change that helps dim 5 (Convenios) may hurt dim 9 (Contratos).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| PDF text extraction | Custom PDF parser | Firecrawl PDF scrape OR pdf-parse | PDF parsing has edge cases (scanned, encrypted, form-filled); established libraries handle them |
| Link extraction from HTML | Custom regex parser | Firecrawl `links` format | Firecrawl handles relative URLs, JavaScript-generated links, and edge cases that regex misses |
| Sub-link relevance filtering | Full NLP classifier | Keyword heuristics + domain filtering | Simple heuristics (same domain, relevant path keywords, exclude social/external) are sufficient for portal sub-links |
| Iteration logging | Custom database | JSON files per iteration | Autoresearch iterations are append-only logs; JSON files are simplest, git-trackable, and easy to analyze |

**Key insight:** Plan 03's deep crawling should maximize reuse of existing Firecrawl infrastructure (scrape with actions, batch scrape, PDF support). Plan 04's autoresearch should keep the iteration loop simple -- the complexity is in the prompt modifications, not the infrastructure.

## Common Pitfalls

### Pitfall 1: Deep Crawl Credit Explosion
**What goes wrong:** Following every link on a portal page leads to hundreds of Firecrawl scrape calls, exhausting the monthly credit budget in a single analysis.
**Why it happens:** Municipal portals have dense link structures -- a single page may have 50-100 internal links, most irrelevant to the criterion.
**How to avoid:** (1) Filter sub-links by relevance BEFORE fetching -- use criterion description keywords, path patterns from CRITERION_PATHS. (2) Hard cap: max 10 sub-pages per criterion. (3) Track credits with existing `firecrawlCreditsUsed` counter.
**Warning signs:** More than 200 Firecrawl calls per analysis run.

### Pitfall 2: PMQ Mapping Ambiguity
**What goes wrong:** PMQ criterion codes don't perfectly align with engine criterion codes, leading to false accuracy measurements.
**Why it happens:** PMQ only includes criteria that were evaluated (non-conforming or partially conforming). Criteria not in PMQ may be fully conforming (not listed) or not applicable. The absence of a criterion in PMQ is ambiguous.
**How to avoid:** PMQ lists non-conforme sub-items per criterion; any sub-item NOT listed for a criterion that IS in PMQ = conforme by exclusion. Criteria NOT in PMQ at all = skip in comparison (no ground truth available). Document this mapping explicitly in comparator.
**Warning signs:** accuracy metric changing when you add/remove "assumed conforme" criteria.

### Pitfall 3: Autoresearch Overfitting to Alto Alegre
**What goes wrong:** Prompts get tuned perfectly for Alto Alegre but hurt accuracy on Bacuri and Godofredo Viana.
**Why it happens:** Alto Alegre is a legislative entity with specific portal patterns. Prompts may learn Alto-Alegre-specific patterns that don't generalize.
**How to avoid:** (1) After each batch of improvements on Alto Alegre, validate on Bacuri + Godofredo before committing. (2) Track per-municipality accuracy separately. (3) If a prompt change helps Alto Alegre but hurts Bacuri, revert it.
**Warning signs:** Accuracy gap > 15pp between municipalities.

### Pitfall 4: Deep Crawl Content Concatenation Overflow
**What goes wrong:** Merging content from 10 sub-pages produces a text blob that exceeds the AI verifier's 25k char limit, causing truncation of important content.
**Why it happens:** Each sub-page may have 5-10k chars of text. 10 sub-pages = 50-100k chars, well over the AI_VERIFY_MAX_CONTENT_CHARS limit.
**How to avoid:** (1) Intelligent content merging: for each sub-page, extract only the relevant section (not headers, footers, navigation). (2) Prioritize: main page content first, then sub-pages ordered by relevance. (3) Truncate per-page to keep total within budget. (4) Include sub-page count and summary in structured context.
**Warning signs:** `[conteudo truncado]` appearing in AI verifier logs for deep-crawled criteria.

### Pitfall 5: Autoresearch Metric Instability
**What goes wrong:** The accuracy metric fluctuates between iterations even when prompts don't change, making it hard to tell if a change actually helped.
**Why it happens:** AI verification with temperature=0 should be deterministic, but edge cases near the decision boundary can flip with minor context changes.
**How to avoid:** (1) Temperature is already 0 -- good. (2) Run each prompt change against cached HTML 2x and average. (3) Track per-criterion stability (criteria that flip between runs are "edge cases" -- don't optimize for them). (4) Consider only changes that improve accuracy by >= 2 sub-items (not 1 sub-item flips).
**Warning signs:** Accuracy changing by 1-2% between identical runs.

## Code Examples

### Deep Crawl: Extracting Sub-Links with Firecrawl

```typescript
// Source: Firecrawl SDK docs + project firecrawl-fetcher.ts patterns
import FirecrawlApp from '@mendable/firecrawl-js'

interface SubLink {
  url: string
  text: string
  relevance: 'high' | 'medium' | 'low'
}

async function extractSubLinks(
  pageUrl: string,
  criterionCode: string,
  client: FirecrawlApp
): Promise<SubLink[]> {
  // Scrape with 'links' format to get all URLs on the page
  const result = await client.scrape(pageUrl, {
    formats: ['links', 'markdown'],
    location: { country: 'BR', languages: ['pt-BR'] },
    skipTlsVerification: true,
  })

  const allLinks: string[] = (result as any).links || []
  const pageOrigin = new URL(pageUrl).origin

  // Filter: same domain, not blocked, not the page itself
  return allLinks
    .filter(url => {
      try {
        const parsed = new URL(url)
        return parsed.origin === pageOrigin && url !== pageUrl
      } catch { return false }
    })
    .map(url => ({
      url,
      text: '', // links format doesn't include anchor text
      relevance: classifySubLinkRelevance(url, criterionCode),
    }))
    .filter(l => l.relevance !== 'low')
    .slice(0, 10) // Hard cap: max 10 sub-links per criterion
}
```

### Deep Crawl: PDF Text Extraction via Firecrawl

```typescript
// Source: Firecrawl docs - PDF scraping
async function extractPdfText(pdfUrl: string, client: FirecrawlApp): Promise<string> {
  try {
    const result = await client.scrape(pdfUrl, {
      formats: ['markdown'],
      parsers: { pdf: 'auto' }, // 'auto' = text-first, OCR fallback
      location: { country: 'BR', languages: ['pt-BR'] },
      skipTlsVerification: true,
    })
    return (result.markdown as string) || ''
  } catch (err) {
    console.warn(`[DeepCrawl] PDF extraction failed for ${pdfUrl}:`, err)
    return ''
  }
}
```

### Autoresearch: PMQ Comparator Core

```typescript
// Source: project PMQ data structure (relatorios_transparencia_merged.json)

interface PmqCriterion {
  codigo: string
  disponibilidade: boolean | null
  atualidade: boolean | null
  serie_historica: boolean | null
  gravacao_de_relatorio: boolean | null
  filtro_de_pesquisa: boolean | null
}

const PMQ_TO_AI_MAP: Record<string, string> = {
  disponibilidade: 'availability',
  atualidade: 'recency',
  serie_historica: 'historical_series',
  gravacao_de_relatorio: 'downloadable_format',
  filtro_de_pesquisa: 'search_filter',
}

function compareSubItems(
  aiResults: Map<string, { itemName: string; score: number }[]>,
  pmqCriteria: PmqCriterion[]
): { total: number; correct: number; pct: number } {
  let total = 0
  let correct = 0

  for (const pmq of pmqCriteria) {
    const aiCriterion = aiResults.get(pmq.codigo)
    if (!aiCriterion) continue

    for (const [pmqField, aiField] of Object.entries(PMQ_TO_AI_MAP)) {
      const pmqValue = pmq[pmqField as keyof PmqCriterion]
      if (pmqValue === null) continue // N/A -- skip

      const aiItem = aiCriterion.find(r => r.itemName === aiField)
      if (!aiItem) continue

      total++
      const aiPass = aiItem.score > 0
      if (aiPass === pmqValue) correct++
    }
  }

  return { total, correct, pct: total > 0 ? (correct / total * 100) : 0 }
}
```

### Autoresearch: program.md Template (modeled on Karpathy's actual program.md)

```markdown
# program.md -- PNTP Autoresearch Agent

## Setup

To set up a new experiment run:

1. **Agree on a run tag**: propose a tag based on today's date (e.g. `mar14`).
   Branch `autoresearch/<tag>` must not already exist.
2. **Create the branch**: `git checkout -b autoresearch/<tag>` from current master.
3. **Read the in-scope files**:
   - `assesi-pntp/src/lib/analysis/ai-verifier.ts` — the file you modify (DIMENSION_INSTRUCTIONS, system prompt)
   - `assesi-pntp/evals/autoresearch/comparator.ts` — fixed evaluation (do not modify)
   - `assesi-pntp/evals/autoresearch/runner.ts` — fixed runner (do not modify)
4. **Verify cache exists**: Check that `assesi-pntp/evals/cache/alto-alegre/` has cached HTML.
   If not, tell the human to run `npx tsx evals/autoresearch/cache-builder.ts`.
5. **Initialize results.tsv**: Create with header row. Baseline recorded after first run.
6. **Confirm and go**.

## Experimentation

Each experiment runs the AI verifier against cached HTML and compares to PMQ ground truth.
Run: `npx tsx evals/autoresearch/runner.ts --municipality alto-alegre`

**What you CAN modify:**
- `ai-verifier.ts` — this is the only file you edit. Specifically:
  - `DIMENSION_INSTRUCTIONS` object (26 dimension-specific instruction strings)
  - System prompt text in `verifyWithAI()`
  - Sub-item instruction text in `buildSubItemInstructions()`
  - JSON schema instructions in the user prompt

**What you CANNOT modify:**
- `comparator.ts` — fixed evaluation. PMQ comparison is the ground truth metric.
- `runner.ts` — fixed runner. Iteration infrastructure is read-only.
- `engine.ts`, `scraper.ts`, `scorer.ts` — pipeline orchestration is frozen.
- Scoring weights (disponibilidade 30%, atualidade 30%, etc.)
- Cartilha `orientacao_verificacao` text (official answer key)
- Auto-pass logic (`downloadable_format`, `search_filter`)
- Function signatures or return types
- Install new packages or add dependencies

**The goal:** Get the highest sub-item accuracy % vs PMQ.
Accuracy = correctSubItems / totalSubItems * 100.

**Simplicity criterion**: All else being equal, simpler prompt text is better.
A small accuracy gain that adds ugly complexity to the prompt is not worth it.
Conversely, simplifying a prompt and getting equal or better results is a great outcome.

## Output format

Runner prints:
```
---
accuracy_pct:     82.5
correct_items:    99
total_items:      120
dims_above_85:    8/13
municipality:     alto-alegre
run_duration_s:   145.2
api_cost_usd:     0.08
```

Extract metric: `grep "^accuracy_pct:" run.log`

## Logging results

Log to `results.tsv` (tab-separated):

```
commit	accuracy_pct	cost_usd	status	description
a1b2c3d	78.3	0.07	keep	baseline
b2c3d4e	82.5	0.08	keep	stricter dim 5 empty-page check
c3d4e5f	81.0	0.07	discard	added date format regex to dim 3
```

## The experiment loop

LOOP FOREVER:

1. Look at git state (current branch/commit)
2. Form hypothesis ("dim 5 gives false positives on empty accordions")
3. Modify `ai-verifier.ts` with the change
4. git commit
5. Run: `npx tsx evals/autoresearch/runner.ts --municipality alto-alegre > run.log 2>&1`
6. Read results: `grep "^accuracy_pct:\|^correct_items:\|^api_cost_usd:" run.log`
7. If grep empty → crash. `tail -n 50 run.log` for error. Fix if simple, skip if not.
8. Record in results.tsv (do NOT commit results.tsv)
9. If accuracy improved by >= 2 sub-items → KEEP (advance branch)
10. If accuracy equal or worse → git reset to previous commit
11. If accuracy >= 90% on Alto Alegre → validate on Bacuri + Godofredo
12. If accuracy >= 85% on ALL 3 municipalities → STOP, report results

**NEVER STOP** unless accuracy target reached or budget exhausted ($5 total).
The human may be away. Continue autonomously.

**Budget tracking**: Each run costs ~$0.05-0.10 (Haiku). At $5 budget = ~50-100 runs.
Track cumulative cost in results.tsv. Stop if total exceeds $5.

**Escalation**:
- After 10 consecutive iterations with < 1% improvement at Level 1 (prompts):
  escalate to Level 2 (analysis logic in scraper.ts scoring thresholds, auto-pass rules)
- After 10 more stalled iterations at Level 2:
  escalate to Level 3 (pipeline — HTML preprocessing, context extraction)
- NEVER modify: scoring weights, cartilha orientacao, function signatures

## Current Baseline
[filled by runner after initial baseline run]
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Regex verification + AI fallback | AI-only verification (no regex) | Plan 04-01, 2026-03-12 | More accurate, no regex false positives/negatives |
| Truncated orientacao (1500 chars) | Full orientacao text (up to 2012 chars) | Plan 04-02, 2026-03-12 | AI has complete context for each criterion |
| Token cap limiting AI calls | All 176 criteria verified by AI | Plan 04-01, 2026-03-12 | Complete coverage |
| Generic evidence text | Personalized parecer per criterion | Plan 04-02, 2026-03-12 | Actionable feedback for municipalities |
| Dimension-level ground truth | Sub-item-level PMQ ground truth | PMQ reports, 2026-03-10 | Enables precise per-criterion accuracy measurement |
| Single-page per criterion | Deep crawl (sub-links + PDFs) | Plan 04-03 (upcoming) | Captures content a human auditor would see |

**Deprecated/outdated:**
- `scoreVerificationItemsRegex()`: Kept exported for backward compat but removed from pipeline (Plan 04-01)
- `apify-fetcher.ts`: Deleted in Phase 2, Firecrawl is sole cloud scraper
- Dimension-level accuracy ranges: Still useful for overall eval, but autoresearch needs criterion-level PMQ data

## Key Codebase Integration Points

### For Plan 03 (Deep Crawling)

| File | Current State | Change Needed |
|------|--------------|---------------|
| `engine.ts` `analyzeCriterion()` | Passes raw pageCache result to verification | Insert deepCrawl() between fetch and verify |
| `firecrawl-fetcher.ts` | Has batch + JS-heavy + single page fetching | Add `fetchLinksFromPage()`, `fetchPdfContent()` |
| `types.ts` `PageFetchResult` | Has html, structuredData | Add `subPages?: { url: string, content: string }[]` to hold merged deep content |
| `ai-verifier.ts` `verifyWithAI()` | Truncates content at 25k chars | May need smarter truncation when deep-crawled content is larger |
| `crawler.ts` | Extracts links from HTML with regex | Can be used for initial sub-link extraction (extractLinks function reusable) |

### For Plan 04 (Autoresearch)

| File | Current State | Change Needed |
|------|--------------|---------------|
| `ai-verifier.ts` `DIMENSION_INSTRUCTIONS` | 26 dimension-specific instruction strings | This is the primary autoresearch target -- agent modifies these |
| `ai-verifier.ts` `verifyWithAI()` | System prompt + user prompt template | System prompt is secondary autoresearch target |
| `evals/run_evals.ts` | Triggers analysis + compares to dimension ranges | Extend pattern for autoresearch runner (cached HTML, PMQ comparison) |
| `evals/lib/comparator.ts` | Compares dimension scores to expected ranges | New comparator needed for sub-item level PMQ comparison |
| `evals/ground_truth.json` | Dimension-level ranges for 3 municipalities | PMQ data (criterion-level) is in relatorios_transparencia_merged.json |

### PMQ Data Structure (relatorios_transparencia_merged.json)

Three municipalities, each with `status_por_criterio` array containing:
- `codigo`: criterion code (e.g., "2.6", "5.1") -- maps directly to engine codes
- `disponibilidade`: true/false -- maps to AI `availability` sub-item
- `atualidade`: true/false/null -- maps to AI `recency` sub-item
- `serie_historica`: true/false/null -- maps to AI `historical_series` sub-item
- `gravacao_de_relatorio`: true/false/null -- maps to AI `downloadable_format` sub-item (auto-passed)
- `filtro_de_pesquisa`: true/false/null -- maps to AI `search_filter` sub-item (auto-passed)
- `observacoes`: explanations for non-conforming items (useful for understanding WHY PMQ marked false)
- `link`: the URL the human evaluator used (useful for validating URL mapping)

**Important:** PMQ only lists criteria that were evaluated. Criteria absent from PMQ have no ground truth. The comparator MUST skip criteria not present in PMQ data.

**Coverage:** Bacuri has ~35 criteria in PMQ, Alto Alegre and Godofredo have similar counts. This provides ~100-150 sub-item comparisons per municipality, or ~300-450 total across all three.

## Scraping Ground Truth Dataset

The user-prepared dataset shared between Plans 03 and 04:

| Component | Format | Purpose |
|-----------|--------|---------|
| Expected sub-links table | JSON/spreadsheet | Per criterion: list of URLs a human auditor would follow |
| Manual screenshots | PNG per page | Visual evidence of what each page shows |

**Usage in Plan 03:** Deep crawler compares found sub-links vs expected sub-links = scraping completude metric.
**Usage in Plan 04:** When AI gets a criterion wrong, the autoresearch agent views the screenshot to understand what the page shows visually, then adjusts the prompt.

## Firecrawl Capabilities Relevant to Plans 03-04

| Capability | API | Notes |
|------------|-----|-------|
| Extract all page links | `scrape({ formats: ['links'] })` | Returns all URLs found on page |
| PDF text extraction | `scrape(pdfUrl, { parsers: { pdf: 'auto' } })` | Text-based + OCR fallback |
| Browser actions | `scrape({ actions: [click, wait, scroll] })` | For JS-heavy sub-pages |
| Crawl sub-pages | `crawl({ maxDiscoveryDepth: 1, includePaths: [...] })` | Alternative to manual link-following |
| Batch scrape | `batchScrape(urls, { ... })` | For fetching multiple sub-links efficiently |
| Screenshots | `scrape({ formats: ['screenshot'] })` | Already captures fullPage screenshots |
| Stealth proxy | `proxy: 'stealth'` | Needed for .gov.br sites |
| BR geolocation | `location: { country: 'BR' }` | Already configured |

**Credit cost considerations:**
- Standard scrape: 1 credit/page
- Scrape with actions: estimated 1 credit/page (actions don't add credits)
- Crawl: 1 credit per discovered page
- PDF scrape: 1 credit
- Deep crawl budget estimate: if each criterion follows ~5 sub-links average, 176 criteria x 5 = 880 additional scrapes per analysis. At Hobby plan (500 credits/month), this exceeds budget. Must be selective about which criteria get deep crawling.

**Recommendation:** Only deep-crawl criteria that are (a) currently failing accuracy and (b) likely to benefit from sub-page content. Start with dims 2 (Institucional), 5 (Convenios), 6 (RH), 9 (Contratos) based on eval history.

## Open Questions

1. **Firecrawl credit budget for deep crawling**
   - What we know: Hobby plan has 500 credits/month. Current analysis uses ~80-100 credits (batch + JS-heavy).
   - What's unclear: How many additional credits will deep crawling consume? Can we stay within Hobby plan or need upgrade?
   - Recommendation: Implement selective deep crawling (only for failing criteria/dimensions) and measure credit usage. Add credit cap per analysis.

2. **PMQ coverage completeness**
   - What we know: PMQ covers ~35 criteria per municipality, focusing on non-conforming items.
   - What's unclear: For criteria NOT in PMQ, are they fully conforming (positive signal) or simply not evaluated (no signal)?
   - Recommendation: Treat criteria absent from PMQ as "no ground truth" and skip in comparator. Use PMQ `observacoes` field for additional context.

3. **Autoresearch stopping criteria**
   - What we know: Target is 90%+ accuracy on Alto Alegre, then validate on Bacuri + Godofredo. Budget: $5.
   - What's unclear: What if accuracy plateaus at 80%? Is that acceptable? When to escalate from Level 1 (prompts) to Level 2 (logic)?
   - Recommendation: Escalate to Level 2 after 10 consecutive iterations with < 1% improvement. Accept 85%+ as "good enough" if Level 2 also plateaus.

4. **Deep crawl content merging strategy**
   - What we know: AI verifier has 25k char limit. Deep crawl may produce far more content.
   - What's unclear: What's the best strategy for merging? Concatenate? Summarize? Prioritize?
   - Recommendation: Concatenate main page + sub-page extracts, prioritized by relevance. Truncate to 25k. Include sub-page count in structured context so AI knows more content exists.

## Sources

### Primary (HIGH confidence)
- Project codebase: `ai-verifier.ts`, `engine.ts`, `crawler.ts`, `firecrawl-fetcher.ts`, `scraper.ts`, `types.ts` -- direct code analysis
- Project PMQ data: `PDFS/relatorios_transparencia_merged.json` -- criterion-level ground truth structure verified
- Project eval framework: `evals/run_evals.ts`, `evals/lib/comparator.ts` -- existing eval infrastructure verified
- Firecrawl SDK: `@mendable/firecrawl-js` ^4.15.4 already in project dependencies

### Secondary (MEDIUM confidence)
- [Firecrawl Advanced Scraping Guide](https://docs.firecrawl.dev/advanced-scraping-guide) -- links format, PDF parsing, actions, crawl endpoint
- [Firecrawl Scrape Endpoint Guide](https://www.firecrawl.dev/blog/mastering-firecrawl-scrape-endpoint) -- link extraction, PDF handling, actions list
- [Firecrawl Crawl Endpoint Guide](https://www.firecrawl.dev/blog/mastering-the-crawl-endpoint-in-firecrawl) -- maxDiscoveryDepth, includePaths
- [Karpathy autoresearch README](https://github.com/karpathy/autoresearch/blob/master/README.md) -- program.md pattern, agent loop, guardrails

### Tertiary (LOW confidence)
- [pdf-parse npm](https://www.npmjs.com/package/pdf-parse) -- v2.4.5, TypeScript support, PDF text extraction
- [unpdf GitHub](https://github.com/unjs/unpdf) -- modern alternative to pdf-parse
- [VentureBeat autoresearch coverage](https://venturebeat.com/technology/andrej-karpathys-new-open-source-autoresearch-lets-you-run-hundreds-of-ai) -- Shopify adaptation details

## Metadata

**Confidence breakdown:**
- Deep crawling architecture: HIGH - based on direct codebase analysis and Firecrawl docs
- Autoresearch pattern: HIGH - Karpathy pattern well-documented, PMQ data structure verified from project files
- Firecrawl link/PDF capabilities: MEDIUM - verified from docs but not yet tested in this project's context
- Credit cost estimates: LOW - based on documentation, needs empirical validation
- pdf-parse fallback: LOW - not yet tested in project, Firecrawl PDF may be sufficient

**Research date:** 2026-03-14
**Valid until:** 2026-03-28 (14 days -- Firecrawl API may add features; PMQ data is fresh as of 2026-03-10)
