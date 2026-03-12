# Technology Stack — Engine v3.1 Accuracy Milestone

**Project:** Assesi PNTP
**Researched:** 2026-03-12
**Scope:** Stack additions/changes for Firecrawl-only scraping, SCPIWEB JS rendering, screenshot annotation, and precision AI verification

## Recommended Stack Changes

### Firecrawl SDK (KEEP, configure advanced features)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `@mendable/firecrawl-js` | ^4.15.4 (already installed) | Cloud scraping, JS rendering, screenshots | Already in use. Supports actions (wait, click, scroll) for SCPIWEB sites. Returns markdown natively. |

**No version change needed** -- the project already has `@mendable/firecrawl-js@^4.15.4` which is the latest.

#### Advanced Features to Leverage (already available in current SDK)

**Actions** (for SCPIWEB JS-rendered pages):
```typescript
// Actions supported in scrapeUrl() -- NOT in batchScrape()
const result = await firecrawl.scrapeUrl(url, {
  formats: ['markdown', 'html', 'screenshot'],
  actions: [
    { type: 'wait', milliseconds: 3000 },           // Wait for JS
    { type: 'wait', selector: 'table tbody tr' },     // Wait for data table
    { type: 'scroll', direction: 'down' },            // Trigger lazy load
    { type: 'wait', milliseconds: 1000 },             // Stabilize
    { type: 'screenshot', fullPage: true, quality: 80 }
  ],
  waitFor: 2000,  // Extra ms before scraping, on top of smart-wait
});
```

**Action types:**
- `wait` -- by milliseconds (fixed delay) OR selector (wait until visible, 30s timeout)
- `click` -- CSS selector, optional `all: true` for multiple elements
- `scroll` -- direction ('up'|'down'), optional selector for specific element
- `write` -- text into focused field (must follow a click action)
- `press` -- keyboard key ('Enter', 'Tab', etc.)
- `screenshot` -- fullPage, quality (0-100), viewport (max 7680x4320)

**Constraints:**
- Max 50 actions per request
- Combined wait time across all actions + waitFor must not exceed 60 seconds
- Actions NOT supported in batch scrape -- only in single `scrapeUrl()`
- Screenshot URLs expire after 24 hours

**CRITICAL FINDING: Batch scrape does NOT support actions.** This means SCPIWEB URLs (which need JS rendering with wait/scroll actions) must be fetched individually via `scrapeUrl()`, not through `batchScrape()`. The engine must split URLs into two groups: (1) standard pages via batch, (2) JS-heavy pages via individual scrape with actions.

#### Screenshot Handling

Screenshots are returned as **temporary URLs** (hosted on Firecrawl's Supabase storage), expiring after 24 hours. For persistence:
- Download the screenshot immediately after scraping
- Store in project's own Supabase Storage bucket
- Reference the permanent URL in analysis results

### Apify Removal

| Package | Action | Reason |
|---------|--------|--------|
| `apify-client` | **REMOVE** from dependencies | Firecrawl replaces all Apify functionality. Apify costs more, requires custom pageFunction, and doesn't return markdown natively. |
| `playwright-core` | **REMOVE** from dependencies | Was browser-fetcher fallback. Firecrawl handles JS rendering in cloud. |
| `@sparticuz/chromium` | **REMOVE** from dependencies | Lambda Chromium binary, only needed for Playwright. |

**Files to modify:**

| File | Change |
|------|--------|
| `src/lib/analysis/apify-fetcher.ts` | **DELETE** entirely |
| `src/lib/analysis/browser-fetcher.ts` | **DELETE** entirely (Firecrawl replaces local Playwright) |
| `src/lib/analysis/engine.ts` | Remove Apify branch, remove browser-fetcher imports, simplify to Firecrawl-only with HTTP fallback |
| `src/lib/analysis/ai-verifier.ts` | Remove `getApifyData` import, keep `getFirecrawlData` |
| `src/lib/analysis/scraper.ts` | Remove `needsBrowserFetch` + `fetchPageWithBrowser` imports |
| `src/app/dashboard/settings/system/system-client.tsx` | Remove APIFY_TOKEN status display |
| `src/app/dashboard/settings/system/page.tsx` | Remove APIFY_TOKEN reference |
| `src/app/dashboard/settings/api-keys/api-keys-client.tsx` | Remove Apify key management |
| `package.json` | Remove `apify-client`, `playwright-core`, `@sparticuz/chromium` |

**Bundle size savings:** ~15MB+ (Chromium binary alone is ~50MB compressed, playwright-core is ~3MB, apify-client ~1MB).

### Screenshot Annotation (DEFER -- not needed for v3.1)

| Technology | Version | Purpose | When to Add |
|------------|---------|---------|-------------|
| None needed now | -- | -- | Screenshot capture via Firecrawl is sufficient for v3.1. Annotation (drawing boxes, highlights on screenshots) is a future milestone feature. |

**Rationale for deferring:** The v3.1 milestone focuses on accuracy. Screenshots serve as evidence/proof, not as annotated reports. When annotation is needed later, the recommended approach is:

- **Server-side:** Use `sharp` (already common in Next.js ecosystem) for basic overlays (boxes, text) on PNG screenshots
- **Client-side:** Use `Konva.js` or `fabric.js` for interactive annotation in the browser
- Do NOT add these now -- they are unnecessary complexity for the accuracy milestone

### AI Verification Prompt Architecture (NO new packages)

No new libraries needed. The "Prompt Matador" architecture in `ai-verifier.ts` is already well-structured with:
- Per-dimension instructions (`DIMENSION_INSTRUCTIONS` record)
- Per-sub-item structured prompts
- 25k char content limit
- Zod schema validation for AI responses

**What changes (code, not packages):**
- Feed Firecrawl's native markdown to AI instead of stripped HTML (cleaner, more accurate)
- Use `orientacao_verificacao` from cartilha (already in DB) as additional context per criterion
- Add structured data context (tables, download links, dates) from Firecrawl's extraction

### Supporting Libraries (NO additions needed)

The existing stack already covers all v3.1 needs:

| Existing Library | v3.1 Use |
|-----------------|----------|
| `zod` (^4.3.6) | AI response validation (already used in `ai-schemas.ts`) |
| `@supabase/supabase-js` | Screenshot storage in Supabase Storage bucket |
| `exceljs` + `@react-pdf/renderer` | Report generation with screenshot evidence |

## Alternatives Considered

| Category | Recommended | Alternative | Why Not |
|----------|-------------|-------------|---------|
| JS scraping | Firecrawl (cloud) | Playwright local | Firecrawl handles JS in cloud, no binary deployment issues, Vercel-compatible |
| JS scraping | Firecrawl (cloud) | Apify | More expensive, requires custom pageFunction, no native markdown, over-engineered for this use case |
| Screenshot annotation | Defer (sharp later) | Annotorious, marker.js, fabric.js | Not needed for accuracy milestone, adds complexity |
| AI verification | Claude Haiku (existing) | GPT-4o-mini | Already integrated, temperature=0 gives consistent results, switching adds risk |
| Batch + actions | Split strategy (batch + individual) | All individual scrapeUrl | Batch is 10x more efficient for standard pages, only SCPIWEB needs actions |

## Firecrawl Cost Analysis

| Plan | Credits/month | Cost | Pages/analysis | Analyses/month |
|------|--------------|------|----------------|----------------|
| Hobby | 3,000 | $16/mo | ~80 URLs | ~37 |
| Standard | 100,000 | $83/mo | ~80 URLs | ~1,250 |

- Standard scrape: 1 credit/page
- Actions scrape (SCPIWEB): 1 credit/page (actions don't add credits based on docs, only browser-minute billing at 2 credits/min if using the "Browser" product)
- Screenshot: included in scrape credit (no extra cost)
- Hobby plan is sufficient for development and small-scale production

## New Fetcher Architecture

```
Engine v3.1 Fetch Pipeline:

  All URLs ──> Classify ──> Standard URLs ──> Firecrawl batchScrape()
                  |                              (markdown + html + screenshot)
                  |
                  └──> JS-Heavy URLs ──> Firecrawl scrapeUrl() with actions
                         (SCPIWEB,          (wait for selectors, scroll, screenshot)
                          IP:port,
                          e-Cidade, etc.)

  Failed URLs ──> HTTP fetch fallback (fetch API, no browser)
```

**JS-heavy URL detection:** Reuse the patterns from `browser-fetcher.ts` (`JS_HEAVY_PATTERNS` array: scpiweb, IP addresses, e-cidade, betha, fiorilli, etc.) but move them into a utility function in the Firecrawl fetcher.

**SCPIWEB-specific actions:**
```typescript
const SCPIWEB_ACTIONS = [
  { type: 'wait', milliseconds: 3000 },
  { type: 'wait', selector: 'table tbody tr, .grid-row, .data-row, #gridview' },
  { type: 'scroll', direction: 'down' },
  { type: 'wait', milliseconds: 2000 },
  { type: 'screenshot', fullPage: true, quality: 75 },
];
```

## Installation Changes

```bash
# Remove Apify + Playwright
npm uninstall apify-client playwright-core @sparticuz/chromium

# No new packages needed -- @mendable/firecrawl-js already installed
```

## Confidence Assessment

| Finding | Confidence | Source |
|---------|------------|--------|
| Firecrawl actions API (wait, click, scroll) | HIGH | Official docs (docs.firecrawl.dev/advanced-scraping-guide) |
| Batch scrape does NOT support actions | HIGH | Official docs (docs.firecrawl.dev/features/scrape) |
| Screenshot URLs expire after 24h | HIGH | Official docs |
| @mendable/firecrawl-js 4.15.4 is latest | HIGH | npm registry |
| Actions don't cost extra credits | MEDIUM | Pricing page shows 1 credit/page for scrape, no action multiplier mentioned. "Browser" product is separate at 2 credits/min. Needs validation. |
| JS rendering cost multiplier | LOW | One third-party source claimed 5x multiplier for JS rendering, but official pricing page does not confirm this. Test with a few SCPIWEB URLs to verify actual credit consumption. |
| Sharp for server-side annotation | MEDIUM | Well-known Next.js pattern, but not verified for this specific use case |

## Sources

- [Firecrawl Advanced Scraping Guide](https://docs.firecrawl.dev/advanced-scraping-guide) -- Actions API, constraints, examples
- [Firecrawl Scrape Features](https://docs.firecrawl.dev/features/scrape) -- Screenshot format, batch limitations
- [Firecrawl Pricing](https://www.firecrawl.dev/pricing) -- Credit costs, plan limits
- [Firecrawl npm package](https://www.npmjs.com/package/@mendable/firecrawl-js) -- Version 4.15.4
- [Firecrawl SPA scraping](https://www.firecrawl.dev/glossary/web-scraping-apis/best-way-to-scrape-single-page-applications-spas) -- JS rendering approach
- [Firecrawl Batch Scrape announcement](https://www.firecrawl.dev/blog/launch-week-ii-day-1-introducing-batch-scrape-endpoint) -- Batch capabilities
