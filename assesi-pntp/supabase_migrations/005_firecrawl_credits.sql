-- Add Firecrawl credit tracking to analyses table
ALTER TABLE analyses
  ADD COLUMN IF NOT EXISTS firecrawl_credits_used integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS firecrawl_credits_breakdown jsonb DEFAULT '{}';
-- breakdown: { "batch": N, "js_heavy": N, "http_fallback": N }
