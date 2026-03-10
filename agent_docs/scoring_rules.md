# PNTP 2025 Scoring Rules

## Criteria Overview

- **103 total criteria** across 20 dimensions
- **11 essential** (criterion_weight 2.0) — must-have items
- **69 mandatory** (criterion_weight 1.5) — required items
- **23 recommended** (criterion_weight 1.0) — bonus items
- **16 require PDF** analysis (AI/OCR via Claude Haiku)

## Verification Sub-Items (per criterion)

| Sub-item | Weight |
|----------|--------|
| `availability` | 0.3 |
| `recency` | 0.3 |
| `historical_series` | 0.2 |
| `downloadable_format` | 0.1 |
| `search_filter` | 0.1 |

**Per-criterion score** = sum of (sub-item_weight × sub-item_result), range 0–1

## Criterion Status Thresholds

| Score | Status |
|-------|--------|
| >= 0.7 | `conforme` |
| >= 0.3 | `parcial` |
| < 0.3 | `nao_conforme` |

## Dimension & Overall Score

- **Per-dimension score** = weighted average of criteria scores × 100 (using criterion_weight)
- **Overall score** = weighted average of dimension scores (using dimension_weight)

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
- Results stored in: `analysis_criteria_results` and `analysis_verification_scores` tables
- Criteria source data: `pntp_2025_criteria_seed.json` at project root
