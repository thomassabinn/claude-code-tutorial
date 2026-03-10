-- ============================================
-- Migration: Update verification_items per criterion
-- ============================================
-- Sets each criterion's required sub-items based on the PNTP cartilha.
-- Sub-item names: availability, recency, historical_series, downloadable_format, search_filter
-- Weights are distributed equally among required items (sum = 1.0).
-- Criteria 1.1-1.4 are auto-passed in the engine so their items are minimal.

-- ── Criteria 1.1-1.4: Auto-pass (engine handles, minimal items as fallback)
UPDATE pntp_criteria SET verification_items = '{"availability": 1.0}'::jsonb
WHERE code IN ('1.1', '1.2', '1.3', '1.4');

-- ── Dimension: Informacoes Institucionais (2.x)
-- Most need availability + recency; some also need historical_series, search_filter
UPDATE pntp_criteria SET verification_items = '{"availability": 0.5, "recency": 0.5}'::jsonb
WHERE code IN ('2.1', '2.2', '2.3', '2.4', '2.5');

UPDATE pntp_criteria SET verification_items = '{"availability": 0.25, "recency": 0.25, "historical_series": 0.25, "search_filter": 0.25}'::jsonb
WHERE code IN ('2.6', '2.7', '2.8');

-- ── Dimension: Receita (3.x) — all 5 sub-items
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '3.%';

-- ── Dimension: Despesa (4.x) — all 5 sub-items
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '4.%';

-- ── Dimension: Convenios e Transferencias (5.x) — all 5 sub-items
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '5.%';

-- ── Dimension: Recursos Humanos (6.x) — most need all 5
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '6.%';

-- 6.6 exception: no historical_series per PMQ
UPDATE pntp_criteria SET verification_items = '{"availability": 0.25, "recency": 0.25, "downloadable_format": 0.25, "search_filter": 0.25}'::jsonb
WHERE code = '6.6';

-- ── Dimension: Diarias (7.x) — all 5 sub-items
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '7.%';

-- 7.2 exception: no downloadable_format per PMQ
UPDATE pntp_criteria SET verification_items = '{"availability": 0.25, "recency": 0.25, "historical_series": 0.25, "search_filter": 0.25}'::jsonb
WHERE code = '7.2';

-- ── Dimension: Licitacoes (8.x) — most need all 5
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '8.%';

-- 8.4, 8.5 exceptions: no downloadable_format per PMQ
UPDATE pntp_criteria SET verification_items = '{"availability": 0.25, "recency": 0.25, "historical_series": 0.25, "search_filter": 0.25}'::jsonb
WHERE code IN ('8.4', '8.5');

-- 8.6 exception: only availability + recency
UPDATE pntp_criteria SET verification_items = '{"availability": 0.5, "recency": 0.5}'::jsonb
WHERE code = '8.6';

-- ── Dimension: Contratos (9.x) — all 5 sub-items
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '9.%';

-- ── Dimension: Obras (10.x) — no historical_series per PMQ
UPDATE pntp_criteria SET verification_items = '{"availability": 0.25, "recency": 0.25, "downloadable_format": 0.25, "search_filter": 0.25}'::jsonb
WHERE code LIKE '10.%';

-- 10.2, 10.3 may have different items but default to same pattern

-- ── Dimension: Planejamento e Prestacao de Contas (11.x) — mostly availability only
UPDATE pntp_criteria SET verification_items = '{"availability": 1.0}'::jsonb
WHERE code LIKE '11.%';

-- 11.1-11.3, 11.5, 11.6 need availability + recency (published documents)
UPDATE pntp_criteria SET verification_items = '{"availability": 0.5, "recency": 0.5}'::jsonb
WHERE code IN ('11.1', '11.2', '11.3', '11.5', '11.6');

-- ── Dimension: SIC (12.x) — mostly availability only
UPDATE pntp_criteria SET verification_items = '{"availability": 0.5, "recency": 0.5}'::jsonb
WHERE code LIKE '12.%';

-- 12.4 (e-SIC simplicity) — only availability
UPDATE pntp_criteria SET verification_items = '{"availability": 1.0}'::jsonb
WHERE code = '12.4';

-- ── Dimension: Acessibilidade (13.x) — only availability
UPDATE pntp_criteria SET verification_items = '{"availability": 1.0}'::jsonb
WHERE code LIKE '13.%';

-- ── Dimension: Ouvidoria (14.x) — availability + recency
UPDATE pntp_criteria SET verification_items = '{"availability": 0.5, "recency": 0.5}'::jsonb
WHERE code LIKE '14.%';

-- ── Dimension: LGPD e Governo Digital (15.x) — mostly availability
UPDATE pntp_criteria SET verification_items = '{"availability": 1.0}'::jsonb
WHERE code LIKE '15.%';

-- ── Dimension: Informacoes Prioritarias / other dimensions (16.x-19.x)
UPDATE pntp_criteria SET verification_items = '{"availability": 0.5, "recency": 0.5}'::jsonb
WHERE code LIKE '16.%' OR code LIKE '17.%' OR code LIKE '18.%' OR code LIKE '19.%';

-- ── Dimension: Atividades Finalisticas - Poder Legislativo (20.x)
UPDATE pntp_criteria SET verification_items = '{"availability": 0.2, "recency": 0.2, "historical_series": 0.2, "downloadable_format": 0.2, "search_filter": 0.2}'::jsonb
WHERE code LIKE '20.%';

-- 20.5 exception: no historical_series per PMQ
UPDATE pntp_criteria SET verification_items = '{"availability": 0.25, "recency": 0.25, "downloadable_format": 0.25, "search_filter": 0.25}'::jsonb
WHERE code = '20.5';
