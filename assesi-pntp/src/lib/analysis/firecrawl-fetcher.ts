// ============================================
// Analysis Engine — Firecrawl Cloud Scraping
// ============================================
// Primary cloud scraper: simpler API, predictable pricing (1 credit/page),
// returns markdown + screenshots. Falls back to HTTP if FIRECRAWL_API_KEY not set.

import FirecrawlApp from '@mendable/firecrawl-js'
import type { PageFetchResult } from './types'

const FIRECRAWL_BATCH_SIZE = 80
const FIRECRAWL_POLL_INTERVAL = 2000 // ms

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
