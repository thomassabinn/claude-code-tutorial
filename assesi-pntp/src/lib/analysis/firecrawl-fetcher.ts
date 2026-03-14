// ============================================
// Analysis Engine — Firecrawl Cloud Scraping
// ============================================
// Primary cloud scraper: simpler API, predictable pricing (1 credit/page),
// returns markdown + screenshots. Falls back to HTTP if FIRECRAWL_API_KEY not set.

import FirecrawlApp from '@mendable/firecrawl-js'
import type { PageFetchResult } from './types'

const FIRECRAWL_BATCH_SIZE = 80
const FIRECRAWL_POLL_INTERVAL = 2000 // ms

// JS-heavy portal systems that require actions (wait + scroll) to render content
const JS_HEAVY_PATTERNS = /scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i

/** BR geolocation for all Firecrawl requests — ensures pages render in pt-BR */
export const BR_LOCATION: { country: string; languages: string[] } = { country: 'BR', languages: ['pt-BR'] }

/**
 * Check if a URL belongs to a known JS-heavy portal system.
 * These portals require extended wait times and scroll actions to render data tables.
 * Matches known system names in URL AND IP:port patterns (common for SCPIWEB installs).
 */
export function isJsHeavyUrl(url: string): boolean {
  // Check known JS-heavy system patterns in URL path/hostname
  if (JS_HEAVY_PATTERNS.test(url)) {
    return true
  }

  // Check IP:port pattern (common for SCPIWEB and similar self-hosted systems)
  try {
    const parsed = new URL(url)
    const isIpAddress = /^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)
    if (isIpAddress && parsed.port) {
      return true
    }
  } catch {
    // Invalid URL — not JS-heavy
  }

  return false
}

/**
 * Validate that JS-heavy page content was actually rendered (not empty boilerplate).
 * Checks for: tables with data rows, Brazilian currency/date patterns in longer content.
 * Returns false if content appears to be unrendered (no tables, no data patterns, short text).
 */
export function validateJsHeavyContent(markdown: string): boolean {
  // Check for markdown tables with data rows
  const tables = extractTablesFromMarkdown(markdown)
  const hasTablesWithData = tables.some(t => t.rows.length > 0)
  if (hasTablesWithData) {
    return true
  }

  // For longer content, check for Brazilian data patterns (dates, currency, formatted numbers)
  if (markdown.length > 500) {
    const brDataPattern = /\d{2}\/\d{2}\/\d{4}|R\$\s*[\d.,]+|\d+\.\d{3}[.,]\d{2}/i
    if (brDataPattern.test(markdown)) {
      return true
    }
  }

  // Short content without tables or data patterns = likely unrendered boilerplate
  return false
}

export interface FirecrawlPageData {
  url: string
  markdown: string
  html: string
  screenshotUrl?: string
  tables: { headers: string[]; rows: string[][] }[]
  downloadLinks: { href: string; format: string }[]
  datesFound: string[]
}

function getFirecrawlClient(): FirecrawlApp | null {
  const apiKey = process.env.FIRECRAWL_API_KEY
  if (!apiKey) {
    console.warn('[Firecrawl] FIRECRAWL_API_KEY not configured — will use fallback')
    return null
  }
  return new FirecrawlApp({ apiKey })
}

/**
 * Extract tables from markdown content.
 * Matches markdown table syntax: | header | header | ... followed by | --- | --- | ... and data rows.
 */
function extractTablesFromMarkdown(markdown: string): { headers: string[]; rows: string[][] }[] {
  const tables: { headers: string[]; rows: string[][] }[] = []
  const lines = markdown.split('\n')

  let i = 0
  while (i < lines.length) {
    const line = lines[i].trim()
    // Detect table header row: starts with |
    if (line.startsWith('|') && i + 1 < lines.length) {
      const nextLine = lines[i + 1].trim()
      // Check if next line is separator: |---|---|...|
      if (nextLine.startsWith('|') && /\|[\s-:]+\|/.test(nextLine)) {
        const headers = line
          .split('|')
          .filter(c => c.trim().length > 0)
          .map(c => c.trim())

        const rows: string[][] = []
        let j = i + 2
        while (j < lines.length && lines[j].trim().startsWith('|')) {
          const cells = lines[j]
            .trim()
            .split('|')
            .filter(c => c.trim().length > 0)
            .map(c => c.trim())
          if (cells.length > 0) rows.push(cells)
          j++
        }

        if (headers.length > 0) {
          tables.push({ headers, rows: rows.slice(0, 50) })
        }
        i = j
        continue
      }
    }
    i++
  }

  return tables.slice(0, 10)
}

/**
 * Extract download links from markdown content.
 * Matches [text](url) patterns where url contains file extensions.
 */
function extractDownloadLinksFromMarkdown(markdown: string): { href: string; format: string }[] {
  const links: { href: string; format: string }[] = []
  const formats = ['.pdf', '.csv', '.xls', '.xlsx', '.ods', '.xml', '.json', '.zip', '.doc', '.docx', '.odt']

  // Match markdown links: [text](url)
  const linkRegex = /\[([^\]]*)\]\(([^)]+)\)/g
  let match
  while ((match = linkRegex.exec(markdown)) !== null) {
    const href = match[2]
    const text = match[1].toLowerCase()
    for (const fmt of formats) {
      if (href.toLowerCase().includes(fmt)) {
        links.push({ href, format: fmt })
        break
      }
    }
    // Also check for download button text
    if (/download|exportar|baixar|gerar\s*(pdf|planilha|csv|relat)/i.test(text)) {
      links.push({ href, format: 'download-btn' })
    }
  }

  return links.slice(0, 20)
}

/**
 * Extract dates from markdown text.
 */
function extractDatesFromMarkdown(markdown: string): string[] {
  const dateSet = new Set<string>()
  const brDates = markdown.match(/\d{2}\/\d{2}\/\d{4}/g) || []
  const isoDates = markdown.match(/\d{4}-\d{2}-\d{2}/g) || []
  brDates.forEach(d => dateSet.add(d))
  isoDates.forEach(d => dateSet.add(d))
  return [...dateSet].slice(0, 30)
}

/**
 * Fetch multiple pages via Firecrawl batch scrape.
 * Returns Map<url, PageFetchResult> compatible with engine's pageCache.
 */
export async function fetchPagesWithFirecrawl(
  urls: string[]
): Promise<Map<string, PageFetchResult>> {
  const results = new Map<string, PageFetchResult>()
  const client = getFirecrawlClient()

  if (!client) {
    return results // Empty map — caller will use fallback
  }

  const uniqueUrls = [...new Set(urls)].slice(0, FIRECRAWL_BATCH_SIZE)
  console.log(`[Firecrawl] Starting batch fetch of ${uniqueUrls.length} URLs`)
  const fetchedAt = new Date().toISOString()

  try {
    // Batch scrape with markdown + HTML + screenshot
    const batchJob = await client.batchScrape(uniqueUrls, {
      options: {
        formats: ['markdown', 'html', { type: 'screenshot' as const, fullPage: true }],
        waitFor: 3000, // Wait 3s for JS rendering
        location: BR_LOCATION,
        proxy: 'stealth' as any, // Residential proxies — basic proxy fails for .gov.br
        skipTlsVerification: true, // Brazilian .gov.br sites have TLS issues
      },
    })

    // batchScrape returns a BatchScrapeJob with data array
    const documents: Record<string, unknown>[] = (batchJob.data || []) as Record<string, unknown>[]

    console.log(`[Firecrawl] Batch complete: ${documents.length} pages fetched (status: ${batchJob.status})`)

    for (const doc of documents) {
      const docUrl = (doc.metadata as Record<string, unknown>)?.sourceURL as string
        || (doc.metadata as Record<string, unknown>)?.url as string
        || doc.url as string
        || ''

      if (!docUrl) continue

      const markdown = (doc.markdown as string) || ''
      const html = (doc.html as string) || ''
      const screenshotUrl = (doc.screenshot as string) || undefined
      const statusCode = (doc.metadata as Record<string, unknown>)?.statusCode as number || 200

      // Extract structured data from markdown
      const tables = extractTablesFromMarkdown(markdown)
      const downloadLinks = extractDownloadLinksFromMarkdown(markdown)
      const datesFound = extractDatesFromMarkdown(markdown)

      const pageResult: PageFetchResult = {
        url: docUrl,
        status: statusCode,
        html: html || markdown, // Use HTML if available, markdown as fallback
        contentLength: (html || markdown).length,
        fetchedAt,
        screenshotUrl,
        sourceFormat: 'markdown',
        structuredData: {
          markdown,
          cleanText: markdown.substring(0, 50000),
          tables,
          downloadLinks,
          datesFound,
          screenshotUrl,
        },
      }

      results.set(docUrl, pageResult)
    }

    // Log URLs not returned
    for (const url of uniqueUrls) {
      if (!results.has(url)) {
        console.warn(`[Firecrawl] No result for URL: ${url}`)
        results.set(url, {
          url,
          status: 0,
          html: '',
          contentLength: 0,
          error: 'Firecrawl: pagina nao retornada (timeout ou erro)',
          fetchedAt,
        })
      }
    }

    return results
  } catch (err) {
    console.error('[Firecrawl] Batch fetch error:', err instanceof Error ? err.message : err)
    return results
  }
}

/**
 * Fetch a single JS-heavy page via Firecrawl scrapeUrl with actions.
 * Uses wait + scroll + wait actions to trigger JS rendering of data tables.
 * Validates content after fetch — returns status 0 if content appears unrendered.
 *
 * This function is used by the engine for URLs classified as JS-heavy by isJsHeavyUrl().
 * It uses scrapeUrl (individual) instead of batchScrape for action support.
 */
export async function fetchJsHeavyPage(url: string): Promise<PageFetchResult> {
  const fetchedAt = new Date().toISOString()
  const client = getFirecrawlClient()

  if (!client) {
    return {
      url,
      status: 0,
      html: '',
      contentLength: 0,
      error: 'Firecrawl: FIRECRAWL_API_KEY nao configurada',
      fetchedAt,
    }
  }

  try {
    console.log(`[Firecrawl] JS-heavy fetch for: ${url}`)

    const result = await client.scrape(url, {
      formats: ['markdown', 'html'],
      waitFor: 5000, // 5s initial wait for JS to render
      timeout: 60000, // 60s max
      location: BR_LOCATION,
      proxy: 'stealth' as any,
      skipTlsVerification: true,
      actions: [
        { type: 'wait', milliseconds: 5000 },
        { type: 'scroll', direction: 'down' },
        { type: 'wait', milliseconds: 3000 },
      ],
    })

    const markdown = (result.markdown as string) || ''
    const html = (result.html as string) || ''

    // Validate rendered content
    if (!validateJsHeavyContent(markdown) && markdown.length < 500) {
      console.warn(`[Firecrawl] JS-heavy content validation failed for: ${url} (${markdown.length} chars)`)
      return {
        url,
        status: 0,
        html: '',
        contentLength: markdown.length,
        error: 'JS-heavy: conteudo nao renderizado (sem tabelas/dados)',
        fetchedAt,
        sourceFormat: 'markdown',
      }
    }

    // Extract structured data from markdown
    const tables = extractTablesFromMarkdown(markdown)
    const downloadLinks = extractDownloadLinksFromMarkdown(markdown)
    const datesFound = extractDatesFromMarkdown(markdown)

    console.log(`[Firecrawl] JS-heavy fetch success: ${url} (${markdown.length} chars, ${tables.length} tables)`)

    return {
      url,
      status: 200,
      html: html || markdown,
      contentLength: (html || markdown).length,
      fetchedAt,
      sourceFormat: 'markdown',
      structuredData: {
        markdown,
        cleanText: markdown.substring(0, 50000),
        tables,
        downloadLinks,
        datesFound,
      },
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.error(`[Firecrawl] JS-heavy fetch error for ${url}: ${message}`)
    return {
      url,
      status: 0,
      html: '',
      contentLength: 0,
      error: `Firecrawl JS-heavy: ${message}`,
      fetchedAt,
    }
  }
}

/**
 * Fetch a single page via Firecrawl.
 */
export async function fetchSinglePageWithFirecrawl(url: string): Promise<PageFetchResult | null> {
  const batch = await fetchPagesWithFirecrawl([url])
  return batch.get(url) || null
}

/**
 * Check if Firecrawl is available (API key configured).
 */
export function isFirecrawlAvailable(): boolean {
  return !!process.env.FIRECRAWL_API_KEY
}
