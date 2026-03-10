// ============================================
// Analysis Engine — Browser-Based Page Fetcher (Playwright)
// ============================================
// Uses Playwright + @sparticuz/chromium for JS-rendered pages.
// Falls back gracefully if Playwright is not available.

import type { PageFetchResult } from './types'

const BROWSER_TIMEOUT_MS = 30000
const SCPIWEB_EXTRA_WAIT_MS = 3000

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

// Selectors for SCPIWEB and similar platforms that indicate content loaded
const CONTENT_SELECTORS = [
  'table tbody tr',
  '.grid-row',
  '.data-row',
  '#gridview',
  '.x-grid',
  '.k-grid',
  '.dataTables_wrapper',
  '#content-wrapper',
  '.main-content',
  '[role="main"]',
  '.panel-body',
  '.card-body',
  '#resultado',
  '.resultado',
]

/**
 * Check if a URL likely needs browser rendering based on patterns
 * and whether the HTTP fetch returned minimal content.
 */
export function needsBrowserFetch(url: string, httpContentLength: number): boolean {
  // SCPIWEB menu-only pages return 1000-3000 chars of navigation HTML
  // Also trigger for pages up to 8000 chars that match JS-heavy patterns
  if (httpContentLength > 8000) return false
  return JS_HEAVY_PATTERNS.some(p => p.test(url))
}

/**
 * Check if a URL is a SCPIWEB or IP:port style system
 */
function isScpiwebLike(url: string): boolean {
  return /scpiweb|^\d+\.\d+\.\d+\.\d+:\d{4}/i.test(url) ||
    /:\d{4,5}\//.test(url)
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

    // Ensure chromium binary is available
    const executablePath = await chromium.executablePath()
    if (!executablePath) {
      console.warn(`[Browser] Chromium binary not found — skipping browser fetch for ${url}`)
      return { url, status: 0, html: '', contentLength: 0, error: 'Chromium binary not found', fetchedAt }
    }

    const browser = await playwright.launch({
      executablePath,
      args: [...chromium.args, '--disable-web-security', '--no-sandbox'],
      headless: true,
    })

    try {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        extraHTTPHeaders: {
          'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
        },
      })

      const page = await context.newPage()

      // Try domcontentloaded first (faster), then wait for network
      const response = await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: BROWSER_TIMEOUT_MS,
      })

      // Wait for network to settle
      try {
        await page.waitForLoadState('networkidle', { timeout: 15000 })
      } catch {
        console.log(`[Browser] Network idle timeout for ${url} — proceeding with loaded content`)
      }

      // SCPIWEB and IP:port systems — enhanced wait strategy
      if (isScpiwebLike(url)) {
        // Wait for any content selector to appear
        try {
          await page.waitForSelector(
            CONTENT_SELECTORS.join(', '),
            { timeout: 12000, state: 'attached' }
          )
          console.log(`[Browser] SCPIWEB content selector found`)
        } catch {
          console.log(`[Browser] SCPIWEB content selector not found — trying frame content`)
        }

        // Check for iframes that might contain the actual content
        const frames = page.frames()
        if (frames.length > 1) {
          console.log(`[Browser] Found ${frames.length} frames, checking for content frames`)
          for (const frame of frames) {
            if (frame === page.mainFrame()) continue
            try {
              await frame.waitForSelector(
                CONTENT_SELECTORS.join(', '),
                { timeout: 5000, state: 'attached' }
              )
              console.log(`[Browser] Content found in sub-frame: ${frame.url()}`)
              break
            } catch {
              // Frame doesn't have our selectors
            }
          }
        }

        // Extra settle time for SCPIWEB AJAX content
        await page.waitForTimeout(SCPIWEB_EXTRA_WAIT_MS)
      } else {
        // General JS sites: wait a bit for late-loading content
        await page.waitForTimeout(2000)
      }

      // Collect content from main page + all frames
      let html = await page.content()

      // If main content is thin, try to extract from frames
      const strippedMain = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
        .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

      if (strippedMain.length < 500) {
        const frames = page.frames()
        for (const frame of frames) {
          if (frame === page.mainFrame()) continue
          try {
            const frameContent = await frame.content()
            if (frameContent.length > html.length) {
              console.log(`[Browser] Using frame content (${frameContent.length} chars) instead of main (${html.length} chars)`)
              html = frameContent
            }
          } catch {
            // Frame not accessible
          }
        }
      }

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
