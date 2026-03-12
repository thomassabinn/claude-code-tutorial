// ============================================
// Analysis Engine — Apify Cloud Scraping
// ============================================
// Replaces local Playwright with Apify's cloud-based web scraper.
// Returns clean HTML + structured data for AI verification.
// Falls back to HTTP fetch if APIFY_TOKEN is not configured.

import { ApifyClient } from 'apify-client'
import type { PageFetchResult } from './types'

const APIFY_ACTOR_ID = 'apify/web-scraper'
const APIFY_TIMEOUT_SECS = 120
const APIFY_MAX_CONCURRENCY = 5
const MAX_PAGES_PER_RUN = 80

export interface ApifyPageData {
  url: string
  html: string
  cleanText: string
  tables: { headers: string[]; rows: string[][] }[]
  downloadLinks: { href: string; format: string }[]
  datesFound: string[]
  status: number
  error?: string
}

function getApifyClient(): ApifyClient | null {
  const token = process.env.APIFY_TOKEN
  if (!token) {
    console.warn('[Apify] APIFY_TOKEN not configured — will use HTTP fetch fallback')
    return null
  }
  return new ApifyClient({ token })
}

/**
 * Fetch multiple pages in a single Apify actor run.
 * Returns a Map<url, PageFetchResult> compatible with the engine's pageCache.
 */
export async function fetchPagesWithApify(
  urls: string[]
): Promise<Map<string, PageFetchResult>> {
  const results = new Map<string, PageFetchResult>()
  const client = getApifyClient()

  if (!client) {
    return results // Empty map — caller will use HTTP fallback
  }

  // Deduplicate and limit
  const uniqueUrls = [...new Set(urls)].slice(0, MAX_PAGES_PER_RUN)
  console.log(`[Apify] Starting batch fetch of ${uniqueUrls.length} URLs`)

  const startUrls = uniqueUrls.map(url => ({ url }))
  const fetchedAt = new Date().toISOString()

  try {
    const run = await client.actor(APIFY_ACTOR_ID).call({
      startUrls,
      maxRequestsPerCrawl: uniqueUrls.length,
      maxConcurrency: APIFY_MAX_CONCURRENCY,
      requestHandlerTimeoutSecs: APIFY_TIMEOUT_SECS,
      maxRequestRetries: 2,
      // Use Chrome browser for JS rendering
      browserPoolOptions: {
        useFingerprints: false,
      },
      // pageFunction runs in BROWSER context (like page.evaluate) — use DOM APIs only
      pageFunction: `async function pageFunction(context) {
        const { request } = context;

        // Full rendered HTML from DOM
        const html = document.documentElement.outerHTML;

        // Extract visible text (remove script/style/noscript)
        const bodyClone = document.body.cloneNode(true);
        bodyClone.querySelectorAll('script, style, noscript, svg, path').forEach(el => el.remove());
        const cleanText = (bodyClone.innerText || bodyClone.textContent || '').substring(0, 50000);

        // Extract tables
        const tables = [];
        document.querySelectorAll('table').forEach(table => {
          const headers = [];
          table.querySelectorAll('thead th, thead td, tr:first-child th').forEach(th => {
            headers.push(th.innerText.trim());
          });
          const rows = [];
          table.querySelectorAll('tbody tr, tr').forEach((tr, i) => {
            if (i === 0 && headers.length > 0) return;
            const cells = [];
            tr.querySelectorAll('td, th').forEach(td => cells.push(td.innerText.trim()));
            if (cells.length > 0 && cells.some(c => c.length > 0)) rows.push(cells);
          });
          if (rows.length > 0 || headers.length > 0) {
            tables.push({ headers, rows: rows.slice(0, 50) });
          }
        });

        // Extract download links
        const formats = ['.pdf', '.csv', '.xls', '.xlsx', '.ods', '.xml', '.json', '.zip', '.doc', '.docx', '.odt'];
        const downloadLinks = [];
        document.querySelectorAll('a[href]').forEach(a => {
          const href = a.href || '';
          for (const fmt of formats) {
            if (href.toLowerCase().includes(fmt)) {
              downloadLinks.push({ href, format: fmt });
              break;
            }
          }
        });
        document.querySelectorAll('a, button').forEach(el => {
          const text = (el.innerText || '').toLowerCase();
          if (/download|exportar|baixar|gerar\\s*(pdf|planilha|csv|relat)/i.test(text)) {
            downloadLinks.push({ href: el.href || '#', format: 'download-btn' });
          }
        });

        // Extract dates from visible text
        const bodyText = document.body.innerText || '';
        const dateSet = new Set();
        (bodyText.match(/\\d{2}\\/\\d{2}\\/\\d{4}/g) || []).forEach(d => dateSet.add(d));
        (bodyText.match(/\\d{4}-\\d{2}-\\d{2}/g) || []).forEach(d => dateSet.add(d));
        const datesFound = [...dateSet].slice(0, 30);

        return {
          url: request.url,
          html,
          cleanText,
          tables: tables.slice(0, 10),
          downloadLinks: downloadLinks.slice(0, 20),
          datesFound,
          status: 200,
        };
      }`,
      proxyConfiguration: { useApifyProxy: true },
    })

    if (!run || !run.defaultDatasetId) {
      console.error('[Apify] Run completed but no dataset returned')
      return results
    }

    // Fetch results from dataset
    const { items } = await client.dataset(run.defaultDatasetId).listItems()
    console.log(`[Apify] Batch complete: ${items.length} pages fetched`)

    for (const item of items) {
      const raw = item as Record<string, unknown>
      // Skip error results from Apify
      if (raw['#error'] === true) {
        const debug = raw['#debug'] as Record<string, unknown> | undefined
        const errorUrl = (debug?.url as string) || (debug?.loadedUrl as string) || ''
        if (errorUrl) {
          console.warn(`[Apify] Error fetching ${errorUrl}: ${JSON.stringify(debug?.errorMessages)}`)
          results.set(errorUrl, {
            url: errorUrl,
            status: 0,
            html: '',
            contentLength: 0,
            error: 'Apify: page failed after retries',
            fetchedAt,
          })
        }
        continue
      }
      const data = item as unknown as ApifyPageData
      if (!data.url) continue

      // Store as PageFetchResult (compatible with engine's pageCache)
      const pageResult: PageFetchResult = {
        url: data.url,
        status: data.status || 200,
        html: data.html || '',
        contentLength: (data.html || '').length,
        fetchedAt,
        error: data.error,
        structuredData: {
          cleanText: data.cleanText || '',
          tables: data.tables || [],
          downloadLinks: data.downloadLinks || [],
          datesFound: data.datesFound || [],
        },
      }

      results.set(data.url, pageResult)
    }

    // Log URLs that weren't returned (failed/timeout)
    for (const url of uniqueUrls) {
      if (!results.has(url)) {
        console.warn(`[Apify] No result for URL: ${url}`)
        results.set(url, {
          url,
          status: 0,
          html: '',
          contentLength: 0,
          error: 'Apify: pagina nao retornada (timeout ou erro)',
          fetchedAt,
        })
      }
    }

    return results
  } catch (err) {
    console.error('[Apify] Batch fetch error:', err instanceof Error ? err.message : err)
    // Return empty — caller will fall back to HTTP
    return results
  }
}

/**
 * Fetch a single page via Apify. Used for one-off fetches.
 */
export async function fetchSinglePageWithApify(url: string): Promise<PageFetchResult | null> {
  const batch = await fetchPagesWithApify([url])
  return batch.get(url) || null
}

/**
 * Check if Apify is available (token configured).
 */
export function isApifyAvailable(): boolean {
  return !!process.env.APIFY_TOKEN
}
