-- Migration: add parecer column to analysis_criteria_results
-- Stores AI-generated assessment text per criterion.
-- Non-conforme/revisao_pendente get 3-5 sentence description.
-- Conforme criteria get "Em conformidade."

ALTER TABLE analysis_criteria_results
ADD COLUMN IF NOT EXISTS parecer TEXT;

COMMENT ON COLUMN analysis_criteria_results.parecer IS
  'AI-generated assessment text per criterion. Non-conforme/revisao_pendente get 3-5 sentence description. Conforme get Em conformidade.';
