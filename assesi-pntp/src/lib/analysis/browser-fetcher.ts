// ============================================
// Analysis Engine — Browser-Based Page Fetcher (Playwright)
// ============================================
// Uses Playwright + @sparticuz/chromium for JS-rendered pages.
// Falls back gracefully if Playwright is not available.

import type { PageFetchResult } from './types'

const BROWSER_TIMEOUT_MS = 30000

// Patterns that indicate a URL likely needs browser rendering
const JS_HEAVY_PATTERNS = [
  /^\d+\.\d+\.\d+\.\d+/,           // IP addresses
  /:\d{4,5}\//,                      // Non-standard ports
  /scpiweb/i,                        // SCPIWEB municipal system
  /e-cidade|ecidade/i,               // e-Cidade platform
  /betha/i,                          // Betha Sistemas
  /fiorilli/i,                       // Fiorilli
  /ipm\s*sistemas|ipmsistemas/i,     // IPM
  /fly\s*publica|flypublica/i,       // Fly Publica
  /angular|react|vue/i,              // SPA frameworks in URL
]

/**
 * Check if a URL likely needs browser rendering based on patterns
 * and whether the HTTP fetch returned minimal content.
 */
export function needsBrowserFetch(url: string, httpContentLength: number): boolean {
  // SCPIWEB menu-only pages return 1000-3000 chars of navigation HTML
  // Raised from 1000 to 5000 to catch these cases
  if (httpContentLength > 5000) return false
  return JS_HEAVY_PATTERNS.some(p => p.test(url))
}

/**
 * Fetch a page using Playwright with headless Chromium.
 * Returns PageFetchResult matching the same interface as HTTP fetch.
 */
export async function fetchPageWithBrowser(url: string): Promise<PageFetchResult> {
  const fetchedAt = new Date().toISOString()

  try {
    // Dynamic imports — these may not be installed in all environments
    const chromiumModule = await import('@sparticuz/chromium')
    const chromium = chromiumModule.default || chromiumModule
    const { chromium: playwright } = await import('playwright-core')

    const browser = await playwright.launch({
      executablePath: await chromium.executablePath(),
      args: chromium.args,
      headless: true,
    })

    try {
      const page = await browser.newPage()
      await page.setViewportSize({ width: 1280, height: 800 })

      // Set a Brazilian-ish user agent
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
      })

      const response = await page.goto(url, {
        waitUntil: 'networkidle',
        timeout: BROWSER_TIMEOUT_MS,
      })

      // Wait a bit for late-loading content
      await page.waitForTimeout(2000)

      // SCPIWEB-specific: wait for data grid/table to populate
      if (/scpiweb|^\d+\.\d+\.\d+\.\d+:\d{4}/i.test(url)) {
        try {
          await page.waitForSelector(
            'table tbody tr, .grid-row, .data-row, #gridview, .x-grid, .k-grid',
            { timeout: 10000 }
          )
          // Extra settle time after data loads
          await page.waitForTimeout(1500)
          console.log(`[Browser] SCPIWEB data grid detected, waited for content`)
        } catch {
          // Grid may not exist on this page type — continue with what we have
          console.log(`[Browser] SCPIWEB grid selector timeout — using current content`)
        }
      }

      const html = await page.content()
      const status = response?.status() || 200

      console.log(`[Browser] Fetched ${url}: ${html.length} chars, status ${status}`)

      return {
        url,
        status,
        html,
        contentLength: html.length,
        fetchedAt,
      }
    } finally {
      await browser.close()
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Browser fetch error'

    // If Playwright/Chromium not installed, log once and return gracefully
    if (message.includes('Cannot find module') || message.includes('MODULE_NOT_FOUND')) {
      console.warn(`[Browser] Playwright not available — skipping browser fetch for ${url}`)
    } else {
      console.error(`[Browser] Error fetching ${url}:`, message)
    }

    return {
      url,
      status: 0,
      html: '',
      contentLength: 0,
      error: `Browser: ${message}`,
      fetchedAt,
    }
  }
}
