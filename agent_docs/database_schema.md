# Database Schema (21 Tables)

Supabase PostgreSQL (sa-east-1). RLS enabled on all tables except caches.

## Identity & Access

- **profiles** — `id` (FK→auth.users), `full_name`, `role` (super_admin|analyst|municipal_manager), `avatar_url`; auto-created via trigger `on_auth_user_created` (SECURITY DEFINER + SET search_path = public)
- **municipality_members** — links users to municipalities; `role`: analyst | manager

## Core Data

- **municipalities** — `name`, `entity_type` (executive|legislative), `state_code`, `ibge_code`, `portal_url`, `population`, `current_score`, `current_seal`, `last_analysis_id`
- **pntp_criteria** — 103 rows; `code`, `description`, `classification` (essential|mandatory|recommended), `dimension`, `criterion_weight`, `dimension_weight`, `applies_to`, `requires_pdf`, `verification_items` (JSONB), `cartilha_page`, `cartilha_section`, `video_tutorial_url`, `fix_instruction`, `is_screenshottable`, `screenshot_selector`, `screenshot_target`
- **url_dictionaries** — maps URLs to criteria per municipality; `mapped_method` (manual|auto)

## Analysis Engine

- **analyses** — `municipality_id`, `status` (running|completed|failed), `progress` (JSONB), `overall_score`, `seal`, `dimension_scores` (JSONB), `engine_version`, AI token tracking, timing fields
- **analysis_criteria_results** — per-criterion: `score`, `status`, `source_url`, `evidence_notes`, `found_via`
- **analysis_verification_scores** — per-criterion: `availability`, `recency`, `historical_series`, `downloadable_format`, `search_filter`
- **analysis_screenshots** — Phase 2: `screenshot_url`, `annotation_type`, `annotation_data`, `page_url`

## Kanban Board

- **criteria_fix_cards** — `status`: pending → in_progress → fixed → verified; auto-created for failed/partial/not-found criteria
- **card_comments** — threaded comments on fix cards
- **card_activity** — audit log of board movements

## Communication

- **messages** — thread-based per municipality (Realtime enabled)
- **notifications** — in-app with `type`, `link`, `read` (Realtime enabled)

## Reports & Cache

- **reports** — generated report storage (scaffolded)
- **cost_logs** — AI cost tracking (scaffolded)
- **cached_pages** — fetched HTML (no RLS, used by engine)
- **cached_pdfs** — fetched PDFs (no RLS, used by engine)

## Key Database Config

- **RLS**: enabled on all tables except `cached_pages`, `cached_pdfs`
- **Realtime**: enabled on `analyses`, `messages`, `notifications`, `criteria_fix_cards`, `card_comments`
- **Trigger**: `on_auth_user_created` → auto-creates `profiles` row
- **Three Supabase clients**: `client.ts` (browser/anon), `server.ts` (server/anon+cookies), `admin.ts` (service role — bypasses RLS for engine writes)
