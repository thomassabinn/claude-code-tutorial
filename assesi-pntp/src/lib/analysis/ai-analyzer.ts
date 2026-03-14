// ============================================
// Analysis Engine — Claude AI Utilities + PDF Analyzer
// ============================================
// Shared Claude API caller with circuit breaker + retry logic.

export interface ClaudeResponse {
  text: string
  tokensInput: number
  tokensOutput: number
}

// ── Circuit Breaker ──────────────────────────
// Prevents cascading failures when the API is down

interface CircuitBreakerState {
  failures: number
  lastFailureTime: number
  isOpen: boolean
}

const circuitBreaker: CircuitBreakerState = {
  failures: 0,
  lastFailureTime: 0,
  isOpen: false,
}

const CIRCUIT_BREAKER_THRESHOLD = 5
const CIRCUIT_BREAKER_RESET_MS = 60_000
const MAX_RETRIES = 4
const RETRY_BASE_DELAY_MS = 2000

// ── Token Rate Limiter ─────────────────────────
// Anthropic rate limit: 50,000 input tokens/min for Haiku
const RATE_LIMIT_TOKENS_PER_MIN = 50_000
const RATE_LIMIT_WINDOW_MS = 60_000

interface TokenWindow {
  entries: { tokens: number; timestamp: number }[]
}

const tokenWindow: TokenWindow = { entries: [] }

function pruneTokenWindow(): void {
  const cutoff = Date.now() - RATE_LIMIT_WINDOW_MS
  tokenWindow.entries = tokenWindow.entries.filter(e => e.timestamp > cutoff)
}

function getTokensUsedInWindow(): number {
  pruneTokenWindow()
  return tokenWindow.entries.reduce((sum, e) => sum + e.tokens, 0)
}

function recordTokenUsage(tokens: number): void {
  tokenWindow.entries.push({ tokens, timestamp: Date.now() })
}

async function waitForTokenBudget(estimatedTokens: number): Promise<void> {
  const used = getTokensUsedInWindow()
  if (used + estimatedTokens <= RATE_LIMIT_TOKENS_PER_MIN) return

  // Calculate wait time: find when enough old entries expire
  const needed = used + estimatedTokens - RATE_LIMIT_TOKENS_PER_MIN
  let accumulated = 0
  let waitUntil = Date.now()

  for (const entry of tokenWindow.entries) {
    accumulated += entry.tokens
    waitUntil = entry.timestamp + RATE_LIMIT_WINDOW_MS
    if (accumulated >= needed) break
  }

  const waitMs = Math.max(0, waitUntil - Date.now()) + 500 // 500ms safety margin
  if (waitMs > 0) {
    console.log(`[AI] Rate limiter: waiting ${Math.round(waitMs / 1000)}s (${used}/${RATE_LIMIT_TOKENS_PER_MIN} tokens used in window)`)
    await new Promise(resolve => setTimeout(resolve, waitMs))
  }
}

function checkCircuitBreaker(): void {
  if (!circuitBreaker.isOpen) return

  const elapsed = Date.now() - circuitBreaker.lastFailureTime
  if (elapsed > CIRCUIT_BREAKER_RESET_MS) {
    console.log(`[AI] Circuit breaker half-open after ${Math.round(elapsed / 1000)}s`)
    circuitBreaker.isOpen = false
    circuitBreaker.failures = Math.floor(CIRCUIT_BREAKER_THRESHOLD / 2)
    return
  }

  throw new Error(`[AI] Circuit breaker OPEN — retry in ${Math.round((CIRCUIT_BREAKER_RESET_MS - elapsed) / 1000)}s`)
}

function recordSuccess(): void {
  circuitBreaker.failures = 0
  circuitBreaker.isOpen = false
}

function recordFailure(): void {
  circuitBreaker.failures++
  circuitBreaker.lastFailureTime = Date.now()
  if (circuitBreaker.failures >= CIRCUIT_BREAKER_THRESHOLD) {
    circuitBreaker.isOpen = true
    console.error(`[AI] Circuit breaker OPENED after ${circuitBreaker.failures} failures`)
  }
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 529
}

export async function callClaude(
  userPrompt: string,
  maxTokens: number = 500,
  systemPrompt?: string
): Promise<ClaudeResponse> {
  const apiKey = process.env.ANTHROPIC_API_KEY
  const model = process.env.ANTHROPIC_MODEL_HAIKU || 'claude-haiku-4-5-20251001'

  if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY nao configurada')
  }

  checkCircuitBreaker()

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    temperature: 0,
    messages: [{ role: 'user', content: userPrompt }],
  }
  if (systemPrompt) {
    body.system = systemPrompt
  }

  // Estimate input tokens (~4 chars per token) and wait if needed
  const estimatedInputTokens = Math.ceil((userPrompt.length + (systemPrompt?.length || 0)) / 4)
  await waitForTokenBudget(estimatedInputTokens)

  let lastError: Error | null = null

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30_000)

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      })
      clearTimeout(timeout)

      if (!response.ok) {
        const errorText = await response.text()

        if (isRetryableStatus(response.status) && attempt < MAX_RETRIES) {
          // Longer backoff for rate limits (429): wait at least 15s to let the window clear
          const delay = response.status === 429
            ? Math.max(15_000, RETRY_BASE_DELAY_MS * Math.pow(2, attempt + 2))
            : RETRY_BASE_DELAY_MS * Math.pow(2, attempt)
          console.warn(`[AI] HTTP ${response.status} attempt ${attempt + 1}/${MAX_RETRIES + 1} — retry in ${Math.round(delay / 1000)}s`)
          await new Promise(resolve => setTimeout(resolve, delay))
          lastError = new Error(`Claude API HTTP ${response.status}: ${errorText.substring(0, 200)}`)
          continue
        }

        recordFailure()
        throw new Error(`Claude API HTTP ${response.status}: ${errorText.substring(0, 200)}`)
      }

      const data = await response.json()
      recordSuccess()

      // Record actual token usage for rate limiter
      const actualInputTokens = data.usage?.input_tokens || estimatedInputTokens
      recordTokenUsage(actualInputTokens)

      return {
        text: data.content?.[0]?.text || '',
        tokensInput: actualInputTokens,
        tokensOutput: data.usage?.output_tokens || 0,
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Circuit breaker')) throw err

      const message = err instanceof Error ? err.message : 'Unknown error'

      if ((message.includes('abort') || message.includes('fetch')) && attempt < MAX_RETRIES) {
        const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt)
        console.warn(`[AI] Network error attempt ${attempt + 1}: ${message} — retry in ${delay}ms`)
        await new Promise(resolve => setTimeout(resolve, delay))
        lastError = err instanceof Error ? err : new Error(message)
        continue
      }

      recordFailure()
      throw err
    }
  }

  recordFailure()
  throw lastError || new Error('Claude API call failed after retries')
}

// ── PDF/Content Compliance Analyzer ──────────────────

import { AiAnalysisSchema, sanitizeForPrompt, parseAiJson } from './ai-schemas'

export interface AiAnalysisResult {
  isCompliant: boolean
  confidence: number
  summary: string
  tokensInput: number
  tokensOutput: number
}

export async function analyzeWithAI(
  pageContent: string,
  criterionCode: string,
  criterionDescription: string,
  isPdf: boolean
): Promise<AiAnalysisResult> {
  const maxChars = 8000
  const truncatedContent = pageContent.length > maxChars
    ? pageContent.substring(0, maxChars) + '\n...[conteudo truncado]...'
    : pageContent

  // Sanitize content to prevent prompt injection
  const safeContent = sanitizeForPrompt(truncatedContent)
  const safeDescription = sanitizeForPrompt(criterionDescription)

  const prompt = `Voce e um auditor de transparencia publica municipal brasileira.
Analise o conteudo ${isPdf ? 'do documento PDF' : 'da pagina web'} abaixo e determine se o criterio PNTP 2025 esta sendo atendido.

CRITERIO ${criterionCode}: "${safeDescription}"

CONTEUDO DA PAGINA:
${safeContent}

Responda EXATAMENTE neste formato JSON:
{
  "compliant": true ou false,
  "confidence": 0.0 a 1.0,
  "summary": "Explicacao breve em portugues do motivo"
}

Considere:
- Se o conteudo mostra claramente a informacao solicitada pelo criterio: compliant = true
- Se o conteudo esta vazio, e uma pagina de erro, ou nao contem a informacao: compliant = false
- confidence indica o quao certo voce esta da resposta`

  try {
    const result = await callClaude(prompt, 200)

    const validated = parseAiJson(result.text, AiAnalysisSchema, `AI-Analyzer:${criterionCode}`)
    if (validated.data) {
      const parsed = validated.data
      return {
        isCompliant: parsed.compliant,
        confidence: parsed.confidence,
        summary: parsed.summary,
        tokensInput: result.tokensInput,
        tokensOutput: result.tokensOutput,
      }
    }

    // Validation failed — return non-compliant with raw text
    if (validated.error) {
      console.warn(`[AI-Analyzer] ${validated.error}`)
    }

    return {
      isCompliant: false,
      confidence: 0.3,
      summary: result.text.substring(0, 200),
      tokensInput: result.tokensInput,
      tokensOutput: result.tokensOutput,
    }
  } catch (err) {
    console.error('[AI Analyzer] Error:', err)
    return {
      isCompliant: false,
      confidence: 0,
      summary: `Erro: ${err instanceof Error ? err.message : 'desconhecido'}`,
      tokensInput: 0,
      tokensOutput: 0,
    }
  }
}
