// ============================================
// Analysis Engine — AI-Powered Verification
// ============================================
// Replaces regex-based checkers with Claude Haiku evaluation.
// Each sub-item (availability, recency, etc.) is judged by AI
// reading the actual page content, like a human auditor would.

import { callClaude } from './ai-analyzer'
import type { VerificationResult } from './types'
import { AiVerificationSchema, sanitizeForPrompt, parseAiJson } from './ai-schemas'

const AI_VERIFY_MAX_TOKENS = 600
const AI_VERIFY_MAX_CONTENT_CHARS = 10000
const AI_VERIFY_TIMEOUT_MS = 30000

interface AIVerificationOutput {
  availability?: { pass: boolean; evidence: string }
  recency?: { pass: boolean; evidence: string; lastDate?: string }
  historical_series?: { pass: boolean; evidence: string; yearsFound?: number }
  downloadable_format?: { pass: boolean; evidence: string; formatsFound?: string[] }
  search_filter?: { pass: boolean; evidence: string }
}

// Strip HTML tags, scripts, styles for clean text
function stripForAI(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#\d+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function buildSubItemInstructions(requiredItems: Record<string, number>, criterionCode: string): string {
  const instructions: string[] = []
  const today = new Date().toLocaleDateString('pt-BR')

  // Determine recency threshold based on criterion type
  const dimCode = criterionCode.split('.')[0]
  let recencyDays = 30
  let recencyNote = ''
  if (dimCode === '11') {
    // Planejamento: RGF/RREO are quarterly reports — 90-day window
    recencyDays = 90
    recencyNote = ' (relatorios trimestrais — janela de 90 dias)'
  } else if (dimCode === '2') {
    // Informações Institucionais: static content — just needs to exist
    recencyNote = ' Para informacoes institucionais estaticas (organograma, estrutura, competencias, horario), considere ATUALIZADO se a pagina existe e tem conteudo relevante, mesmo sem data recente.'
  }

  if ('availability' in requiredItems) {
    instructions.push(
      `- "availability": O conteudo da pagina e relevante para este criterio? ` +
      `A pagina contem as informacoes pedidas pelo criterio? Paginas de erro, vazias, ` +
      `ou com conteudo totalmente diferente do criterio = false. ` +
      `IMPORTANTE: Se a pagina contem APENAS um menu de navegacao sem dados reais (apenas links para outras secoes), ` +
      `considere false. Uma "declaracao de inexistencia" (ex: "nao ha diarias a declarar") tambem e false — ` +
      `a informacao precisa existir de fato para ser true.`
    )
  }
  if ('recency' in requiredItems) {
    instructions.push(
      `- "recency": Ha dados publicados ou atualizados nos ultimos ${recencyDays} dias a partir de ${today}? ` +
      `Encontre a data mais recente no conteudo.${recencyNote} ` +
      `Informe a data mais recente encontrada em "lastDate".`
    )
  }
  if ('historical_series' in requiredItems) {
    instructions.push(
      `- "historical_series": Ha dados de 3 ou mais exercicios/anos diferentes? ` +
      `Ha seletor de ano, abas por exercicio, ou dados de multiplos anos? ` +
      `Informe quantos anos encontrou em "yearsFound".`
    )
  }
  if ('downloadable_format' in requiredItems) {
    instructions.push(
      `- "downloadable_format": Ha links para download de arquivos (PDF, CSV, XLS, ODS, XML, JSON, etc.)? ` +
      `Ha botoes de "exportar", "baixar", "gerar PDF/planilha"? ` +
      `Informe os formatos encontrados em "formatsFound".`
    )
  }
  if ('search_filter' in requiredItems) {
    instructions.push(
      `- "search_filter": Ha mecanismo de busca, filtro por data, dropdown de consulta, ` +
      `campo de pesquisa, seletor de periodo, ou qualquer forma de filtrar/buscar dados?`
    )
  }

  return instructions.join('\n')
}

/**
 * Verify a criterion's sub-items using Claude AI.
 * Returns VerificationResult[] on success, or null if AI fails
 * (caller should fall back to regex checkers).
 */
export async function verifyWithAI(
  pageHtml: string,
  criterionCode: string,
  criterionDescription: string,
  requiredItems: Record<string, number>,
  pageUrl: string
): Promise<VerificationResult[] | null> {
  if (!pageHtml || pageHtml.length < 50) return null

  const strippedContent = stripForAI(pageHtml)
  const truncated = strippedContent.length > AI_VERIFY_MAX_CONTENT_CHARS
    ? strippedContent.substring(0, AI_VERIFY_MAX_CONTENT_CHARS) + '\n...[conteudo truncado]...'
    : strippedContent

  if (truncated.length < 30) return null

  const subItemKeys = Object.keys(requiredItems)
  const subItemInstructions = buildSubItemInstructions(requiredItems, criterionCode)

  const systemPrompt =
    `Voce e um auditor do TCE avaliando a transparencia de um portal municipal brasileiro ` +
    `segundo o PNTP 2025. Responda APENAS em JSON valido, sem markdown, sem explicacoes fora do JSON.`

  // Sanitize page content to prevent prompt injection from malicious page content
  const safeContent = sanitizeForPrompt(truncated)

  const userPrompt =
    `Criterio ${criterionCode}: "${sanitizeForPrompt(criterionDescription)}"\n\n` +
    `Conteudo da pagina (${pageUrl}):\n---\n${safeContent}\n---\n\n` +
    `Avalie APENAS os seguintes sub-itens:\n${subItemInstructions}\n\n` +
    `Responda APENAS em JSON valido neste formato (inclua somente os sub-itens listados acima):\n` +
    `{${subItemKeys.map(k => `"${k}":{"pass":true/false,"evidence":"explicacao breve"}`).join(',')}}`

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), AI_VERIFY_TIMEOUT_MS)

    const result = await callClaude(userPrompt, AI_VERIFY_MAX_TOKENS, systemPrompt)
    clearTimeout(timeout)

    // Parse and validate JSON response with Zod
    const validated = parseAiJson(result.text, AiVerificationSchema, `AI-Verifier:${criterionCode}`)
    if (validated.error) {
      console.warn(`[AI-Verifier] ${validated.error}`)
      return null
    }

    let parsed: AIVerificationOutput
    try {
      parsed = validated.data as AIVerificationOutput
    } catch {
      console.warn(`[AI-Verifier] JSON parse failed for ${criterionCode}: ${jsonMatch[0].substring(0, 100)}`)
      return null
    }

    // Convert to VerificationResult[]
    const results: VerificationResult[] = []
    for (const [itemName, weight] of Object.entries(requiredItems)) {
      const aiItem = parsed[itemName as keyof AIVerificationOutput]
      if (aiItem && typeof aiItem === 'object' && 'pass' in aiItem) {
        const score = aiItem.pass ? 1 : 0
        let evidence = aiItem.evidence || (aiItem.pass ? 'Verificado por IA' : 'Nao verificado por IA')

        // Add extra details when available
        if ('lastDate' in aiItem && aiItem.lastDate) {
          evidence += ` (data: ${aiItem.lastDate})`
        }
        if ('yearsFound' in aiItem && aiItem.yearsFound) {
          evidence += ` (${aiItem.yearsFound} anos)`
        }
        if ('formatsFound' in aiItem && aiItem.formatsFound && Array.isArray(aiItem.formatsFound)) {
          evidence += ` [${aiItem.formatsFound.join(', ')}]`
        }

        results.push({
          itemName: itemName as VerificationResult['itemName'],
          itemWeight: weight,
          score,
          weightedScore: score * weight,
          evidence: `[IA] ${evidence}`,
        })
      } else {
        // AI didn't evaluate this item — return null to trigger regex fallback
        console.warn(`[AI-Verifier] Missing sub-item "${itemName}" in AI response for ${criterionCode}`)
        results.push({
          itemName: itemName as VerificationResult['itemName'],
          itemWeight: weight,
          score: 0,
          weightedScore: 0,
          evidence: '[IA] Sub-item nao avaliado pela IA',
        })
      }
    }

    console.log(`[AI-Verifier] ${criterionCode}: ${results.filter(r => r.score > 0).length}/${results.length} passed (${result.tokensInput}+${result.tokensOutput} tokens)`)

    // Attach token usage to first result for tracking
    if (results.length > 0) {
      (results[0] as VerificationResult & { _tokensInput?: number; _tokensOutput?: number })._tokensInput = result.tokensInput;
      (results[0] as VerificationResult & { _tokensInput?: number; _tokensOutput?: number })._tokensOutput = result.tokensOutput
    }

    return results
  } catch (err) {
    console.error(`[AI-Verifier] Error for ${criterionCode}:`, err instanceof Error ? err.message : err)
    return null
  }
}
