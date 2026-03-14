// ============================================
// Analysis Engine — AI-Powered Verification v3.0
// ============================================
// "Prompt Matador" — precision-focused AI verification.
// Each sub-item is judged by Claude Haiku reading page content
// with strict rules to prevent false positives AND false negatives.
// gravacao_de_relatorio and filtro_de_pesquisa are handled upstream
// (auto-passed in scraper.ts), so this module only evaluates:
//   availability, recency, historical_series

import { callClaude } from './ai-analyzer'
import type { VerificationResult, PageFetchResult } from './types'
import { AiVerificationSchema, sanitizeForPrompt, parseAiJson, extractParecerFromRaw } from './ai-schemas'

const AI_VERIFY_MAX_TOKENS = 1500
const AI_VERIFY_MAX_CONTENT_CHARS = 25000 // Increased from 10k — cleaner text from Firecrawl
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

// ── Dimension-specific AI instructions ──────────────

const DIMENSION_INSTRUCTIONS: Record<string, string> = {
  '1': // Informações Prioritárias
    'Criterios de acessibilidade do portal. Se o portal existe e tem conteudo de transparencia, considere disponivel.',

  '2': // Informações Institucionais
    'INFORMACOES ESTATICAS: Se a pagina mostra organograma, competencias, estrutura organizacional, enderecos, ' +
    'telefones, horarios, nomes de responsaveis — considere DISPONIVEL mesmo sem data recente. ' +
    'Estas informacoes sao estaticas e nao precisam de atualizacao frequente. ' +
    'COMPETENCIAS (2.2): Uma lista de CARGOS, FUNCOES ou ATRIBUICOES de servidores/setores ' +
    'SATISFAZ o criterio de competencias. Nao exija documento formal separado — ' +
    'a estrutura organizacional com cargos/funcoes listados = competencias divulgadas. ' +
    'Para atualidade: considere ATUALIZADO se a pagina tem conteudo relevante e substantivo, mesmo sem data explicita.',

  '3': // Receita
    'DADOS FINANCEIROS DE RECEITA: A pagina precisa mostrar VALORES NUMERICOS reais de receita ' +
    '(prevista e/ou realizada). Tabelas com colunas de valores, classificacoes orcamentarias. ' +
    'Nao confunda com pagina de despesa.',

  '4': // Despesa
    'DADOS FINANCEIROS DE DESPESA: A pagina precisa mostrar VALORES NUMERICOS reais de despesa ' +
    '(empenhada, liquidada, paga). Tabelas com colunas de valores, elementos de despesa, favorecidos.',

  '5': // Convênios
    'REGRA ESTRITA CONVENIOS: A pagina DEVE conter DADOS REAIS de convenios — ' +
    'valores monetarios, nomes de entes/orgaos, numeros de convenio, datas, CNPJ. ' +
    'Paginas com APENAS estrutura (formularios vazios, tabelas sem dados, menus, ' +
    '"nenhum registro encontrado", ou apenas links de navegacao) = disponibilidade FALSE. ' +
    'Uma pagina que mostra uma LISTA de convenios com dados concretos = TRUE.',

  '6': // Recursos Humanos
    'DADOS DE PESSOAL: A pagina precisa mostrar informacoes reais de servidores — ' +
    'nomes, cargos, remuneracoes, lotacoes, datas de admissao. ' +
    'Listas nominais com dados concretos = TRUE. Paginas vazias ou apenas formularios = FALSE.',

  '7': // Diárias
    'DADOS DE DIARIAS: 7.1 pede lista com nomes, cargos, valores, periodos. ' +
    '7.2 pede TABELA DE VALORES (regulamentacao). Sao criterios DIFERENTES.',

  '8': // Licitações
    'ATENCAO — cada criterio 8.x pede algo ESPECIFICO: ' +
    '8.1=lista sequencial de licitacoes, 8.2=integra dos editais, 8.3=resultados, ' +
    '8.4=dispensa e inexigibilidade (NAO e a lista geral), ' +
    '8.5=atas de adesao SRP (NAO e a lista geral), ' +
    '8.6=plano anual de contratacoes (PCA), ' +
    '8.7=licitantes/contratados SANCIONADOS (inidoneos), ' +
    '8.8=informacoes gerais sobre processos licitatorios. ' +
    'NAO confunda — verifique se a pagina contem EXATAMENTE o que o criterio pede.',

  '9': // Contratos
    'REGRA ESTRITA CONTRATOS: A pagina DEVE conter DADOS REAIS de contratos — ' +
    'numeros de contrato, nomes de fornecedores/contratados, valores monetarios, objetos, vigencias. ' +
    'Tabelas VAZIAS, paginas apenas com menu de navegacao, formularios sem resultados, ' +
    'ou mensagens "nenhum registro" = disponibilidade FALSE. ' +
    '9.1=lista sequencial, 9.2=inteiro teor (PDFs), 9.3=fiscais de contrato, 9.4=ordem cronologica de pagamentos.',

  '10': // Obras
    'DADOS DE OBRAS: A pagina precisa mostrar informacoes reais de obras — ' +
    'objeto, situacao, datas, empresa responsavel, percentual concluido.',

  '11': // Planejamento
    'DOCUMENTOS DE PLANEJAMENTO: PPA, LDO, LOA, RGF, RREO, prestacao de contas. ' +
    'Para ATUALIDADE use janela de 365 DIAS (documentos anuais/trimestrais). ' +
    'Precisa do documento em si (PDF ou conteudo), nao apenas mencao ou link quebrado. ' +
    '11.3=decisao do Tribunal de Contas (acordao/parecer previo COMPLETO). ' +
    '11.4=julgamento pelo Poder Legislativo. ' +
    '11.7=plano estrategico institucional. ' +
    '11.8=PPA e anexos, 11.9=LDO e anexos, 11.10=LOA e anexos.',

  '12': // SIC
    'SERVICO DE INFORMACAO AO CIDADAO: ' +
    '12.1=formulario/sistema eletronico para pedidos (e-SIC). ' +
    '12.2=endereco fisico + telefone + email + horario do SIC. ' +
    '12.5=regulamentacao da LAI (lei local). ' +
    '12.7=relatorio estatistico anual de pedidos.',

  '13': // Acessibilidade
    'ACESSIBILIDADE DO PORTAL: verificar recursos de acessibilidade (VLibras, alto contraste, aumentar fonte, etc.).',

  '14': // Ouvidoria
    'OUVIDORIA: 14.1=informacoes de atendimento presencial (endereco, telefone, horario).',

  '15': // LGPD
    'LGPD E GOVERNO DIGITAL: ' +
    '15.1=encarregado de dados pessoais (DPO) + canal de comunicacao. ' +
    '15.3=servicos publicos digitais. ' +
    '15.5=regulamentacao da Lei 14.129/2021.',

  '16': // Renúncias Fiscais
    'RENUNCIAS FISCAIS: desoneracoes tributarias, beneficios fiscais, incentivos a cultura.',

  '17': // Emendas
    'EMENDAS PARLAMENTARES: 17.1=emendas recebidas com origem, valores, objeto. 17.2=execucao de emendas pix.',

  '18': // Saúde
    'SAUDE: 18.1=plano de saude + programacao anual + relatorio de gestao. ' +
    '18.2=servicos de saude (horarios, profissionais, especialidades). ' +
    '18.3=lista de espera. 18.4=lista de medicamentos SUS. 18.5=estoques de farmacias.',

  '19': // Educação
    'EDUCACAO: 19.1=plano de educacao + relatorio de resultados.',

  '20': // Atividades Finalísticas – Poder Legislativo
    'ATIVIDADES DO PODER LEGISLATIVO: ' +
    '20.1-20.4=proposicoes, projetos, tramitacao. ' +
    '20.5=pauta das comissoes. ' +
    '20.6-20.8=sessoes plenarias, atas, votacoes. ' +
    '20.9=canais de participacao. ' +
    '20.10=cotas parlamentares/verba indenizatoria. ' +
    '20.11=legislacao produzida.',

  '21': // Atividades Finalísticas – Poder Judiciário
    'ATIVIDADES DO PODER JUDICIARIO: ' +
    '21.1=relatorio de gestao + movimentacao processual + produtividade. ' +
    '21.2=dados de precatorios (beneficiario, valor, data). ' +
    '21.3=custas judiciais e emolumentos. ' +
    '21.4=atos normativos do tribunal (resolucoes, portarias). ' +
    '21.5=estatisticas processuais (acervo, julgamentos, tempo medio). ' +
    '21.6=composicao e competencia dos orgaos julgadores.',

  '22': // Atividades Finalísticas – Tribunais de Contas
    'ATIVIDADES DO TRIBUNAL DE CONTAS: ' +
    '22.1=relatorio anual de atividades. ' +
    '22.2=processos de controle externo (julgamentos, pareceres previos). ' +
    '22.3=auditorias realizadas (relatorios, achados). ' +
    '22.4=atos normativos proprios (resolucoes, instrucoes). ' +
    '22.5=agenda de sessoes e pautas.',

  '23': // Atividades Finalísticas – Ministério Público
    'ATIVIDADES DO MINISTERIO PUBLICO: ' +
    '23.1=relatorio anual de atividades. ' +
    '23.2=acoes civis publicas e termos de ajustamento de conduta. ' +
    '23.3=atos normativos (resolucoes, recomendacoes). ' +
    '23.4=projetos e programas institucionais.',

  '24': // Atividades Finalísticas – Defensoria Pública
    'ATIVIDADES DA DEFENSORIA PUBLICA: ' +
    '24.1=relatorio anual de atividades. ' +
    '24.2=atendimentos realizados (estatisticas). ' +
    '24.3=nucleos especializados e areas de atuacao. ' +
    '24.4=atos normativos proprios.',

  '25': // Atividades Finalísticas – Consórcios Públicos
    'ATIVIDADES DO CONSORCIO PUBLICO: ' +
    '25.1=contrato de rateio e protocolo de intencoes. ' +
    '25.2=relatorio anual de atividades. ' +
    '25.3=entes consorciados (municipios/estados participantes). ' +
    '25.4=atos normativos proprios.',

  '26': // Atividades Finalísticas – Estatais
    'ATIVIDADES DA ESTATAL: ' +
    '26.1=relatorio anual de gestao. ' +
    '26.2=demonstracoes financeiras (balanco patrimonial, DRE). ' +
    '26.3=composicao acionaria e estrutura societaria. ' +
    '26.4=politica de dividendos. ' +
    '26.5=atos do conselho de administracao. ' +
    '26.6=carta anual de governanca corporativa. ' +
    '26.7=politica de transacoes com partes relacionadas. ' +
    '26.8=codigo de conduta e integridade.',
}

function getDimensionInstruction(criterionCode: string): string {
  const dimCode = criterionCode.split('.')[0]
  return DIMENSION_INSTRUCTIONS[dimCode] || ''
}

function buildSubItemInstructions(requiredItems: Record<string, number>, criterionCode: string): string {
  const instructions: string[] = []
  const today = new Date().toLocaleDateString('pt-BR')

  const dimCode = criterionCode.split('.')[0]
  let recencyDays = 30
  let recencyNote = ''
  if (dimCode === '11') {
    recencyDays = 365
    recencyNote = ' Para documentos de planejamento (PPA, LDO, LOA, prestacao de contas, RGF, RREO), considere atualizados se sao do exercicio corrente ou do exercicio anterior.'
  } else if (dimCode === '2') {
    recencyNote = ' Para informacoes institucionais estaticas (organograma, estrutura, competencias, horario), considere ATUALIZADO se a pagina existe e tem conteudo relevante, mesmo sem data recente.'
  }

  if ('availability' in requiredItems) {
    instructions.push(
      `- "availability": A pagina contem as INFORMACOES pedidas pelo criterio? ` +
      `REGRAS: (1) Paginas de erro, vazias, ou com conteudo totalmente diferente = false. ` +
      `(2) Paginas com APENAS menu de navegacao sem dados reais = false. ` +
      `(3) DECLARACAO DE INEXISTENCIA: Se a pagina contem uma declaracao formal de que ` +
      `a informacao nao existe (ex: "nao ha convenios a declarar", "nao houve dispensas no periodo", ` +
      `"nao ha divida ativa"), isso E UMA RESPOSTA VALIDA e = true. ` +
      `A metodologia PNTP reconhece declaracoes de inexistencia como conformidade. ` +
      `(4) Paginas com dados REAIS e concretos do assunto pedido = true. ` +
      `(5) Para informacoes ESTATICAS (estrutura, competencias, enderecos, organograma): ` +
      `se a pagina mostra essas informacoes de forma substantiva = true. ` +
      `(6) COMPETENCIAS: Listas de cargos, funcoes, atribuicoes de servidores/setores = true para criterios de competencias.`
    )
  }

  if ('recency' in requiredItems) {
    // Calculate the cutoff date programmatically so AI doesn't need to do date math
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - recencyDays)
    const cutoffStr = cutoffDate.toLocaleDateString('pt-BR')

    instructions.push(
      `- "recency": Ha dados publicados ou atualizados DEPOIS de ${cutoffStr} (${recencyDays} dias atras)? ` +
      `DATA DE HOJE: ${today}. ` +
      `Procure DATAS no conteudo (formato DD/MM/AAAA, AAAA-MM-DD, ou escrito por extenso). ` +
      `REGRA: compare a data mais recente encontrada com ${cutoffStr}. Se a data mais recente >= ${cutoffStr}, ` +
      `entao recency = true. Se a data mais recente < ${cutoffStr}, entao recency = false. ` +
      `ATENCAO: "competencia" em folha de pagamento (ex: "FEVEREIRO - FOLHA NORMAL") se refere ao MES ` +
      `de pagamento, NAO a data de admissao — use a competencia mais recente para avaliar atualidade.${recencyNote} ` +
      `Se encontrar data, informe em "lastDate" no formato DD/MM/AAAA. ` +
      `DECLARACAO DE INEXISTENCIA: Se a pagina contem declaracao de inexistencia dentro do prazo ` +
      `(ex: declaracao do exercicio corrente), considere atualidade = true.`
    )
  }

  if ('historical_series' in requiredItems) {
    instructions.push(
      `- "historical_series": Ha dados de 3 ou mais exercicios/anos diferentes? ` +
      `Procure: seletores de ano, abas por exercicio, dados de multiplos anos na mesma pagina, ` +
      `links para anos anteriores. Informe quantos anos encontrou em "yearsFound". ` +
      `DECLARACAO DE INEXISTENCIA: Se ha declaracao de inexistencia valida, ` +
      `considere serie historica = true (a declaracao cobre todos os sub-itens).`
    )
  }

  // downloadable_format and search_filter are auto-passed upstream,
  // but keep the handler in case they're sent here as fallback
  if ('downloadable_format' in requiredItems) {
    instructions.push(
      `- "downloadable_format": Ha links para download de arquivos (PDF, CSV, XLS, etc.)? ` +
      `Informe os formatos em "formatsFound".`
    )
  }
  if ('search_filter' in requiredItems) {
    instructions.push(
      `- "search_filter": Ha mecanismo de busca, filtro por data, dropdown, campo de pesquisa?`
    )
  }

  return instructions.join('\n')
}

/**
 * Build enhanced context from cloud scraper structured data (Firecrawl).
 */
function buildStructuredContext(fetchResult: PageFetchResult): string {
  const data = fetchResult.structuredData
  if (!data) return ''

  const parts: string[] = []

  if (data.tables.length > 0) {
    const tableCount = data.tables.length
    const totalRows = data.tables.reduce((sum, t) => sum + t.rows.length, 0)
    parts.push(`TABELAS: ${tableCount} tabela(s) encontrada(s), ${totalRows} linha(s) de dados no total.`)

    // Show first table preview if it has data
    const firstTable = data.tables.find(t => t.rows.length > 0)
    if (firstTable) {
      const preview = firstTable.headers.length > 0
        ? `Colunas: ${firstTable.headers.join(', ')}. Primeira linha: ${firstTable.rows[0]?.join(' | ') || 'vazio'}`
        : `Primeira linha: ${firstTable.rows[0]?.join(' | ') || 'vazio'}`
      parts.push(`  Preview: ${preview}`)
    }
  } else {
    parts.push('TABELAS: Nenhuma tabela encontrada na pagina.')
  }

  if (data.datesFound.length > 0) {
    parts.push(`DATAS encontradas: ${data.datesFound.slice(0, 10).join(', ')}`)
  }

  if (data.downloadLinks.length > 0) {
    const formats = [...new Set(data.downloadLinks.map(l => l.format))]
    parts.push(`DOWNLOADS: ${data.downloadLinks.length} link(s) — formatos: ${formats.join(', ')}`)
  }

  return parts.length > 0 ? '\n\nDADOS ESTRUTURADOS:\n' + parts.join('\n') : ''
}

/**
 * Verify a criterion's sub-items using Claude AI.
 * Returns { results, parecer } on success, or null if AI fails
 * (caller should fall back to revisao_pendente).
 */
export async function verifyWithAI(
  pageHtml: string,
  criterionCode: string,
  criterionDescription: string,
  requiredItems: Record<string, number>,
  pageUrl: string,
  fetchResult?: PageFetchResult,
  orientacaoVerificacao?: string
): Promise<{ results: VerificationResult[]; parecer?: string } | null> {
  if (!pageHtml || pageHtml.length < 50) return null

  // Use clean text from structured data if available, otherwise strip HTML
  let content: string
  const structuredData = fetchResult?.structuredData
  if (structuredData?.cleanText && structuredData.cleanText.length > 100) {
    content = structuredData.cleanText
  } else {
    content = stripForAI(pageHtml)
  }

  const truncated = content.length > AI_VERIFY_MAX_CONTENT_CHARS
    ? content.substring(0, AI_VERIFY_MAX_CONTENT_CHARS) + '\n...[conteudo truncado]...'
    : content

  if (truncated.length < 30) return null

  const subItemKeys = Object.keys(requiredItems)
  const subItemInstructions = buildSubItemInstructions(requiredItems, criterionCode)
  const dimensionInstruction = getDimensionInstruction(criterionCode)
  const structuredContext = fetchResult ? buildStructuredContext(fetchResult) : ''

  const dimCode = criterionCode.split('.')[0]
  const dimName = getDimensionName(dimCode)

  const systemPrompt =
    `Voce e um auditor senior do TCE-MA avaliando portais de transparencia municipal brasileiros ` +
    `segundo o PNTP 2025 (Programa Nacional de Transparencia Publica). ` +
    `Sua analise deve ser PRECISA — nao infle nem deflacione resultados. ` +
    `Responda APENAS em JSON valido, sem markdown, sem explicacoes fora do JSON.`

  const safeContent = sanitizeForPrompt(truncated)

  // Inject full orientacao_verificacao from cartilha (max ~2012 chars, no truncation needed)
  const orientacao = orientacaoVerificacao
    ? sanitizeForPrompt(orientacaoVerificacao)
    : ''

  const userPrompt =
    `CRITERIO ${criterionCode}: "${sanitizeForPrompt(criterionDescription)}"\n` +
    `DIMENSAO: ${dimName}\n\n` +
    (orientacao ? `ORIENTACAO OFICIAL (Cartilha PNTP 2025):\n${orientacao}\n\n` : '') +
    (dimensionInstruction ? `CONTEXTO ADICIONAL DA DIMENSAO:\n${dimensionInstruction}\n\n` : '') +
    `CONTEUDO DA PAGINA (${pageUrl}):\n---\n${safeContent}\n---\n` +
    structuredContext + '\n\n' +
    `AVALIE os seguintes sub-itens:\n${subItemInstructions}\n\n` +
    `REGRAS OBRIGATORIAS:\n` +
    `1. "disponibilidade" = true se a pagina contem DADOS REAIS ` +
    `(registros, tabelas com linhas de dados, documentos, informacoes concretas) ` +
    `OU uma DECLARACAO FORMAL DE INEXISTENCIA (ex: "nao ha X a declarar", "sem ocorrencia no periodo"). ` +
    `Declaracoes de inexistencia sao conformidade valida na metodologia PNTP.\n` +
    `2. Para informacoes ESTATICAS (dim 2): organograma, estrutura, enderecos, ` +
    `CARGOS, FUNCOES, COMPETENCIAS = considere disponivel se o conteudo esta presente.\n` +
    `3. NAO de credito para paginas que apenas MENCIONAM o assunto sem apresentar dados NEM declaracao.\n` +
    `4. Seja PRECISO: se a informacao esta claramente la, marque true. Se nao esta, marque false.\n` +
    `5. "Nenhum registro encontrado" em resposta a um FILTRO/BUSCA pode significar que nao ha dados ` +
    `para aquele filtro especifico, nao que a informacao nao existe — avalie o contexto.\n\n` +
    `Responda APENAS em JSON valido:\n` +
    `{\n` +
    `  ${subItemKeys.map(k => `"${k}":{"pass":true/false,"evidence":"explicacao breve"}`).join(',\n  ')},\n` +
    `  "parecer": "Se TODOS os sub-itens forem pass=true: 'Em conformidade.' Se QUALQUER sub-item for pass=false: 3-5 frases descrevendo (1) o que foi encontrado na pagina, (2) o que esta faltando segundo o criterio PNTP, (3) recomendacao especifica para regularizar."\n` +
    `}`

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), AI_VERIFY_TIMEOUT_MS)

    const result = await callClaude(userPrompt, AI_VERIFY_MAX_TOKENS, systemPrompt)
    clearTimeout(timeout)

    // Extract parecer from raw JSON BEFORE Zod validation
    // (extractParecerFromRaw removes the parecer key in-place so Zod only sees sub-item entries)
    const jsonMatch = result.text.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.warn(`[AI-Verifier] No JSON found in response for ${criterionCode}`)
      return null
    }

    let rawParsed: Record<string, unknown>
    try {
      rawParsed = JSON.parse(jsonMatch[0])
    } catch {
      console.warn(`[AI-Verifier] JSON parse failed for ${criterionCode}: ${result.text.substring(0, 100)}`)
      return null
    }

    const parecer = extractParecerFromRaw(rawParsed)

    // Validate the remaining object (without parecer) through Zod
    const validated = parseAiJson(JSON.stringify(rawParsed), AiVerificationSchema, `AI-Verifier:${criterionCode}`)
    if (validated.error) {
      console.warn(`[AI-Verifier] ${validated.error}`)
      return null
    }

    const parsed = validated.data as AIVerificationOutput

    // Convert to VerificationResult[]
    const results: VerificationResult[] = []
    for (const [itemName, weight] of Object.entries(requiredItems)) {
      const aiItem = parsed[itemName as keyof AIVerificationOutput]
      if (aiItem && typeof aiItem === 'object' && 'pass' in aiItem) {
        const score = aiItem.pass ? 1 : 0
        let evidence = aiItem.evidence || (aiItem.pass ? 'Verificado por IA' : 'Nao verificado por IA')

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

    return { results, parecer }
  } catch (err) {
    console.error(`[AI-Verifier] Error for ${criterionCode}:`, err instanceof Error ? err.message : err)
    return null
  }
}

// ── Dimension name lookup ──────────────────────

function getDimensionName(dimCode: string): string {
  const names: Record<string, string> = {
    '1': 'Informacoes Prioritarias',
    '2': 'Informacoes Institucionais',
    '3': 'Receita',
    '4': 'Despesa',
    '5': 'Convenios e Transferencias',
    '6': 'Recursos Humanos',
    '7': 'Diarias',
    '8': 'Licitacoes',
    '9': 'Contratos',
    '10': 'Obras',
    '11': 'Planejamento e Prestacao de Contas',
    '12': 'SIC (Servico de Informacao ao Cidadao)',
    '13': 'Acessibilidade',
    '14': 'Ouvidoria',
    '15': 'LGPD e Governo Digital',
    '16': 'Renuncias Fiscais',
    '17': 'Emendas Parlamentares',
    '18': 'Saude',
    '19': 'Educacao',
    '20': 'Atividades Finalisticas – Poder Legislativo',
  }
  return names[dimCode] || `Dimensao ${dimCode}`
}
