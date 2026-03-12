-- Add structured_data JSONB column to cached_pages
-- Stores tables, dates, download links, and clean text extracted by cloud scrapers
-- so structured data survives cache round-trips without Object.defineProperty hacks
ALTER TABLE cached_pages ADD COLUMN IF NOT EXISTS structured_data JSONB DEFAULT NULL;
