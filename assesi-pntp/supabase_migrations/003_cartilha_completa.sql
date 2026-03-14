-- Migration 003: Add new columns from cartilha_pntp_2025_completa.json
-- These columns store authoritative data from the official PNTP 2025 Cartilha (Atricon 3ª Edição)

ALTER TABLE pntp_criteria
  ADD COLUMN IF NOT EXISTS base_legal text,
  ADD COLUMN IF NOT EXISTS orientacao_verificacao text,
  ADD COLUMN IF NOT EXISTS atualidade_detalhe text,
  ADD COLUMN IF NOT EXISTS dimension_numero integer;
