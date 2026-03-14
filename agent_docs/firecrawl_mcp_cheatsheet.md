# Firecrawl MCP Server — Cheat Sheet

> Quick reference for all Firecrawl MCP tools available in this project.
> MCP server name: `firecrawl` | API key stored in `assesi-pntp/.env.local`

---

## Tool Overview

| Tool | Purpose | When to Use |
|------|---------|-------------|
| `firecrawl_scrape` | Scrape a single URL | Know the exact page, need clean content |
| `firecrawl_batch_scrape` | Scrape multiple URLs in parallel | Have a list of URLs, need bulk extraction |
| `firecrawl_map` | Discover all URLs on a site | Need to find pages before scraping |
| `firecrawl_crawl` | Crawl entire site sections | Need comprehensive multi-page extraction |
| `firecrawl_search` | Web search | Find relevant URLs/info across the web |
| `firecrawl_agent` | Multi-source research | Complex research goals across unknown sources |
| `firecrawl_browser` | Interactive browser automation | JS-heavy pages, forms, login flows |

---

## 1. `firecrawl_scrape` — Single Page Scrape

Scrape content from a single URL with advanced options.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | string | Yes | Target URL to scrape |
| `formats` | array | No | Output formats: `"markdown"`, `"json"`, `"branding"` |
| `onlyMainContent` | boolean | No | Extract only main content (strips nav, footer, etc.) |
| `prompt` | string | No | Custom extraction instruction (use with `"json"` format) |
| `schema` | object | No | JSON schema defining the structure to extract |

### Best For
- Getting clean markdown from a known page
- Structured data extraction with JSON schema
- Brand identity analysis (logos, colors, fonts) via `"branding"` format

### Tips
- Default format is `"markdown"` — best for AI consumption
- Use `onlyMainContent: true` to reduce noise from headers/footers/sidebars
- Combine `formats: ["json"]` + `prompt` + `schema` for structured extraction (e.g., extracting product prices, table data)

---

## 2. `firecrawl_batch_scrape` — Multi-URL Parallel Scrape

Scrape multiple URLs efficiently with built-in rate limiting and parallel processing.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `urls` | array | Yes | List of URLs to scrape |
| `formats` | array | No | Output formats: `"markdown"`, `"json"`, `"branding"` |
| `onlyMainContent` | boolean | No | Extract only main content |
| `schema` | object | No | JSON schema for structured extraction |

### Best For
- Scraping 5-50 known URLs at once
- Bulk content collection with consistent formatting
- Parallel processing (faster than sequential `firecrawl_scrape` calls)

### Tips
- More efficient than calling `firecrawl_scrape` in a loop
- Each URL counts as 1 credit on free plan (500 total)
- Use `onlyMainContent: true` to keep results focused

---

## 3. `firecrawl_map` — URL Discovery

Discover all URLs on a website. Returns a sitemap-like list without scraping content.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | string | Yes | Starting domain or page URL |
| `search` | string | No | Filter query to match specific URLs |

### Best For
- Discovering site structure before scraping
- Finding specific pages (e.g., "transparência", "licitações")
- Building a URL list to feed into `firecrawl_batch_scrape`

### Tips
- Use `search` to filter results (e.g., `search: "contrato"` to find contract pages)
- Run this FIRST, then batch scrape the relevant URLs
- Great for Assesi — discover all transparency-related pages on a municipal portal

---

## 4. `firecrawl_crawl` — Multi-Page Crawl

Crawl and extract content from multiple pages starting from a URL, following links.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `url` | string | Yes | Starting URL for the crawl |
| `limit` | number | No | Maximum number of pages to crawl |
| `formats` | array | No | Output formats |

### Best For
- Comprehensive site analysis
- Extracting all pages under a specific section
- When you don't know exact URLs but know the starting point

### Tips
- **Always set a `limit`** — crawling without limits can consume many credits
- Start with `limit: 10` and increase if needed
- Each crawled page = 1 credit

---

## 5. `firecrawl_search` — Web Search

Search the web and get scraped results.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `query` | string | Yes | Search query |
| `limit` | number | No | Number of results to return |

### Best For
- Finding relevant websites/pages before scraping
- General web research
- Discovering municipal portal URLs

### Tips
- Use specific queries for better results (e.g., `"portal transparência prefeitura bacuri maranhão"`)
- Follow up with `firecrawl_scrape` on the best results

---

## 6. `firecrawl_agent` — AI Research Agent

Complex multi-source research that autonomously finds, scrapes, and synthesizes information.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `goal` | string | Yes | Research objective in natural language |
| `max_iterations` | number | No | Maximum research steps |

### Best For
- Complex research across multiple unknown sources
- When you don't know which sites to check
- Synthesizing information from various pages

### Tips
- Write clear, specific goals
- Set `max_iterations` to control credit usage
- Most expensive tool — use when simpler tools aren't enough

---

## 7. `firecrawl_browser` — Interactive Browser

Interactive multi-step browser automation with live sessions. Handles JavaScript rendering, form filling, and clicking.

### Parameters

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `actions` | array | Yes | List of browser actions to execute |
| `sessionId` | string | No | Session ID for persistent browser sessions |

### Action Types
- **navigate** — Go to a URL
- **click** — Click an element (CSS selector)
- **type** — Type text into an input field
- **wait** — Wait for element/condition
- **screenshot** — Take a screenshot

### Best For
- JavaScript-heavy pages that don't render with simple scraping
- Pages behind login forms
- Interactive content (dropdowns, tabs, pagination)
- Taking screenshots of specific pages

### Tips
- Use `sessionId` to maintain state across multiple calls (e.g., login then navigate)
- Great for SCPIWEB and other JS-rendered municipal portals

---

## Common Workflows

### Workflow 1: Discover & Scrape a Municipal Portal
```
1. firecrawl_map(url: "example.gov.br")           → get all URLs
2. Filter URLs for transparency-related pages
3. firecrawl_batch_scrape(urls: [...filtered])     → get content
```

### Workflow 2: Structured Data Extraction
```
1. firecrawl_scrape(
     url: "...",
     formats: ["json"],
     prompt: "Extract all contract details",
     schema: { contracts: [{ number, value, vendor, date }] }
   )
```

### Workflow 3: Research Unknown Topic
```
1. firecrawl_search(query: "...")                  → find relevant pages
2. firecrawl_scrape(url: best_result)              → get detailed content
```

### Workflow 4: JS-Heavy Portal
```
1. firecrawl_browser(actions: [
     { type: "navigate", url: "..." },
     { type: "wait", selector: "#content" },
     { type: "screenshot" }
   ])
```

---

## Credit Usage (Free Plan: 500 pages)

| Tool | Credits Per Call |
|------|----------------|
| `firecrawl_scrape` | 1 per page |
| `firecrawl_batch_scrape` | 1 per URL in batch |
| `firecrawl_map` | 1 |
| `firecrawl_crawl` | 1 per page crawled |
| `firecrawl_search` | 1 per search |
| `firecrawl_agent` | Varies (multiple pages) |
| `firecrawl_browser` | 5 per session |

---

## Environment

```env
# In assesi-pntp/.env.local
FIRECRAWL_API_KEY=fc-xxx
```

MCP server configured in `.claude.json` — auto-starts with Claude Code sessions.
