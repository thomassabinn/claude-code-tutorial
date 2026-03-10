# PNTP 2025 Criteria Reference

## Source Data

The criteria are defined in `pntp_2025_criteria_seed.json` at the project root. This file contains all 103 criteria and is used to seed the `pntp_criteria` database table.

## Structure (103 criteria)

Each criterion has:
- `code` -- unique identifier (e.g., "1.1", "13.5")
- `description` -- what the criterion checks
- `classification` -- essential | mandatory | recommended
- `dimension` -- one of 20 thematic dimensions
- `criterion_weight` -- 2.0 (essential), 1.5 (mandatory), 1.0 (recommended)
- `dimension_weight` -- weight of the parent dimension
- `applies_to` -- executive | legislative | both
- `requires_pdf` -- boolean, whether AI/OCR is needed
- `verification_items` -- JSONB array of 5 sub-items to check
- `cartilha_page`, `cartilha_section` -- reference to official PNTP guide
- `video_tutorial_url`, `fix_instruction` -- help resources for municipal managers
- `is_screenshottable` -- boolean, 20 criteria flagged for visual evidence
- `screenshot_selector` -- CSS selector for automated capture
- `screenshot_target` -- 'homepage' | 'portal' | 'specific_page'

## How Fields Drive Engine Behavior

- **`applies_to`**: Filters which criteria are evaluated based on the municipality's `entity_type` (executive vs legislative)
- **`requires_pdf`**: When true, the engine routes this criterion through the AI Analyzer (`ai-analyzer.ts`) using Claude Haiku for PDF reading/OCR instead of standard HTML scraping
- **`is_screenshottable`**: When true (and screenshot mode enabled), the engine captures visual evidence for failed criteria using the CSS selector in `screenshot_selector`

## Distribution

- 11 essential (weight 2.0)
- 69 mandatory (weight 1.5)
- 23 recommended (weight 1.0)
- 16 require PDF analysis
- 20 are screenshottable
