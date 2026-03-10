// ============================================
// Analysis Engine — Claude AI Utilities + PDF Analyzer
// ============================================
// Shared Claude API caller + PDF/ambiguous content analyzer.

export interface ClaudeResponse {
  text: string
  tokensInput: number
  tokensOutput: number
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

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    messages: [{ role: 'user', content: userPrompt }],
  }
  if (systemPrompt) {
    body.system = systemPrompt
  }

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify(body),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Claude API HTTP ${response.status}: ${errorText.substring(0, 200)}`)
  }

  const data = await response.json()
  return {
    text: data.content?.[0]?.text || '',
    tokensInput: data.usage?.input_tokens || 0,
    tokensOutput: data.usage?.output_tokens || 0,
  }
}

// ── PDF/Content Compliance Analyzer ──────────────────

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

  const prompt = `Voce e um auditor de transparencia publica municipal brasileira.
Analise o conteudo ${isPdf ? 'do documento PDF' : 'da pagina web'} abaixo e determine se o criterio PNTP 2025 esta sendo atendido.

CRITERIO ${criterionCode}: "${criterionDescription}"

CONTEUDO DA PAGINA:
${truncatedContent}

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
    const jsonMatch = result.text.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0])
        return {
          isCompliant: parsed.compliant === true,
          confidence: typeof parsed.confidence === 'number' ? parsed.confidence : 0.5,
          summary: parsed.summary || 'Sem detalhes',
          tokensInput: result.tokensInput,
          tokensOutput: result.tokensOutput,
        }
      } catch { /* JSON parse failed */ }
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
