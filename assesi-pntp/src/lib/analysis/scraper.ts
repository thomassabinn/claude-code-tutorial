// ============================================
// Analysis Engine — HTML Scraper & Content Parser
// ============================================

import { PageFetchResult, VerificationResult } from './types'
import { verifyWithAI } from './ai-verifier'

// ── Verification items per criterion (PNTP standard weights from Atricon) ──
// disponibilidade: 30%, atualidade: 30%, série histórica: 20%, gravação: 10%, filtro: 10%
// When items are N/A, scorer normalizes by totalWeight (proportional redistribution)

const _ALL_5 = { availability: 0.3, recency: 0.3, historical_series: 0.2, downloadable_format: 0.1, search_filter: 0.1 }
const _AVAIL = { availability: 1.0 }
const _AV_RE = { availability: 0.5, recency: 0.5 }
const _NO_HS = { availability: 0.3, recency: 0.3, downloadable_format: 0.1, search_filter: 0.1 }
const _NO_DL = { availability: 0.3, recency: 0.3, historical_series: 0.2, search_filter: 0.1 }

export const CRITERION_VERIFICATION_ITEMS: Record<string, Record<string, number>> = {
  // 1.x: auto-pass, availability only
  '1.1': _AVAIL, '1.2': _AVAIL, '1.3': _AVAIL, '1.4': _AVAIL,
  // 2.x: Informações Institucionais
  '2.1': _AV_RE, '2.2': _AV_RE, '2.3': _AV_RE, '2.4': _AV_RE, '2.5': _AV_RE,
  '2.6': _NO_DL, '2.7': _NO_DL, '2.8': _NO_DL, '2.9': _NO_DL,
  // 3.x: Receita — all 5
  '3.1': _ALL_5, '3.2': _ALL_5, '3.3': _ALL_5,
  // 4.x: Despesa — all 5
  '4.1': _ALL_5, '4.2': _ALL_5, '4.3': _ALL_5,
  // 5.x: Convênios — all 5
  '5.1': _ALL_5, '5.2': _ALL_5, '5.3': _ALL_5,
  // 6.x: Recursos Humanos — all 5, except 6.6 (no historical_series)
  '6.1': _ALL_5, '6.2': _ALL_5, '6.3': _ALL_5, '6.4': _ALL_5, '6.5': _ALL_5,
  '6.6': _NO_HS,
  // 7.x: Diárias — all 5, except 7.2 (no downloadable_format)
  '7.1': _ALL_5, '7.2': _NO_DL,
  // 8.x: Licitações — all 5, exceptions for 8.4-8.6
  '8.1': _ALL_5, '8.2': _ALL_5, '8.3': _ALL_5,
  '8.4': _NO_DL, '8.5': _NO_DL,
  '8.6': _AV_RE,
  '8.7': _ALL_5, '8.8': _ALL_5,
  // 9.x: Contratos — all 5
  '9.1': _ALL_5, '9.2': _ALL_5, '9.3': _ALL_5, '9.4': _ALL_5,
  // 10.x: Obras — no historical_series
  '10.1': _NO_HS, '10.2': _NO_HS, '10.3': _NO_HS, '10.4': _NO_HS,
  // 11.x: Planejamento — availability only, except 11.1-11.3/11.5/11.6 (avail+recency)
  '11.1': _AV_RE, '11.2': _AV_RE, '11.3': _AV_RE,
  '11.4': _AVAIL,
  '11.5': _AV_RE, '11.6': _AV_RE,
  '11.7': _AVAIL, '11.8': _AVAIL, '11.9': _AVAIL, '11.10': _AVAIL,
  // 12.x: SIC — avail+recency, except 12.4 (avail only)
  '12.1': _AV_RE, '12.2': _AV_RE, '12.3': _AV_RE,
  '12.4': _AVAIL,
  '12.5': _AV_RE, '12.6': _AV_RE, '12.7': _AV_RE, '12.8': _AV_RE, '12.9': _AV_RE,
  // 13.x: Acessibilidade — availability only
  '13.1': _AVAIL, '13.2': _AVAIL, '13.3': _AVAIL, '13.4': _AVAIL, '13.5': _AVAIL,
  // 14.x: Ouvidoria — avail+recency
  '14.1': _AV_RE, '14.2': _AV_RE, '14.3': _AV_RE,
  // 15.x: LGPD — availability only
  '15.1': _AVAIL, '15.2': _AVAIL, '15.3': _AVAIL, '15.4': _AVAIL, '15.5': _AVAIL, '15.6': _AVAIL,
  // 16-19.x: avail+recency
  '16.1': _AV_RE, '16.2': _AV_RE, '16.3': _AV_RE, '16.4': _AV_RE,
  '17.1': _AV_RE, '17.2': _AV_RE,
  '18.1': _AV_RE, '18.2': _AV_RE, '18.3': _AV_RE, '18.4': _AV_RE, '18.5': _AV_RE,
  '19.1': _AV_RE, '19.2': _AV_RE,
  // 20.x: Atividades Legislativo — all 5, except 20.5 (no historical_series)
  '20.1': _ALL_5, '20.2': _ALL_5, '20.3': _ALL_5, '20.4': _ALL_5,
  '20.5': _NO_HS,
  '20.6': _ALL_5, '20.7': _ALL_5, '20.8': _ALL_5, '20.9': _ALL_5, '20.10': _ALL_5, '20.11': _ALL_5,
}

const DEFAULT_TIMEOUT_MS = 15000
const EXTENDED_TIMEOUT_MS = 25000
const RETRY_DELAY_MS = 3000
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
const MIN_CONTENT_LENGTH = 200

// URLs that need extended timeout (IP:port, known slow systems)
function getTimeoutForUrl(url: string): number {
  try {
    const parsed = new URL(url)
    // IP addresses with non-standard ports (e.g., http://177.136.250.170:5656/)
    if (/^\d+\.\d+\.\d+\.\d+$/.test(parsed.hostname)) return EXTENDED_TIMEOUT_MS
    if (parsed.port && parsed.port !== '80' && parsed.port !== '443') return EXTENDED_TIMEOUT_MS
    // Known slow Brazilian municipal systems
    if (/scpiweb|e-cidade|ecidade|betha|fiorilli|ipm/i.test(url)) return EXTENDED_TIMEOUT_MS
  } catch { /* ignore parse errors */ }
  return DEFAULT_TIMEOUT_MS
}

// ── Page Fetching (with retry) ──────────────────────

async function fetchPageOnce(url: string, timeoutMs: number): Promise<PageFetchResult> {
  const fetchedAt = new Date().toISOString()
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
        'Cache-Control': 'no-cache',
      },
      redirect: 'follow',
    })
    clearTimeout(timeout)
    const html = await response.text()

    // Detect iframe/frameset pages with minimal content — follow the src
    if (html.length < 1000) {
      const iframeMatch = html.match(/<iframe[^>]+src=["']([^"']+)["']/i)
        || html.match(/<frame[^>]+src=["']([^"']+)["']/i)
      if (iframeMatch) {
        const frameSrc = new URL(iframeMatch[1], url).href
        console.log(`[Scraper] Detected iframe/frame redirect: ${url} → ${frameSrc}`)
        const frameController = new AbortController()
        const frameTimeout = setTimeout(() => frameController.abort(), timeoutMs)
        try {
          const frameResponse = await fetch(frameSrc, {
            signal: frameController.signal,
            headers: {
              'User-Agent': USER_AGENT,
              'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
              'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.5',
            },
            redirect: 'follow',
          })
          clearTimeout(frameTimeout)
          const frameHtml = await frameResponse.text()
          return { url, status: frameResponse.status, html: frameHtml, contentLength: frameHtml.length, redirectUrl: frameSrc, fetchedAt }
        } catch {
          clearTimeout(frameTimeout)
          // Fall through to return original page
        }
      }
    }

    return { url, status: response.status, html, contentLength: html.length, redirectUrl: response.url !== url ? response.url : undefined, fetchedAt }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown fetch error'
    const timeoutSec = Math.round(timeoutMs / 1000)
    return { url, status: 0, html: '', contentLength: 0, error: message.includes('abort') ? `Timeout apos ${timeoutSec}s` : message, fetchedAt }
  }
}

export async function fetchPage(url: string): Promise<PageFetchResult> {
  const timeoutMs = getTimeoutForUrl(url)
  const result = await fetchPageOnce(url, timeoutMs)

  // Up to 2 retries with exponential backoff (3s, 6s) on network/timeout errors only
  if (result.status === 0 && result.error) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const delay = RETRY_DELAY_MS * attempt
      console.log(`[Scraper] Retry ${attempt}/2 in ${delay}ms: ${url} (${result.error})`)
      await new Promise(resolve => setTimeout(resolve, delay))
      const retryResult = await fetchPageOnce(url, timeoutMs)
      if (retryResult.status !== 0) {
        console.log(`[Scraper] Retry ${attempt} OK: ${url} → status ${retryResult.status}`)
        return retryResult
      }
      console.log(`[Scraper] Retry ${attempt} FAILED: ${url} → ${retryResult.error}`)
      if (attempt === 2) return retryResult
    }
  }

  return result
}

// ── Content Hash ─────────────────────────────────────

export function hashContent(html: string): string {
  let hash = 0
  const str = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
  for (let i = 0; i < Math.min(str.length, 5000); i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return 'h_' + Math.abs(hash).toString(36)
}

// ── Strip HTML ───────────────────────────────────────

function stripHtml(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&aacute;/g, 'á').replace(/&eacute;/g, 'é').replace(/&iacute;/g, 'í')
    .replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú').replace(/&atilde;/g, 'ã')
    .replace(/&otilde;/g, 'õ').replace(/&ccedil;/g, 'ç').replace(/&Aacute;/g, 'Á')
    .replace(/&Eacute;/g, 'É').replace(/&Iacute;/g, 'Í').replace(/&Oacute;/g, 'Ó')
    .replace(/&Uacute;/g, 'Ú').replace(/&Atilde;/g, 'Ã').replace(/&Otilde;/g, 'Õ')
    .replace(/&Ccedil;/g, 'Ç').replace(/&#\d+;/g, ' ')
    .replace(/\s+/g, ' ').trim()
}

// ── Keyword Extraction ───────────────────────────────

const STOPWORDS = new Set([
  'a','o','e','de','do','da','dos','das','em','no','na','nos','nas','por','para','com','sem',
  'um','uma','seu','sua','que','se','ao','ou','as','os','pelo','pela','pelos','pelas',
  'este','esta','esse','essa','isso','isto','aquele','aquela','entre',
  'possui','divulga','identifica','publica','apresenta','contendo','informando',
  'evidenciando','possibilita','sobre','mais','todos','todas','cada','todo','toda',
])

function extractKeywords(description: string): string[] {
  return description
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // strip accents for matching
    .replace(/[?!.,;:()/\[\]{}'"]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w))
    .slice(0, 12)
}

// ── Error/Empty Page Detection ───────────────────────

const ERROR_PAGE_PATTERNS = [
  /p[aá]gina\s+n[aã]o\s+encontrada/i,
  /erro\s+404/i,
  /not\s+found/i,
  /n[aã]o\s+encontrad[ao]/i,
  /em\s+constru[cç][aã]o/i,
  /acesso\s+negado/i,
  /acesso\s+restrito/i,
  /conte[uú]do\s+indispon[ií]vel/i,
  /p[aá]gina\s+expirou/i,
  /sess[aã]o\s+expirada/i,
  /login\s+necess[aá]rio/i,
  /favor\s+efetuar\s+login/i,
  /sistema\s+em\s+manuten[cç][aã]o/i,
  /servidor\s+indispon[ií]vel/i,
  /forbidden/i,
  /unauthorized/i,
  /502\s+bad\s+gateway/i,
  /503\s+service/i,
]

function isErrorPage(text: string): boolean {
  // Only match if the page is short (real error pages are usually small)
  if (text.length > 3000) return false
  return ERROR_PAGE_PATTERNS.some(p => p.test(text))
}

// ── Portal Platform Detection ────────────────────────
// Common platforms used by Brazilian municipalities

function detectPortalPlatform(html: string): string | null {
  if (/e-cidade|ecidade/i.test(html)) return 'e-cidade'
  if (/betha\s*sistemas|bethacloud|betha\.cloud/i.test(html)) return 'betha'
  if (/portal\s*da\s*transpar[eê]ncia/i.test(html)) return 'portal-transparencia'
  if (/govbr|gov\.br/i.test(html)) return 'gov.br'
  if (/fiorilli/i.test(html)) return 'fiorilli'
  if (/ipm\s*sistemas/i.test(html)) return 'ipm'
  if (/fly\s*publica|flypublica/i.test(html)) return 'fly-publica'
  if (/conam\s*online/i.test(html)) return 'conam'
  if (/aspec\s*inform[aá]tica/i.test(html)) return 'aspec'
  if (/thema\s*inform[aá]tica/i.test(html)) return 'thema'
  return null
}

// ── Verification Scorers ─────────────────────────────

export function checkAvailability(fetchResult: PageFetchResult, criterionDescription: string): VerificationResult {
  const weight = 0.3
  if (fetchResult.status === 0 || fetchResult.error) {
    return { itemName: 'availability', itemWeight: weight, score: 0, weightedScore: 0, evidence: `Erro: ${fetchResult.error || 'Nao carregou'}` }
  }
  if (fetchResult.status >= 400) {
    return { itemName: 'availability', itemWeight: weight, score: 0, weightedScore: 0, evidence: `HTTP ${fetchResult.status}` }
  }
  const text = stripHtml(fetchResult.html)
  if (text.length < MIN_CONTENT_LENGTH) {
    return { itemName: 'availability', itemWeight: weight, score: 0, weightedScore: 0, evidence: `Pagina com pouco conteudo (${text.length} chars)` }
  }
  if (isErrorPage(text)) {
    return { itemName: 'availability', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Pagina de erro detectada' }
  }

  // Keyword matching on visible text only (compare without accents for robustness)
  const keywords = extractKeywords(criterionDescription)
  const textNormalized = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const matched = keywords.filter(kw => textNormalized.includes(kw))
  const matchRatio = keywords.length > 0 ? matched.length / keywords.length : 0

  const platform = detectPortalPlatform(fetchResult.html)
  const platformBonus = platform ? ' [' + platform + ']' : ''

  // Lower threshold for dimensions with complex/long criterion descriptions
  // (Obras 10.x descriptions have many keywords but pages may only match a few)
  const minMatchRatio = text.length > 2000 ? 0.2 : 0.3

  // Require both meaningful content AND keyword relevance
  if (text.length > 500 && matchRatio >= minMatchRatio) {
    return { itemName: 'availability', itemWeight: weight, score: 1, weightedScore: weight, evidence: `Conteudo relevante (${matched.length}/${keywords.length} keywords, ${text.length} chars)${platformBonus}` }
  }
  return { itemName: 'availability', itemWeight: weight, score: 0, weightedScore: 0, evidence: `Conteudo insuficiente (${matched.length}/${keywords.length} keywords, ${text.length} chars)` }
}

// ── Date Extraction ──────────────────────────────────
// Parses Brazilian dates from HTML and returns the most recent one

function extractMostRecentDate(html: string): { date: Date; raw: string } | null {
  const now = new Date()
  let mostRecent: { date: Date; raw: string } | null = null

  function updateIfNewer(d: Date, raw: string) {
    if (!isNaN(d.getTime()) && d <= now && d.getFullYear() >= 2020) {
      if (!mostRecent || d > mostRecent.date) {
        mostRecent = { date: d, raw }
      }
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const brDateRegex = /(\d{2})[/\-.](\d{2})[/\-.](\d{4})/g
  let match
  while ((match = brDateRegex.exec(html)) !== null) {
    const [raw, day, month, year] = match
    updateIfNewer(new Date(parseInt(year), parseInt(month) - 1, parseInt(day)), raw)
  }

  // YYYY-MM-DD (ISO)
  const isoDateRegex = /(\d{4})-(\d{2})-(\d{2})/g
  while ((match = isoDateRegex.exec(html)) !== null) {
    const [raw, year, month, day] = match
    updateIfNewer(new Date(parseInt(year), parseInt(month) - 1, parseInt(day)), raw)
  }

  // Written months: "10 de fevereiro de 2026", "fevereiro/2026"
  const monthMap: Record<string, number> = {
    janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5,
    julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11,
    jan: 0, fev: 1, mar: 2, abr: 3, mai: 4, jun: 5, jul: 6, ago: 7, set: 8, out: 9, nov: 10, dez: 11,
  }
  const writtenRegex = /(\d{1,2})?\s*(?:de\s+)?(janeiro|fevereiro|mar[cç]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[\s/\-.,]*(?:de\s+)?(\d{4})/gi
  while ((match = writtenRegex.exec(html)) !== null) {
    const [raw, dayStr, monthStr, yearStr] = match
    const monthKey = monthStr.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    const m = monthMap[monthKey]
    if (m === undefined) continue
    const day = dayStr ? parseInt(dayStr) : 15
    updateIfNewer(new Date(parseInt(yearStr), m, day), raw)
  }

  return mostRecent
}

export function checkRecency(fetchResult: PageFetchResult, criterionCode?: string): VerificationResult {
  const weight = 0.3
  if (!fetchResult.html || fetchResult.status >= 400) {
    return { itemName: 'recency', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Pagina indisponivel' }
  }
  const now = new Date()

  // Determine recency threshold based on criterion type
  const dimCode = criterionCode?.split('.')[0]
  let maxDays = 30
  if (dimCode === '11') {
    // Planejamento: PPA/LDO/LOA are annual, RGF/RREO quarterly — 365-day window
    maxDays = 365
  } else if (dimCode === '2') {
    // Informações Institucionais: static content — if page has content, consider current
    const visibleText = stripHtml(fetchResult.html)
    if (visibleText.length > 300) {
      return { itemName: 'recency', itemWeight: weight, score: 1, weightedScore: weight, evidence: 'Informacao institucional estatica — conteudo presente' }
    }
  }

  // Use visible text only (strip scripts, styles, HTML tags)
  const visibleText = stripHtml(fetchResult.html)

  // Try to extract real dates from visible text
  const recentDate = extractMostRecentDate(visibleText)

  if (recentDate) {
    const daysDiff = Math.floor((now.getTime() - recentDate.date.getTime()) / (1000 * 60 * 60 * 24))
    const dateStr = recentDate.date.toLocaleDateString('pt-BR')

    if (daysDiff <= maxDays) {
      return { itemName: 'recency', itemWeight: weight, score: 1, weightedScore: weight, evidence: `Dados atualizados (${dateStr}, ${daysDiff} dias atras${maxDays !== 30 ? `, limite: ${maxDays}` : ''})` }
    } else {
      return { itemName: 'recency', itemWeight: weight, score: 0, weightedScore: 0, evidence: `Desatualizado: ultima data ${dateStr} (${daysDiff} dias, limite: ${maxDays})` }
    }
  }

  return { itemName: 'recency', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Sem dados recentes no conteudo visivel' }
}

export function checkHistoricalSeries(fetchResult: PageFetchResult): VerificationResult {
  const weight = 0.2
  if (!fetchResult.html || fetchResult.status >= 400) {
    return { itemName: 'historical_series', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Pagina indisponivel' }
  }

  // Search in visible text to avoid false positives from scripts/CSS
  const visibleText = stripHtml(fetchResult.html)
  const currentYear = new Date().getFullYear()
  const yearsFound = new Set<number>()
  for (let y = 2018; y <= currentYear; y++) {
    if (visibleText.includes(String(y))) yearsFound.add(y)
  }

  // Check for year selectors in HTML (these are structural elements, OK to check raw HTML)
  const hasYearSelector = /<select[^>]*>[\s\S]*?<option[^>]*>\s*20\d{2}\s*<\/option>/i.test(fetchResult.html)
  const hasYearTabs = /<(a|button|li)[^>]*>\s*20\d{2}\s*<\/(a|button|li)>/i.test(fetchResult.html)
  const hasExercicioFilter = /exerc[ií]cio|exercicio|per[ií]odo|ano\s*base/i.test(visibleText)

  if (yearsFound.size >= 3 || hasYearSelector) {
    return { itemName: 'historical_series', itemWeight: weight, score: 1, weightedScore: weight, evidence: `${yearsFound.size} anos encontrados (${[...yearsFound].sort().join(', ')})` }
  }
  if (hasYearTabs && yearsFound.size >= 2) {
    return { itemName: 'historical_series', itemWeight: weight, score: 1, weightedScore: weight, evidence: `${yearsFound.size} anos com abas/tabs` }
  }
  if (yearsFound.size >= 2 && hasExercicioFilter) {
    return { itemName: 'historical_series', itemWeight: weight, score: 1, weightedScore: weight, evidence: `${yearsFound.size} anos + filtro de exercicio` }
  }
  return { itemName: 'historical_series', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Serie historica nao detectada' }
}

export function checkDownloadableFormat(fetchResult: PageFetchResult): VerificationResult {
  const weight = 0.1
  if (!fetchResult.html || fetchResult.status >= 400) {
    return { itemName: 'downloadable_format', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Pagina indisponivel' }
  }
  const html = fetchResult.html.toLowerCase()

  // File extension links — check in anchor href attributes specifically
  const downloadFormats = ['.pdf', '.csv', '.xls', '.xlsx', '.ods', '.xml', '.json', '.zip', '.odt', '.doc', '.docx']
  const hrefPattern = /href=["']([^"']+)["']/gi
  const hrefFormats: string[] = []
  let hrefMatch
  while ((hrefMatch = hrefPattern.exec(html)) !== null) {
    for (const fmt of downloadFormats) {
      if (hrefMatch[1].includes(fmt) && !hrefFormats.includes(fmt)) {
        hrefFormats.push(fmt)
      }
    }
  }

  // Download buttons/links (common in Brazilian portals)
  const hasDownloadBtn = /download|exportar|baixar|gerar\s*(pdf|planilha|relat[oó]rio|csv)/i.test(html)

  // Icon classes commonly used for download
  const hasDownloadIcon = /fa-download|icon-download|btn-download|download-btn/i.test(html)

  if (hrefFormats.length > 0) {
    return { itemName: 'downloadable_format', itemWeight: weight, score: 1, weightedScore: weight, evidence: `Links de download: ${hrefFormats.join(', ')}` }
  }
  if (hasDownloadBtn || hasDownloadIcon) {
    return { itemName: 'downloadable_format', itemWeight: weight, score: 1, weightedScore: weight, evidence: 'Botao de download/exportar detectado' }
  }
  return { itemName: 'downloadable_format', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Sem formatos para download' }
}

export function checkSearchFilter(fetchResult: PageFetchResult): VerificationResult {
  const weight = 0.1
  if (!fetchResult.html || fetchResult.status >= 400) {
    return { itemName: 'search_filter', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Pagina indisponivel' }
  }
  const html = fetchResult.html

  const hasSearchInput = /type=["']search["']|placeholder=["'][^"']*(busca|pesquis|filtro|procur)/i.test(html)
  const hasFilterForm = /<form[^>]*>[\s\S]{0,2000}?(filtro|busca|pesquis|consulta)/i.test(html)
  const hasSelectFilter = /<select[^>]*>[\s\S]{0,500}?<option/i.test(html)
  const hasFilterText = /pesquis|filtrar|buscar|consultar|data\s*in[ií]cio|per[ií]odo|exerc[ií]cio/i.test(html)
  const hasDatePicker = /datepicker|date-picker|calendar|calend[aá]rio|type=["']date["']/i.test(html)
  const hasSearchIcon = /fa-search|icon-search|btn-search|search-btn|lupa/i.test(html)

  if (hasSearchInput || hasFilterForm || hasDatePicker || (hasSelectFilter && hasFilterText) || (hasSearchIcon && hasFilterText)) {
    const evidence: string[] = []
    if (hasSearchInput) evidence.push('Campo de pesquisa')
    if (hasFilterForm) evidence.push('Formulario de filtro')
    if (hasDatePicker) evidence.push('Seletor de data')
    if (hasSelectFilter) evidence.push('Filtro dropdown')
    return { itemName: 'search_filter', itemWeight: weight, score: 1, weightedScore: weight, evidence: evidence.join('; ') || 'Mecanismo de busca detectado' }
  }
  return { itemName: 'search_filter', itemWeight: weight, score: 0, weightedScore: 0, evidence: 'Sem mecanismo de busca/filtro' }
}

// ── Score verification items — Regex checkers ────────
// Regex checkers kept for backward compatibility (eval system) but no longer called from main pipeline

const checkerMap: Record<string, (fetchResult: PageFetchResult, desc: string, weight: number, criterionCode?: string) => VerificationResult> = {
  availability: (fr, desc, w) => { const r = checkAvailability(fr, desc); r.itemWeight = w; r.weightedScore = r.score * w; return r },
  recency: (fr, _desc, w, code) => { const r = checkRecency(fr, code); r.itemWeight = w; r.weightedScore = r.score * w; return r },
  historical_series: (fr, _desc, w) => { const r = checkHistoricalSeries(fr); r.itemWeight = w; r.weightedScore = r.score * w; return r },
  downloadable_format: (fr, _desc, w) => { const r = checkDownloadableFormat(fr); r.itemWeight = w; r.weightedScore = r.score * w; return r },
  search_filter: (fr, _desc, w) => { const r = checkSearchFilter(fr); r.itemWeight = w; r.weightedScore = r.score * w; return r },
}

export function scoreVerificationItemsRegex(
  fetchResult: PageFetchResult,
  criterionDescription: string,
  requiredItems?: Record<string, number>,
  criterionCode?: string
): VerificationResult[] {
  // When requiredItems is explicitly provided (e.g., from auto-pass filtering), use it directly.
  // Only fall back to CRITERION_VERIFICATION_ITEMS or _ALL_5 when requiredItems is not provided.
  const items = (requiredItems && Object.keys(requiredItems).length > 0)
    ? requiredItems
    : (criterionCode && CRITERION_VERIFICATION_ITEMS[criterionCode]) || _ALL_5

  const results: VerificationResult[] = []
  for (const [itemName, weight] of Object.entries(items)) {
    const checker = checkerMap[itemName]
    if (checker) {
      results.push(checker(fetchResult, criterionDescription, weight, criterionCode))
    }
  }
  return results
}

// ── Score verification items — AI-first with revisao_pendente fallback ────────

export interface VerificationOutput {
  results: VerificationResult[]
  aiTokensInput: number
  aiTokensOutput: number
  parecer?: string  // AI-generated assessment per criterion
}

// Sub-items that are auto-passed in the Assesi system ONLY when disponibilidade=true.
// Human experts mark these as true for portals that have real content.
// downloadable_format = gravacao_de_relatorio in PNTP terminology
const ASSESI_AUTO_PASS_ITEMS = new Set(['downloadable_format', 'search_filter'])

export async function scoreVerificationItems(
  fetchResult: PageFetchResult,
  criterionCode: string,
  criterionDescription: string,
  requiredItems?: Record<string, number>,
  useAI: boolean = true,
  orientacaoVerificacao?: string
): Promise<VerificationOutput> {
  // DB items (from cartilha) take priority over hardcoded fallback
  const items = (requiredItems && Object.keys(requiredItems).length > 0)
    ? requiredItems
    : CRITERION_VERIFICATION_ITEMS[criterionCode] || _ALL_5

  let aiTokensInput = 0
  let aiTokensOutput = 0
  let parecer: string | undefined

  // ── PNTP Rule: If page is clearly unavailable, ALL items = 0 immediately ──
  // No need to call AI or check anything else
  const pageUnavailable = !fetchResult.html
    || fetchResult.status === 0
    || !!fetchResult.error
    || fetchResult.status >= 400
    || fetchResult.contentLength < MIN_CONTENT_LENGTH

  if (pageUnavailable) {
    const reason = fetchResult.error
      || (fetchResult.status >= 400 ? `HTTP ${fetchResult.status}` : '')
      || (fetchResult.contentLength < MIN_CONTENT_LENGTH ? `Conteudo insuficiente (${fetchResult.contentLength} chars)` : '')
      || 'Pagina indisponivel'
    return {
      results: Object.entries(items).map(([name, weight]) => ({
        itemName: name as VerificationResult['itemName'],
        itemWeight: weight,
        score: 0,
        weightedScore: 0,
        evidence: `Indisponivel: ${reason}`,
      })),
      aiTokensInput: 0,
      aiTokensOutput: 0,
      parecer: 'Pagina indisponivel -- nao foi possivel verificar o criterio.',
    }
  }

  // ── Separate auto-pass items from items that need verification ──
  const autoPassItems: [string, number][] = []
  const aiItems: Record<string, number> = {}

  for (const [itemName, weight] of Object.entries(items)) {
    if (ASSESI_AUTO_PASS_ITEMS.has(itemName)) {
      autoPassItems.push([itemName, weight])
    } else {
      aiItems[itemName] = weight
    }
  }

  // If all items are auto-pass only (no availability to check), return immediately
  if (Object.keys(aiItems).length === 0) {
    return {
      results: autoPassItems.map(([name, weight]) => ({
        itemName: name as VerificationResult['itemName'],
        itemWeight: weight,
        score: 1,
        weightedScore: weight,
        evidence: 'Auto-aprovado: padrao Assesi',
      })),
      aiTokensInput: 0,
      aiTokensOutput: 0,
    }
  }

  // ── AI verification for content-dependent items ──
  let verificationResults: VerificationResult[] | null = null

  if (useAI && fetchResult.html && fetchResult.status === 200) {
    const aiResponse = await verifyWithAI(
      fetchResult.html,
      criterionCode,
      criterionDescription,
      aiItems,
      fetchResult.url,
      fetchResult,
      orientacaoVerificacao
    )

    if (aiResponse && aiResponse.results.length > 0) {
      const first = aiResponse.results[0] as VerificationResult & { _tokensInput?: number; _tokensOutput?: number }
      aiTokensInput = first._tokensInput || 0
      aiTokensOutput = first._tokensOutput || 0
      delete first._tokensInput
      delete first._tokensOutput
      verificationResults = aiResponse.results
      parecer = aiResponse.parecer
    } else {
      console.warn(`[Scraper] AI verification failed for ${criterionCode}, marking as revisao_pendente`)
    }
  }

  // AI failure or AI disabled -- mark as revisao_pendente (score=0 until manual review)
  if (!verificationResults) {
    verificationResults = Object.entries(aiItems).map(([name, weight]) => ({
      itemName: name as VerificationResult['itemName'],
      itemWeight: weight,
      score: 0,
      weightedScore: 0,
      evidence: '[REVISAO] IA nao conseguiu verificar -- revisao manual necessaria',
    }))
    parecer = '[REVISAO] Verificacao automatica nao foi possivel. Revisao manual necessaria pela equipe Assesi.'
  }

  // ── PNTP Rule: If disponibilidade = false, ALL other items = 0 ──
  // "Se não há informação disponível, não precisa verificar os demais itens"
  const availResult = verificationResults.find(r => r.itemName === 'availability')
  const isAvailable = availResult ? availResult.score > 0 : true

  const autoPassResults: VerificationResult[] = autoPassItems.map(([name, weight]) => ({
    itemName: name as VerificationResult['itemName'],
    itemWeight: weight,
    score: isAvailable ? 1 : 0,
    weightedScore: isAvailable ? weight : 0,
    evidence: isAvailable
      ? 'Auto-aprovado: padrao Assesi'
      : 'Indisponivel: conteudo nao encontrado na pagina',
  }))

  if (!isAvailable) {
    // Override all non-availability items to 0
    for (const r of verificationResults) {
      if (r.itemName !== 'availability') {
        r.score = 0
        r.weightedScore = 0
        r.evidence = 'Indisponivel: conteudo nao encontrado na pagina'
      }
    }
  }

  return { results: [...verificationResults, ...autoPassResults], aiTokensInput, aiTokensOutput, parecer }
}

// ── Page fetching with fallback ──────────────────

export async function fetchPageWithFallback(url: string): Promise<PageFetchResult> {
  // HTTP fetch only — browser rendering removed (Phase 3 adds Firecrawl JS actions)
  return fetchPage(url)
}
