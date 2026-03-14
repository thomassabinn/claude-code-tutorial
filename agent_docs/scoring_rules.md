# PNTP 2025 Scoring Rules

## Criteria Overview

- **103 total criteria** across 20 dimensions
- **11 essential** (criterion_weight 2.0) — must-have items
- **69 mandatory** (criterion_weight 1.5) — required items
- **23 recommended** (criterion_weight 1.0) — bonus items
- **16 require PDF** analysis (AI/OCR via Claude Haiku)

## Verification Sub-Items (per criterion)

### PNTP Standard Weights (from Atricon documentation)

| Sub-item | Standard Weight |
|----------|----------------|
| `availability` (disponibilidade) | 30% (0.3) |
| `recency` (atualidade) | 30% (0.3) |
| `historical_series` (série histórica) | 20% (0.2) |
| `downloadable_format` (gravação de relatório) | 10% (0.1) |
| `search_filter` (filtro de pesquisa) | 10% (0.1) |

When one or more items are N/A for a criterion, the scorer normalizes by `totalWeight` (proportional redistribution).

### Engine Weight Presets (matches PNTP standard)

| Preset | Weights | Used by |
|--------|---------|---------|
| `_ALL_5` | 0.3/0.3/0.2/0.1/0.1 | 3.x, 4.x, 5.x, 6.x, 7.1, 8.x, 9.x, 20.x |
| `_AVAIL` | availability: 1.0 | 1.x, 11.4, 11.7-11.10, 12.4, 13.x, 15.x |
| `_AV_RE` | availability: 0.5, recency: 0.5 | 2.1-2.5, 8.6, 11.1-11.3, 11.5-11.6, 12.x, 14.x, 16-19.x |
| `_NO_HS` | 0.3/0.3/0.1/0.1 (no historical_series) | 6.6, 10.x, 20.5 |
| `_NO_DL` | 0.3/0.3/0.2/0.1 (no downloadable_format) | 2.6-2.9, 7.2, 8.4-8.5 |

### Cascade Rule: Unavailable = All Fail

**PNTP rule:** If `disponibilidade` (availability) = 0 for a criterion, ALL other sub-items automatically score 0. No further verification needed.

- Page doesn't load (status=0, error, 4xx+, <200 chars) → ALL items = 0 immediately (no AI call)
- Page loads but AI/regex says availability=0 → ALL items cascade to 0 (including auto-pass)
- Auto-pass for `downloadable_format` + `search_filter` only applies when availability=true

## Criterion Status Logic

### Current Implementation (`scorer.ts`)

```
conforme:       every(sub-item score >= 1)  — ALL sub-items must pass
nao_conforme:   any sub-item fails
nao_encontrado: no URL mapped
```

### PNTP Documentation Says

```
conforme:       score >= 0.7
parcial:        score >= 0.3
nao_conforme:   score < 0.3
```

These are **inconsistent**. The engine requires ALL sub-items to pass (strictest), but PNTP docs say conforme at score >= 0.7 (allows 1 failed sub-item with standard weights).

## Dimension & Overall Scoring

### Current Implementation

- **Per-dimension** = weighted average of `c.score` (continuous 0-1) × criterion_weight × 100
- **Overall** = weighted average of dimension scores × dimension_weight
- Uses partial credit: a criterion scoring 0.8 contributes 80% even if nao_conforme

### Scoring Model Investigation (2026-03-10)

Three approaches were tested:

| Approach | Overall | Dims in range | Problem |
|----------|---------|---------------|---------|
| **Baseline** (partial credit) | 74.6% | 9/13 | 4 dimensions overcredited |
| **Binary dimension** (conforme=1, else=0) | 36.0% | 7/13 | Too harsh — all nao_conforme get 0 |
| **Binary + score>=0.7 threshold** | 58.8% | 7/13 | Unstable — AI nondeterminism causes 0%↔100% swings |

**Conclusion:** Partial credit (baseline) gives best overall accuracy. The 4 out-of-range dimensions are caused by AI overcrediting sub-items for pages with thin/no content, not the scoring formula itself.

## Seal Thresholds

| Selo | Min Score | Extra Requirement |
|------|-----------|-------------------|
| Diamante | >= 90 | All 11 essentials conforme |
| Ouro | >= 70 | All 11 essentials conforme |
| Prata | >= 50 | >= 8 essentials conforme |
| Bronze | >= 30 | — |
| Inexistente | < 30 | — |

## Implementation

- Scoring algorithm: `src/lib/analysis/scorer.ts`
- Verification items map: `CRITERION_VERIFICATION_ITEMS` in `src/lib/analysis/scraper.ts`
- Results stored in: `analysis_criteria_results` and `analysis_verification_scores` tables
- Criteria source data: `pntp_2025_criteria_seed.json` at project root
